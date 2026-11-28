import { describe, expect, it } from "vitest";

import { localeRedirects, type LocaleRedirect } from "./redirects";

/** Applies redirect rules the way Next.js does: first rule whose source and `has` conditions all match. */
function resolve(
  rules: LocaleRedirect[],
  request: { path: string; cookie?: string; acceptLanguage?: string },
) {
  const rule = rules.find(
    (r) =>
      r.source === request.path &&
      (r.has ?? []).every((condition) => {
        const value = condition.type === "cookie" ? request.cookie : request.acceptLanguage;
        if (value === undefined) return false;
        return condition.value === undefined || new RegExp(`^${condition.value}$`).test(value);
      }),
  );
  return rule?.destination ?? null;
}

const rules = localeRedirects(["/", "/book", "/book/confirmation"]);

describe("locale redirects", () => {
  it("sends visitors without a language preference to English", () => {
    expect(resolve(rules, { path: "/" })).toBe("/en");
    expect(resolve(rules, { path: "/book" })).toBe("/en/book");
  });

  it.each([
    ["ja", "/ja"],
    ["ja-JP,ja;q=0.9,en-US;q=0.8", "/ja"],
    ["ja-jp", "/ja"],
    ["en-US,en;q=0.9,ja;q=0.8", "/en"],
    ["ko-KR,ko;q=0.9,ja;q=0.8,en;q=0.7", "/ja"],
    ["ko-KR,ko;q=0.9,en-US;q=0.8,ja;q=0.7", "/en"],
    ["zh-TW, ja;q=0.9", "/ja"],
    ["vi-VN,vi;q=0.9", "/en"],
    ["jam", "/en"],
    ["*", "/en"],
  ])("picks the first supported language in %j", (acceptLanguage, destination) => {
    expect(resolve(rules, { path: "/", acceptLanguage })).toBe(destination);
  });

  it("prefers the language saved in the cookie over the browser language", () => {
    expect(resolve(rules, { path: "/", cookie: "en", acceptLanguage: "ja" })).toBe("/en");
    expect(resolve(rules, { path: "/book", cookie: "ja", acceptLanguage: "en-US" })).toBe("/ja/book");
  });

  it("ignores a cookie with an unknown language", () => {
    expect(resolve(rules, { path: "/", cookie: "xx", acceptLanguage: "ja" })).toBe("/ja");
  });

  it("keeps the rest of the path", () => {
    expect(resolve(rules, { path: "/book/confirmation", acceptLanguage: "ja" })).toBe("/ja/book/confirmation");
  });

  it("only uses temporary redirects, so a changed preference is never cached", () => {
    expect(rules.every((r) => r.permanent === false)).toBe(true);
  });
});
