"use client";

// Zone centrale : header du canal + messages + indicateur de saisie + input.
// Elle synchronise les messages via REST puis écoute les événements WebSocket.

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { listMessages, markChannelRead } from "@/lib/services";
import { useChatStore } from "@/store/chatStore";
import { useSocket } from "@/components/providers/SocketProvider";
import type { Channel, Message } from "@/lib/types";
import { MessageList } from "./MessageList";
import { MessageInput } from "./MessageInput";
import { TypingIndicator } from "./TypingIndicator";
import { InviteMembersModal } from "./InviteMembersModal";

interface ChatAreaProps {
  channel: Channel;
}

// Référence stable pour les canaux vides : évite que le sélecteur Zustand renvoie
// un nouveau tableau à chaque appel, ce qui causerait une boucle infinie de rendus.
const EMPTY_MESSAGES: Message[] = [];

export function ChatArea({ channel }: ChatAreaProps) {
  const { socket } = useSocket();
  const messages = useChatStore(
    (s) => s.messagesByChannel[channel.id] ?? EMPTY_MESSAGES,
  );
  const setMessages = useChatStore((s) => s.setMessages);
  const [inviteOpen, setInviteOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["messages", channel.id],
    queryFn: () => listMessages(channel.id),
  });

  // Initialise le store de messages avec la page récupérée.
  useEffect(() => {
    if (data?.items) {
      // Le backend renvoie les messages du plus récent au plus ancien :
      // on inverse pour afficher du plus ancien en haut au plus récent en bas.
      const ordered = [...data.items].sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      );
      setMessages(channel.id, ordered);
    }
  }, [data, channel.id, setMessages]);

  // Rejoint la room WebSocket du canal et marque comme lu.
  useEffect(() => {
    if (!socket) return;
    socket.emit("channel.join", { channelId: channel.id });
    markChannelRead(channel.id).catch(() => {
      // ignore : pas bloquant pour l'utilisateur.
    });
    return () => {
      socket.emit("channel.leave", { channelId: channel.id });
    };
  }, [socket, channel.id]);

  return (
    <main className="flex h-screen flex-1 flex-col bg-[#1a1d21]">
      <header className="flex items-start justify-between border-b border-white/10 px-4 py-3">
        <div>
          <h1 className="text-lg font-bold text-white">
            <span className="mr-1 text-slack-muted">
              {channel.type === "PRIVATE" ? "🔒" : "#"}
            </span>
            {channel.name}
          </h1>
          {channel.topic && (
            <p className="text-sm text-slack-muted">{channel.topic}</p>
          )}
        </div>
        {/* Pas de bouton d'invitation pour les messages directs (pas de notion de membres modifiables). */}
        {channel.type !== "DIRECT" && (
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="rounded border border-white/20 px-3 py-1 text-xs font-semibold text-white hover:bg-white/10"
          >
            + Inviter
          </button>
        )}
      </header>

      <MessageList messages={messages} loading={isLoading} />
      <TypingIndicator channelId={channel.id} />
      <MessageInput channelId={channel.id} channelName={channel.name} />

      {inviteOpen && (
        <InviteMembersModal
          workspaceId={channel.workspaceId}
          channelId={channel.id}
          channelName={channel.name}
          onClose={() => setInviteOpen(false)}
        />
      )}
    </main>
  );
}
