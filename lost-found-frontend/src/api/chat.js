import { client } from './client.js';

// Hits POST /api/chat. Backend accepts an optional `history` array (last few
// turns) so it can hold context across a conversation. Returns { reply, mode }
// where mode is "mock" (local fallback, no real AI provider configured) or
// "gemini" (a real provider answered). A 503 means CHAT_ENABLED is off.
export function sendChatMessage(message, history = []) {
  return client.post('/chat', { message, history }).then((r) => r.data);
}
