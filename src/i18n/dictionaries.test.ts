import { describe, expect, it } from "vitest";

import { locales } from "./config";
import en from "./dictionaries/en";
import { dictionaries } from "./dictionaries/load";

type Leaves = Map<string, string>;

function leaves(value: unknown, path = "", out: Leaves = new Map()): Leaves {
  if (typeof value === "string") out.set(path, value);
  else if (Array.isArray(value)) value.forEach((item, i) => leaves(item, `${path}[${i}]`, out));
  else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) leaves(child, path ? `${path}.${key}` : key, out);
  }
  return out;
}

/** Plural forms differ between languages, so placeholders are compared per plural group, not per form. */
const groupOf = (path: string) => path.replace(/\.(zero|one|two|few|many|other)$/, "");

function placeholdersByGroup(dict: unknown) {
  const groups = new Map<string, Set<string>>();
  for (const [path, text] of leaves(dict)) {
    const set = groups.get(groupOf(path)) ?? new Set<string>();
    for (const match of text.matchAll(/\{(\w+)\}/g)) set.add(match[1]);
    groups.set(groupOf(path), set);
  }
  return groups;
}

describe.each(locales.filter((l) => l !== "en"))("%s dictionary", (locale) => {
  it("translates every text, with no empty strings", async () => {
    const dict = await dictionaries[locale]();
    const translated = new Set([...leaves(dict).keys()].map(groupOf));
    for (const [path, text] of leaves(dict)) expect(text.trim(), path).not.toBe("");
    for (const path of leaves(en).keys()) expect(translated, path).toContain(groupOf(path));
  });

  it("keeps the same {placeholders} as English", async () => {
    const dict = await dictionaries[locale]();
    const expected = placeholdersByGroup(en);
    const actual = placeholdersByGroup(dict);
    for (const [group, names] of expected) expect([...(actual.get(group) ?? [])].sort(), group).toEqual([...names].sort());
  });
});
