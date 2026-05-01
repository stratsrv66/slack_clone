// Services : fonctions typées qui encapsulent les appels API.
// Chaque fonction documente ses paramètres et son retour.

import { api } from "./api";
import type {
  AuthResponse,
  Channel,
  ChannelType,
  Message,
  PaginatedMessages,
  User,
  Workspace,
} from "./types";

// ---------- Authentification ----------

/**
 * Inscription d'un nouvel utilisateur.
 * @param payload { email: string, username: string, password: string }
 * @returns AuthResponse (utilisateur + tokens)
 */
export async function register(payload: {
  email: string;
  username: string;
  password: string;
}): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>("/auth/register", payload);
  return data;
}

/**
 * Connexion d'un utilisateur existant.
 * @param payload { email: string, password: string }
 * @returns AuthResponse (utilisateur + tokens)
 */
export async function login(payload: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>("/auth/login", payload);
  return data;
}

/**
 * Déconnexion. Révoque le refresh token côté serveur.
 */
export async function logout(refreshToken: string): Promise<void> {
  await api.post("/auth/logout", { refreshToken });
}

// ---------- Utilisateurs ----------

/** Récupère le profil de l'utilisateur courant. */
export async function getMe(): Promise<User> {
  const { data } = await api.get<User>("/users/me");
  return data;
}

// ---------- Espaces de travail ----------

/** Liste des espaces de travail de l'utilisateur. */
export async function listWorkspaces(): Promise<Workspace[]> {
  const { data } = await api.get<Workspace[]>("/workspaces");
  return data;
}

/**
 * Crée un nouvel espace de travail.
 * @param payload { name: string, slug?: string }
 */
export async function createWorkspace(payload: {
  name: string;
  slug?: string;
}): Promise<Workspace> {
  const { data } = await api.post<Workspace>("/workspaces", payload);
  return data;
}

// ---------- Canaux ----------

/** Liste les canaux d'un espace de travail. */
export async function listChannels(workspaceId: string): Promise<Channel[]> {
  const { data } = await api.get<Channel[]>(`/workspaces/${workspaceId}/channels`);
  return data;
}

/**
 * Crée un canal dans un espace de travail.
 * @param payload { name: string, type: ChannelType, topic?: string }
 */
export async function createChannel(
  workspaceId: string,
  payload: { name: string; type: ChannelType; topic?: string },
): Promise<Channel> {
  const { data } = await api.post<Channel>(
    `/workspaces/${workspaceId}/channels`,
    payload,
  );
  return data;
}

/**
 * Invite un utilisateur dans un canal via son adresse e-mail.
 * Le backend résout l'utilisateur, l'ajoute au workspace si nécessaire,
 * puis l'ajoute au canal. Réservé aux admins du canal.
 *
 * @param workspaceId Identifiant de l'espace
 * @param channelId Identifiant du canal
 * @param email Adresse e-mail de la personne à inviter
 * @returns 404 si aucun utilisateur ne correspond à l'e-mail.
 */
export async function inviteUserToChannelByEmail(
  workspaceId: string,
  channelId: string,
  email: string,
): Promise<void> {
  await api.post(
    `/workspaces/${workspaceId}/channels/${channelId}/invite`,
    { email },
  );
}

// ---------- Messages ----------

/**
 * Liste paginée des messages d'un canal.
 * @param channelId Identifiant du canal
 * @param cursor Curseur de pagination (optionnel)
 */
export async function listMessages(
  channelId: string,
  cursor?: string,
): Promise<PaginatedMessages> {
  const { data } = await api.get<PaginatedMessages>(
    `/channels/${channelId}/messages`,
    { params: cursor ? { cursor } : {} },
  );
  return data;
}

/**
 * Envoie un message dans un canal.
 * @param payload { content: string, parentId?: string }
 */
export async function sendMessage(
  channelId: string,
  payload: { content: string; parentId?: string },
): Promise<Message> {
  const { data } = await api.post<Message>(
    `/channels/${channelId}/messages`,
    payload,
  );
  return data;
}

/** Marque les messages d'un canal comme lus. */
export async function markChannelRead(channelId: string): Promise<void> {
  await api.patch(`/notifications/channels/${channelId}/read`);
}
