-- HoneyFinder platform tables (additive, PostgreSQL 14.24+ compatible).
-- Does NOT drop or recreate zip_codes / sellers or existing seed rows.
-- Apply after 01_schema.sql and 02_seed.sql:
--   psql ... -f database/05_platform.sql

BEGIN;

-- ---------------------------------------------------------------------------
-- Users & auth
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS users (
    user_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email varchar(255) NOT NULL,
    password_hash text NOT NULL,
    display_name varchar(120) NOT NULL,
    role varchar(20) NOT NULL,
    is_active boolean NOT NULL DEFAULT true,
    email_verified_at timestamptz,
    deactivated_at timestamptz,
    home_zip varchar(5),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT users_email_unique UNIQUE (email),
    CONSTRAINT users_email_format_valid
        CHECK (email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
    CONSTRAINT users_role_valid
        CHECK (role IN ('consumer', 'seller', 'admin')),
    CONSTRAINT users_home_zip_fk
        FOREIGN KEY (home_zip) REFERENCES zip_codes (zip) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS users_role_idx ON users (role);
CREATE INDEX IF NOT EXISTS users_active_idx ON users (is_active);

CREATE TABLE IF NOT EXISTS sessions (
    session_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id integer NOT NULL,
    token_hash char(64) NOT NULL,
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    user_agent text,
    ip_address varchar(64),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT sessions_user_fk
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
    CONSTRAINT sessions_token_hash_unique UNIQUE (token_hash)
);

CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions (expires_at);

CREATE TABLE IF NOT EXISTS email_tokens (
    token_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id integer NOT NULL,
    purpose varchar(32) NOT NULL,
    token_hash char(64) NOT NULL,
    expires_at timestamptz NOT NULL,
    used_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT email_tokens_user_fk
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
    CONSTRAINT email_tokens_purpose_valid
        CHECK (purpose IN ('email_verify', 'password_reset')),
    CONSTRAINT email_tokens_token_hash_unique UNIQUE (token_hash)
);

CREATE INDEX IF NOT EXISTS email_tokens_user_idx ON email_tokens (user_id);

-- ---------------------------------------------------------------------------
-- Extend sellers (preserve IDs, ZIPs, search columns)
-- ---------------------------------------------------------------------------

ALTER TABLE sellers
    ADD COLUMN IF NOT EXISTS user_id integer;

ALTER TABLE sellers
    ADD COLUMN IF NOT EXISTS status varchar(32);

ALTER TABLE sellers
    ADD COLUMN IF NOT EXISTS public_phone varchar(40);

ALTER TABLE sellers
    ADD COLUMN IF NOT EXISTS website_url text;

ALTER TABLE sellers
    ADD COLUMN IF NOT EXISTS updated_at timestamptz;

-- Existing rows: treat as approved so public search keeps working.
UPDATE sellers
SET status = 'approved'
WHERE status IS NULL;

UPDATE sellers
SET updated_at = COALESCE(updated_at, created_at, CURRENT_TIMESTAMP)
WHERE updated_at IS NULL;

ALTER TABLE sellers
    ALTER COLUMN status SET DEFAULT 'draft';

ALTER TABLE sellers
    ALTER COLUMN status SET NOT NULL;

ALTER TABLE sellers
    ALTER COLUMN updated_at SET DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE sellers
    ALTER COLUMN updated_at SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'sellers_user_fk'
    ) THEN
        ALTER TABLE sellers
            ADD CONSTRAINT sellers_user_fk
            FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE SET NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'sellers_status_valid'
    ) THEN
        ALTER TABLE sellers
            ADD CONSTRAINT sellers_status_valid
            CHECK (status IN ('draft', 'pending_review', 'approved', 'rejected', 'suspended'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'sellers_user_unique'
    ) THEN
        ALTER TABLE sellers
            ADD CONSTRAINT sellers_user_unique UNIQUE (user_id);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS sellers_status_idx ON sellers (status);
CREATE INDEX IF NOT EXISTS sellers_public_idx ON sellers (is_active, status);

-- ---------------------------------------------------------------------------
-- Products & media metadata (no binary blobs in PostgreSQL)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS products (
    product_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    seller_id integer NOT NULL,
    slug varchar(160) NOT NULL,
    public_code uuid NOT NULL DEFAULT gen_random_uuid(),
    title varchar(200) NOT NULL,
    description text NOT NULL DEFAULT '',
    honey_type varchar(120),
    status varchar(20) NOT NULL DEFAULT 'draft',
    availability_notes text,
    floral_source text,
    harvest_notes text,
    origin_notes text,
    batch_code varchar(80),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT products_seller_fk
        FOREIGN KEY (seller_id) REFERENCES sellers (seller_id) ON DELETE CASCADE,
    CONSTRAINT products_status_valid
        CHECK (status IN ('draft', 'published', 'archived')),
    CONSTRAINT products_seller_slug_unique UNIQUE (seller_id, slug),
    CONSTRAINT products_public_code_unique UNIQUE (public_code),
    CONSTRAINT products_slug_format_valid
        CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

CREATE INDEX IF NOT EXISTS products_seller_idx ON products (seller_id);
CREATE INDEX IF NOT EXISTS products_status_idx ON products (status);

CREATE TABLE IF NOT EXISTS media_assets (
    media_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_user_id integer NOT NULL,
    seller_id integer,
    product_id integer,
    storage_provider varchar(40) NOT NULL DEFAULT 'external_url',
    object_key text,
    public_url text NOT NULL,
    content_type varchar(120),
    byte_size integer,
    visibility varchar(20) NOT NULL DEFAULT 'public',
    alt_text varchar(255),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT media_owner_fk
        FOREIGN KEY (owner_user_id) REFERENCES users (user_id) ON DELETE CASCADE,
    CONSTRAINT media_seller_fk
        FOREIGN KEY (seller_id) REFERENCES sellers (seller_id) ON DELETE CASCADE,
    CONSTRAINT media_product_fk
        FOREIGN KEY (product_id) REFERENCES products (product_id) ON DELETE CASCADE,
    CONSTRAINT media_visibility_valid
        CHECK (visibility IN ('public', 'private')),
    CONSTRAINT media_byte_size_valid
        CHECK (byte_size IS NULL OR byte_size >= 0),
    CONSTRAINT media_has_target
        CHECK (seller_id IS NOT NULL OR product_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS media_product_idx ON media_assets (product_id);
CREATE INDEX IF NOT EXISTS media_seller_idx ON media_assets (seller_id);

-- ---------------------------------------------------------------------------
-- Consumer: favorites, reviews, reports, notifications
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS favorite_sellers (
    user_id integer NOT NULL,
    seller_id integer NOT NULL,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, seller_id),
    CONSTRAINT favorite_sellers_user_fk
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
    CONSTRAINT favorite_sellers_seller_fk
        FOREIGN KEY (seller_id) REFERENCES sellers (seller_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS favorite_products (
    user_id integer NOT NULL,
    product_id integer NOT NULL,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, product_id),
    CONSTRAINT favorite_products_user_fk
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
    CONSTRAINT favorite_products_product_fk
        FOREIGN KEY (product_id) REFERENCES products (product_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS reviews (
    review_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id integer NOT NULL,
    seller_id integer,
    product_id integer,
    rating smallint NOT NULL,
    body text NOT NULL DEFAULT '',
    status varchar(20) NOT NULL DEFAULT 'published',
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT reviews_user_fk
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
    CONSTRAINT reviews_seller_fk
        FOREIGN KEY (seller_id) REFERENCES sellers (seller_id) ON DELETE CASCADE,
    CONSTRAINT reviews_product_fk
        FOREIGN KEY (product_id) REFERENCES products (product_id) ON DELETE CASCADE,
    CONSTRAINT reviews_rating_valid
        CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT reviews_status_valid
        CHECK (status IN ('pending', 'published', 'hidden', 'removed')),
    CONSTRAINT reviews_exactly_one_target
        CHECK (num_nonnulls(seller_id, product_id) = 1)
);

CREATE UNIQUE INDEX IF NOT EXISTS reviews_user_seller_uidx
    ON reviews (user_id, seller_id)
    WHERE seller_id IS NOT NULL AND status <> 'removed';

CREATE UNIQUE INDEX IF NOT EXISTS reviews_user_product_uidx
    ON reviews (user_id, product_id)
    WHERE product_id IS NOT NULL AND status <> 'removed';

CREATE INDEX IF NOT EXISTS reviews_seller_idx ON reviews (seller_id);
CREATE INDEX IF NOT EXISTS reviews_product_idx ON reviews (product_id);
CREATE INDEX IF NOT EXISTS reviews_status_idx ON reviews (status);

CREATE TABLE IF NOT EXISTS reports (
    report_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reporter_user_id integer NOT NULL,
    seller_id integer,
    product_id integer,
    review_id integer,
    reason varchar(80) NOT NULL,
    details text NOT NULL DEFAULT '',
    status varchar(20) NOT NULL DEFAULT 'open',
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at timestamptz,
    resolved_by integer,

    CONSTRAINT reports_reporter_fk
        FOREIGN KEY (reporter_user_id) REFERENCES users (user_id) ON DELETE CASCADE,
    CONSTRAINT reports_seller_fk
        FOREIGN KEY (seller_id) REFERENCES sellers (seller_id) ON DELETE SET NULL,
    CONSTRAINT reports_product_fk
        FOREIGN KEY (product_id) REFERENCES products (product_id) ON DELETE SET NULL,
    CONSTRAINT reports_review_fk
        FOREIGN KEY (review_id) REFERENCES reviews (review_id) ON DELETE SET NULL,
    CONSTRAINT reports_resolver_fk
        FOREIGN KEY (resolved_by) REFERENCES users (user_id) ON DELETE SET NULL,
    CONSTRAINT reports_status_valid
        CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed')),
    CONSTRAINT reports_has_target
        CHECK (num_nonnulls(seller_id, product_id, review_id) >= 1)
);

CREATE INDEX IF NOT EXISTS reports_status_idx ON reports (status);

CREATE TABLE IF NOT EXISTS notifications (
    notification_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id integer NOT NULL,
    kind varchar(60) NOT NULL,
    title varchar(200) NOT NULL,
    body text NOT NULL DEFAULT '',
    link_path text,
    is_read boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    read_at timestamptz,

    CONSTRAINT notifications_user_fk
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS notifications_user_unread_idx
    ON notifications (user_id, is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS notification_preferences (
    user_id integer PRIMARY KEY,
    notify_nearby_sellers boolean NOT NULL DEFAULT true,
    notify_product_updates boolean NOT NULL DEFAULT true,
    notify_review_moderation boolean NOT NULL DEFAULT true,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT notification_preferences_user_fk
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- Admin audit
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS admin_audit_log (
    audit_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    admin_user_id integer NOT NULL,
    action varchar(80) NOT NULL,
    target_type varchar(40) NOT NULL,
    target_id integer,
    details jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT admin_audit_admin_fk
        FOREIGN KEY (admin_user_id) REFERENCES users (user_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS admin_audit_created_idx
    ON admin_audit_log (created_at DESC);

COMMIT;
