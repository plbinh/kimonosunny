import type { StaticImageData } from "next/image";

import planFurisode from "@/assets/images/plan-furisode.webp";
import planHomongi from "@/assets/images/plan-homongi.webp";
import planKids from "@/assets/images/plan-kids.webp";
import planLace from "@/assets/images/plan-lace.webp";
import planMenBasic from "@/assets/images/plan-men-basic.webp";
import planMenHakama from "@/assets/images/plan-men-hakama.webp";
import planPremiumFurisode from "@/assets/images/plan-premium-furisode.webp";
import planStandard from "@/assets/images/plan-standard.webp";
import planYukata from "@/assets/images/plan-yukata.webp";
import photo30 from "@/assets/images/photo-30.webp";
import photo60 from "@/assets/images/photo-60.webp";
import photo90 from "@/assets/images/photo-90.webp";
import hair1 from "@/assets/images/hair-1.webp";
import hair2 from "@/assets/images/hair-2.webp";
import hair3 from "@/assets/images/hair-3.webp";
import hair4 from "@/assets/images/hair-4.webp";
import hair5 from "@/assets/images/hair-5.webp";
import hair6 from "@/assets/images/hair-6.webp";
import { findPlan, formatPlanPrice } from "@/data/pricing";

export const BOOKING_PATH = "/book";

export const contact = {
  name: "Sunny Kimono Rental",
  address: "1-7-1 Hanakawado, Taito-ku, Tokyo",
  addressJa: "〒111-0033 東京都台東区花川戸1丁目7−1 Sunny Studio",
  email: "Sunny@kimono-rentals.com",
  phone: "+81 3-6826-2726",
  phoneHref: "tel:+81368262726",
  hours: "Monday – Sunday, 9am – 6pm",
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

export const navLinks = [
  { href: "#plans", label: "Plans" },
  { href: "#collection", label: "Collection" },
  { href: "#hair", label: "Hair styling" },
  { href: "#photoshoot", label: "Photoshoot" },
  { href: "#visit", label: "Visit us" },
];

export const highlights = [
  "Kimono rental in Asakusa",
  "Start from ¥3,980",
  "Hairstyling included",
  "All accessories free",
  "No hidden fees",
  "1 minute to Sensō-ji",
];

export type Plan = {
  id: string;
  name: string;
  price: string;
  note?: string;
  image: StaticImageData;
  includes: string[];
};

export type PlanGroup = { id: string; label: string; labelJa: string; plans: Plan[] };

function plan(id: string, image: StaticImageData, includes: string[]): Plan {
  const priced = findPlan(id);
  if (!priced) throw new Error(`Missing price for plan ${id}`);
  return { id, name: priced.name, price: formatPlanPrice(priced), note: priced.note, image, includes };
}

const ladiesIncludes = [
  "Obi & obi decoration",
  "Kimono underwear",
  "Japanese bag & sandals",
  "Hair styling & accessories",
  "Dressing assistance",
];

const menIncludes = ["Obi & accessory set", "Kimono underwear", "Japanese sandals", "Dressing assistance"];

export const planGroups: PlanGroup[] = [
  {
    id: "ladies",
    label: "Ladies",
    labelJa: "レディース",
    plans: [
      plan("yukata", planYukata, ["Yukata", "Obi", ...ladiesIncludes.slice(1)]),
      plan("standard", planStandard, ["Standard kimono", ...ladiesIncludes]),
      plan("lace", planLace, ["Lace kimono", "Layered collar & pearl obiage", ...ladiesIncludes]),
      plan("homongi", planHomongi, ["Formal homongi kimono", "Fukuro obi", ...ladiesIncludes.slice(1)]),
      plan("furisode", planFurisode, ["Long-sleeved furisode", "Fukuro obi", ...ladiesIncludes.slice(1)]),
      plan("premium-furisode", planPremiumFurisode, ["Premium furisode", "Premium accessory set", ...ladiesIncludes.slice(1)]),
    ],
  },
  {
    id: "men",
    label: "Men",
    labelJa: "メンズ",
    plans: [
      plan("men-basic", planMenBasic, ["Men's kimono", ...menIncludes]),
      plan("men-hakama", planMenHakama, ["Premium kimono with hakama", ...menIncludes]),
    ],
  },
  {
    id: "kids",
    label: "Kids",
    labelJa: "キッズ",
    plans: [plan("kids", planKids, ["Kids kimono", ...menIncludes])],
  },
];

export const planImages: Record<string, StaticImageData> = Object.fromEntries(
  planGroups.flatMap((g) => g.plans.map((p) => [p.id, p.image])),
);

export const photoPackages = [
  {
    duration: "30",
    price: "¥10,000",
    guests: "1 – 2 adults",
    shots: "70 – 80 shots",
    image: photo30,
  },
  {
    duration: "60",
    price: "¥20,000",
    guests: "1 – 4 adults",
    shots: "140 – 150 shots",
    image: photo60,
  },
  {
    duration: "90",
    price: "¥30,000",
    guests: "1 – 8 adults",
    shots: "200 – 220 shots",
    image: photo90,
  },
];

export const hairLooks = [
  { image: hair1, label: "Feather & pearl" },
  { image: hair2, label: "Silk blossom" },
  { image: hair3, label: "Dried flower bob" },
  { image: hair4, label: "Orchid low bun" },
  { image: hair5, label: "Crystal veil" },
  { image: hair6, label: "Dahlia braid" },
];
