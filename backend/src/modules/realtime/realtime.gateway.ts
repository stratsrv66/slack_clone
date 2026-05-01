import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Logger, UseFilters } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PresenceStatus } from '@prisma/client';
import { Server, Socket } from 'socket.io';

import { AppConfig } from '../../config/configuration';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import {
  MESSAGE_EVENTS,
  MessageCreatedPayload,
  MessageDeletedPayload,
  MessageUpdatedPayload,
} from '../messages/events/message.events';
import { WS_EVENTS, channelRoom, userRoom } from './events';

interface AuthSocket extends Socket {
  user?: JwtPayload;
}

// Authoritative WebSocket gateway.
// Connection auth: clients pass JWT in handshake.auth.token (or Authorization header).
// On connection, the user is auto-joined to their workspace channels.
// All real-time fan-out goes through Socket.IO rooms backed by the Redis adapter.
@WebSocketGateway({ namespace: '/ws', cors: { origin: '*', credentials: true } })
@UseFilters()
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server!: Server;
  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService<AppConfig, true>,
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
  ) {}

  // ---------- Connection lifecycle ----------

  async handleConnection(client: AuthSocket): Promise<void> {
    try {
      const token = extractToken(client);
      if (!token) throw new Error('missing token');
      const payload = await this.jwt.verifyAsync<JwtPayload>(token, {
        secret: this.config.get('jwt.accessSecret', { infer: true }),
      });
      client.user = payload;

      // Personal room for direct notifications.
      await client.join(userRoom(payload.sub));

      // Auto-join all channels the user belongs to.
      const memberships = await this.prisma.channelMember.findMany({
        where: { userId: payload.sub },
        select: { channelId: true },
      });
      await Promise.all(memberships.map((m) => client.join(channelRoom(m.channelId))));

      await this.users.setPresence(payload.sub, PresenceStatus.ONLINE);
      this.server.emit(WS_EVENTS.USER_ONLINE, { userId: payload.sub });

      this.logger.log(`Client connected: ${payload.username} (${payload.sub})`);
    } catch (err) {
      this.logger.warn(`Rejecting socket ${client.id}: ${(err as Error).message}`);
      client.disconnect(true);
    }
  }

  async handleDisconnect(client: AuthSocket): Promise<void> {
    if (!client.user) return;
    await this.users.setPresence(client.user.sub, PresenceStatus.OFFLINE);
    this.server.emit(WS_EVENTS.USER_OFFLINE, { userId: client.user.sub });
    this.logger.log(`Client disconnected: ${client.user.username}`);
  }

  // ---------- Client -> server commands ----------

  @SubscribeMessage(WS_EVENTS.CHANNEL_JOIN)
  async onJoinChannel(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() body: { channelId: string },
  ) {
    if (!client.user || !body?.channelId) return { ok: false };
    // Verify membership before joining the room — protects PRIVATE/DIRECT channels.
    const member = await this.prisma.channelMember.findUnique({
      where: { channelId_userId: { channelId: body.channelId, userId: client.user.sub } },
    });
    if (!member) {
      const channel = await this.prisma.channel.findFirst({
        where: { id: body.channelId, deletedAt: null },
        select: { type: true },
      });
      if (!channel || channel.type !== 'PUBLIC') return { ok: false };
    }
    await client.join(channelRoom(body.channelId));
    return { ok: true };
  }

  @SubscribeMessage(WS_EVENTS.CHANNEL_LEAVE)
  async onLeaveChannel(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() body: { channelId: string },
  ) {
    if (!body?.channelId) return { ok: false };
    await client.leave(channelRoom(body.channelId));
    return { ok: true };
  }

  @SubscribeMessage(WS_EVENTS.TYPING_START_IN)
  onTypingStart(@ConnectedSocket() client: AuthSocket, @MessageBody() body: { channelId: string }) {
    if (!client.user || !body?.channelId) return;
    client.to(channelRoom(body.channelId)).emit(WS_EVENTS.TYPING_START, {
      channelId: body.channelId,
      userId: client.user.sub,
      username: client.user.username,
    });
  }

  @SubscribeMessage(WS_EVENTS.TYPING_STOP_IN)
  onTypingStop(@ConnectedSocket() client: AuthSocket, @MessageBody() body: { channelId: string }) {
    if (!client.user || !body?.channelId) return;
    client.to(channelRoom(body.channelId)).emit(WS_EVENTS.TYPING_STOP, {
      channelId: body.channelId,
      userId: client.user.sub,
    });
  }

  // ---------- Bridges from EventEmitter -> WebSocket rooms ----------

  @OnEvent(MESSAGE_EVENTS.CREATED)
  onMessageCreated(payload: MessageCreatedPayload): void {
    this.server.to(channelRoom(payload.message.channelId)).emit(WS_EVENTS.MESSAGE_RECEIVE, payload.message);
  }

  @OnEvent(MESSAGE_EVENTS.UPDATED)
  onMessageUpdated(payload: MessageUpdatedPayload): void {
    this.server.to(channelRoom(payload.message.channelId)).emit(WS_EVENTS.MESSAGE_UPDATED, payload.message);
  }

  @OnEvent(MESSAGE_EVENTS.DELETED)
  onMessageDeleted(payload: MessageDeletedPayload): void {
    this.server.to(channelRoom(payload.channelId)).emit(WS_EVENTS.MESSAGE_DELETED, {
      messageId: payload.messageId,
    });
  }

  // Push a notification straight to a recipient's user room.
  @OnEvent('notification.created')
  onNotification(payload: { recipientId: string; notification: unknown }): void {
    this.server.to(userRoom(payload.recipientId)).emit(WS_EVENTS.NOTIFICATION, payload.notification);
  }
}

// Extract JWT from handshake auth payload or Authorization header.
function extractToken(client: Socket): string | null {
  const auth = (client.handshake.auth ?? {}) as { token?: string };
  if (auth.token) return auth.token;
  const header = client.handshake.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice('Bearer '.length);
  return null;
}
