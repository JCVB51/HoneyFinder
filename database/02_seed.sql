INSERT INTO zip_codes (zip, lat, lng)
VALUES
    ('93301', 35.373300, -119.018700),
    ('93305', 35.389600, -118.978900),
    ('93309', 35.334600, -119.043200),
    ('93263', 35.500600, -119.271800),
    ('93268', 35.142600, -119.456200)
ON CONFLICT (zip) DO NOTHING;

INSERT INTO sellers
    (business_name, description, contact_email, zip, lat, lng, is_active)
VALUES
    (
        'Central Valley Apiary',
        'Synthetic seller used for local database testing.',
        'central-valley@example.test',
        '93301',
        35.372800,
        -119.020100,
        true
    ),
    (
        'Northeast Hive Co.',
        'Synthetic seller used for local database testing.',
        'northeast-hive@example.test',
        '93305',
        35.393000,
        -118.973000,
        true
    ),
    (
        'Westside Wildflower Honey',
        'Synthetic seller used for local database testing.',
        'westside-honey@example.test',
        '93309',
        35.331000,
        -119.048000,
        true
    ),
    (
        'Shafter Orchard Bees',
        'Synthetic seller used for local database testing.',
        'shafter-bees@example.test',
        '93263',
        35.501500,
        -119.270000,
        true
    ),
    (
        'Taft Seasonal Hives',
        'Synthetic inactive seller used to test filtering.',
        'taft-hives@example.test',
        '93268',
        35.140000,
        -119.455000,
        false
    )
ON CONFLICT (contact_email) DO NOTHING;
