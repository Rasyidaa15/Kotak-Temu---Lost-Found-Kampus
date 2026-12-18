import { client } from './client.js';

export function submitFeedback({ rating, comment, item_id }) {
  return client.post('/feedback', { rating, comment, item_id }).then((r) => r.data);
}

export function listFeedbackAdmin() {
  return client.get('/admin/feedback').then((r) => r.data);
}
