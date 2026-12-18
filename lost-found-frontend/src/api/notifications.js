import { client } from './client.js';

export function listNotifications(params) {
  return client.get('/notifications', { params }).then((r) => r.data);
}

export function markNotificationRead(id) {
  return client.patch(`/notifications/${id}/read`);
}

export function markAllNotificationsRead() {
  return client.patch('/notifications/read-all');
}

export function getUnreadNotificationsCount() {
  return client.get('/notifications/unread-count').then((r) => r.data.unread);
}
