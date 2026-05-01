"use client";

// Page de connexion. Formulaire simple email + mot de passe.

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getMe, login } from "@/lib/services";
import { tokenStorage } from "@/lib/tokenStorage";
import { useAuthStore } from "@/store/authStore";

export default function LoginPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Soumet le formulaire de connexion et redirige vers la liste des espaces.
  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await login({ email, password });
      // Persiste les tokens d'abord pour que getMe() puisse être autorisé.
      tokenStorage.set(res.accessToken, res.refreshToken);
      // Le backend peut renvoyer l'utilisateur, sinon on le récupère via /users/me.
      const user = res.user ?? (await getMe());
      setSession(user, res.accessToken, res.refreshToken);
      router.push("/workspaces");
    } catch (err: any) {
      setError(
        err?.response?.data?.message || "Échec de la connexion. Vérifiez vos identifiants.",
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
        <h1 className="mb-2 text-3xl font-bold">Connexion</h1>
        <p className="mb-6 text-gray-600">Accédez à votre espace de travail.</p>

        {error && (
          <div className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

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
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded border border-gray-300 px-3 py-2 focus:border-slack-purple focus:outline-none"
            placeholder="••••••••"
          />
        </label>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded bg-slack-purple py-2 font-semibold text-white transition hover:bg-slack-aubergine disabled:opacity-60"
        >
          {loading ? "Connexion…" : "Se connecter"}
        </button>

        <p className="mt-4 text-center text-sm text-gray-600">
          Pas encore de compte ?{" "}
          <Link href="/register" className="font-semibold text-slack-purple hover:underline">
            Créer un compte
          </Link>
        </p>
      </form>
    </div>
  );
}
