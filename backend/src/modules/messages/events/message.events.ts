// Event-emitter contracts. Producers fire these on writes,
// consumers (Realtime gateway, Notifications) react asynchronously.
//
// Keeping events as constants + DTOs avoids stringly-typed events.

import { Message } from '@prisma/client';

export const MESSAGE_EVENTS = {
  CREATED: 'message.created',
  UPDATED: 'message.updated',
  DELETED: 'message.deleted',
} as const;

export type MessageEvent =
  (typeof MESSAGE_EVENTS)[keyof typeof MESSAGE_EVENTS];

// Auteur enrichi joint au message lors de la création/MAJ pour que les clients
// WebSocket puissent afficher qui a posté sans requête supplémentaire.
export interface MessageAuthor {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
}

export type MessageWithAuthor = Message & { author: MessageAuthor };

export interface MessageCreatedPayload {
  message: MessageWithAuthor;
  mentionUserIds: string[];
}

export interface MessageUpdatedPayload {
  message: MessageWithAuthor;
}

export interface MessageDeletedPayload {
  messageId: string;
  channelId: string;
}
