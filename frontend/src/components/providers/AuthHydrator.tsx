"use client";

// Charge l'utilisateur courant au démarrage si un access token est présent.
// Permet de garder la session après rafraîchissement de la page.

import { useEffect, type ReactNode } from "react";
import { getMe } from "@/lib/services";
import { tokenStorage } from "@/lib/tokenStorage";
import { useAuthStore } from "@/store/authStore";

export function AuthHydrator({ children }: { children: ReactNode }) {
  const setUser = useAuthStore((s) => s.setUser);
  const setHydrated = useAuthStore((s) => s.setHydrated);

  useEffect(() => {
    const token = tokenStorage.getAccess();
    if (!token) {
      setHydrated(true);
      return;
    }
    getMe()
      .then((user) => setUser(user))
      .catch(() => {
        tokenStorage.clear();
      })
      .finally(() => setHydrated(true));
  }, [setUser, setHydrated]);

  return <>{children}</>;
}
