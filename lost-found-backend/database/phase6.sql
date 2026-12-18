USE lost_found;

-- Add ai_data column to items table if not exists
ALTER TABLE items ADD COLUMN IF NOT EXISTS ai_data JSON NULL AFTER status;

-- Expand ai_logs kind enum to support ai_module and ai_vision
ALTER TABLE ai_logs MODIFY COLUMN kind ENUM('yolo','chat','feedback','ai_module','ai_vision') NOT NULL;
