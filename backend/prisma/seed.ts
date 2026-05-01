import { PrismaClient, WorkspaceRole, ChannelType } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

// Seed a workspace, two users, and a #general channel for local development.
async function main() {
  const passwordHash = await bcrypt.hash('Password123!', 10);

  const owner = await prisma.user.upsert({
    where: { email: 'owner@slack.local' },
    update: {},
    create: {
      email: 'owner@slack.local',
      username: 'owner',
      displayName: 'Workspace Owner',
      passwordHash,
      emailVerified: true,
    },
  });

  const member = await prisma.user.upsert({
    where: { email: 'member@slack.local' },
    update: {},
    create: {
      email: 'member@slack.local',
      username: 'member',
      displayName: 'Member',
      passwordHash,
      emailVerified: true,
    },
  });

  const workspace = await prisma.workspace.upsert({
    where: { slug: 'demo' },
    update: {},
    create: {
      name: 'Demo Workspace',
      slug: 'demo',
      ownerId: owner.id,
    },
  });

  await prisma.membership.upsert({
    where: { userId_workspaceId: { userId: owner.id, workspaceId: workspace.id } },
    update: {},
    create: { userId: owner.id, workspaceId: workspace.id, role: WorkspaceRole.OWNER },
  });

  await prisma.membership.upsert({
    where: { userId_workspaceId: { userId: member.id, workspaceId: workspace.id } },
    update: {},
    create: { userId: member.id, workspaceId: workspace.id, role: WorkspaceRole.MEMBER },
  });

  const general = await prisma.channel.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: 'general' } },
    update: {},
    create: {
      workspaceId: workspace.id,
      name: 'general',
      topic: 'Company-wide announcements',
      type: ChannelType.PUBLIC,
      createdById: owner.id,
    },
  });

  for (const u of [owner, member]) {
    await prisma.channelMember.upsert({
      where: { channelId_userId: { channelId: general.id, userId: u.id } },
      update: {},
      create: { channelId: general.id, userId: u.id, isAdmin: u.id === owner.id },
    });
  }

  console.log('Seed complete:', { owner: owner.email, member: member.email, workspace: workspace.slug });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
