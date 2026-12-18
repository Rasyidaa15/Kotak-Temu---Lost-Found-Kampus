import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function signUser(user) {
  return jwt.sign(
    { id: user.id, role: user.role, phone: user.phone || null, email: user.email || null },
    env.jwtSecret,
    { expiresIn: '7d' }
  );
}

export function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    phone: user.phone || null,
    email: user.email || null,
    role: user.role,
  };
}
