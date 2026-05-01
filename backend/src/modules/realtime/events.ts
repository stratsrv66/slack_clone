// WebSocket event names. Centralized so client and server stay in sync.
export const WS_EVENTS = {
  // server -> client
  MESSAGE_RECEIVE: 'message.receive',
  MESSAGE_UPDATED: 'message.updated',
  MESSAGE_DELETED: 'message.deleted',
  USER_ONLINE: 'user.online',
  USER_OFFLINE: 'user.offline',
  TYPING_START: 'typing.start',
  TYPING_STOP: 'typing.stop',
  NOTIFICATION: 'notification',

  // client -> server
  CHANNEL_JOIN: 'channel.join',
  CHANNEL_LEAVE: 'channel.leave',
  TYPING_START_IN: 'typing.start.in',
  TYPING_STOP_IN: 'typing.stop.in',
} as const;

// Helper to convert a channel id to a Socket.IO room name.
export const channelRoom = (channelId: string) => `channel:${channelId}`;
export const userRoom = (userId: string) => `user:${userId}`;
