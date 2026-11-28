import { describe, expect, it } from "vitest";

import { localePath, switchLocalePath } from "./paths";

describe("localePath", () => {
  it.each([
    ["/", "/ja"],
    ["/book", "/ja/book"],
    ["/book?plan=standard&look=Lace%2001", "/ja/book?plan=standard&look=Lace%2001"],
    ["?plan=kids", "/ja?plan=kids"],
  ])("prefixes %j", (path, expected) => {
    expect(localePath("ja", path)).toBe(expected);
  });
});

describe("switchLocalePath", () => {
  it.each([
    ["/en", "/ja"],
    ["/en/book", "/ja/book"],
    ["/ja/book/confirmation", "/en/book/confirmation"],
    ["/", "/ja"],
    ["/book", "/ja/book"],
  ])("moves %j to the other language", (pathname, expected) => {
    expect(switchLocalePath(pathname, pathname.startsWith("/ja") ? "en" : "ja")).toBe(expected);
  });
});
