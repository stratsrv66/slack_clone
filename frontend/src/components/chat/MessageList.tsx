"use client";

// Affiche la liste des messages d'un canal avec auto-scroll vers le bas.

import { useEffect, useRef } from "react";
import type { Message } from "@/lib/types";

interface MessageListProps {
  messages: Message[];
  loading: boolean;
}

export function MessageList({ messages, loading }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Scroll automatique vers le bas à chaque nouveau message.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center text-slack-muted">
        Chargement des messages…
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center text-slack-muted">
        Aucun message pour le moment. Soyez le premier à écrire !
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-3 overflow-y-auto p-4">
      {messages.map((msg) => (
        <div key={msg.id} className="flex gap-3">
          <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded bg-slack-purple text-sm font-bold text-white">
            {(msg.author?.username ?? "?").slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2">
              <span className="font-semibold text-white">
                {msg.author?.username ?? "Utilisateur"}
              </span>
              <span className="text-xs text-slack-muted">
                {new Date(msg.createdAt).toLocaleTimeString("fr-FR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              {msg.editedAt && (
                <span className="text-xs italic text-slack-muted">(modifié)</span>
              )}
            </div>
            <p className="whitespace-pre-wrap break-words text-slack-text">
              {msg.content}
            </p>
          </div>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
