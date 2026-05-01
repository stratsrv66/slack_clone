"use client";

// Zone de saisie : envoie le message via REST et émet les événements typing
// via WebSocket. Le message reçu sera distribué par le serveur en temps réel.

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { sendMessage } from "@/lib/services";
import { useSocket } from "@/components/providers/SocketProvider";

interface MessageInputProps {
  channelId: string;
  channelName: string;
}

export function MessageInput({ channelId, channelName }: MessageInputProps) {
  const { socket } = useSocket();
  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  // Nettoie le timer si le canal change ou au démontage.
  useEffect(() => {
    return () => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
      if (isTypingRef.current && socket) {
        socket.emit("typing.stop.in", { channelId });
        isTypingRef.current = false;
      }
    };
  }, [channelId, socket]);

  // Émet typing.start, puis typing.stop après 3s d'inactivité.
  function notifyTyping() {
    if (!socket) return;
    if (!isTypingRef.current) {
      socket.emit("typing.start.in", { channelId });
      isTypingRef.current = true;
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      socket.emit("typing.stop.in", { channelId });
      isTypingRef.current = false;
    }, 3000);
  }

  // Envoie le message au backend. Le store sera mis à jour via WebSocket.
  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      await sendMessage(channelId, { content: trimmed });
      setContent("");
      if (socket && isTypingRef.current) {
        socket.emit("typing.stop.in", { channelId });
        isTypingRef.current = false;
      }
    } catch {
      // Erreur silencieuse : on garde le contenu pour permettre une nouvelle tentative.
    } finally {
      setSending(false);
    }
  }

  // Submit en Enter (Shift+Enter = saut de ligne).
  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as unknown as FormEvent);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="border-t border-white/10 p-3">
      <textarea
        value={content}
        onChange={(e) => {
          setContent(e.target.value);
          notifyTyping();
        }}
        onKeyDown={handleKeyDown}
        rows={2}
        placeholder={`Envoyer un message à #${channelName}`}
        className="w-full resize-none rounded border border-white/10 bg-slack-hover px-3 py-2 text-slack-text placeholder-slack-muted focus:border-slack-purple focus:outline-none"
      />
      <div className="mt-2 flex justify-end">
        <button
          type="submit"
          disabled={!content.trim() || sending}
          className="rounded bg-slack-purple px-4 py-1.5 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
        >
          {sending ? "Envoi…" : "Envoyer"}
        </button>
      </div>
    </form>
  );
}
