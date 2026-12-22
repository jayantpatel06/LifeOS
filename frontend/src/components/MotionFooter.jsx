import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUp, Cloud } from "lucide-react";
import { prefersReducedMotion, revealProps } from "../pages/publicMotion";
import "./motion-footer.css";

const MARQUEE_ITEMS = [
  "Local-first",
  "Private notes",
  "Daily focus",
  "Encrypted sync",
  "Zero trackers",
];

const SECONDARY_LINKS = [
  { label: "Features", to: "/#features" },
  { label: "Getting started", to: "/#getting-started" },
  { label: "Privacy", to: "/#privacy" },
];

function MagneticControl({ as: Component = Link, className = "", children, ...props }) {
  const ref = useRef(null);

  function handleMove(e) {
    if (prefersReducedMotion() || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    ref.current.style.setProperty("--mx", `${(dx * 5).toFixed(2)}px`);
    ref.current.style.setProperty("--my", `${(dy * 4).toFixed(2)}px`);
  }

  function handleLeave() {
    if (!ref.current) return;
    ref.current.style.removeProperty("--mx");
    ref.current.style.removeProperty("--my");
  }

  return (
    <Component
      ref={ref}
      className={`mf-magnetic ${className}`}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      {...props}
    >
      {children}
    </Component>
  );
}

export default function MotionFooter() {
  const marqueeText = MARQUEE_ITEMS.map((item) => `${item} ✦ `).join("");

  return (
    <footer className="mf-footer" aria-label="Footer">
      <div className="mf-bg" aria-hidden="true">
        <div className="mf-aurora" />
        <div className="mf-grid" />
        <div className="mf-watermark">LIFEOS</div>
      </div>

      <div className="mf-marquee-wrap" aria-hidden="true">
        <div className="mf-marquee-track">
          <span>{marqueeText}</span>
          <span>{marqueeText}</span>
        </div>
      </div>

      <div className="mf-center" {...revealProps("fade")}>

        <h2>Ready to begin?</h2>

        <div className="mf-primary-row">
          <MagneticControl className="mf-pill mf-pill-primary" to="/welcome">
            Open LifeOS
            <ArrowRight />
          </MagneticControl>
          <MagneticControl className="mf-pill mf-pill-glass" to="/login?sync=1">
            <Cloud />
            Sign in &amp; sync
          </MagneticControl>
        </div>

        <nav className="mf-secondary-row" aria-label="Footer links">
          {SECONDARY_LINKS.map((item) => (
            <MagneticControl
              key={item.to}
              className="mf-pill mf-pill-subtle"
              to={item.to}
            >
              {item.label}
            </MagneticControl>
          ))}
        </nav>
      </div>

      <div className="mf-bar">
        <p className="mf-copy">© 2026 LifeOS · Local-first workspace</p>

        <MagneticControl
          as="button"
          type="button"
          className="mf-pill mf-top-btn"
          aria-label="Back to top"
          title="Back to top"
          onClick={() =>
            window.scrollTo({
              top: 0,
              behavior: prefersReducedMotion() ? "auto" : "smooth",
            })
          }
        >
          <ArrowUp />
        </MagneticControl>
      </div>
    </footer>
  );
}
