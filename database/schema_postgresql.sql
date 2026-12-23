-- LuminaVault Database Schema (PostgreSQL 14+)

CREATE TABLE IF NOT EXISTS users (
  user_id             SERIAL PRIMARY KEY,
  full_name           VARCHAR(120) NOT NULL,
  username            VARCHAR(60)  NOT NULL UNIQUE,
  password_hash       VARCHAR(255) NOT NULL,
  phone_number        VARCHAR(30)  DEFAULT '',
  email               VARCHAR(160) NOT NULL UNIQUE,
  address             TEXT         DEFAULT '',
  profile_picture     VARCHAR(255) DEFAULT NULL,
  storage_quota_bytes BIGINT       NOT NULL DEFAULT 5368709120,
  created_at          TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS folders (
  folder_id        SERIAL PRIMARY KEY,
  user_id          INTEGER      NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  folder_name      VARCHAR(120) NOT NULL,
  last_accessed_at TIMESTAMPTZ  DEFAULT NULL,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_folder_user_name UNIQUE (user_id, folder_name)
);

CREATE INDEX IF NOT EXISTS idx_folders_user_created  ON folders (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_folders_user_accessed ON folders (user_id, last_accessed_at DESC);

CREATE TABLE IF NOT EXISTS photos (
  photo_id          SERIAL PRIMARY KEY,
  folder_id         INTEGER      NOT NULL REFERENCES folders(folder_id) ON DELETE CASCADE,
  user_id           INTEGER      NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  photo_name        VARCHAR(200) NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  photo_path        VARCHAR(500) NOT NULL,
  thumb_path        VARCHAR(500) DEFAULT NULL,
  mime_type         VARCHAR(50)  NOT NULL,
  width             INTEGER      DEFAULT NULL,
  height            INTEGER      DEFAULT NULL,
  file_size         BIGINT       NOT NULL,
  uploaded_at       TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_photos_user_uploaded   ON photos (user_id, uploaded_at DESC);
CREATE INDEX IF NOT EXISTS idx_photos_folder_uploaded ON photos (folder_id, uploaded_at DESC);
CREATE INDEX IF NOT EXISTS idx_photos_user_name       ON photos (user_id, photo_name);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  token_id   SERIAL PRIMARY KEY,
  user_id    INTEGER     NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at    TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reset_user ON password_reset_tokens (user_id);

CREATE TABLE IF NOT EXISTS shared_links (
  share_id       SERIAL PRIMARY KEY,
  owner_user_id  INTEGER      NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  folder_id      INTEGER      DEFAULT NULL REFERENCES folders(folder_id) ON DELETE CASCADE,
  photo_id       INTEGER      DEFAULT NULL REFERENCES photos(photo_id) ON DELETE CASCADE,
  token_hash     VARCHAR(64)  NOT NULL UNIQUE,
  title          VARCHAR(200) NOT NULL DEFAULT '',
  password_hash  VARCHAR(255) DEFAULT NULL,
  allow_download INTEGER      NOT NULL DEFAULT 1,
  expires_at     TIMESTAMPTZ  DEFAULT NULL,
  view_count     INTEGER      NOT NULL DEFAULT 0,
  is_revoked     INTEGER      NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_shared_owner ON shared_links (owner_user_id);
