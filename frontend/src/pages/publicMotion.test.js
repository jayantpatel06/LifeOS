import { act, useRef } from "react";
import { createRoot } from "react-dom/client";
import { revealProps, usePublicScroll, useScrollReveal } from "./publicMotion";

global.IS_REACT_ACT_ENVIRONMENT = true;

function TestHarness({ route = "/" }) {
  const ref = useRef(null);
  usePublicScroll();
  useScrollReveal(ref, route);
  return (
    <div ref={ref}>
      <h1 id="hero" {...revealProps("text", { enterDelay: 60 })}>
        Hero
      </h1>
      <article id="card" {...revealProps("row", { scrollDelay: 70 })}>
        Feature
      </article>
    </div>
  );
}

describe("publicMotion", () => {
  const originalMatchMedia = window.matchMedia;
  const originalIntersectionObserver = global.IntersectionObserver;
  const originalInnerHeight = window.innerHeight;

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    global.IntersectionObserver = originalIntersectionObserver;
    Object.defineProperty(window, "innerHeight", {
      value: originalInnerHeight,
      configurable: true,
    });
    document.documentElement.classList.remove("public-scroll");
  });

  function mockMatchMedia(reduced) {
    window.matchMedia = jest.fn().mockImplementation((query) => ({
      matches: query.includes("reduce") ? reduced : !reduced,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      addListener: jest.fn(),
      removeListener: jest.fn(),
    }));
  }

  test("toggles public-scroll class and reveals elements on mount and intersection", () => {
    mockMatchMedia(false);
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });

    let observerCallback;
    const observe = jest.fn();
    const unobserve = jest.fn();
    const disconnect = jest.fn();

    global.IntersectionObserver = jest.fn((cb) => {
      observerCallback = cb;
      return { observe, unobserve, disconnect };
    });

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    const originalGetBoundingClientRect =
      HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function () {
      if (this.id === "hero") return { top: 120 };
      if (this.id === "card") return { top: 1100 };
      return { top: 0 };
    };

    try {
      act(() => {
        root.render(<TestHarness />);
      });

      expect(document.documentElement.classList.contains("public-scroll")).toBe(
        true,
      );

      const hero = container.querySelector("#hero");
      const card = container.querySelector("#card");

      expect(hero.dataset.revealState).toBe("enter");
      expect(hero.style.getPropertyValue("--reveal-delay")).toBe("60ms");
      expect(card.dataset.revealState).toBe("wait");
      expect(card.style.getPropertyValue("--reveal-delay")).toBe("70ms");
      expect(observe).toHaveBeenCalledWith(card);

      act(() => {
        observerCallback([
          {
            isIntersecting: true,
            target: card,
            boundingClientRect: { top: 400 },
          },
        ]);
      });

      expect(card.dataset.revealState).toBe("in");
      expect(unobserve).toHaveBeenCalledWith(card);

      act(() => {
        root.unmount();
      });

      expect(document.documentElement.classList.contains("public-scroll")).toBe(
        false,
      );
      expect(disconnect).toHaveBeenCalled();
    } finally {
      HTMLElement.prototype.getBoundingClientRect = originalGetBoundingClientRect;
      container.remove();
    }
  });

  test("keeps all elements immediately visible when prefers-reduced-motion is reduce", () => {
    mockMatchMedia(true);
    global.IntersectionObserver = jest.fn();

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      act(() => {
        root.render(<TestHarness />);
      });

      expect(container.querySelector("#hero").dataset.revealState).toBe("in");
      expect(container.querySelector("#card").dataset.revealState).toBe("in");
      expect(global.IntersectionObserver).not.toHaveBeenCalled();

      act(() => {
        root.unmount();
      });
    } finally {
      container.remove();
    }
  });

  test("revealProps builds expected attributes", () => {
    expect(revealProps("card", { enterDelay: 220, scrollDelay: 70 })).toEqual({
      "data-reveal": "card",
      "data-enter-delay": "220",
      "data-scroll-delay": "70",
    });
  });
});
