export function getBackendInternalUrl(): string {
  const raw =
    process.env.BACKEND_API_INTERNAL_URL?.trim() ||
    process.env.API_BASE_URL?.trim() ||
    'http://127.0.0.1:4000';
  return raw.replace(/\/+$/, '');
}
