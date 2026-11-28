/** Shop details, kept apart from site.ts so server code (emails, admin) does not load the images. */

/** Public address of the site, used for absolute links (canonical, hreflang, Open Graph). */
export const SITE_URL = "https://kimonosunny.phlybi.io.vn";

export const contact = {
  name: "Sunny Kimono Rental",
  address: "1-7-1 Hanakawado, Taito-ku, Tokyo",
  addressJa: "〒111-0033 東京都台東区花川戸1丁目7−1 Sunny Studio",
  email: "Sunny@kimono-rentals.com",
  phone: "+81 3-6826-2726",
  phoneHref: "tel:+81368262726",
  mapUrl:
    "https://www.google.com/maps/search/?api=1&query=1-7-1+Hanakawado+Taito-ku+Tokyo",
  social: [
    { label: "Instagram", href: "https://www.instagram.com/asakusa_kimono_sunny" },
    { label: "Facebook", href: "https://www.facebook.com/sunnykimonorentaljapan" },
  ],
  company: [
    ["会社名", "Gold Leaf 株式会社（ゴールドリーフ）"],
    ["代表取締役", "千葉 かいき"],
    ["資本金", "800万円"],
    ["設立", "令和6年2月20日"],
    ["事業内容", "着物レンタル・写真撮影スタジオ"],
  ] as const,
};
