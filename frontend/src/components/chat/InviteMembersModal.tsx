"use client";

// Modal d'invitation : on saisit l'adresse e-mail de la personne à ajouter au canal.
// Le backend résout l'utilisateur, l'ajoute au workspace si besoin, puis au canal.
// Réservé aux admins du canal côté backend.

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { inviteUserToChannelByEmail } from "@/lib/services";

interface InviteMembersModalProps {
  workspaceId: string;
  channelId: string;
  channelName: string;
  onClose: () => void;
}

export function InviteMembersModal({
  workspaceId,
  channelId,
  channelName,
  onClose,
}: InviteMembersModalProps) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const inviteMutation = useMutation({
    mutationFn: (mail: string) =>
      inviteUserToChannelByEmail(workspaceId, channelId, mail),
    onSuccess: (_data, mail) => {
      setSuccess(`${mail} a été ajouté(e) au canal.`);
      setEmail("");
      // Rafraîchit les canaux pour que la sidebar du membre ajouté reflète l'accès.
      queryClient.invalidateQueries({ queryKey: ["channels", workspaceId] });
    },
    onError: (err: any) => {
      const status = err?.response?.status;
      const backendMessage = err?.response?.data?.message;
      if (status === 404) {
        setError(
          backendMessage || "Aucun utilisateur avec cette adresse e-mail.",
        );
      } else if (status === 403) {
        setError("Seuls les admins du canal peuvent inviter.");
      } else {
        setError(backendMessage || "Impossible d'inviter cette personne.");
      }
    },
  });

  // Soumission du formulaire : valide rapidement l'e-mail puis déclenche la requête.
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const trimmed = email.trim();
    if (!trimmed) {
      setError("Saisissez une adresse e-mail.");
      return;
    }
    inviteMutation.mutate(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg bg-white p-6 text-gray-900 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-xl font-bold">Inviter dans le canal</h2>
            <p className="text-sm text-gray-600">#{channelName}</p>
          </div>
          <button
            onClick={onClose}
            className="text-2xl leading-none text-gray-500 hover:text-gray-700"
            aria-label="Fermer"
          >
            ×
          </button>
        </header>

        <form onSubmit={handleSubmit} className="space-y-3">
          <label className="block text-sm font-medium text-gray-700">
            Adresse e-mail
            <input
              type="email"
              required
              autoFocus
              placeholder="prenom.nom@exemple.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-slack-purple focus:outline-none"
            />
          </label>

          {error && (
            <div className="rounded border border-red-200 bg-red-50 p-2 text-sm text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div className="rounded border border-green-200 bg-green-50 p-2 text-sm text-green-700">
              {success}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
            >
              Fermer
            </button>
            <button
              type="submit"
              disabled={inviteMutation.isPending}
              className="rounded bg-slack-purple px-4 py-2 text-sm font-semibold text-white hover:bg-purple-700 disabled:bg-gray-300 disabled:text-gray-500"
            >
              {inviteMutation.isPending ? "Ajout…" : "Ajouter"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
