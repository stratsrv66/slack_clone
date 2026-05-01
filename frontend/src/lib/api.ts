// Client HTTP central : Axios avec injection automatique du Bearer token
// et rafraîchissement silencieux sur 401.

import axios, { AxiosError, AxiosRequestConfig } from "axios";
import { tokenStorage } from "./tokenStorage";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api/v1";

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

// Intercepteur de requête : injecte le Bearer token sur toutes les routes protégées.
api.interceptors.request.use((config) => {
  const token = tokenStorage.getAccess();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Intercepteur de réponse : déballe l'enveloppe { success, data, timestamp } du backend
// pour que les services manipulent directement la charge utile.
api.interceptors.response.use((response) => {
  const body = response.data;
  if (
    body &&
    typeof body === "object" &&
    "success" in body &&
    "data" in body
  ) {
    response.data = body.data;
  }
  return response;
});

// File d'attente des requêtes pendant un refresh en cours.
let isRefreshing = false;
let pendingRequests: Array<(token: string | null) => void> = [];

// Notifie toutes les requêtes en attente avec le nouveau token (ou null si échec).
function flushPending(token: string | null) {
  pendingRequests.forEach((cb) => cb(token));
  pendingRequests = [];
}

// Intercepteur de réponse : sur 401, tente un refresh une seule fois puis rejoue la requête.
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes("/auth/")
    ) {
      originalRequest._retry = true;

      // Si un refresh est déjà en cours, on attend qu'il se termine.
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingRequests.push((token) => {
            if (!token) {
              reject(error);
              return;
            }
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
            }
            resolve(api(originalRequest));
          });
        });
      }

      isRefreshing = true;
      const refresh = tokenStorage.getRefresh();
      if (!refresh) {
        isRefreshing = false;
        flushPending(null);
        tokenStorage.clear();
        return Promise.reject(error);
      }

      try {
        const { data: body } = await axios.post(`${API_URL}/auth/refresh`, {
          refreshToken: refresh,
        });
        // Le backend enveloppe les réponses dans { success, data, timestamp } :
        // on déballe ici puisque cet appel utilise axios brut, pas l'instance `api`.
        const tokens = body && typeof body === "object" && "data" in body ? body.data : body;
        tokenStorage.set(tokens.accessToken, tokens.refreshToken);
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${tokens.accessToken}`;
        }
        flushPending(tokens.accessToken);
        return api(originalRequest);
      } catch (refreshError) {
        flushPending(null);
        tokenStorage.clear();
        if (typeof window !== "undefined") {
          window.location.href = "/login";
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);
