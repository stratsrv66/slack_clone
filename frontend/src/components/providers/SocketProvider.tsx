"use client";

// Fournisseur Socket.io : maintient la connexion WS et dispatche les événements
// vers le store global. Ré-utilisable dans toute l'application via useSocket().

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { io, type Socket } from "socket.io-client";
import { tokenStorage } from "@/lib/tokenStorage";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import type { Message } from "@/lib/types";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "http://localhost:3000/ws";

interface SocketContextValue {
  socket: Socket | null;
  connected: boolean;
}

const SocketContext = createContext<SocketContextValue>({
  socket: null,
  connected: false,
});

// Hook : accède au socket courant depuis n'importe quel composant.
export function useSocket() {
  return useContext(SocketContext);
}

export function SocketProvider({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    // Pas de connexion sans utilisateur authentifié.
    if (!user) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setConnected(false);
      return;
    }

    const token = tokenStorage.getAccess();
    if (!token) return;

    const socket = io(WS_URL, {
      auth: { token },
      transports: ["websocket"],
    });

    socketRef.current = socket;

    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));

    // Routage des événements serveur -> store global.
    socket.on("message.receive", (msg: Message) => {
      useChatStore.getState().addMessage(msg);
    });
    socket.on("message.updated", (msg: Message) => {
      useChatStore.getState().updateMessage(msg);
    });
    socket.on("message.deleted", ({ messageId, channelId }: { messageId: string; channelId: string }) => {
      useChatStore.getState().removeMessage(channelId, messageId);
    });
    socket.on(
      "typing.start",
      ({ channelId, userId, username }: { channelId: string; userId: string; username: string }) => {
        useChatStore.getState().setTyping(channelId, userId, username);
      },
    );
    socket.on("typing.stop", ({ channelId, userId }: { channelId: string; userId: string }) => {
      useChatStore.getState().clearTyping(channelId, userId);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [user]);

  return (
    <SocketContext.Provider value={{ socket: socketRef.current, connected }}>
      {children}
    </SocketContext.Provider>
  );
}
