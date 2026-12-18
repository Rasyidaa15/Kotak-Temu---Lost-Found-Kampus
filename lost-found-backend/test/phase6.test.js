import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAiData, analyzeImageWithAi } from '../src/utils/aiModule.js';

test('invalid ai confidence rejected', () => {
  assert.throws(() => parseAiData(JSON.stringify({detections:[{label:'phone',confidence:2}]})), /Invalid ai detection/);
});

test('ai data normalized correctly', () => {
  assert.deepEqual(
    parseAiData(JSON.stringify({detections:[{label:' Wallet ',confidence:0.95432}], tags:['Leather', ' Black ']})),
    {detections:[{label:'wallet',confidence:0.9543}], tags:['leather', 'black']}
  );
});

test('ai module returns simulated result when API key is unconfigured', async () => {
  const result = await analyzeImageWithAi('/uploads/test.jpg', {});
  assert.equal(result.status, 'simulated');
  assert.ok(Array.isArray(result.detections));
});

test('server mounts /api/ai route', async () => {
  const source = await (await import('node:fs/promises')).readFile(new URL('../src/server.js', import.meta.url), 'utf8');
  assert.ok(source.includes("app.use('/api/ai',aiRoutes)"));
});
