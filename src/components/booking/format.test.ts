import { describe, expect, it } from "vitest";

import { formatDateLong, formatDateShort, formatMonth, weekdayLabels } from "./format";

describe("booking date formats", () => {
  it("writes dates the way each language does", () => {
    expect(formatDateLong("2026-12-02", "ja")).toBe("2026年12月2日水曜日");
    expect(formatDateLong("2026-12-02", "en")).toMatch(/^Wednesday,? 2 December 2026$/);
    expect(formatDateShort("2026-12-02", "ja")).toBe("12月2日(水)");
    expect(formatMonth("2026-12", "ja")).toBe("2026年12月");
    expect(formatMonth("2026-12", "en")).toBe("December 2026");
  });

  it("formats Korean and Chinese dates", () => {
    expect(formatMonth("2026-12", "ko")).toBe("2026년 12월");
    expect(formatMonth("2026-12", "zh-hans")).toBe("2026年12月");
    expect(formatDateLong("2026-12-02", "zh-hant")).toMatch(/^2026年12月2日 ?星期三$/);
    expect(weekdayLabels("ko")[0]).toBe("월");
    expect(weekdayLabels("zh-hans")[0]).toBe("周一");
  });

  it("labels the calendar columns from Monday", () => {
    expect(weekdayLabels("en")).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    expect(weekdayLabels("ja")).toEqual(["月", "火", "水", "木", "金", "土", "日"]);
  });
});
