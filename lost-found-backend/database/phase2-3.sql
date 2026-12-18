USE lost_found;

CREATE TABLE IF NOT EXISTS lost_reports (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  category_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(160) NOT NULL,
  color VARCHAR(80) NOT NULL,
  lost_location VARCHAR(255) NOT NULL,
  lost_at DATETIME NOT NULL,
  description TEXT NOT NULL,
  image_path VARCHAR(500),
  status ENUM('open','matched','closed') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_id) REFERENCES users(id),
  FOREIGN KEY (category_id) REFERENCES categories(id),
  INDEX idx_lost_reports_search (status, category_id, color, lost_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS item_matches (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  item_id BIGINT UNSIGNED NOT NULL,
  lost_report_id BIGINT UNSIGNED NOT NULL,
  score DECIMAL(5,2) NOT NULL,
  status ENUM('notified','dismissed','confirmed') NOT NULL DEFAULT 'notified',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (item_id) REFERENCES items(id),
  FOREIGN KEY (lost_report_id) REFERENCES lost_reports(id),
  UNIQUE KEY one_item_report_match (item_id, lost_report_id),
  INDEX idx_item_matches_report (lost_report_id, score),
  INDEX idx_item_matches_item (item_id, score)
) ENGINE=InnoDB;
