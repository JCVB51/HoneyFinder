export function parsePagination(query, { defaultLimit = 20, maxLimit = 100 } = {}) {
  const pageRaw = query.page === undefined ? 1 : Number(query.page);
  const limitRaw = query.limit === undefined ? defaultLimit : Number(query.limit);

  const page = Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  let limit = Number.isInteger(limitRaw) && limitRaw > 0 ? limitRaw : defaultLimit;
  if (limit > maxLimit) limit = maxLimit;

  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

export function pageMeta({ page, limit, total }) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}
