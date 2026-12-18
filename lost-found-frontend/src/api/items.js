import { client } from './client.js';

// filters: { category_id, color, location, from, to }
export function listItems(filters = {}) {
  const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
  return client.get('/items', { params }).then((r) => r.data);
}

export function getItem(id) {
  return client.get(`/items/${id}`).then((r) => r.data);
}

export function myReports() {
  return client.get('/items/mine/reports').then((r) => r.data);
}

// payload: { name, category_id, color, found_location, found_at, public_description, secret_features, photoFile, ai_data }
export function createItem(payload) {
  const form = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (key === 'photoFile') {
      if (value) form.append('photo', value);
    } else if (key === 'ai_data') {
      if (value) form.append('ai_data', JSON.stringify(value));
    } else if (value !== undefined && value !== null) {
      form.append(key, value);
    }
  });
  return client
    .post('/items', form, { headers: { 'Content-Type': 'multipart/form-data' } })
    .then((r) => r.data);
}

export function updateItemStatus(id, status) {
  return client.patch(`/items/${id}/status`, { status }).then((r) => r.data);
}

// payload: subset dari { name, category_id, color, found_location, found_at, public_description, secret_features }
// Backend cuma izinkan ini selama status barang masih 'found'.
export function updateItem(id, payload) {
  return client.patch(`/items/${id}`, payload).then((r) => r.data);
}

export function deleteItem(id) {
  return client.delete(`/items/${id}`).then((r) => r.data);
}
