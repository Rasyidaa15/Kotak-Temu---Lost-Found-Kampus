import test from 'node:test';
import assert from 'node:assert/strict';
import { matchScore } from '../src/services/matching.js';
import { parseYoloData } from '../src/utils/yolo.js';

test('matching score reaches threshold for strong match', () => {
  assert.ok(matchScore({category_id:1,color:'Black',found_location:'Library floor',found_at:'2026-09-10',name:'Phone',public_description:'black phone'}, {category_id:1,color:'black',lost_location:'Library floor',lost_at:'2026-09-09',name:'Phone',description:'black phone'}) >= 60);
});
test('invalid yolo confidence rejected', () => assert.throws(() => parseYoloData(JSON.stringify({detections:[{label:'phone',confidence:2}]})), /Invalid yolo detection/));
test('yolo data normalized', () => assert.deepEqual(parseYoloData(JSON.stringify({detections:[{label:' Phone ',confidence:0.98765}]})), {detections:[{label:'phone',confidence:0.9877}]}));
test('chat route requires authentication', async () => {
  const source = await (await import('node:fs/promises')).readFile(new URL('../src/routes/chat.js', import.meta.url), 'utf8');
  assert.ok(source.includes("router.post('/',auth,limit"));
});
