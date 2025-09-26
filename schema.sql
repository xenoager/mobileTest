CREATE TABLE IF NOT EXISTS runs (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  platform VARCHAR(20),
  app_version VARCHAR(100),
  device VARCHAR(100),
  started_at DATETIME,
  ended_at DATETIME,
  status VARCHAR(20),
  screens_visited INT DEFAULT 0,
  actions INT DEFAULT 0,
  crashes INT DEFAULT 0,
  coverage_score INT DEFAULT 0,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS steps (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  run_id BIGINT,
  ts DATETIME,
  screen_hash CHAR(32),
  action_type VARCHAR(50),
  element_selector VARCHAR(255),
  element_text VARCHAR(255),
  duration_ms INT,
  result VARCHAR(50),
  screenshot_path VARCHAR(512),
  error TEXT,
  INDEX (run_id)
);

CREATE TABLE IF NOT EXISTS screens (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  hash CHAR(32) UNIQUE,
  title VARCHAR(255),
  xml_snapshot MEDIUMTEXT,
  screenshot_path VARCHAR(512)
);

CREATE TABLE IF NOT EXISTS issues (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  run_id BIGINT,
  severity VARCHAR(20),
  title VARCHAR(255),
  description TEXT,
  logcat_snippet MEDIUMTEXT,
  screenshot_path VARCHAR(512),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX (run_id)
);
