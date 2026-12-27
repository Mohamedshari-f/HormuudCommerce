export function ok(res, data, statusCode = 200, meta = {}) {
  return res.status(statusCode).json({ success: true, data, ...meta });
}

export function fail(res, message, statusCode = 400, errors = []) {
  return res.status(statusCode).json({ success: false, message, errors });
}

export function paginationResult(items, total, page, limit) {
  return {
    items,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasNext: page * limit < total,
      hasPrev: page > 1,
    },
  };
}
