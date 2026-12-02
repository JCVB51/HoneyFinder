/** Public seller fields for map/list cards — never contact_email or account data. */
export function mapPublicSellerRow(row) {
  return {
    id: row.id,
    name: row.name,
    zip: row.zip,
    lat: row.lat,
    lng: row.lng,
    ...(row.miles !== undefined ? { miles: row.miles } : {}),
    ...(row.description !== undefined ? { description: row.description } : {}),
    ...(row.publicPhone !== undefined ? { publicPhone: row.publicPhone } : {}),
    ...(row.websiteUrl !== undefined ? { websiteUrl: row.websiteUrl } : {}),
  };
}

export function mapPublicUser(row) {
  return {
    id: row.user_id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    isActive: row.is_active,
    emailVerified: Boolean(row.email_verified_at),
    homeZip: row.home_zip,
    createdAt: row.created_at,
  };
}

export const PUBLIC_SELLER_SQL = `
  seller_id AS id,
  business_name AS name,
  zip,
  lat::float8 AS lat,
  lng::float8 AS lng
`;

/** Public discovery filter: approved + active only. */
export const PUBLIC_SELLER_WHERE = `is_active AND status = 'approved'`;
