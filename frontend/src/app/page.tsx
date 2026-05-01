"use client";

// Page d'entrée : redirige vers /workspaces si connecté, sinon vers /login.

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";

export default function HomePage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const hydrated = useAuthStore((s) => s.hydrated);

  useEffect(() => {
    if (!hydrated) return;
    router.replace(user ? "/workspaces" : "/login");
  }, [hydrated, user, router]);

  return (
    <div className="flex h-screen items-center justify-center text-slack-muted">
      Chargement…
    </div>
  );
}
