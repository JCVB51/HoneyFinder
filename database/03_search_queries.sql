\set search_zip '93301'
\set radius_miles 25

WITH search_origin AS (
    SELECT
        lat AS origin_lat,
        lng AS origin_lng
    FROM zip_codes
    WHERE zip = :'search_zip'
),
seller_distances AS (
    SELECT
        s.seller_id,
        s.business_name,
        s.zip,
        s.lat,
        s.lng,

        -- Approximate distance in miles using the Haversine formula
        3958.8 * 2 * asin(
            sqrt(
                power(
                    sin(radians(s.lat - o.origin_lat) / 2),
                    2
                )
                +
                cos(radians(o.origin_lat))
                * cos(radians(s.lat))
                * power(
                    sin(radians(s.lng - o.origin_lng) / 2),
                    2
                )
            )
        ) AS distance_miles

    FROM sellers AS s
    CROSS JOIN search_origin AS o
    WHERE s.is_active = true
)
SELECT
    seller_id,
    business_name,
    zip,
    ROUND(distance_miles::numeric, 2) AS distance_miles
FROM seller_distances
WHERE distance_miles <= :radius_miles
ORDER BY distance_miles;
