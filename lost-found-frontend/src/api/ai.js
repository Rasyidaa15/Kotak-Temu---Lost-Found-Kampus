import { client } from './client.js';

// Hits POST /api/ai/analyze-image. Without AI_MODULE_API_KEY/URL configured
// on the backend, this still responds successfully but with a "simulated"
// stub detection — handled gracefully in the UI, not treated as an error.
export function analyzeImage(photoFile) {
  const form = new FormData();
  form.append('photo', photoFile);
  return client
    .post('/ai/analyze-image', form, { headers: { 'Content-Type': 'multipart/form-data' } })
    .then((r) => r.data);
}
