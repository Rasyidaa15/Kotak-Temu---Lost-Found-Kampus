import { parseAiData } from './aiModule.js';

export function parseYoloData(value) {
  try {
    return parseAiData(value);
  } catch (err) {
    if (err.message.includes('ai_data')) {
      err.message = err.message.replace('ai_data', 'yolo_data');
    }
    if (err.message.includes('ai detection')) {
      err.message = err.message.replace('ai detection', 'yolo detection');
    }
    if (err.message.includes('ai box')) {
      err.message = err.message.replace('ai box', 'yolo box');
    }
    throw err;
  }
}
