-- Upgrade an EXISTING database for password reset + forced password change.
-- New installs don't need this: schema.sql already contains it.
-- Run once:  mysql -u root -p notes_platform < sql/migrations/003_password_reset.sql

ALTER TABLE users
  ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT FALSE AFTER is_platform_admin;

CREATE TABLE IF NOT EXISTS password_resets (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at    DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE INDEX idx_reset_token (token_hash),
  INDEX idx_reset_user (user_id)
);
