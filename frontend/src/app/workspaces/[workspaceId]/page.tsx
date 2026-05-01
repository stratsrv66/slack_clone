"use client";

// Page d'un espace de travail : sidebar + zone de chat.
// Le canal courant est sélectionné via l'URL (?channel=ID) ou le premier disponible.

import { useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { listChannels, listWorkspaces } from "@/lib/services";
import { useChatStore } from "@/store/chatStore";
import { Sidebar } from "@/components/chat/Sidebar";
import { ChatArea } from "@/components/chat/ChatArea";

export default function WorkspacePage() {
  const params = useParams<{ workspaceId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const workspaceId = params.workspaceId;
  const channelIdFromUrl = searchParams.get("channel");

  const setWorkspace = useChatStore((s) => s.setWorkspace);
  const setChannel = useChatStore((s) => s.setChannel);
  const currentChannelId = useChatStore((s) => s.currentChannelId);

  // Synchronise l'ID de workspace avec le store.
  useEffect(() => {
    setWorkspace(workspaceId);
  }, [workspaceId, setWorkspace]);

  const { data: workspaces } = useQuery({
    queryKey: ["workspaces"],
    queryFn: listWorkspaces,
  });

  const { data: channels = [] } = useQuery({
    queryKey: ["channels", workspaceId],
    queryFn: () => listChannels(workspaceId),
    enabled: !!workspaceId,
  });

  const workspace = workspaces?.find((w) => w.id === workspaceId);

  // Sélectionne le canal courant : URL > premier canal disponible.
  useEffect(() => {
    if (channelIdFromUrl && channels.some((c) => c.id === channelIdFromUrl)) {
      setChannel(channelIdFromUrl);
    } else if (channels.length > 0 && !currentChannelId) {
      setChannel(channels[0].id);
    }
  }, [channelIdFromUrl, channels, currentChannelId, setChannel]);

  // Met à jour l'URL quand l'utilisateur sélectionne un canal.
  function handleSelectChannel(channelId: string) {
    setChannel(channelId);
    router.replace(`/workspaces/${workspaceId}?channel=${channelId}`);
  }

  if (!workspace) {
    return (
      <div className="flex h-screen items-center justify-center text-slack-muted">
        Chargement de l'espace…
      </div>
    );
  }

  const currentChannel = channels.find((c) => c.id === currentChannelId);

  return (
    <div className="flex h-screen">
      <Sidebar
        workspace={workspace}
        currentChannelId={currentChannelId}
        onSelectChannel={handleSelectChannel}
      />
      {currentChannel ? (
        <ChatArea channel={currentChannel} />
      ) : (
        <main className="flex flex-1 items-center justify-center text-slack-muted">
          Sélectionnez un canal ou créez-en un.
        </main>
      )}
    </div>
  );
}
