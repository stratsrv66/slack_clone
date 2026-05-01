// Store du chat : sélection courante (workspace, canal) et état temps-réel.

import { create } from "zustand";
import type { Message } from "@/lib/types";

interface ChatState {
  currentWorkspaceId: string | null;
  currentChannelId: string | null;
  // Messages indexés par canal pour permettre des sélections rapides.
  messagesByChannel: Record<string, Message[]>;
  // Utilisateurs en train de saisir, par canal.
  typingByChannel: Record<string, Record<string, string>>; // channelId -> userId -> username
  setWorkspace: (workspaceId: string | null) => void;
  setChannel: (channelId: string | null) => void;
  setMessages: (channelId: string, messages: Message[]) => void;
  addMessage: (message: Message) => void;
  updateMessage: (message: Message) => void;
  removeMessage: (channelId: string, messageId: string) => void;
  setTyping: (channelId: string, userId: string, username: string) => void;
  clearTyping: (channelId: string, userId: string) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  currentWorkspaceId: null,
  currentChannelId: null,
  messagesByChannel: {},
  typingByChannel: {},
  setWorkspace: (workspaceId) =>
    set({ currentWorkspaceId: workspaceId, currentChannelId: null }),
  setChannel: (channelId) => set({ currentChannelId: channelId }),
  setMessages: (channelId, messages) =>
    set((state) => ({
      messagesByChannel: { ...state.messagesByChannel, [channelId]: messages },
    })),
  addMessage: (message) =>
    set((state) => {
      const existing = state.messagesByChannel[message.channelId] ?? [];
      // Évite les doublons si le message a déjà été ajouté optimistiquement.
      if (existing.some((m) => m.id === message.id)) return {};
      return {
        messagesByChannel: {
          ...state.messagesByChannel,
          [message.channelId]: [...existing, message],
        },
      };
    }),
  updateMessage: (message) =>
    set((state) => {
      const existing = state.messagesByChannel[message.channelId] ?? [];
      return {
        messagesByChannel: {
          ...state.messagesByChannel,
          [message.channelId]: existing.map((m) =>
            m.id === message.id ? message : m,
          ),
        },
      };
    }),
  removeMessage: (channelId, messageId) =>
    set((state) => {
      const existing = state.messagesByChannel[channelId] ?? [];
      return {
        messagesByChannel: {
          ...state.messagesByChannel,
          [channelId]: existing.filter((m) => m.id !== messageId),
        },
      };
    }),
  setTyping: (channelId, userId, username) =>
    set((state) => ({
      typingByChannel: {
        ...state.typingByChannel,
        [channelId]: { ...(state.typingByChannel[channelId] ?? {}), [userId]: username },
      },
    })),
  clearTyping: (channelId, userId) =>
    set((state) => {
      const channel = { ...(state.typingByChannel[channelId] ?? {}) };
      delete channel[userId];
      return {
        typingByChannel: { ...state.typingByChannel, [channelId]: channel },
      };
    }),
}));
