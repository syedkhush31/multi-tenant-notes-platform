-- Upgrade an EXISTING database (created from the earlier schema.sql) without
-- losing data. New installs don't need this: schema.sql already has these changes.
-- Run once:  mysql -u root -p notes_platform < sql/migrations/002_platform_admin.sql

ALTER TABLE organisations
  ADD COLUMN status ENUM('active', 'suspended') NOT NULL DEFAULT 'active' AFTER plan;

ALTER TABLE users
  ADD COLUMN is_platform_admin BOOLEAN NOT NULL DEFAULT FALSE AFTER role;

CREATE TABLE IF NOT EXISTS audit_log (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  admin_user_id   INT NOT NULL,
  action          VARCHAR(50) NOT NULL,
  organisation_id INT NULL,
  details         VARCHAR(255) NOT NULL DEFAULT '',
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (admin_user_id)   REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (organisation_id) REFERENCES organisations(id) ON DELETE SET NULL,
  INDEX idx_audit_created (created_at)
);
