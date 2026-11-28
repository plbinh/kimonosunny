export type PlanGroupId = "ladies" | "men" | "kids";

/** Prices and rules. Names here are the English record names; the site shows the dictionary's. */
export type PricedPlan = {
  id: string;
  group: PlanGroupId;
  name: string;
  price: number;
  maxPrice?: number;
  seasonalMonths?: readonly number[];
};

export type Photoshoot = {
  id: string;
  name: string;
  minutes: number;
  price: number;
  maxGuests: number;
  shots: readonly [number, number];
};

export const pricedPlans: readonly PricedPlan[] = [
  { id: "yukata", group: "ladies", name: "Yukata", price: 5000, seasonalMonths: [6, 7, 8, 9] },
  { id: "standard", group: "ladies", name: "Standard Kimono", price: 6000 },
  { id: "lace", group: "ladies", name: "Lace Kimono", price: 9000 },
  { id: "homongi", group: "ladies", name: "Homongi", price: 9000 },
  { id: "furisode", group: "ladies", name: "Furisode", price: 15000 },
  { id: "premium-furisode", group: "ladies", name: "Premium Furisode", price: 20000, maxPrice: 30000 },
  { id: "men-basic", group: "men", name: "Men Basic Kimono", price: 6000 },
  { id: "men-hakama", group: "men", name: "Men Premium Hakama", price: 9000 },
  { id: "kids", group: "kids", name: "Kids Kimono", price: 6000 },
];

export const photoshoots: readonly Photoshoot[] = [
  { id: "photo-30", name: "30-minute photoshoot", minutes: 30, price: 10000, maxGuests: 2, shots: [70, 80] },
  { id: "photo-60", name: "60-minute photoshoot", minutes: 60, price: 20000, maxGuests: 4, shots: [140, 150] },
  { id: "photo-90", name: "90-minute photoshoot", minutes: 90, price: 30000, maxGuests: 8, shots: [200, 220] },
];

export function findPlan(id: string) {
  return pricedPlans.find((p) => p.id === id);
}

export function findPhotoshoot(id: string) {
  return photoshoots.find((p) => p.id === id);
}

export function formatYen(amount: number) {
  return `¥${amount.toLocaleString("en-US")}`;
}

export function formatPlanPrice(plan: PricedPlan) {
  return plan.maxPrice ? `${formatYen(plan.price)} – ${formatYen(plan.maxPrice)}` : formatYen(plan.price);
}
