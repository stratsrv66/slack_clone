import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ChannelType, WorkspaceRole } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { CreateChannelDto } from './dto/create-channel.dto';
import { UpdateChannelDto } from './dto/update-channel.dto';

@Injectable()
export class ChannelsService {
  constructor(private readonly prisma: PrismaService) {}

  // Create a channel within a workspace and add the creator as channel admin.
  async create(workspaceId: string, userId: string, dto: CreateChannelDto) {
    const dup = await this.prisma.channel.findFirst({
      where: { workspaceId, name: dto.name, deletedAt: null },
    });
    if (dup) throw new ConflictException('Channel name already exists');

    return this.prisma.$transaction(async (tx) => {
      const channel = await tx.channel.create({
        data: {
          workspaceId,
          name: dto.name,
          topic: dto.topic,
          description: dto.description,
          type: dto.type ?? ChannelType.PUBLIC,
          createdById: userId,
        },
      });
      await tx.channelMember.create({
        data: { channelId: channel.id, userId, isAdmin: true },
      });
      return channel;
    });
  }

  async list(workspaceId: string, userId: string) {
    // PUBLIC channels are visible to all members; PRIVATE/DIRECT only if the user is in them.
    return this.prisma.channel.findMany({
      where: {
        workspaceId,
        deletedAt: null,
        OR: [
          { type: ChannelType.PUBLIC },
          { members: { some: { userId } } },
        ],
      },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(channelId: string, userId: string) {
    const channel = await this.prisma.channel.findFirst({
      where: { id: channelId, deletedAt: null },
      include: { members: { where: { userId }, select: { id: true, isAdmin: true } } },
    });
    if (!channel) throw new NotFoundException('Channel not found');

    if (channel.type !== ChannelType.PUBLIC && channel.members.length === 0) {
      throw new ForbiddenException('No access to this channel');
    }
    return channel;
  }

  async update(channelId: string, userId: string, dto: UpdateChannelDto) {
    await this.assertChannelAdmin(channelId, userId);
    return this.prisma.channel.update({ where: { id: channelId }, data: dto });
  }

  // User joins a public channel.
  async join(channelId: string, userId: string) {
    const channel = await this.prisma.channel.findFirst({
      where: { id: channelId, deletedAt: null },
    });
    if (!channel) throw new NotFoundException('Channel not found');
    if (channel.type !== ChannelType.PUBLIC) {
      throw new ForbiddenException('Cannot self-join a non-public channel');
    }
    return this.prisma.channelMember.upsert({
      where: { channelId_userId: { channelId, userId } },
      update: {},
      create: { channelId, userId },
    });
  }

  async leave(channelId: string, userId: string): Promise<void> {
    await this.prisma.channelMember.deleteMany({ where: { channelId, userId } });
  }

  async addMember(channelId: string, actingUserId: string, targetUserId: string) {
    await this.assertChannelAdmin(channelId, actingUserId);
    return this.prisma.channelMember.upsert({
      where: { channelId_userId: { channelId, userId: targetUserId } },
      update: {},
      create: { channelId, userId: targetUserId },
    });
  }

  // Résout un utilisateur via son e-mail puis l'ajoute au canal.
  // Si la personne n'est pas encore membre du workspace, on l'y ajoute comme MEMBER
  // (sinon le canal serait inaccessible vu que les guards exigent l'appartenance au workspace).
  // Réservé aux admins du canal.
  async inviteByEmail(channelId: string, actingUserId: string, email: string) {
    await this.assertChannelAdmin(channelId, actingUserId);

    const channel = await this.prisma.channel.findFirst({
      where: { id: channelId, deletedAt: null },
      select: { id: true, workspaceId: true },
    });
    if (!channel) throw new NotFoundException('Channel not found');

    const target = await this.prisma.user.findFirst({
      where: { email: email.toLowerCase(), deletedAt: null },
      select: { id: true },
    });
    if (!target) {
      throw new NotFoundException('Aucun utilisateur avec cette adresse e-mail.');
    }

    return this.prisma.$transaction(async (tx) => {
      // Garantit l'appartenance au workspace (idempotent).
      await tx.membership.upsert({
        where: {
          userId_workspaceId: { userId: target.id, workspaceId: channel.workspaceId },
        },
        update: {},
        create: {
          userId: target.id,
          workspaceId: channel.workspaceId,
          role: WorkspaceRole.MEMBER,
        },
      });

      // Ajoute au canal (idempotent).
      return tx.channelMember.upsert({
        where: { channelId_userId: { channelId, userId: target.id } },
        update: {},
        create: { channelId, userId: target.id },
      });
    });
  }

  async softDelete(channelId: string, userId: string): Promise<void> {
    await this.assertChannelAdmin(channelId, userId);
    await this.prisma.channel.update({
      where: { id: channelId },
      data: { deletedAt: new Date() },
    });
  }

  // Used by Messages module to validate the caller may write/read in the channel.
  async assertMember(channelId: string, userId: string): Promise<void> {
    const channel = await this.prisma.channel.findFirst({
      where: { id: channelId, deletedAt: null },
      include: { members: { where: { userId }, select: { id: true } } },
    });
    if (!channel) throw new NotFoundException('Channel not found');
    if (channel.type !== ChannelType.PUBLIC && channel.members.length === 0) {
      throw new ForbiddenException('Not a channel member');
    }
  }

  private async assertChannelAdmin(channelId: string, userId: string): Promise<void> {
    const member = await this.prisma.channelMember.findUnique({
      where: { channelId_userId: { channelId, userId } },
    });
    if (!member?.isAdmin) throw new ForbiddenException('Channel admin only');
  }
}
