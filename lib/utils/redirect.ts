const BASE = "http://same-site.invalid";

/**
 * Check a `?redirect=` value and return it only if it is a path on this site.
 * Anything else (`//host`, `/\host`, `javascript:`, encoded forms of these) gives null.
 */
export function getSafeRedirectPath(value: string | null | undefined): string | null {
  if (!value || value.length > 2000) return null;

  // Check every decoded layer, so `/%2Fhost` and `/%252Fhost` are caught too.
  let current = value;
  for (let depth = 0; ; depth++) {
    if (!isLocalPath(current)) return null;

    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return null;
    }

    if (decoded === current) break;
    if (depth === 4) return null;
    current = decoded;
  }

  const { pathname, search, hash } = new URL(value, BASE);
  return `${pathname}${search}${hash}`;
}

function isLocalPath(path: string): boolean {
  // Browsers read `\` as `/` and drop tabs and line breaks inside URLs.
  if (!path.startsWith("/") || path.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(path)) {
    return false;
  }

  try {
    const url = new URL(path, BASE);
    // `/..//host` turns into `//host` once the dots are resolved.
    return url.origin === BASE && !url.pathname.startsWith("//");
  } catch {
    return false;
  }
}
