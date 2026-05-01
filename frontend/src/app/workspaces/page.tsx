"use client";

// Sélecteur d'espace de travail : liste les espaces de l'utilisateur,
// permet d'en créer un nouveau et redirige vers /workspaces/[id].

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createWorkspace, listWorkspaces, logout } from "@/lib/services";
import { tokenStorage } from "@/lib/tokenStorage";
import { useAuthStore } from "@/store/authStore";

export default function WorkspacesIndex() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const clearSession = useAuthStore((s) => s.clearSession);

  const [name, setName] = useState("");

  const { data: workspaces = [], isLoading } = useQuery({
    queryKey: ["workspaces"],
    queryFn: listWorkspaces,
  });

  const createMutation = useMutation({
    mutationFn: (workspaceName: string) => createWorkspace({ name: workspaceName }),
    onSuccess: (workspace) => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      setName("");
      router.push(`/workspaces/${workspace.id}`);
    },
  });

  // Gère la création d'un espace via le formulaire.
  function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    createMutation.mutate(name.trim());
  }

  // Déconnecte l'utilisateur côté serveur et nettoie le store local.
  async function handleLogout() {
    const refresh = tokenStorage.getRefresh();
    if (refresh) {
      try {
        await logout(refresh);
      } catch {
        // ignore : on nettoie quand même.
      }
    }
    clearSession();
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-slack-aubergine p-8 text-white">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Vos espaces de travail</h1>
            <p className="text-slack-muted">Connecté en tant que {user?.username}</p>
          </div>
          <button
            onClick={handleLogout}
            className="rounded border border-white/20 px-4 py-2 text-sm hover:bg-white/10"
          >
            Se déconnecter
          </button>
        </header>

        <section className="mb-8 rounded-lg bg-white/5 p-6">
          <h2 className="mb-4 text-lg font-semibold">Créer un espace de travail</h2>
          <form onSubmit={handleCreate} className="flex gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nom de l'espace"
              className="flex-1 rounded bg-white/10 px-3 py-2 text-white placeholder-slack-muted focus:outline-none"
            />
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded bg-slack-purple px-4 py-2 font-semibold hover:bg-purple-700 disabled:opacity-60"
            >
              {createMutation.isPending ? "Création…" : "Créer"}
            </button>
          </form>
        </section>

        <section>
          <h2 className="mb-4 text-lg font-semibold">Mes espaces</h2>
          {isLoading ? (
            <p className="text-slack-muted">Chargement…</p>
          ) : workspaces.length === 0 ? (
            <p className="text-slack-muted">
              Aucun espace pour le moment. Créez-en un ci-dessus.
            </p>
          ) : (
            <ul className="space-y-2">
              {workspaces.map((workspace) => (
                <li key={workspace.id}>
                  <button
                    onClick={() => router.push(`/workspaces/${workspace.id}`)}
                    className="w-full rounded-lg bg-white/5 p-4 text-left transition hover:bg-white/10"
                  >
                    <div className="font-semibold">{workspace.name}</div>
                    <div className="text-sm text-slack-muted">/{workspace.slug}</div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
