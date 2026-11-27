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

export type KimonoItem = { name: string; image: StaticImageData };
export type KimonoCategory = {
  id: string;
  name: string;
  nameJa: string;
  total: number;
  items: KimonoItem[];
};

export const kimonoCategories: KimonoCategory[] = [
  {
    id: "furisode",
    name: "Furisode",
    nameJa: "振袖",
    total: 42,
    items: [
      { name: "Premium Furisode 01", image: furisode01 },
      { name: "Premium Furisode 02", image: furisode02 },
      { name: "Premium Furisode 03", image: furisode03 },
      { name: "Premium Furisode 04", image: furisode04 },
      { name: "Premium Furisode 05", image: furisode05 },
      { name: "Premium Furisode 06", image: furisode06 },
      { name: "Premium Furisode 07", image: furisode07 },
      { name: "Premium Furisode 08", image: furisode08 },
    ],
  },
  {
    id: "homongi",
    name: "Homongi",
    nameJa: "訪問着",
    total: 23,
    items: [
      { name: "Premium Homongi 01", image: homongi01 },
      { name: "Premium Homongi 02", image: homongi02 },
      { name: "Premium Homongi 03", image: homongi03 },
      { name: "Homongi 01", image: homongi04 },
      { name: "Homongi 02", image: homongi05 },
      { name: "Homongi 03", image: homongi06 },
      { name: "Homongi 04", image: homongi07 },
      { name: "Homongi 05", image: homongi08 },
    ],
  },
  {
    id: "modern",
    name: "Modern & Character",
    nameJa: "モダン",
    total: 11,
    items: [
      { name: "Hello Kitty Kimono", image: modern01 },
      { name: "Kuromi Kimono", image: modern02 },
      { name: "Cinnamoroll Kimono", image: modern03 },
      { name: "Melody Kimono", image: modern04 },
      { name: "Modern 01", image: modern05 },
      { name: "Modern 02", image: modern06 },
      { name: "Modern 03", image: modern07 },
      { name: "Modern 04", image: modern08 },
    ],
  },
  {
    id: "lace",
    name: "Lace",
    nameJa: "レース着物",
    total: 30,
    items: [
      { name: "Lace 01", image: lace01 },
      { name: "Lace 02", image: lace02 },
      { name: "Lace 03", image: lace03 },
      { name: "Lace 04", image: lace04 },
      { name: "Lace 05", image: lace05 },
      { name: "Lace 06", image: lace06 },
      { name: "Lace 07", image: lace07 },
      { name: "Lace 08", image: lace08 },
    ],
  },
  {
    id: "standard",
    name: "Standard",
    nameJa: "スタンダード",
    total: 32,
    items: [
      { name: "Standard 01", image: standard01 },
      { name: "Standard 02", image: standard02 },
      { name: "Standard 03", image: standard03 },
      { name: "Standard 04", image: standard04 },
      { name: "Standard 05", image: standard05 },
      { name: "Standard 06", image: standard06 },
      { name: "Standard 07", image: standard07 },
      { name: "Standard 08", image: standard08 },
    ],
  },
  {
    id: "yukata",
    name: "Yukata",
    nameJa: "浴衣",
    total: 60,
    items: [
      { name: "Yukata 01", image: yukata01 },
      { name: "Yukata 02", image: yukata02 },
      { name: "Yukata 03", image: yukata03 },
      { name: "Yukata 04", image: yukata04 },
      { name: "Yukata 05", image: yukata05 },
      { name: "Yukata 06", image: yukata06 },
      { name: "Yukata 07", image: yukata07 },
      { name: "Yukata 08", image: yukata08 },
    ],
  },
  {
    id: "men",
    name: "Men",
    nameJa: "メンズ",
    total: 20,
    items: [
      { name: "Men 01", image: men01 },
      { name: "Men 02", image: men02 },
      { name: "Men 03", image: men03 },
      { name: "Men 04", image: men04 },
      { name: "Men 05", image: men05 },
      { name: "Men 06", image: men06 },
      { name: "Men 07", image: men07 },
      { name: "Men 08", image: men08 },
    ],
  },
  {
    id: "kids",
    name: "Kids",
    nameJa: "キッズ",
    total: 19,
    items: [
      { name: "Kids 01", image: kids01 },
      { name: "Kids 02", image: kids02 },
      { name: "Kids 03", image: kids03 },
      { name: "Kids 04", image: kids04 },
      { name: "Kids 05", image: kids05 },
      { name: "Kids 06", image: kids06 },
      { name: "Kids 07", image: kids07 },
      { name: "Kids 08", image: kids08 },
    ],
  },
];

export const designCount = kimonoCategories.reduce((sum, c) => sum + c.total, 0);

export const designCountLabel = `${Math.floor(designCount / 10) * 10}+`;
