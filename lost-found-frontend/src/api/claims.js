import { client } from './client.js';

// payload: { item_id, secret_description, evidenceFile }
export function createClaim(payload) {
  const form = new FormData();
  form.append('item_id', payload.item_id);
  form.append('secret_description', payload.secret_description);
  if (payload.evidenceFile) form.append('evidence', payload.evidenceFile);
  return client
    .post('/claims', form, { headers: { 'Content-Type': 'multipart/form-data' } })
    .then((r) => r.data);
}

export function myClaims() {
  return client.get('/claims/mine').then((r) => r.data);
}

export function pendingClaims() {
  return client.get('/claims/pending').then((r) => r.data);
}

export function reviewClaim(id, { status, admin_note }) {
  return client.patch(`/claims/${id}/review`, { status, admin_note }).then((r) => r.data);
}

// Batalkan klaim sendiri selama masih 'pending'.
export function cancelClaim(id) {
  return client.delete(`/claims/${id}`).then((r) => r.data);
}
