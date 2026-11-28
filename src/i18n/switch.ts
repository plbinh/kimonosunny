"use client";

import { useEffect, useRef } from "react";

import { LOCALE_COOKIE, type Locale } from "./config";

const handlers = new Set<() => void>();

/**
 * Runs `handler` right before the visitor switches language, so a page can keep
 * unfinished work (such as a booking in progress) across the switch.
 */
export function useBeforeLocaleSwitch(handler: () => void) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    const run = () => latest.current();
    handlers.add(run);
    return () => {
      handlers.delete(run);
    };
  }, []);
}

const ANCHOR_KEY = "sunny:scroll-anchor";

export type ScrollAnchor = { id: string; progress: number };

/** Sections are measured with their GSAP pin spacer, which holds the scroll length of a pinned section. */
const measure = (el: HTMLElement) => (el.closest<HTMLElement>(".pin-spacer") ?? el).getBoundingClientRect();

/** The section at the top of the screen, and how far into it the visitor has scrolled. */
function currentAnchor(): ScrollAnchor | null {
  let anchor: ScrollAnchor | null = null;
  for (const el of document.querySelectorAll<HTMLElement>("section[id], footer[id]")) {
    const rect = measure(el);
    if (rect.top <= 1) anchor = { id: el.id, progress: rect.height ? Math.min(1, -rect.top / rect.height) : 0 };
  }
  return anchor;
}

/** The section saved by the last language switch, if any. */
export function readScrollAnchor(): ScrollAnchor | null {
  try {
    const raw = window.sessionStorage.getItem(ANCHOR_KEY);
    return raw ? (JSON.parse(raw) as ScrollAnchor) : null;
  } catch {
    return null;
  }
}

export function clearScrollAnchor() {
  try {
    window.sessionStorage.removeItem(ANCHOR_KEY);
  } catch {
    // Nothing was stored.
  }
}

/**
 * Where to scroll on the new page so the visitor stays in the same section.
 * The other language has different text lengths, so the position is kept as a share of the section.
 */
export function scrollAnchorTarget(anchor: ScrollAnchor): number | null {
  const el = document.getElementById(anchor.id);
  if (!el) return null;
  const rect = measure(el);
  return rect.top + window.scrollY + anchor.progress * rect.height;
}

/** Remembers the choice for a year, the scroll position, and lets pages save their state. */
export function prepareLocaleSwitch(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
  const anchor = currentAnchor();
  try {
    if (anchor) window.sessionStorage.setItem(ANCHOR_KEY, JSON.stringify(anchor));
  } catch {
    // Without storage the new page simply opens at the top.
  }
  handlers.forEach((run) => run());
}
