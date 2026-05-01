// Store global d'authentification basé sur Zustand.
// Conserve l'utilisateur courant et synchronise les tokens dans localStorage.

import { create } from "zustand";
import { tokenStorage } from "@/lib/tokenStorage";
import type { User } from "@/lib/types";

interface AuthState {
  user: User | null;
  hydrated: boolean;
  setUser: (user: User | null) => void;
  setSession: (user: User, accessToken: string, refreshToken: string) => void;
  clearSession: () => void;
  setHydrated: (value: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  hydrated: false,
  setUser: (user) => set({ user }),
  setSession: (user, accessToken, refreshToken) => {
    tokenStorage.set(accessToken, refreshToken);
    set({ user });
  },
  clearSession: () => {
    tokenStorage.clear();
    set({ user: null });
  },
  setHydrated: (value) => set({ hydrated: value }),
}));
