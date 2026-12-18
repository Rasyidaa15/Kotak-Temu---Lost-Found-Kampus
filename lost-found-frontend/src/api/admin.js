import { client } from './client.js';

export function listUsers() {
  return client.get('/admin/users').then((r) => r.data);
}

export function updateUser(id, patch) {
  return client.patch(`/admin/users/${id}`, patch).then((r) => r.data);
}

// payload: { name, email, password, role }
export function createUser(payload) {
  return client.post('/admin/users', payload).then((r) => r.data);
}

export function deleteUser(id) {
  return client.delete(`/admin/users/${id}`).then((r) => r.data);
}

export function getStats() {
  return client.get('/admin/stats').then((r) => r.data);
}

// All items regardless of status — unlike the public GET /items, which is
// filtered to found/pending_claim only.
export function listAllItems() {
  return client.get('/admin/items').then((r) => r.data);
}

export function listAiLogs() {
  return client.get('/admin/ai-logs').then((r) => r.data);
}

export function listAuditLogs() {
  return client.get('/admin/audit-logs').then((r) => r.data);
}

// payload: { claim_id, receiver_name, receiver_contact, handed_at, notes, evidenceFile }
// Marks a claimed item as returned and records who picked it up.
export function createHandoff(payload) {
  const form = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (key === 'evidenceFile') {
      if (value) form.append('evidence', value);
    } else if (value !== undefined && value !== null && value !== '') {
      form.append(key, value);
    }
  });
  return client
    .post('/admin/handoffs', form, { headers: { 'Content-Type': 'multipart/form-data' } })
    .then((r) => r.data);
}

export function getFeedback() {
  return client.get('/admin/feedback').then((r) => r.data);
}

export function listModerationQueue() {
  return client.get('/admin/moderation').then((r) => r.data);
}

// action: 'approve' | 'reject' | 'suspend_user'
export function moderateItem(id, action) {
  return client.patch(`/admin/moderation/${id}`, { action }).then((r) => r.data);
}

export function listAllLostReports() {
  return client.get('/lost-reports/all').then((r) => r.data);
}

