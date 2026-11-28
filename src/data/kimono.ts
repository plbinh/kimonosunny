import type { StaticImageData } from "next/image";
import furisode01 from "@/assets/images/kimono/furisode-01.webp";
import furisode02 from "@/assets/images/kimono/furisode-02.webp";
import furisode03 from "@/assets/images/kimono/furisode-03.webp";
import furisode04 from "@/assets/images/kimono/furisode-04.webp";
import furisode05 from "@/assets/images/kimono/furisode-05.webp";
import furisode06 from "@/assets/images/kimono/furisode-06.webp";
import furisode07 from "@/assets/images/kimono/furisode-07.webp";
import furisode08 from "@/assets/images/kimono/furisode-08.webp";
import homongi01 from "@/assets/images/kimono/homongi-01.webp";
import homongi02 from "@/assets/images/kimono/homongi-02.webp";
import homongi03 from "@/assets/images/kimono/homongi-03.webp";
import homongi04 from "@/assets/images/kimono/homongi-04.webp";
import homongi05 from "@/assets/images/kimono/homongi-05.webp";
import homongi06 from "@/assets/images/kimono/homongi-06.webp";
import homongi07 from "@/assets/images/kimono/homongi-07.webp";
import homongi08 from "@/assets/images/kimono/homongi-08.webp";
import modern01 from "@/assets/images/kimono/modern-01.webp";
import modern02 from "@/assets/images/kimono/modern-02.webp";
import modern03 from "@/assets/images/kimono/modern-03.webp";
import modern04 from "@/assets/images/kimono/modern-04.webp";
import modern05 from "@/assets/images/kimono/modern-05.webp";
import modern06 from "@/assets/images/kimono/modern-06.webp";
import modern07 from "@/assets/images/kimono/modern-07.webp";
import modern08 from "@/assets/images/kimono/modern-08.webp";
import lace01 from "@/assets/images/kimono/lace-01.webp";
import lace02 from "@/assets/images/kimono/lace-02.webp";
import lace03 from "@/assets/images/kimono/lace-03.webp";
import lace04 from "@/assets/images/kimono/lace-04.webp";
import lace05 from "@/assets/images/kimono/lace-05.webp";
import lace06 from "@/assets/images/kimono/lace-06.webp";
import lace07 from "@/assets/images/kimono/lace-07.webp";
import lace08 from "@/assets/images/kimono/lace-08.webp";
import standard01 from "@/assets/images/kimono/standard-01.webp";
import standard02 from "@/assets/images/kimono/standard-02.webp";
import standard03 from "@/assets/images/kimono/standard-03.webp";
import standard04 from "@/assets/images/kimono/standard-04.webp";
import standard05 from "@/assets/images/kimono/standard-05.webp";
import standard06 from "@/assets/images/kimono/standard-06.webp";
import standard07 from "@/assets/images/kimono/standard-07.webp";
import standard08 from "@/assets/images/kimono/standard-08.webp";
import yukata01 from "@/assets/images/kimono/yukata-01.webp";
import yukata02 from "@/assets/images/kimono/yukata-02.webp";
import yukata03 from "@/assets/images/kimono/yukata-03.webp";
import yukata04 from "@/assets/images/kimono/yukata-04.webp";
import yukata05 from "@/assets/images/kimono/yukata-05.webp";
import yukata06 from "@/assets/images/kimono/yukata-06.webp";
import yukata07 from "@/assets/images/kimono/yukata-07.webp";
import yukata08 from "@/assets/images/kimono/yukata-08.webp";
import men01 from "@/assets/images/kimono/men-01.webp";
import men02 from "@/assets/images/kimono/men-02.webp";
import men03 from "@/assets/images/kimono/men-03.webp";
import men04 from "@/assets/images/kimono/men-04.webp";
import men05 from "@/assets/images/kimono/men-05.webp";
import men06 from "@/assets/images/kimono/men-06.webp";
import men07 from "@/assets/images/kimono/men-07.webp";
import men08 from "@/assets/images/kimono/men-08.webp";
import kids01 from "@/assets/images/kimono/kids-01.webp";
import kids02 from "@/assets/images/kimono/kids-02.webp";
import kids03 from "@/assets/images/kimono/kids-03.webp";
import kids04 from "@/assets/images/kimono/kids-04.webp";
import kids05 from "@/assets/images/kimono/kids-05.webp";
import kids06 from "@/assets/images/kimono/kids-06.webp";
import kids07 from "@/assets/images/kimono/kids-07.webp";
import kids08 from "@/assets/images/kimono/kids-08.webp";

import type { Dictionary } from "@/i18n/dictionaries/en";

export type KimonoSeries = keyof Dictionary["collection"]["series"];
export type KimonoCategoryId = keyof Dictionary["collection"]["categories"];

/** Names come from the dictionary: series name plus the design number, e.g. "Lace 03". */
export type KimonoItem = { series: KimonoSeries; number?: string; image: StaticImageData };
export type KimonoCategory = {
  id: KimonoCategoryId;
  /** Designs of this style in store. */
  total: number;
  items: KimonoItem[];
};

export const kimonoCategories: KimonoCategory[] = [
  {
    id: "furisode",
    total: 42,
    items: [
      { series: "premiumFurisode", number: "01", image: furisode01 },
      { series: "premiumFurisode", number: "02", image: furisode02 },
      { series: "premiumFurisode", number: "03", image: furisode03 },
      { series: "premiumFurisode", number: "04", image: furisode04 },
      { series: "premiumFurisode", number: "05", image: furisode05 },
      { series: "premiumFurisode", number: "06", image: furisode06 },
      { series: "premiumFurisode", number: "07", image: furisode07 },
      { series: "premiumFurisode", number: "08", image: furisode08 },
    ],
  },
  {
    id: "homongi",
    total: 23,
    items: [
      { series: "premiumHomongi", number: "01", image: homongi01 },
      { series: "premiumHomongi", number: "02", image: homongi02 },
      { series: "premiumHomongi", number: "03", image: homongi03 },
      { series: "homongi", number: "01", image: homongi04 },
      { series: "homongi", number: "02", image: homongi05 },
      { series: "homongi", number: "03", image: homongi06 },
      { series: "homongi", number: "04", image: homongi07 },
      { series: "homongi", number: "05", image: homongi08 },
    ],
  },
  {
    id: "modern",
    total: 11,
    items: [
      { series: "helloKitty", image: modern01 },
      { series: "kuromi", image: modern02 },
      { series: "cinnamoroll", image: modern03 },
      { series: "melody", image: modern04 },
      { series: "modern", number: "01", image: modern05 },
      { series: "modern", number: "02", image: modern06 },
      { series: "modern", number: "03", image: modern07 },
      { series: "modern", number: "04", image: modern08 },
    ],
  },
  {
    id: "lace",
    total: 30,
    items: [
      { series: "lace", number: "01", image: lace01 },
      { series: "lace", number: "02", image: lace02 },
      { series: "lace", number: "03", image: lace03 },
      { series: "lace", number: "04", image: lace04 },
      { series: "lace", number: "05", image: lace05 },
      { series: "lace", number: "06", image: lace06 },
      { series: "lace", number: "07", image: lace07 },
      { series: "lace", number: "08", image: lace08 },
    ],
  },
  {
    id: "standard",
    total: 32,
    items: [
      { series: "standard", number: "01", image: standard01 },
      { series: "standard", number: "02", image: standard02 },
      { series: "standard", number: "03", image: standard03 },
      { series: "standard", number: "04", image: standard04 },
      { series: "standard", number: "05", image: standard05 },
      { series: "standard", number: "06", image: standard06 },
      { series: "standard", number: "07", image: standard07 },
      { series: "standard", number: "08", image: standard08 },
    ],
  },
  {
    id: "yukata",
    total: 60,
    items: [
      { series: "yukata", number: "01", image: yukata01 },
      { series: "yukata", number: "02", image: yukata02 },
      { series: "yukata", number: "03", image: yukata03 },
      { series: "yukata", number: "04", image: yukata04 },
      { series: "yukata", number: "05", image: yukata05 },
      { series: "yukata", number: "06", image: yukata06 },
      { series: "yukata", number: "07", image: yukata07 },
      { series: "yukata", number: "08", image: yukata08 },
    ],
  },
  {
    id: "men",
    total: 20,
    items: [
      { series: "men", number: "01", image: men01 },
      { series: "men", number: "02", image: men02 },
      { series: "men", number: "03", image: men03 },
      { series: "men", number: "04", image: men04 },
      { series: "men", number: "05", image: men05 },
      { series: "men", number: "06", image: men06 },
      { series: "men", number: "07", image: men07 },
      { series: "men", number: "08", image: men08 },
    ],
  },
  {
    id: "kids",
    total: 19,
    items: [
      { series: "kids", number: "01", image: kids01 },
      { series: "kids", number: "02", image: kids02 },
      { series: "kids", number: "03", image: kids03 },
      { series: "kids", number: "04", image: kids04 },
      { series: "kids", number: "05", image: kids05 },
      { series: "kids", number: "06", image: kids06 },
      { series: "kids", number: "07", image: kids07 },
      { series: "kids", number: "08", image: kids08 },
    ],
  },
];

export const designCount = kimonoCategories.reduce((sum, c) => sum + c.total, 0);

/** Shown as "230+": rounded down so the claim stays true. */
export const designCountRounded = Math.floor(designCount / 10) * 10;

export function kimonoName(series: Dictionary["collection"]["series"], item: KimonoItem) {
  return item.number ? `${series[item.series]} ${item.number}` : series[item.series];
}
