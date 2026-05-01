"use client";

// Sidebar : nom du workspace, liste des canaux, bouton de création.

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createChannel, listChannels } from "@/lib/services";
import type { Channel, ChannelType, Workspace } from "@/lib/types";

interface SidebarProps {
  workspace: Workspace;
  currentChannelId: string | null;
  onSelectChannel: (channelId: string) => void;
}

export function Sidebar({ workspace, currentChannelId, onSelectChannel }: SidebarProps) {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<ChannelType>("PUBLIC");

  const { data: channels = [], isLoading } = useQuery({
    queryKey: ["channels", workspace.id],
    queryFn: () => listChannels(workspace.id),
  });

  const createMutation = useMutation({
    mutationFn: (payload: { name: string; type: ChannelType }) =>
      createChannel(workspace.id, payload),
    onSuccess: (channel: Channel) => {
      queryClient.invalidateQueries({ queryKey: ["channels", workspace.id] });
      setShowForm(false);
      setName("");
      onSelectChannel(channel.id);
    },
  });

  // Gère la création d'un canal via le formulaire.
  function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    createMutation.mutate({ name: name.trim(), type });
  }

  return (
    <aside className="flex h-screen w-64 flex-col bg-slack-sidebar text-slack-text">
      <div className="border-b border-white/10 p-4">
        <h2 className="truncate font-bold text-white">{workspace.name}</h2>
        <p className="text-xs text-slack-muted">/{workspace.slug}</p>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        <div className="mb-2 flex items-center justify-between px-2 text-xs uppercase tracking-wide text-slack-muted">
          <span>Canaux</span>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="rounded p-1 hover:bg-slack-hover"
            aria-label="Ajouter un canal"
            title="Ajouter un canal"
          >
            +
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleCreate} className="mb-3 space-y-2 rounded bg-slack-hover p-2">
            <input
              type="text"
              placeholder="nom-du-canal"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded bg-slack-sidebar px-2 py-1 text-sm focus:outline-none"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value as ChannelType)}
              className="w-full rounded bg-slack-sidebar px-2 py-1 text-sm focus:outline-none"
            >
              <option value="PUBLIC">Public</option>
              <option value="PRIVATE">Privé</option>
            </select>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="w-full rounded bg-slack-purple py-1 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-60"
            >
              {createMutation.isPending ? "Création…" : "Créer"}
            </button>
          </form>
        )}

        {isLoading ? (
          <p className="px-2 text-sm text-slack-muted">Chargement…</p>
        ) : channels.length === 0 ? (
          <p className="px-2 text-sm text-slack-muted">Aucun canal.</p>
        ) : (
          <ul>
            {channels.map((channel) => {
              const isActive = channel.id === currentChannelId;
              const prefix = channel.type === "PRIVATE" ? "🔒" : "#";
              return (
                <li key={channel.id}>
                  <button
                    onClick={() => onSelectChannel(channel.id)}
                    className={`w-full rounded px-2 py-1 text-left text-sm ${
                      isActive
                        ? "bg-slack-active text-white"
                        : "hover:bg-slack-hover"
                    }`}
                  >
                    <span className="mr-1 text-slack-muted">{prefix}</span>
                    {channel.name}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
