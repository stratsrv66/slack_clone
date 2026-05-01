// Types principaux du domaine, alignés sur le schéma Prisma du backend.

export type PresenceStatus = "ONLINE" | "AWAY" | "OFFLINE";
export type ChannelType = "PUBLIC" | "PRIVATE" | "DIRECT";

export interface User {
  id: string;
  username: string;
  email: string;
  avatarUrl?: string | null;
  presence?: PresenceStatus;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  iconUrl?: string | null;
  ownerId: string;
}

export type WorkspaceRole = "OWNER" | "ADMIN" | "MEMBER" | "GUEST";

export interface Channel {
  id: string;
  workspaceId: string;
  name: string;
  type: ChannelType;
  topic?: string | null;
}

export interface Reaction {
  emoji: string;
  userId: string;
}

export interface Mention {
  userId: string;
}

export interface Message {
  id: string;
  channelId: string;
  authorId: string;
  author?: User;
  content: string;
  parentId?: string | null;
  editedAt?: string | null;
  createdAt: string;
  reactions?: Reaction[];
  mentions?: Mention[];
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse extends AuthTokens {
  // Optionnel : si le backend ne le renvoie pas, le frontend appelle /users/me en repli.
  user?: User;
}

// Format de pagination par curseur renvoyé par le backend (cf. CursorPage<T>).
// `items` : page courante, `nextCursor` : à passer pour la page suivante, `hasMore` : drapeau.
export interface PaginatedMessages {
  items: Message[];
  nextCursor?: string | null;
  hasMore: boolean;
}
