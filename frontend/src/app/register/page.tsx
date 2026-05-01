"use client";

// Page d'inscription. Crée un compte puis ouvre directement la session.

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getMe, register } from "@/lib/services";
import { tokenStorage } from "@/lib/tokenStorage";
import { useAuthStore } from "@/store/authStore";

export default function RegisterPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);

  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Soumet le formulaire d'inscription et redirige vers les espaces de travail.
  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await register({ email, username, password });
      // Persiste les tokens d'abord pour que getMe() puisse être autorisé.
      tokenStorage.set(res.accessToken, res.refreshToken);
      // Le backend peut renvoyer l'utilisateur, sinon on le récupère via /users/me.
      const user = res.user ?? (await getMe());
      setSession(user, res.accessToken, res.refreshToken);
      router.push("/workspaces");
    } catch (err: any) {
      setError(
        err?.response?.data?.message || "Inscription impossible. Réessayez plus tard.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slack-aubergine p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-lg bg-white p-8 text-gray-900 shadow-xl"
      >
        <h1 className="mb-2 text-3xl font-bold">Créer un compte</h1>
        <p className="mb-6 text-gray-600">Rejoignez vos équipes en quelques secondes.</p>

        {error && (
          <div className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <label className="mb-4 block">
          <span className="mb-1 block text-sm font-medium">Nom d'utilisateur</span>
          <input
            type="text"
            required
            minLength={3}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full rounded border border-gray-300 px-3 py-2 focus:border-slack-purple focus:outline-none"
            placeholder="jean.dupont"
          />
        </label>

        <label className="mb-4 block">
          <span className="mb-1 block text-sm font-medium">Adresse e-mail</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded border border-gray-300 px-3 py-2 focus:border-slack-purple focus:outline-none"
            placeholder="vous@exemple.com"
          />
        </label>

        <label className="mb-6 block">
          <span className="mb-1 block text-sm font-medium">Mot de passe</span>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded border border-gray-300 px-3 py-2 focus:border-slack-purple focus:outline-none"
            placeholder="Au moins 8 caractères"
          />
        </label>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded bg-slack-purple py-2 font-semibold text-white transition hover:bg-slack-aubergine disabled:opacity-60"
        >
          {loading ? "Création…" : "Créer mon compte"}
        </button>

        <p className="mt-4 text-center text-sm text-gray-600">
          Déjà inscrit ?{" "}
          <Link href="/login" className="font-semibold text-slack-purple hover:underline">
            Se connecter
          </Link>
        </p>
      </form>
    </div>
  );
}
