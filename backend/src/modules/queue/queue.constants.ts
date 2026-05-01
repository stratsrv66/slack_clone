// BullMQ queue and event names — centralized so producers/consumers stay in sync.

export const QUEUE_NOTIFICATIONS = 'notifications';

export const NOTIFICATION_JOB = {
  PROCESS_MENTIONS: 'process-mentions',
  DELIVER_PUSH: 'deliver-push',
} as const;

export type NotificationJobName =
  (typeof NOTIFICATION_JOB)[keyof typeof NOTIFICATION_JOB];
