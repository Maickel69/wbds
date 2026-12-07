-- ============================================================================
-- Wbds — Datos Iniciales (Seed MySQL 8)
-- Ejecutar después de schema.sql
-- ============================================================================

USE `wbds`;
SET NAMES utf8mb4;

-- 1. Canales oficiales
INSERT INTO `channels` (`slug`, `name`, `description`) VALUES
  ('huevadas', 'Huevadas', 'Pensamientos random, cosas de la combi y debates absurdos del día'),
  ('chamba', 'Chamba', 'Oficinas, gerentes, prácticas, RRHH y secretos de agencia'),
  ('u', 'La U', 'Campus, profes, sustentaciones y vida universitaria'),
  ('farandula', 'Farándula', 'Influencers, eventos, noches de Barranco y Cieneguilla'),
  ('amor', 'Amores', 'Exs que vuelven a escribir, vistos y dramas sentimentales')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `description` = VALUES(`description`);

-- 2. Reglas Regex Anti-Doxxing Perú (Módulo 04 & Módulo 10)
INSERT INTO `doxx_rules` (`name`, `pattern`, `action`, `is_active`, `hits_count`) VALUES
  ('DNI Peruano (8 dígitos)', '\\b\\d{8}\\b', 'BLOCK', 1, 47),
  ('Celular Perú (9 dígitos)', '\\b9\\d{8}\\b', 'BLOCK', 1, 63),
  ('Correo Electrónico', '[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}', 'REDACT', 1, 19),
  ('Placa Vehicular Perú', '\\b[A-Z0-9]{3}-\\d{3}\\b', 'QUARANTINE', 1, 8),
  ('Mención directa (@usuario)', '@[a-zA-Z0-9._-]{3,}', 'REDACT', 1, 14)
ON DUPLICATE KEY UPDATE `pattern` = VALUES(`pattern`), `action` = VALUES(`action`);

-- 3. Administrador inicial (Usuario: admin / Clave: AdminWbds2026!)
INSERT INTO `admin_users` (`id`, `username`, `password_hash`, `role`) VALUES
  ('11111111-1111-4111-8111-111111111111', 'admin', '$2b$10$QkxrFQ2QgltovrEB4VZWAOBnshSKYB9Mlb7s6wpLkikZprIwVYrz.', 'SUPER_ADMIN')
ON DUPLICATE KEY UPDATE `password_hash` = VALUES(`password_hash`);

-- 4. Sesiones efímeras de ejemplo (Zero-IP / Zero-PII)
INSERT INTO `ephemeral_sessions` (`id`, `token_hash`, `alias`, `avatar_emoji`, `status`, `expires_at`) VALUES
  ('22222222-2222-4222-8222-222222222201', 'seed_hash_vecino_3b', 'Vecino del 3B', '🕶️', 'ACTIVE', DATE_ADD(NOW(), INTERVAL 30 DAY)),
  ('22222222-2222-4222-8222-222222222202', 'seed_hash_contabilidad', 'La de contabilidad', '🧾', 'ACTIVE', DATE_ADD(NOW(), INTERVAL 30 DAY)),
  ('22222222-2222-4222-8222-222222222203', 'seed_hash_emoliente', 'Señora del emoliente', '🍵', 'ACTIVE', DATE_ADD(NOW(), INTERVAL 30 DAY)),
  ('22222222-2222-4222-8222-222222222204', 'seed_hash_delegado', 'Delegado del salón', '📚', 'ACTIVE', DATE_ADD(NOW(), INTERVAL 30 DAY))
ON DUPLICATE KEY UPDATE `alias` = VALUES(`alias`);

-- 5. Hilos iniciales (incluye 1 caso en QUARANTINE para probar Módulo 09 y Módulo 10)
INSERT INTO `threads` (
  `id`, `session_id`, `channel_id`, `content`, `sanitized_content`,
  `panca_level`, `status`, `panca_count`, `belief_yes_count`, `belief_no_count`,
  `reply_count`, `report_count`, `scoville_score`, `created_at`
) VALUES
  (
    '33333333-3333-4333-8333-333333333301',
    '22222222-2222-4222-8222-222222222202',
    (SELECT id FROM channels WHERE slug = 'chamba'),
    'En la agencia botaron hoy a dos gerentes. Usaban la plata de la pauta de Meta para pagarse viajes a Máncora con practicantes. Y adivinen quién cuadró las facturas...',
    'En la agencia botaron hoy a dos gerentes. Usaban la plata de la pauta de Meta para pagarse viajes a Máncora con practicantes. Y adivinen quién cuadró las facturas...',
    3, 'ACTIVE', 189, 142, 31, 2, 0, 96.4, DATE_SUB(NOW(), INTERVAL 15 MINUTE)
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    '22222222-2222-4222-8222-222222222201',
    (SELECT id FROM channels WHERE slug = 'huevadas'),
    'Huevada del día: si el pan con chicharrón lleva camote frito y sarsa criolla, ¿técnicamente cuenta como ensalada tibia? Piénsalo.',
    'Huevada del día: si el pan con chicharrón lleva camote frito y sarsa criolla, ¿técnicamente cuenta como ensalada tibia? Piénsalo.',
    1, 'ACTIVE', 121, 74, 58, 1, 0, 68.2, DATE_SUB(NOW(), INTERVAL 35 MINUTE)
  ),
  (
    '33333333-3333-4333-8333-333333333303',
    '22222222-2222-4222-8222-222222222204',
    (SELECT id FROM channels WHERE slug = 'u'),
    '¿Nadie va a hablar de la bronca de ayer en el pabellón B? Dos profes casi se agarran por los horarios de sustentación. Seguridad tuvo que entrar.',
    '¿Nadie va a hablar de la bronca de ayer en el pabellón B? Dos profes casi se agarran por los horarios de sustentación. Seguridad tuvo que entrar.',
    2, 'ACTIVE', 95, 61, 22, 1, 0, 52.8, DATE_SUB(NOW(), INTERVAL 1 HOUR)
  ),
  (
    '33333333-3333-4333-8333-333333333304',
    '22222222-2222-4222-8222-222222222203',
    (SELECT id FROM channels WHERE slug = 'amor'),
    'Le mandó un «hola, ¿cómo estás?» a las 2:47 am después de 8 meses desaparecido. Ella lo dejó en visto con captura al grupo. Así se hace.',
    'Le mandó un «hola, ¿cómo estás?» a las 2:47 am después de 8 meses desaparecido. Ella lo dejó en visto con captura al grupo. Así se hace.',
    2, 'ACTIVE', 64, 40, 9, 0, 0, 31.5, DATE_SUB(NOW(), INTERVAL 3 HOUR)
  ),
  (
    '33333333-3333-4333-8333-333333333305',
    '22222222-2222-4222-8222-222222222201',
    (SELECT id FROM channels WHERE slug = 'chamba'),
    'El que chocó la reja del estacionamiento fue el del auto placa ABC-123 que siempre se estaciona en doble fila.',
    'El que chocó la reja del estacionamiento fue el del auto placa [PLACA VEHICULAR PERÚ CENSURADO] que siempre se estaciona en doble fila.',
    3, 'QUARANTINE', 12, 8, 2, 0, 3, 10.0, DATE_SUB(NOW(), INTERVAL 20 MINUTE)
  )
ON DUPLICATE KEY UPDATE `sanitized_content` = VALUES(`sanitized_content`);

-- 6. Respuestas anidadas de muestra
INSERT INTO `replies` (`id`, `thread_id`, `parent_reply_id`, `session_id`, `content`, `depth`, `status`) VALUES
  ('44444444-4444-4444-8444-444444444401', '33333333-3333-4333-8333-333333333301', NULL, '22222222-2222-4222-8222-222222222201', 'Suelta las iniciales de la agencia, no seas así 👀', 0, 'ACTIVE'),
  ('44444444-4444-4444-8444-444444444402', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444401', '22222222-2222-4222-8222-222222222202', 'Solo diré que queda por Miraflores y venden café de especialidad abajo.', 1, 'ACTIVE'),
  ('44444444-4444-4444-8444-444444444403', '33333333-3333-4333-8333-333333333302', NULL, '22222222-2222-4222-8222-222222222203', 'Con esa lógica el picarón es fruta de estación. No me hagas esto.', 0, 'ACTIVE'),
  ('44444444-4444-4444-8444-444444444404', '33333333-3333-4333-8333-333333333303', NULL, '22222222-2222-4222-8222-222222222203', 'Uno de ellos bajó después por un emoliente bien cargado para los nervios. Doy fe.', 0, 'ACTIVE')
ON DUPLICATE KEY UPDATE `content` = VALUES(`content`);

-- 7. Bitácora de moderación de ejemplo
INSERT INTO `moderation_logs` (`id`, `thread_id`, `admin_id`, `action`, `metadata`) VALUES
  ('55555555-5555-4555-8555-555555555501', '33333333-3333-4333-8333-333333333305', NULL, 'AUTO_QUARANTINE_REGEX', JSON_OBJECT('rule', 'Placa Vehicular Perú', 'reports', 3))
ON DUPLICATE KEY UPDATE `action` = VALUES(`action`);
