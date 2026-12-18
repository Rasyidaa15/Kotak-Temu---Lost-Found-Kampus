import { client } from './client.js';

export function register({ name, phone, password }) {
  return client.post('/auth/register', { name, phone, password }).then((r) => r.data);
}

export function login({ phone, identifier, email, password }) {
  return client
    .post('/auth/login', { identifier: identifier || phone || email, password })
    .then((r) => r.data);
}

export function changePassword({ current_password, new_password }) {
  return client.patch('/auth/password', { current_password, new_password }).then((r) => r.data);
}

export function updateProfile(data) {
  return client.patch('/auth/profile', data).then((r) => r.data);
}

export function getMe() {
  return client.get('/auth/me').then((r) => r.data.user);
}