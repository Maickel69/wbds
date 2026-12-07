-- ============================================================================
-- Wbds — Base de Datos Oficial (MySQL 8 / InnoDB / utf8mb4)
-- Plataforma Anónima Peruana con Identidad Ají Panca & Escudo Anti-Doxxing
-- Compatible con MySQL Workbench 8.x y ejecución directa por CLI
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `wbds`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE `wbds`;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------------------------------------------------------
-- 1. EPHEMERAL_SESSIONS (Módulo 02: El Vestidor / Módulo 08: Botón de Pánico)
-- Privacidad Zero-PII: NO almacena IP, correo, teléfono ni huella de navegador.
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `moderation_logs`;
DROP TABLE IF EXISTS `admin_users`;
DROP TABLE IF EXISTS `doxx_rules`;
DROP TABLE IF EXISTS `tribunal_votes`;
DROP TABLE IF EXISTS `reports`;
DROP TABLE IF EXISTS `bookmarks`;
DROP TABLE IF EXISTS `panca_reactions`;
DROP TABLE IF EXISTS `belief_votes`;
DROP TABLE IF EXISTS `replies`;
DROP TABLE IF EXISTS `threads`;
DROP TABLE IF EXISTS `channels`;
DROP TABLE IF EXISTS `ephemeral_sessions`;

CREATE TABLE `ephemeral_sessions` (
  `id` CHAR(36) NOT NULL,
  `token_hash` VARCHAR(128) NOT NULL,
  `alias` VARCHAR(80) NOT NULL,
  `avatar_emoji` VARCHAR(16) NOT NULL,
  `pin_hash` VARCHAR(128) NULL,
  `status` ENUM('ACTIVE', 'BURNED', 'EXPIRED') NOT NULL DEFAULT 'ACTIVE',
  `expires_at` DATETIME NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ephemeral_sessions_token_hash` (`token_hash`),
  KEY `idx_ephemeral_sessions_status_expires` (`status`, `expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. CHANNELS (Catálogo de canales temáticos)
-- ----------------------------------------------------------------------------
CREATE TABLE `channels` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(40) NOT NULL,
  `name` VARCHAR(80) NOT NULL,
  `description` VARCHAR(255) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_channels_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. THREADS (Módulo 03: Muro / Módulo 04: Publicador / Módulo 06 & 07)
-- ----------------------------------------------------------------------------
CREATE TABLE `threads` (
  `id` CHAR(36) NOT NULL,
  `session_id` CHAR(36) NOT NULL,
  `channel_id` INT NOT NULL,
  `content` TEXT NOT NULL,
  `sanitized_content` TEXT NOT NULL,
  `panca_level` TINYINT NOT NULL DEFAULT 2,
  `status` ENUM('ACTIVE', 'QUARANTINE', 'REMOVED') NOT NULL DEFAULT 'ACTIVE',
  `panca_count` INT NOT NULL DEFAULT 0,
  `belief_yes_count` INT NOT NULL DEFAULT 0,
  `belief_no_count` INT NOT NULL DEFAULT 0,
  `reply_count` INT NOT NULL DEFAULT 0,
  `report_count` INT NOT NULL DEFAULT 0,
  `scoville_score` DOUBLE NOT NULL DEFAULT 0,
  `media_url` VARCHAR(512) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_threads_status_channel_created` (`status`, `channel_id`, `created_at`),
  KEY `idx_threads_status_scoville` (`status`, `scoville_score`),
  KEY `idx_threads_session` (`session_id`),
  FULLTEXT KEY `ft_threads_search` (`content`, `sanitized_content`),
  CONSTRAINT `fk_threads_session`
    FOREIGN KEY (`session_id`) REFERENCES `ephemeral_sessions` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_threads_channel`
    FOREIGN KEY (`channel_id`) REFERENCES `channels` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_threads_panca_level` CHECK (`panca_level` BETWEEN 1 AND 3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. REPLIES (Módulo 05: Árbol de respuestas anidadas)
-- ----------------------------------------------------------------------------
CREATE TABLE `replies` (
  `id` CHAR(36) NOT NULL,
  `thread_id` CHAR(36) NOT NULL,
  `parent_reply_id` CHAR(36) NULL,
  `session_id` CHAR(36) NOT NULL,
  `content` TEXT NOT NULL,
  `depth` TINYINT NOT NULL DEFAULT 0,
  `status` ENUM('ACTIVE', 'REMOVED') NOT NULL DEFAULT 'ACTIVE',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_replies_thread_created` (`thread_id`, `created_at`),
  KEY `idx_replies_parent` (`parent_reply_id`),
  KEY `idx_replies_session` (`session_id`),
  CONSTRAINT `fk_replies_thread`
    FOREIGN KEY (`thread_id`) REFERENCES `threads` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_replies_parent`
    FOREIGN KEY (`parent_reply_id`) REFERENCES `replies` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_replies_session`
    FOREIGN KEY (`session_id`) REFERENCES `ephemeral_sessions` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. BELIEF_VOTES (Encuesta "¿Te lo crees?": voto único por sesión)
-- ----------------------------------------------------------------------------
CREATE TABLE `belief_votes` (
  `id` CHAR(36) NOT NULL,
  `thread_id` CHAR(36) NOT NULL,
  `session_id` CHAR(36) NOT NULL,
  `is_real` TINYINT(1) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_belief_votes_thread_session` (`thread_id`, `session_id`),
  KEY `idx_belief_votes_session` (`session_id`),
  CONSTRAINT `fk_belief_votes_thread`
    FOREIGN KEY (`thread_id`) REFERENCES `threads` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_belief_votes_session`
    FOREIGN KEY (`session_id`) REFERENCES `ephemeral_sessions` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. PANCA_REACTIONS (Reacción Ají Panca única por sesión)
-- ----------------------------------------------------------------------------
CREATE TABLE `panca_reactions` (
  `id` CHAR(36) NOT NULL,
  `thread_id` CHAR(36) NOT NULL,
  `session_id` CHAR(36) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_panca_reactions_thread_session` (`thread_id`, `session_id`),
  KEY `idx_panca_reactions_session` (`session_id`),
  CONSTRAINT `fk_panca_reactions_thread`
    FOREIGN KEY (`thread_id`) REFERENCES `threads` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_panca_reactions_session`
    FOREIGN KEY (`session_id`) REFERENCES `ephemeral_sessions` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. BOOKMARKS (Módulo 08: Mi Baúl — hilos guardados)
-- ----------------------------------------------------------------------------
CREATE TABLE `bookmarks` (
  `id` CHAR(36) NOT NULL,
  `thread_id` CHAR(36) NOT NULL,
  `session_id` CHAR(36) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_bookmarks_thread_session` (`thread_id`, `session_id`),
  KEY `idx_bookmarks_session` (`session_id`),
  CONSTRAINT `fk_bookmarks_thread`
    FOREIGN KEY (`thread_id`) REFERENCES `threads` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_bookmarks_session`
    FOREIGN KEY (`session_id`) REFERENCES `ephemeral_sessions` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. REPORTS (Módulo 09: Denuncias ciudadanas -> 3 reportes = QUARANTINE)
-- ----------------------------------------------------------------------------
CREATE TABLE `reports` (
  `id` CHAR(36) NOT NULL,
  `thread_id` CHAR(36) NOT NULL,
  `session_id` CHAR(36) NOT NULL,
  `reason` ENUM('DOXXING', 'HARASSMENT', 'SPAM') NOT NULL,
  `note` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_reports_thread_session` (`thread_id`, `session_id`),
  KEY `idx_reports_session` (`session_id`),
  CONSTRAINT `fk_reports_thread`
    FOREIGN KEY (`thread_id`) REFERENCES `threads` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_reports_session`
    FOREIGN KEY (`session_id`) REFERENCES `ephemeral_sessions` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. TRIBUNAL_VOTES (Módulo 09: Votación del jurado comunitario)
-- ----------------------------------------------------------------------------
CREATE TABLE `tribunal_votes` (
  `id` CHAR(36) NOT NULL,
  `thread_id` CHAR(36) NOT NULL,
  `session_id` CHAR(36) NOT NULL,
  `decision` ENUM('DELETE', 'CENSOR_KEEP') NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_tribunal_votes_thread_session` (`thread_id`, `session_id`),
  KEY `idx_tribunal_votes_session` (`session_id`),
  CONSTRAINT `fk_tribunal_votes_thread`
    FOREIGN KEY (`thread_id`) REFERENCES `threads` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_tribunal_votes_session`
    FOREIGN KEY (`session_id`) REFERENCES `ephemeral_sessions` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 10. DOXX_RULES (Módulo 04 & 10: Reglas Regex Anti-Doxxing dinámicas)
-- ----------------------------------------------------------------------------
CREATE TABLE `doxx_rules` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `pattern` VARCHAR(255) NOT NULL,
  `action` ENUM('BLOCK', 'REDACT', 'QUARANTINE') NOT NULL DEFAULT 'REDACT',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `hits_count` INT NOT NULL DEFAULT 0,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_doxx_rules_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 11. ADMIN_USERS (Módulo 10: Moderadores del Backoffice)
-- ----------------------------------------------------------------------------
CREATE TABLE `admin_users` (
  `id` CHAR(36) NOT NULL,
  `username` VARCHAR(60) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('SUPER_ADMIN', 'MODERATOR') NOT NULL DEFAULT 'MODERATOR',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_admin_users_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 12. MODERATION_LOGS (Módulo 10: Auditoría inmutable de moderación)
-- ----------------------------------------------------------------------------
CREATE TABLE `moderation_logs` (
  `id` CHAR(36) NOT NULL,
  `thread_id` CHAR(36) NULL,
  `admin_id` CHAR(36) NULL,
  `action` VARCHAR(80) NOT NULL,
  `metadata` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_moderation_logs_thread` (`thread_id`),
  KEY `idx_moderation_logs_admin` (`admin_id`),
  KEY `idx_moderation_logs_created` (`created_at`),
  CONSTRAINT `fk_moderation_logs_thread`
    FOREIGN KEY (`thread_id`) REFERENCES `threads` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_moderation_logs_admin`
    FOREIGN KEY (`admin_id`) REFERENCES `admin_users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
