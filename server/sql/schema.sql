-- Database schema for the multi-tenant notes platform.
-- Run with:  mysql -u root -p < sql/schema.sql
-- Tenant = organisation. Every user and every note carries a tenant_id.

CREATE DATABASE IF NOT EXISTS notes_platform;
USE notes_platform;

-- One row per tenant (organisation).
CREATE TABLE IF NOT EXISTS organisations (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  plan       ENUM('free', 'pro') NOT NULL DEFAULT 'free',
  -- 'suspended' organisations get 403 on every request (set by a platform admin).
  status     ENUM('active', 'suspended') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Each user belongs to exactly one organisation, so email is globally unique.
CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id     INT NOT NULL,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('admin', 'member') NOT NULL DEFAULT 'member',
  -- Platform (super) admin flag. NO API can set this: only seed.sql or
  -- scripts/makePlatformAdmin.js. Signup and the Team page never touch it.
  is_platform_admin BOOLEAN NOT NULL DEFAULT FALSE,
  -- TRUE for users created by an admin with a temporary password: they must set
  -- their own password before they can use anything else.
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES organisations(id) ON DELETE CASCADE,
  INDEX idx_users_tenant (tenant_id)
);

-- Notes always carry tenant_id; every query filters on it.
CREATE TABLE IF NOT EXISTS notes (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id  INT NOT NULL,
  created_by INT NOT NULL,
  title      VARCHAR(200) NOT NULL,
  content    TEXT NOT NULL,
  is_pinned  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id)  REFERENCES organisations(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notes_tenant (tenant_id, is_pinned, updated_at)
);

-- Every action taken by a platform admin is recorded here.
-- organisation_id becomes NULL if the organisation is ever deleted, so the
-- organisation name is also copied into `details` to keep history readable.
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

-- Password reset tokens. We store only the SHA-256 HASH of the token that is
-- emailed, so a database leak can't be used to reset anyone's password.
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
