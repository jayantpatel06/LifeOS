import { useEffect, useLayoutEffect } from "react";

export function prefersReducedMotion() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Enables public-page smooth scrolling and matching light overscroll background
 * on <html> while mounted, without affecting the private workspace routes.
 */
export function usePublicScroll() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("public-scroll");
    return () => {
      root.classList.remove("public-scroll");
    };
  }, []);
}

// CSS keeps content visible without motion. Observe only below-fold elements.
export function useScrollReveal(containerRef, key) {
  useLayoutEffect(() => {
    const items = containerRef.current?.querySelectorAll("[data-reveal]");
    if (!items?.length) return;
    const immediate =
      prefersReducedMotion() || typeof IntersectionObserver === "undefined";
    let observer;
    const threshold = window.innerHeight * 0.94;
    for (const el of items) {
      const visible = immediate || el.getBoundingClientRect().top < threshold;
      const delay = visible ? el.dataset.enterDelay : el.dataset.scrollDelay;
      if (!immediate && delay)
        el.style.setProperty("--reveal-delay", delay + "ms");
      else el.style.removeProperty("--reveal-delay");
      el.dataset.revealState = immediate ? "in" : visible ? "enter" : "wait";
      if (visible) continue;
      observer ??= new IntersectionObserver(
        (entries) => {
          for (const { isIntersecting, target } of entries) {
            if (!isIntersecting) continue;
            target.dataset.revealState = "in";
            observer.unobserve(target);
          }
        },
        { rootMargin: "0px 0px -36px 0px" },
      );
      observer.observe(el);
    }
    return () => observer?.disconnect();
  }, [containerRef, key]);
}

export function revealProps(
  variant = "text",
  { enterDelay = 0, scrollDelay = 0 } = {},
) {
  const props = { "data-reveal": variant };
  if (enterDelay) props["data-enter-delay"] = String(enterDelay);
  if (scrollDelay) props["data-scroll-delay"] = String(scrollDelay);
  return props;
}
