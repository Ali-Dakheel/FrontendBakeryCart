import assert from "node:assert/strict";
import { test } from "node:test";
import { getSafeRedirectPath } from "./redirect.ts";

const allowed = [
  ["/", "/"],
  ["/checkout", "/checkout"],
  ["/orders/12", "/orders/12"],
  ["/products?sort=-price&page=2#top", "/products?sort=-price&page=2#top"],
  ["/products?search=a%2Fb%20c", "/products?search=a%2Fb%20c"],
  ["/categories/%D8%AE%D8%A8%D8%B2", "/categories/%D8%AE%D8%A8%D8%B2"],
];

const blocked = [
  null,
  undefined,
  "",
  "checkout",
  "https://evil.example",
  "javascript:alert(1)",
  "//evil.example",
  "///evil.example",
  "/\\evil.example",
  "\\\\evil.example",
  "/\t/evil.example",
  "/\n/evil.example",
  " //evil.example",
  "/%2Fevil.example",
  "/%2fevil.example",
  "%2F%2Fevil.example",
  "/%5Cevil.example",
  "/%252Fevil.example",
  "/%25252Fevil.example",
  "/%09/evil.example",
  "/..//evil.example",
  "/.//evil.example",
  "/%2e%2e//evil.example",
  "/%2e%2e%2f%2fevil.example",
  "/%zz",
  `/${"a".repeat(3000)}`,
];

for (const [value, expected] of allowed) {
  test(`allows ${value}`, () => assert.equal(getSafeRedirectPath(value), expected));
}

for (const value of blocked) {
  test(`blocks ${JSON.stringify(value)?.slice(0, 40)}`, () => assert.equal(getSafeRedirectPath(value), null));
}

test("an accepted path stays on this site after the locale is added", () => {
  for (const [value] of allowed) {
    assert.equal(new URL(`/en${getSafeRedirectPath(value)}`, "https://shop.example").host, "shop.example");
  }
});
