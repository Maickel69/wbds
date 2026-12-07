-- =============================================================================
-- PROYECTO: Wbds 🌶️ — Plataforma Anónima de Chismes e Hilos con Escudo Anti-Doxx
-- MOTOR:    PostgreSQL 16+
-- DISEÑO:   3FN (Tercera Forma Normal) · Arquitectura Zero-PII (Cero Datos Personales)
-- TRAZABILIDAD: Cobertura integral de los Módulos UI 01 al 10
-- =============================================================================

-- Recomendado ejecutar en una base de datos limpia: CREATE DATABASE wbds_db;

BEGIN;

-- =============================================================================
-- CAPA 01: IDENTIDAD EFÍMERA, DISFRACES Y SESIONES ANÓNIMAS (Módulos 01, 02, 08)
-- Principio Zero-PII: No existe tabla de usuarios con correo, DNI, teléfono ni IP.
-- =============================================================================

CREATE TABLE disfraces_catalogo (
    id_disfraz        SMALLSERIAL PRIMARY KEY,
    nombre_alias      VARCHAR(60)  NOT NULL UNIQUE,
    emoji_avatar      VARCHAR(10)  NOT NULL,
    descripcion_corta VARCHAR(120) NOT NULL,
    activo            BOOLEAN      NOT NULL DEFAULT TRUE
);

COMMENT ON TABLE disfraces_catalogo IS 'Catálogo rotativo de identidades anónimas mostradas en El Vestidor (Módulo 02).';

CREATE TABLE sesiones_efimeras (
    id_sesion           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    token_hash          CHAR(64)    NOT NULL UNIQUE, -- Hash SHA-256 del token local (nunca texto plano)
    id_disfraz          SMALLINT    NOT NULL REFERENCES disfraces_catalogo(id_disfraz) ON UPDATE CASCADE,
    alias_personalizado VARCHAR(60) NULL,            -- Opcional si se genera vía ruleta aleatoria
    acepto_reglas_en    TIMESTAMPTZ NOT NULL,        -- Aceptación del Código del Barrio (Módulo 01)
    creada_en           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expira_en           TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
    estado              VARCHAR(20) NOT NULL DEFAULT 'ACTIVA'
                        CHECK (estado IN ('ACTIVA', 'QUEMADA', 'EXPIRADA', 'SUSPENDIDA')),
    quemada_en          TIMESTAMPTZ NULL,
    CONSTRAINT chk_sesiones_expiracion CHECK (expira_en > creada_en)
);

CREATE INDEX idx_sesiones_estado_expira ON sesiones_efimeras (estado, expira_en);
COMMENT ON TABLE sesiones_efimeras IS 'Credenciales temporales sin registro ni IP; soporta rotación y botón de pánico "Quemar Disfraz" (Módulo 08).';


-- =============================================================================
-- CAPA 02: CORE SOCIAL — CANALES, HILOS, RESPUESTAS Y VERACIDAD (Módulos 03, 05, 06, 07)
-- =============================================================================

CREATE TABLE canales (
    id_canal     SMALLSERIAL PRIMARY KEY,
    slug         VARCHAR(30)  NOT NULL UNIQUE,
    nombre       VARCHAR(40)  NOT NULL,
    icono_emoji  VARCHAR(10)  NOT NULL,
    descripcion  VARCHAR(160) NOT NULL,
    orden        SMALLINT     NOT NULL DEFAULT 0,
    activo       BOOLEAN      NOT NULL DEFAULT TRUE
);

COMMENT ON TABLE canales IS 'Canales temáticos oficiales del muro y explorador: Huevadas, Chamba, La U, Farándula y Amores.';

CREATE TABLE hilos (
    id_hilo             BIGSERIAL   PRIMARY KEY,
    codigo_publico      VARCHAR(12) NOT NULL UNIQUE, -- Ej: '#8492' para rutas amigables wbds.pe/hilo/8492
    id_sesion_autor     UUID        NULL REFERENCES sesiones_efimeras(id_sesion) ON DELETE SET NULL,
    alias_snapshot      VARCHAR(60) NOT NULL,        -- Inmutable aunque la sesión rote o se queme
    emoji_snapshot      VARCHAR(10) NOT NULL,
    id_canal            SMALLINT    NOT NULL REFERENCES canales(id_canal) ON UPDATE CASCADE,
    nivel_picante       SMALLINT    NOT NULL CHECK (nivel_picante IN (1, 2, 3)), -- 1: Tibio, 2: Picante, 3: Bomba
    contenido_censurado VARCHAR(400) NOT NULL CHECK (char_length(trim(contenido_censurado)) > 0),
    encuesta_activa     BOOLEAN     NOT NULL DEFAULT TRUE, -- Módulo "¿Te lo crees?"
    total_ajies         INTEGER     NOT NULL DEFAULT 0 CHECK (total_ajies >= 0),
    votos_real          INTEGER     NOT NULL DEFAULT 0 CHECK (votos_real >= 0),
    votos_mentira       INTEGER     NOT NULL DEFAULT 0 CHECK (votos_mentira >= 0),
    total_respuestas    INTEGER     NOT NULL DEFAULT 0 CHECK (total_respuestas >= 0),
    puntaje_termometro  NUMERIC(6,2) NOT NULL DEFAULT 0.00 CHECK (puntaje_termometro >= 0 AND puntaje_termometro <= 100),
    estado              VARCHAR(20) NOT NULL DEFAULT 'PUBLICADO'
                        CHECK (estado IN ('PUBLICADO', 'CUARENTENA', 'ELIMINADO', 'EXPIRADO')),
    tuvo_autocensura    BOOLEAN     NOT NULL DEFAULT FALSE, -- TRUE si el Escudo Anti-Doxx enmascaró contenido
    publicado_en        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expira_en           TIMESTAMPTZ NULL                    -- TTL opcional (ej. 48h configurado en Módulo 04)
);

-- Índices para Feed Principal, El Termómetro y Buscador Full-Text en Español
CREATE INDEX idx_hilos_feed_reciente   ON hilos (estado, id_canal, publicado_en DESC) WHERE estado = 'PUBLICADO';
CREATE INDEX idx_hilos_termometro      ON hilos (puntaje_termometro DESC, total_ajies DESC) WHERE estado = 'PUBLICADO';
CREATE INDEX idx_hilos_busqueda_fts    ON hilos USING GIN (to_tsvector('spanish', contenido_censurado));
CREATE INDEX idx_hilos_sesion_autor    ON hilos (id_sesion_autor) WHERE id_sesion_autor IS NOT NULL;

COMMENT ON TABLE hilos IS 'Publicaciones principales. Solo almacena contenido previamente sanitizado por el Escudo Anti-Doxxing.';

CREATE TABLE respuestas (
    id_respuesta        BIGSERIAL   PRIMARY KEY,
    id_hilo             BIGINT      NOT NULL REFERENCES hilos(id_hilo) ON DELETE CASCADE,
    id_respuesta_padre  BIGINT      NULL REFERENCES respuestas(id_respuesta) ON DELETE CASCADE, -- Árbol anidado (Módulo 05)
    id_sesion_autor     UUID        NULL REFERENCES sesiones_efimeras(id_sesion) ON DELETE SET NULL,
    alias_snapshot      VARCHAR(60) NOT NULL,
    emoji_snapshot      VARCHAR(10) NOT NULL,
    etiqueta_rol        VARCHAR(30) NULL, -- Ej: 'Testigo Presencial'
    contenido_censurado VARCHAR(280) NOT NULL CHECK (char_length(trim(contenido_censurado)) > 0),
    estado              VARCHAR(20) NOT NULL DEFAULT 'PUBLICADO'
                        CHECK (estado IN ('PUBLICADO', 'OCULTA', 'ELIMINADA')),
    creado_en           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_respuestas_hilo_orden ON respuestas (id_hilo, creado_en ASC) WHERE estado = 'PUBLICADO';
CREATE INDEX idx_respuestas_padre      ON respuestas (id_respuesta_padre) WHERE id_respuesta_padre IS NOT NULL;

COMMENT ON TABLE respuestas IS 'Respuestas en árbol (relación recursiva) conectadas por la espina visual de hilos.';

CREATE TABLE reacciones_aji (
    id_sesion  UUID        NOT NULL REFERENCES sesiones_efimeras(id_sesion) ON DELETE CASCADE,
    id_hilo    BIGINT      NOT NULL REFERENCES hilos(id_hilo) ON DELETE CASCADE,
    creado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id_sesion, id_hilo)
);

COMMENT ON TABLE reacciones_aji IS 'Garantiza como máximo 1 voto de ají por sesión efímera sobre cada hilo.';

CREATE TABLE votos_veracidad (
    id_sesion  UUID        NOT NULL REFERENCES sesiones_efimeras(id_sesion) ON DELETE CASCADE,
    id_hilo    BIGINT      NOT NULL REFERENCES hilos(id_hilo) ON DELETE CASCADE,
    es_real    BOOLEAN     NOT NULL, -- TRUE: Sí, es real | FALSE: Mentira / Floro
    votado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id_sesion, id_hilo)
);

COMMENT ON TABLE votos_veracidad IS 'Registra el voto único por sesión en la encuesta "¿Te lo crees?".';

CREATE TABLE guardados_baul (
    id_sesion   UUID        NOT NULL REFERENCES sesiones_efimeras(id_sesion) ON DELETE CASCADE,
    id_hilo     BIGINT      NOT NULL REFERENCES hilos(id_hilo) ON DELETE CASCADE,
    guardado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id_sesion, id_hilo)
);

COMMENT ON TABLE guardados_baul IS 'Marcadores personales de hilos en Mi Baúl (Módulo 08); se purgan si la sesión se destruye.';

CREATE TABLE hashtags (
    id_hashtag        SERIAL      PRIMARY KEY,
    etiqueta          VARCHAR(50) NOT NULL UNIQUE CHECK (etiqueta LIKE '#%'),
    total_menciones   INTEGER     NOT NULL DEFAULT 1 CHECK (total_menciones >= 0),
    ultima_mencion_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_hashtags_tendencia ON hashtags (total_menciones DESC, ultima_mencion_en DESC);

CREATE TABLE hilos_hashtags (
    id_hilo     BIGINT  NOT NULL REFERENCES hilos(id_hilo) ON DELETE CASCADE,
    id_hashtag  INTEGER NOT NULL REFERENCES hashtags(id_hashtag) ON DELETE CASCADE,
    PRIMARY KEY (id_hilo, id_hashtag)
);


-- =============================================================================
-- CAPA 03: ESCUDO ANTI-DOXXING Y CAPTURAS SEGURAS (Módulos 04 y 10)
-- =============================================================================

CREATE TABLE adjuntos_ampay (
    id_adjunto                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    id_hilo                   BIGINT      NOT NULL REFERENCES hilos(id_hilo) ON DELETE CASCADE,
    ruta_almacenamiento       TEXT        NOT NULL,
    exif_eliminado            BOOLEAN     NOT NULL DEFAULT TRUE CHECK (exif_eliminado = TRUE),
    ocr_blur_aplicado         BOOLEAN     NOT NULL DEFAULT TRUE,
    regiones_difuminadas_json JSONB       NOT NULL DEFAULT '[]'::jsonb, -- [{x, y, w, h, motivo}]
    hash_sha256               CHAR(64)    NOT NULL,
    creado_en                 TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_adjuntos_hilo ON adjuntos_ampay (id_hilo);
COMMENT ON TABLE adjuntos_ampay IS 'Capturas procesadas por "Modo Ampay Seguro": exige eliminación EXIF y registro de zonas difuminadas.';

CREATE TABLE reglas_antidoxx (
    id_regla           SERIAL      PRIMARY KEY,
    nombre             VARCHAR(80) NOT NULL UNIQUE,
    patron_regex       TEXT        NOT NULL,
    reemplazo_etiqueta VARCHAR(50) NOT NULL,
    severidad          VARCHAR(20) NOT NULL CHECK (severidad IN ('ENMASCARAR', 'CUARENTENA', 'RECHAZAR')),
    activa             BOOLEAN     NOT NULL DEFAULT TRUE,
    actualizada_en     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE reglas_antidoxx IS 'Reglas Regex administrables desde Backoffice (Módulo 10) para DNI, celulares y correos.';

CREATE TABLE intercepciones_antidoxx (
    id_intercepcion       BIGSERIAL   PRIMARY KEY,
    id_hilo               BIGINT      NULL REFERENCES hilos(id_hilo) ON DELETE SET NULL,
    id_regla              INTEGER     NOT NULL REFERENCES reglas_antidoxx(id_regla) ON UPDATE CASCADE,
    fragmento_enmascarado VARCHAR(60) NOT NULL, -- Solo muestra patrón enmascarado ej. '987***321', nunca dato completo
    accion_tomada         VARCHAR(20) NOT NULL CHECK (accion_tomada IN ('ENMASCARADO', 'BLOQUEADO', 'CUARENTENA')),
    detectado_en          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_intercepciones_fecha ON intercepciones_antidoxx (detectado_en DESC);
COMMENT ON TABLE intercepciones_antidoxx IS 'Bitácora de privacidad: contabiliza bloqueos para KPIs sin retener datos personales reales.';


-- =============================================================================
-- CAPA 04: MODERACIÓN COMUNITARIA, TRIBUNAL Y BACKOFFICE ADMIN (Módulos 09 y 10)
-- =============================================================================

CREATE TABLE reportes_ciudadanos (
    id_reporte           BIGSERIAL   PRIMARY KEY,
    id_hilo              BIGINT      NOT NULL REFERENCES hilos(id_hilo) ON DELETE CASCADE,
    id_sesion_reportante UUID        NOT NULL REFERENCES sesiones_efimeras(id_sesion) ON DELETE CASCADE,
    motivo               VARCHAR(40) NOT NULL
                         CHECK (motivo IN ('DOXXING_DATOS', 'TELEFONO_DIRECCION', 'ACOSO_MENOR', 'SPAM')),
    detalle              VARCHAR(250) NULL,
    reportado_en         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_reporte_sesion_hilo UNIQUE (id_hilo, id_sesion_reportante)
);

CREATE INDEX idx_reportes_hilo ON reportes_ciudadanos (id_hilo);

CREATE TABLE casos_tribunal (
    id_caso                 BIGSERIAL   PRIMARY KEY,
    id_hilo                 BIGINT      NOT NULL UNIQUE REFERENCES hilos(id_hilo) ON DELETE CASCADE,
    origen                  VARCHAR(25) NOT NULL
                            CHECK (origen IN ('REPORTES_CIUDADANOS', 'AUTO_INTERCEPTADO', 'ESCALADO_ADMIN')),
    total_reportes          SMALLINT    NOT NULL DEFAULT 0 CHECK (total_reportes >= 0),
    votos_eliminar          INTEGER     NOT NULL DEFAULT 0 CHECK (votos_eliminar >= 0),
    votos_censurar_mantener INTEGER     NOT NULL DEFAULT 0 CHECK (votos_censurar_mantener >= 0),
    estado                  VARCHAR(25) NOT NULL DEFAULT 'EN_CUARENTENA'
                            CHECK (estado IN ('EN_CUARENTENA', 'APROBADO_CENSURADO', 'PURGADO')),
    abierto_en              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resuelto_en             TIMESTAMPTZ NULL
);

CREATE INDEX idx_tribunal_pendientes ON casos_tribunal (estado, abierto_en ASC) WHERE estado = 'EN_CUARENTENA';

CREATE TABLE votos_tribunal (
    id_caso          BIGINT      NOT NULL REFERENCES casos_tribunal(id_caso) ON DELETE CASCADE,
    id_sesion_jurado UUID        NOT NULL REFERENCES sesiones_efimeras(id_sesion) ON DELETE CASCADE,
    veredicto        VARCHAR(25) NOT NULL CHECK (veredicto IN ('ELIMINAR', 'CENSURAR_MANTENER')),
    votado_en        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id_caso, id_sesion_jurado)
);

CREATE TABLE administradores (
    id_admin             SERIAL      PRIMARY KEY,
    usuario              VARCHAR(40) NOT NULL UNIQUE,
    correo_institucional VARCHAR(120) NOT NULL UNIQUE,
    password_hash        TEXT        NOT NULL, -- Hash Argon2id / bcrypt
    rol                  VARCHAR(20) NOT NULL CHECK (rol IN ('SUPERADMIN', 'MODERADOR')),
    activo               BOOLEAN     NOT NULL DEFAULT TRUE,
    ultimo_acceso_en     TIMESTAMPTZ NULL
);

CREATE TABLE auditoria_admin (
    id_auditoria BIGSERIAL   PRIMARY KEY,
    id_admin     INTEGER     NOT NULL REFERENCES administradores(id_admin) ON UPDATE CASCADE,
    id_caso      BIGINT      NULL REFERENCES casos_tribunal(id_caso) ON DELETE SET NULL,
    id_regla     INTEGER     NULL REFERENCES reglas_antidoxx(id_regla) ON DELETE SET NULL,
    accion       VARCHAR(40) NOT NULL
                 CHECK (accion IN ('APROBAR_CENSURADO', 'PURGAR_HILO', 'CREAR_REGEX', 'TOGGLE_REGEX', 'ROTACION_CLAVES')),
    motivo       VARCHAR(200) NULL,
    ejecutado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_auditoria_admin_fecha ON auditoria_admin (ejecutado_en DESC);


-- =============================================================================
-- TRIGGERS Y FUNCIONES AUTOMÁTICAS DEL SISTEMA
-- =============================================================================

-- 1. Cálculo de temperatura Scoville (0°C - 100°C) para Módulo 06 "El Termómetro"
CREATE OR REPLACE FUNCTION fn_calcular_temperatura(
    p_ajies INTEGER,
    p_respuestas INTEGER,
    p_real INTEGER,
    p_mentira INTEGER,
    p_nivel SMALLINT
) RETURNS NUMERIC(6,2) AS $$
DECLARE
    v_bruto NUMERIC;
BEGIN
    v_bruto := (p_ajies * 0.16) + (p_respuestas * 1.1) + ((p_real + p_mentira) * 0.04) + (p_nivel * 5);
    RETURN LEAST(100.00, GREATEST(0.00, ROUND(v_bruto, 2)));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 2. Trigger: Sincronizar ajíes y puntaje del termómetro al reaccionar
CREATE OR REPLACE FUNCTION fn_trg_reacciones_aji() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE hilos
        SET total_ajies = total_ajies + 1,
            puntaje_termometro = fn_calcular_temperatura(total_ajies + 1, total_respuestas, votos_real, votos_mentira, nivel_picante)
        WHERE id_hilo = NEW.id_hilo;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE hilos
        SET total_ajies = GREATEST(0, total_ajies - 1),
            puntaje_termometro = fn_calcular_temperatura(GREATEST(0, total_ajies - 1), total_respuestas, votos_real, votos_mentira, nivel_picante)
        WHERE id_hilo = OLD.id_hilo;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_reacciones_aji_sync
AFTER INSERT OR DELETE ON reacciones_aji
FOR EACH ROW EXECUTE FUNCTION fn_trg_reacciones_aji();

-- 3. Trigger: Sincronizar encuesta "¿Te lo crees?"
CREATE OR REPLACE FUNCTION fn_trg_votos_veracidad() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE hilos
        SET votos_real    = votos_real + CASE WHEN NEW.es_real THEN 1 ELSE 0 END,
            votos_mentira = votos_mentira + CASE WHEN NOT NEW.es_real THEN 1 ELSE 0 END
        WHERE id_hilo = NEW.id_hilo;
    ELSIF TG_OP = 'UPDATE' AND OLD.es_real IS DISTINCT FROM NEW.es_real THEN
        UPDATE hilos
        SET votos_real    = GREATEST(0, votos_real + CASE WHEN NEW.es_real THEN 1 ELSE -1 END),
            votos_mentira = GREATEST(0, votos_mentira + CASE WHEN NEW.es_real THEN -1 ELSE 1 END)
        WHERE id_hilo = NEW.id_hilo;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE hilos
        SET votos_real    = GREATEST(0, votos_real - CASE WHEN OLD.es_real THEN 1 ELSE 0 END),
            votos_mentira = GREATEST(0, votos_mentira - CASE WHEN NOT OLD.es_real THEN 1 ELSE 0 END)
        WHERE id_hilo = OLD.id_hilo;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_votos_veracidad_sync
AFTER INSERT OR UPDATE OR DELETE ON votos_veracidad
FOR EACH ROW EXECUTE FUNCTION fn_trg_votos_veracidad();

-- 4. Trigger: Sincronizar contador de respuestas del hilo
CREATE OR REPLACE FUNCTION fn_trg_respuestas_count() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' AND NEW.estado = 'PUBLICADO' THEN
        UPDATE hilos SET total_respuestas = total_respuestas + 1 WHERE id_hilo = NEW.id_hilo;
    ELSIF TG_OP = 'DELETE' AND OLD.estado = 'PUBLICADO' THEN
        UPDATE hilos SET total_respuestas = GREATEST(0, total_respuestas - 1) WHERE id_hilo = OLD.id_hilo;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_respuestas_sync
AFTER INSERT OR DELETE ON respuestas
FOR EACH ROW EXECUTE FUNCTION fn_trg_respuestas_count();

-- 5. Trigger: Cuarentena Automática al alcanzar 3 reportes ciudadanos (Módulo 09)
CREATE OR REPLACE FUNCTION fn_trg_auto_cuarentena() RETURNS TRIGGER AS $$
DECLARE
    v_conteo INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_conteo
    FROM reportes_ciudadanos
    WHERE id_hilo = NEW.id_hilo;

    IF v_conteo >= 3 THEN
        UPDATE hilos SET estado = 'CUARENTENA' WHERE id_hilo = NEW.id_hilo AND estado = 'PUBLICADO';

        INSERT INTO casos_tribunal (id_hilo, origen, total_reportes, estado)
        VALUES (NEW.id_hilo, 'REPORTES_CIUDADANOS', v_conteo, 'EN_CUARENTENA')
        ON CONFLICT (id_hilo) DO UPDATE
        SET total_reportes = EXCLUDED.total_reportes;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_auto_cuarentena_reportes
AFTER INSERT ON reportes_ciudadanos
FOR EACH ROW EXECUTE FUNCTION fn_trg_auto_cuarentena();


-- =============================================================================
-- DATOS SEMILLA INICIALES (SINCRONIZADOS CON LOS MOCKUPS Y LA DEMO)
-- =============================================================================

INSERT INTO disfraces_catalogo (nombre_alias, emoji_avatar, descripcion_corta) VALUES
('Vecino del 3B', '🕶️', 'Ve todo por la ventana del pasadizo'),
('La de contabilidad', '🧾', 'Sabe quién debe viáticos y pasa vouchers'),
('Señora del cafetín', '☕', 'Escucha todo en el recreo y a la hora del menú'),
('El del último asiento', '🎧', 'Siempre tiene las capturas del salón'),
('Delegado del salón', '📚', 'Se entera primero cuando discuten los profes'),
('Alguien de RRHH', '📎', 'Firma las cartas antes que nadie'),
('Practicante resentido', '🧃', 'Hace la chamba pesada y suelta las verdades');

INSERT INTO canales (slug, nombre, icono_emoji, descripcion, orden) VALUES
('huevadas',  'Huevadas',  '😂', 'Debates absurdos, ocurrencias de madrugada y humor de pasillo.', 1),
('chamba',    'Chamba',    '💼', 'Secretos de oficina, jefes intensos y gastos sin filtro.', 2),
('u',         'La U',      '🎓', 'Exámenes, grupos fantasma, laboratorios y anécdotas de facultad.', 3),
('farandula', 'Farándula', '🎬', 'Streamers, podcasts, conciertos y ampays de la escena local.', 4),
('amor',      'Amores',    '💔', 'Cachudos, regresos prohibidos y confesiones sentimentales.', 5);

INSERT INTO reglas_antidoxx (nombre, patron_regex, reemplazo_etiqueta, severidad) VALUES
('Bloqueo DNI Peruano (8 dígitos)',       '\b[0-9]{8}\b',                                      '[DNI CENSURADO]',     'ENMASCARAR'),
('Bloqueo Celular Perú (9XXXXXXXX)',      '\b9[0-9]{8}\b',                                     '[CELULAR BLOQUEADO]', 'ENMASCARAR'),
('Bloqueo Correos Institucionales',       '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}',     '[CORREO OCULTO]',     'ENMASCARAR'),
('Bloqueo Placas Vehiculares Peruanas',   '\b[A-Z]{3}-?[0-9]{3}\b',                            '[PLACA CENSURADA]',   'CUARENTENA');

INSERT INTO sesiones_efimeras (id_sesion, token_hash, id_disfraz, acepto_reglas_en) VALUES
('11111111-1111-4111-8111-111111111111', repeat('a', 64), 1, NOW() - INTERVAL '2 hours'),
('22222222-2222-4222-8222-222222222222', repeat('b', 64), 2, NOW() - INTERVAL '3 hours'),
('33333333-3333-4333-8333-333333333333', repeat('c', 64), 3, NOW() - INTERVAL '1 hour');

INSERT INTO hilos (
    codigo_publico, id_sesion_autor, alias_snapshot, emoji_snapshot, id_canal,
    nivel_picante, contenido_censurado, total_ajies, votos_real, votos_mentira, puntaje_termometro
) VALUES
('#8492', '22222222-2222-4222-8222-222222222222', 'La de contabilidad', '🧾', 2, 3,
 'El jefe que mandó correo diciendo que no hay presupuesto para movilidad acaba de pasar como gasto de representación una cena de S/ 1,450 en San Isidro un sábado a las 11pm.',
 419, 301, 41, 100.00),
('#5101', '11111111-1111-4111-8111-111111111111', 'Vecino del 3B', '🕶️', 1, 1,
 'Huevada del día: si el pan con chicharrón lleva camote frito, ¿técnicamente cuenta como ensalada? Piénsalo.',
 195, 74, 58, 62.00);

INSERT INTO hashtags (etiqueta, total_menciones) VALUES
('#VoucherDeSanIsidro', 1200),
('#TesisConChatGPT', 840),
('#ElExVolvióAEscribir', 388);

INSERT INTO hilos_hashtags (id_hilo, id_hashtag) VALUES (1, 1);

COMMIT;
