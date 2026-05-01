import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ChannelType, InvitationStatus, WorkspaceRole } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';

import { PrismaService } from '../prisma/prisma.service';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { InviteDto } from './dto/invite.dto';

const INVITE_TTL_DAYS = 7;
const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

@Injectable()
export class WorkspacesService {
  constructor(private readonly prisma: PrismaService) {}

  // Create a workspace, mark caller as OWNER, and seed a #general channel.
  async create(userId: string, dto: CreateWorkspaceDto) {
    // Si le client fournit un slug, on le valide pour collision ; sinon on en dérive un à partir du nom.
    const slug = dto.slug
      ? await this.ensureSlugAvailable(dto.slug)
      : await this.generateUniqueSlug(dto.name);

    return this.prisma.$transaction(async (tx) => {
      const workspace = await tx.workspace.create({
        data: {
          name: dto.name,
          slug,
          description: dto.description,
          ownerId: userId,
        },
      });

      await tx.membership.create({
        data: { userId, workspaceId: workspace.id, role: WorkspaceRole.OWNER },
      });

      const general = await tx.channel.create({
        data: {
          workspaceId: workspace.id,
          name: 'general',
          topic: 'General discussion',
          type: ChannelType.PUBLIC,
          createdById: userId,
        },
      });

      await tx.channelMember.create({
        data: { channelId: general.id, userId, isAdmin: true },
      });

      return workspace;
    });
  }

  // List workspaces the caller is a member of.
  async listForUser(userId: string) {
    return this.prisma.workspace.findMany({
      where: { deletedAt: null, memberships: { some: { userId } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(workspaceId: string, userId: string) {
    const ws = await this.prisma.workspace.findFirst({
      where: {
        id: workspaceId,
        deletedAt: null,
        memberships: { some: { userId } },
      },
    });
    if (!ws) throw new NotFoundException('Workspace not found');
    return ws;
  }

  // Create an invitation token and return the raw token (sent by email by the caller).
  async invite(workspaceId: string, invitedById: string, dto: InviteDto) {
    const workspace = await this.prisma.workspace.findFirst({
      where: { id: workspaceId, deletedAt: null },
    });
    if (!workspace) throw new NotFoundException('Workspace not found');

    const tokenRaw = randomBytes(32).toString('base64url');
    const tokenHash = hashToken(tokenRaw);
    const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);

    const invitation = await this.prisma.workspaceInvitation.create({
      data: {
        workspaceId,
        email: dto.email.toLowerCase(),
        invitedById,
        tokenHash,
        expiresAt,
      },
      select: { id: true, email: true, expiresAt: true, status: true },
    });

    return { invitation, token: tokenRaw };
  }

  // Accept an invitation: marks the invitation accepted and creates the membership.
  async acceptInvite(userId: string, token: string) {
    const tokenHash = hashToken(token);
    const invitation = await this.prisma.workspaceInvitation.findUnique({
      where: { tokenHash },
      include: { workspace: true },
    });
    if (!invitation) throw new NotFoundException('Invitation not found');
    if (invitation.status !== InvitationStatus.PENDING) {
      throw new BadRequestException('Invitation no longer valid');
    }
    if (invitation.expiresAt < new Date()) {
      await this.prisma.workspaceInvitation.update({
        where: { id: invitation.id },
        data: { status: InvitationStatus.EXPIRED },
      });
      throw new BadRequestException('Invitation expired');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
      throw new ForbiddenException('Invitation email mismatch');
    }

    return this.prisma.$transaction(async (tx) => {
      const membership = await tx.membership.upsert({
        where: { userId_workspaceId: { userId, workspaceId: invitation.workspaceId } },
        update: {},
        create: { userId, workspaceId: invitation.workspaceId, role: WorkspaceRole.MEMBER },
      });

      await tx.workspaceInvitation.update({
        where: { id: invitation.id },
        data: { status: InvitationStatus.ACCEPTED, acceptedAt: new Date() },
      });

      return { workspace: invitation.workspace, membership };
    });
  }

  // List members of a workspace (paginated).
  async listMembers(workspaceId: string, take = 50, skip = 0) {
    return this.prisma.membership.findMany({
      where: { workspaceId },
      take,
      skip,
      orderBy: { joinedAt: 'asc' },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
            presence: true,
          },
        },
      },
    });
  }

  // Soft-delete a workspace. Owner only — enforced by guard at the controller.
  async softDelete(workspaceId: string) {
    await this.prisma.workspace.update({
      where: { id: workspaceId },
      data: { deletedAt: new Date() },
    });
  }

  // Vérifie qu'un slug fourni par l'utilisateur n'est pas déjà pris.
  private async ensureSlugAvailable(slug: string): Promise<string> {
    const exists = await this.prisma.workspace.findUnique({ where: { slug } });
    if (exists) throw new ConflictException('Slug already taken');
    return slug;
  }

  // Dérive un slug valide depuis le nom et ajoute un suffixe -2, -3… en cas de collision.
  private async generateUniqueSlug(name: string): Promise<string> {
    const base = slugify(name) || 'workspace';
    let candidate = base.slice(0, 40);
    let suffix = 2;
    while (await this.prisma.workspace.findUnique({ where: { slug: candidate } })) {
      const tail = `-${suffix}`;
      candidate = `${base.slice(0, 40 - tail.length)}${tail}`;
      suffix += 1;
    }
    return candidate;
  }
}

// Convertit un texte libre en slug : minuscules, alphanumérique, tirets.
function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // strip diacritics (combining marks block)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}
