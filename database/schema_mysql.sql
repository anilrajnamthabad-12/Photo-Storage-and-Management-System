-- LuminaVault Database Schema (MySQL 8.0+)
-- Creates users, folders, photos, and password_reset_tokens tables

CREATE DATABASE IF NOT EXISTS luminavault
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE luminavault;

CREATE TABLE IF NOT EXISTS users (
  user_id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name           VARCHAR(120) NOT NULL,
  username            VARCHAR(60)  NOT NULL,
  password_hash       VARCHAR(255) NOT NULL,
  phone_number        VARCHAR(30)  DEFAULT '',
  email               VARCHAR(160) NOT NULL,
  address             TEXT,
  profile_picture     VARCHAR(255) DEFAULT NULL,
  storage_quota_bytes BIGINT UNSIGNED NOT NULL DEFAULT 5368709120,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS folders (
  folder_id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id          INT UNSIGNED NOT NULL,
  folder_name      VARCHAR(120) NOT NULL,
  last_accessed_at DATETIME DEFAULT NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_folder_user_name (user_id, folder_name),
  KEY idx_folders_user_created (user_id, created_at DESC),
  KEY idx_folders_user_accessed (user_id, last_accessed_at DESC),
  CONSTRAINT fk_folders_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS photos (
  photo_id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  folder_id         INT UNSIGNED NOT NULL,
  user_id           INT UNSIGNED NOT NULL,
  photo_name        VARCHAR(200) NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  photo_path        VARCHAR(500) NOT NULL,
  thumb_path        VARCHAR(500) DEFAULT NULL,
  mime_type         VARCHAR(50)  NOT NULL,
  width             INT UNSIGNED DEFAULT NULL,
  height            INT UNSIGNED DEFAULT NULL,
  file_size         BIGINT UNSIGNED NOT NULL,
  uploaded_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_photos_user_uploaded (user_id, uploaded_at DESC),
  KEY idx_photos_folder_uploaded (folder_id, uploaded_at DESC),
  KEY idx_photos_user_name (user_id, photo_name),
  CONSTRAINT fk_photos_folder
    FOREIGN KEY (folder_id) REFERENCES folders (folder_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_photos_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  token_id   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    INT UNSIGNED NOT NULL,
  token_hash VARCHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at    DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_reset_token_hash (token_hash),
  KEY idx_reset_user (user_id),
  CONSTRAINT fk_reset_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shared_links (
  share_id       INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_user_id  INT UNSIGNED NOT NULL,
  folder_id      INT UNSIGNED DEFAULT NULL,
  photo_id       INT UNSIGNED DEFAULT NULL,
  token_hash     VARCHAR(64)  NOT NULL,
  title          VARCHAR(200) NOT NULL DEFAULT '',
  password_hash  VARCHAR(255) DEFAULT NULL,
  allow_download TINYINT(1)   NOT NULL DEFAULT 1,
  expires_at     DATETIME     DEFAULT NULL,
  view_count     INT UNSIGNED NOT NULL DEFAULT 0,
  is_revoked     TINYINT(1)   NOT NULL DEFAULT 0,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_shared_token_hash (token_hash),
  KEY idx_shared_owner (owner_user_id),
  CONSTRAINT fk_shared_owner
    FOREIGN KEY (owner_user_id) REFERENCES users (user_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_shared_folder
    FOREIGN KEY (folder_id) REFERENCES folders (folder_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_shared_photo
    FOREIGN KEY (photo_id) REFERENCES photos (photo_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
