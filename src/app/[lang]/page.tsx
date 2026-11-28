import { BookingCta } from "@/components/BookingCta";
import { Collection } from "@/components/Collection";
import { Footer } from "@/components/Footer";
import { HairStyling } from "@/components/HairStyling";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { Intro } from "@/components/Intro";
import { Marquee } from "@/components/Marquee";
import { Photoshoot } from "@/components/Photoshoot";
import { Plans } from "@/components/Plans";
import { pageMetadata } from "@/i18n/metadata";

export function generateMetadata({ params }: PageProps<"/[lang]">) {
  return pageMetadata(params, "/", (meta) => ({ title: meta.homeTitle, description: meta.homeDescription }));
}

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Marquee />
        <Intro />
        <Plans />
        <Collection />
        <HairStyling />
        <Photoshoot />
        <BookingCta />
      </main>
      <Footer />
    </>
  );
}
