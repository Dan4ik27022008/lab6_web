import crypto from 'crypto';

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const CODE_LENGTH = 6;
const ALIAS_REGEX = /^[a-zA-Z0-9_-]{3,32}$/;
const RESERVED_CODES = new Set(['api', 'docs', 'health', 'favicon.ico']);

export function generateShortCode(length = CODE_LENGTH) {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return code;
}

export function isValidHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) {
    return false;
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    return Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function validateAlias(alias) {
  if (typeof alias !== 'string' || !ALIAS_REGEX.test(alias)) {
    return 'Alias має містити від 3 до 32 символів (латинські літери, цифри, дефіс або підкреслення).';
  }
  if (RESERVED_CODES.has(alias.toLowerCase())) {
    return `Alias "${alias}" є зарезервованим системним шляхом.`;
  }
  return null;
}

export function formatLinkResponse(row) {
  const baseUrl = (process.env.BASE_URL || 'http://localhost:8080').replace(/\/+$/, '');
  return {
    code: row.code,
    short_url: `${baseUrl}/${row.code}`,
    original_url: row.original_url,
    clicks: row.clicks,
    created_at: new Date(row.created_at).toISOString(),
  };
}
