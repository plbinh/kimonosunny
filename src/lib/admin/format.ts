/** Dates and times for the admin, in Vietnamese and Tokyo time. */
const asUtc = (date: string) => new Date(`${date}T00:00:00Z`);

/** "Thứ Năm, 10/12/2026" */
export const dayTitle = (date: string) =>
  asUtc(date).toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" });

/** "tháng 12 năm 2026" */
export const monthTitle = (month: string) =>
  asUtc(`${month}-01`).toLocaleDateString("vi-VN", { month: "long", year: "numeric", timeZone: "UTC" });

/** "10/12" */
export const shortDate = (date: string) => `${Number(date.slice(8))}/${Number(date.slice(5, 7))}`;

/** A moment as "01/12 12:05" in Tokyo time. */
export const stamp = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Tokyo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Monday-first column of a date in a calendar. */
export const mondayIndex = (date: string) => (asUtc(date).getUTCDay() + 6) % 7;

export const shiftMonth = (month: string, delta: number) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
