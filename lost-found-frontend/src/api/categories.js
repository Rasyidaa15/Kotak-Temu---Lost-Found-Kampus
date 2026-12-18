import { client } from './client.js';

export function listCategories() {
  return client.get('/categories').then((r) => r.data);
}

export function createCategory(name) {
  return client.post('/categories', { name }).then((r) => r.data);
}

export function renameCategory(id, name) {
  return client.patch(`/categories/${id}`, { name }).then((r) => r.data);
}

export function deleteCategory(id) {
  return client.delete(`/categories/${id}`).then((r) => r.data);
}
