import { describe, expect, it } from "vitest";

import { interpolate, phraseChunks, plural } from "./text";

describe("interpolate", () => {
  it("fills placeholders and leaves unknown ones visible", () => {
    expect(interpolate("Pay {amount} by {time}", { amount: "¥3,600", time: "13:00" })).toBe("Pay ¥3,600 by 13:00");
    expect(interpolate("{count}名", { count: 2 })).toBe("2名");
    expect(interpolate("Hello {name}", {})).toBe("Hello {name}");
  });
});

describe("plural", () => {
  const guests = { one: "{count} guest", other: "{count} guests" };

  it("uses the plural rules of the language", () => {
    expect(plural("en", guests, 1)).toBe("1 guest");
    expect(plural("en", guests, 3)).toBe("3 guests");
    expect(plural("ja", { other: "{count}名" }, 1)).toBe("1名");
  });
});

describe("phraseChunks", () => {
  const text = "着物で巡る、とっておきの浅草。";

  it("keeps the text intact", () => {
    expect(phraseChunks(text, "ja").join("")).toBe(text);
  });

  it("never starts a chunk with a particle or punctuation, so lines do not break before them", () => {
    const chunks = phraseChunks(text, "ja");
    expect(chunks.length).toBeGreaterThan(2);
    for (const chunk of chunks.slice(1)) {
      expect(chunk).not.toMatch(/^[、。でのをにはが]/);
    }
  });

  it("does not leave a single kanji alone on a line", () => {
    const chunks = phraseChunks("あなたにぴったりの一着を", "ja");
    expect(chunks).not.toContain("一");
    expect(chunks.some((c) => c.includes("一着"))).toBe(true);
  });

  it("keeps a counter with its number", () => {
    const chunks = phraseChunks("浅草寺まで徒歩1分", "ja");
    expect(chunks.some((c) => c.endsWith("1分"))).toBe(true);
  });

  it.each([
    ["zh-hans", "穿着和服，漫步浅草。"],
    ["zh-hant", "穿著和服，漫步淺草。"],
  ] as const)("splits %s text into phrases without breaking before punctuation", (locale, chinese) => {
    const chunks = phraseChunks(chinese, locale);
    expect(chunks.join("")).toBe(chinese);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks.slice(1)) expect(chunk).not.toMatch(/^[，。、]/);
  });

  it("keeps opening brackets with the word that follows", () => {
    const chunks = phraseChunks("お店で「レース着物」を選ぶ", "ja");
    expect(chunks.join("")).toBe("お店で「レース着物」を選ぶ");
    expect(chunks.some((c) => c.endsWith("「"))).toBe(false);
  });
});
