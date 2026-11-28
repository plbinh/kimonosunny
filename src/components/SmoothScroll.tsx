"use client";

import Lenis from "lenis";
import { createContext, useContext, useEffect, useRef, type ReactNode, type RefObject } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import { clearScrollAnchor, readScrollAnchor, scrollAnchorTarget } from "@/i18n/switch";
import { gsap, ScrollTrigger } from "@/lib/gsap";

const LenisContext = createContext<RefObject<Lenis | null>>({ current: null });

export function useLenis() {
  return useContext(LenisContext);
}

export function scrollToTarget(lenis: RefObject<Lenis | null>, target: string) {
  const el = document.querySelector<HTMLElement>(target);
  if (!el) return;
  if (lenis.current) {
    lenis.current.scrollTo(el, { offset: target === "#top" ? 0 : -72, duration: 1.4 });
  } else {
    el.scrollIntoView({ behavior: "smooth" });
  }
}

export function SmoothScroll({ children }: { children: ReactNode }) {
  const lenis = useRef<Lenis | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    let lastHeight = document.body.offsetHeight;
    const observer = new ResizeObserver(() => {
      const height = document.body.offsetHeight;
      if (height === lastHeight) return;
      lastHeight = height;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => ScrollTrigger.refresh(), 120);
    });
    observer.observe(document.body);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const instance = new Lenis({ lerp: 0.09, autoRaf: false });
    instance.on("scroll", ScrollTrigger.update);
    const raf = (time: number) => instance.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    lenis.current = instance;

    return () => {
      gsap.ticker.remove(raf);
      instance.destroy();
      lenis.current = null;
    };
  }, []);

  // After a language switch, return to the section the visitor was reading.
  const { locale } = useI18n();
  useEffect(() => {
    const anchor = readScrollAnchor();
    if (!anchor) return;
    const frame = requestAnimationFrame(() => {
      clearScrollAnchor();
      ScrollTrigger.refresh();
      const target = scrollAnchorTarget(anchor);
      if (target === null) return;
      if (lenis.current) lenis.current.scrollTo(target, { immediate: true, force: true });
      else window.scrollTo(0, target);
    });
    return () => cancelAnimationFrame(frame);
  }, [locale]);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}
