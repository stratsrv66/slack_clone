"use client";

// Indique qui est en train d'écrire dans le canal courant.

import { useChatStore } from "@/store/chatStore";
import { useAuthStore } from "@/store/authStore";

interface TypingIndicatorProps {
  channelId: string;
}

// Référence stable pour les canaux sans typing : évite la boucle infinie
// que provoquerait un `?? {}` inline dans le sélecteur Zustand.
const EMPTY_TYPERS: Record<string, string> = {};

export function TypingIndicator({ channelId }: TypingIndicatorProps) {
  const me = useAuthStore((s) => s.user);
  const typers = useChatStore(
    (s) => s.typingByChannel[channelId] ?? EMPTY_TYPERS,
  );

  // Exclut l'utilisateur courant de l'indicateur.
  const usernames = Object.entries(typers)
    .filter(([userId]) => userId !== me?.id)
    .map(([, username]) => username);

  if (usernames.length === 0) {
    return <div className="h-5" />;
  }

  const text =
    usernames.length === 1
      ? `${usernames[0]} est en train d'écrire…`
      : `${usernames.slice(0, -1).join(", ")} et ${usernames[usernames.length - 1]} écrivent…`;

  return <div className="px-4 text-xs italic text-slack-muted">{text}</div>;
}
