import { createHash, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// The villa pages are private. They live outside `public` so that nothing,
// including the image optimizer, can serve them without this check.
// The password is HOUSE_PASSWORD. Without it, nobody gets in.

const FILES: Record<string, string> = {
  "index.html": "text/html; charset=utf-8",
  "plans.html": "text/html; charset=utf-8",
  "studio.html": "text/html; charset=utf-8",
  "tour.html": "text/html; charset=utf-8",
  "walk.html": "text/html; charset=utf-8",
  "source/plan-first.jpg": "image/jpeg",
  "source/plan-ground.jpg": "image/jpeg",
};

const PRIVATE = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };

const MAX_MISSES_PER_MINUTE = 30;
let misses = 0;
let windowStart = 0;

function tooManyMisses(): boolean {
  if (Date.now() - windowStart > 60_000) {
    windowStart = Date.now();
    misses = 0;
  }
  return misses >= MAX_MISSES_PER_MINUTE;
}

function isAllowed(header: string | null): boolean {
  const expected = process.env.HOUSE_PASSWORD;
  if (!expected || !header?.startsWith("Basic ")) return false;

  const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
  // Any username works, only the password counts.
  const given = decoded.slice(decoded.indexOf(":") + 1);
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(given), hash(expected));
}

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (tooManyMisses()) {
    return new Response("Too many tries. Wait a minute.", {
      status: 429,
      headers: { ...PRIVATE, "Retry-After": "60" },
    });
  }

  const header = request.headers.get("authorization");
  if (!isAllowed(header)) {
    if (header) misses++;
    return new Response("This page is private.", {
      status: 401,
      headers: { ...PRIVATE, "WWW-Authenticate": 'Basic realm="Private", charset="UTF-8"' },
    });
  }

  const name = (await params).path.join("/");
  if (!Object.hasOwn(FILES, name)) return new Response("Not found", { status: 404, headers: PRIVATE });

  const body = await readFile(join(process.cwd(), "private", "house", name));
  return new Response(new Uint8Array(body), { headers: { ...PRIVATE, "Content-Type": FILES[name] } });
}
