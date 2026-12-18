export function parsePagination(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, offset: (page - 1) * limit };
}

export function isValidDateTime(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const normalized = value.includes('T') ? value : value.replace(' ', 'T');
  return !Number.isNaN(Date.parse(normalized));
}

export function text(value, max) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;
}
