// Stockage des tokens JWT côté navigateur (localStorage).
// Centralisé pour éviter les fuites de clés magiques dans le code.

const ACCESS_KEY = "sc_access_token";
const REFRESH_KEY = "sc_refresh_token";

export const tokenStorage = {
  // Récupère l'access token, ou null s'il n'existe pas / côté serveur.
  getAccess(): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(ACCESS_KEY);
  },
  // Récupère le refresh token, ou null s'il n'existe pas / côté serveur.
  getRefresh(): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(REFRESH_KEY);
  },
  // Persiste les deux tokens après un login ou un refresh.
  set(access: string, refresh: string) {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(ACCESS_KEY, access);
    window.localStorage.setItem(REFRESH_KEY, refresh);
  },
  // Supprime les tokens au logout.
  clear() {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(ACCESS_KEY);
    window.localStorage.removeItem(REFRESH_KEY);
  },
};
