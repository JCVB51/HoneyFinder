CREATE TABLE IF NOT EXISTS zip_codes (
    zip varchar(5) PRIMARY KEY,

    -- Approximate center of the ZIP code.
    lat numeric(9, 6) NOT NULL,
    lng numeric(9, 6) NOT NULL,

    CONSTRAINT zip_codes_format_valid
        CHECK (zip ~ '^[0-9]{5}$'),

    CONSTRAINT zip_codes_latitude_valid
        CHECK (lat BETWEEN -90 AND 90),

    CONSTRAINT zip_codes_longitude_valid
        CHECK (lng BETWEEN -180 AND 180)
);

CREATE TABLE IF NOT EXISTS sellers (
    seller_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    business_name varchar(120) NOT NULL,
    description text NOT NULL,
    contact_email varchar(255) NOT NULL UNIQUE,

    -- Sellers approximate public ZIP and coordinates.
    zip varchar(5) NOT NULL,
    lat numeric(9, 6) NOT NULL,
    lng numeric(9, 6) NOT NULL,

    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT sellers_zip_fk
        FOREIGN KEY (zip)
        REFERENCES zip_codes (zip)
        ON DELETE RESTRICT,

    CONSTRAINT sellers_latitude_valid
        CHECK (lat BETWEEN -90 AND 90),

    CONSTRAINT sellers_longitude_valid
        CHECK (lng BETWEEN -180 AND 180)
);

CREATE INDEX IF NOT EXISTS sellers_zip_idx
    ON sellers (zip);

CREATE INDEX IF NOT EXISTS sellers_active_idx
    ON sellers (is_active);
