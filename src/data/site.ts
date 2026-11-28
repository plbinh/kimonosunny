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
import { photoshoots, pricedPlans, type PlanGroupId, type PricedPlan } from "@/data/pricing";
import type { Dictionary } from "@/i18n/dictionaries/en";

export const BOOKING_PATH = "/book";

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

/** Section links in the header. Labels come from the dictionary (`nav`). */
export const navLinks: { href: string; key: keyof Dictionary["nav"] }[] = [
  { href: "#plans", key: "plans" },
  { href: "#collection", key: "collection" },
  { href: "#hair", key: "hair" },
  { href: "#photoshoot", key: "photoshoot" },
  { href: "#visit", key: "visit" },
];

export type PlanId = keyof Dictionary["plans"]["items"];

export const planImages: Record<PlanId, StaticImageData> = {
  yukata: planYukata,
  standard: planStandard,
  lace: planLace,
  homongi: planHomongi,
  furisode: planFurisode,
  "premium-furisode": planPremiumFurisode,
  "men-basic": planMenBasic,
  "men-hakama": planMenHakama,
  kids: planKids,
};

export type PlanGroup = { id: PlanGroupId; plans: (PricedPlan & { id: PlanId; image: StaticImageData })[] };

/** Plans by group, in price-list order. Names, notes and inclusions are in the dictionary. */
export const planGroups: PlanGroup[] = (["ladies", "men", "kids"] as const).map((group) => ({
  id: group,
  plans: pricedPlans
    .filter((plan) => plan.group === group)
    .map((plan) => ({ ...plan, id: plan.id as PlanId, image: planImages[plan.id as PlanId] })),
}));

const photoImages: Record<string, StaticImageData> = { "photo-30": photo30, "photo-60": photo60, "photo-90": photo90 };

export const photoPackages = photoshoots.map((shoot) => ({ ...shoot, image: photoImages[shoot.id] }));

/** Hair looks in order; their names are `hair.looks` in the dictionary. */
export const hairImages = [hair1, hair2, hair3, hair4, hair5, hair6];
