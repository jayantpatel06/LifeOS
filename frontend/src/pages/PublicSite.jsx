import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Layers,
  ArrowRight,
  Sun,
  Notebook,
  Timer,
  Check,
  Star,
  Play,
  Pause,
  RotateCcw,
  Menu,
  X,
  LockKeyhole,
  Monitor,
  Sparkles,
  FileText,
  CalendarCheck,
  ShieldCheck,
  Cloud,
  Globe,
  HardDrive,
} from "lucide-react";
import MotionFooter from "../components/MotionFooter";
import { LifeOSWordmark } from "../components/LifeOSLogo";
import "./public.css";
import "./public-motion.css";
import {
  prefersReducedMotion,
  revealProps,
  usePublicScroll,
  useScrollReveal,
} from "./publicMotion";

const PRIVACY_ITEMS = [
  [
    Monitor,
    "Local mode",
    "Today and local notes live in encrypted IndexedDB inside this browser profile, keeping up to ten earlier versions per note.",
  ],
  [
    LockKeyhole,
    "End-to-end encrypted",
    "A separate sync password (never sent to the server) derives an AES-GCM key locally via PBKDF2-SHA256 to encrypt data before upload. Keep it safe — LifeOS cannot recover it.",
  ],
  [
    Layers,
    "Optional account",
    "Start without signing in. Enabling sync merges local data with your account and keeps a local copy after sign-out.",
  ],
  [
    Cloud,
    "Sync and backups",
    "Choose which categories sync across devices, or export a plain or password-protected JSON backup at any time.",
  ],
  [
    Sparkles,
    "Optional AI",
    "Use local Ollama or LM Studio, or connect your own OpenAI, Gemini, or Claude key directly from this browser — keys are never sent to LifeOS.",
  ],
  [
    Notebook,
    "Embedded media",
    "Local notes and links stay on this device. Embedded YouTube and Instagram media load directly from their hosting site.",
  ],
];

const GUIDE_STEPS = [
  [
    "Start on this device",
    "Open Today in the browser profile you plan to keep using. You can begin immediately without creating an account.",
  ],
  [
    "Capture a thought",
    "Choose Sticky and type “Weekend hike”. Press Shift + Enter to add a packing list, then Enter to pin it to Sticky Notes.",
  ],
  [
    "Turn it into a plan",
    "Switch to Task. Add “Plan weekend hike” and “Buy snacks” on separate lines. Star the first task to prioritize it.",
  ],
  [
    "Start a focus session",
    "Choose 10 minutes and press Play. Open the note, work out your route and check off the task when you’re done.",
  ],
  [
    "Keep a copy",
    "Use Backup and restore in Settings to export a JSON backup of your notes, tasks and focus data before switching browsers.",
  ],
  [
    "Sync when you’re ready",
    "Sign in and turn on Cloud sync with a separate sync password. Your account password logs you in; your sync password encrypts data locally and cannot be recovered.",
  ],
];

const NAV_LINKS = [
  { id: "features", label: "Features" },
  { id: "getting-started", label: "Getting started" },
  { id: "privacy", label: "Privacy" },
];

const FOCUS_BARS = [
  ["Mon", 56],
  ["Tue", 88],
  ["Wed", 64],
  ["Thu", 48],
  ["Fri", 30],
  ["Sat", 74],
  ["Sun", 52],
];

function Logo() {
  return (
    <Link className="site-logo" to="/">
      <LifeOSWordmark size={34} />
    </Link>
  );
}
function Start() {
  return (
    <Link className="site-primary" to="/welcome">
      Start on this device <ArrowRight />
    </Link>
  );
}
const examples = [
  "Sketch the garden layout",
  "Pick up seedlings",
  "Call the community garden",
];
function Preview() {
  const [done, setDone] = useState([2]);
  const [end, setEnd] = useState(0);
  const [left, setLeft] = useState(1500);
  const [notes, setNotes] = useState(false);
  const [draft, setDraft] = useState(
    "Plant basil by the kitchen window. Leave room for two pots of mint.",
  );
  useEffect(() => {
    if (!end) return;
    const id = setInterval(() => {
      const value = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(value);
      if (!value) setEnd(0);
    }, 300);
    return () => clearInterval(id);
  }, [end]);
  return (
    <section
      id="preview"
      aria-label="Interactive preview"
      className="site-preview"
    >
      <div className="preview-nav">
        <strong>
          <LifeOSWordmark size={28} />
        </strong>
        <button aria-pressed={!notes} onClick={() => setNotes(false)}>
          <Sun />
          Today
        </button>
        <button aria-pressed={notes} onClick={() => setNotes(true)}>
          <Notebook />
          Notes
        </button>
        <small>Interactive preview</small>
      </div>
      <div className="preview-art">
        <b>{notes ? "Garden notes" : "Good morning."}</b>
        <span>
          {notes
            ? "Personal notebook"
            : 3 - done.length + " open tasks · " + done.length + " completed"}
        </span>
      </div>
      <div className="preview-body">
        <section key={notes ? "notes" : "today"} className="preview-pane">
          {notes ? (
            <>
              <strong>Kitchen garden</strong>
              <textarea
                aria-label="Sample note"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
            </>
          ) : (
            <>
              <strong>My day</strong>
              {examples.map((t, i) => (
                <button
                  key={t}
                  aria-pressed={done.includes(i)}
                  onClick={() =>
                    setDone(
                      done.includes(i)
                        ? done.filter((n) => n !== i)
                        : [...done, i],
                    )
                  }
                >
                  <span>{done.includes(i) && <Check />}</span>
                  {t}
                  {i === 0 && <Star />}
                </button>
              ))}
            </>
          )}
        </section>
        <section>
          <strong>
            <Timer />
            Focus
          </strong>
          <p>
            {examples.find((_, i) => !done.includes(i)) || "Time for a break"}
          </p>
          <div>
            {String(Math.floor(left / 60)).padStart(2, "0")}:
            {String(left % 60).padStart(2, "0")}
            <button
              aria-label="Reset preview timer"
              onClick={() => {
                setEnd(0);
                setLeft(1500);
              }}
            >
              <RotateCcw />
            </button>
            <button
              aria-label={end ? "Pause preview timer" : "Start preview timer"}
              onClick={() => {
                if (!left) setLeft(1500);
                setEnd(end ? 0 : Date.now() + (left || 1500) * 1000);
              }}
            >
              {end ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
            </button>
          </div>
        </section>
      </div>
    </section>
  );
}

function scrollToSection(id) {
  const target = document.getElementById(id);
  if (target) {
    target.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start",
    });
  }
}

export default function PublicSite() {
  const { pathname, hash } = useLocation();
  const [menu, toggle] = useState(false);
  const siteRef = useRef(null);

  usePublicScroll();

  useLayoutEffect(() => {
    toggle(false);
    if (!hash) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [pathname, hash]);

  useEffect(() => {
    if (!hash) return;
    scrollToSection(hash.slice(1));
  }, [pathname, hash]);

  useEffect(() => {
    if (!menu) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") toggle(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menu]);

  useScrollReveal(siteRef, pathname);

  const links = NAV_LINKS.map(({ id, label }) => (
    <Link
      key={id}
      to={`/#${id}`}
      className={hash === `#${id}` ? "active" : undefined}
      onClick={() => {
        toggle(false);
        if (hash === `#${id}`) scrollToSection(id);
      }}
    >
      {label}
    </Link>
  ));

  return (
    <div ref={siteRef} className="site">
      <div aria-hidden="true" className="site-scroll-progress" />
      <header>
        <Logo />
        <nav className={menu ? "open" : ""}>{links}</nav>
        <Link className="site-open" to="/welcome">
          Open LifeOS <ArrowRight />
        </Link>
        <button
          className="site-menu"
          aria-label="Navigation"
          aria-expanded={menu}
          onClick={() => toggle(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </header>
      <main key={pathname}>
        <div className="site-hero">
          <span
            className="site-badge"
            {...revealProps("text", { enterDelay: 0 })}
          >
            <LockKeyhole />
            Local first · No account required
          </span>
          <h1 {...revealProps("text", { enterDelay: 60 })}>
            Your day, <em>in one place.</em>
          </h1>
          <p {...revealProps("text", { enterDelay: 120 })}>
            Capture ideas, plan your tasks and make time to focus. <br />
            LifeOS keeps it all together on your device.
          </p>
          <div
            className="site-buttons"
            {...revealProps("text", { enterDelay: 180 })}
          >
            <Start />
            <Link to="/login?sync=1">
              Sign in and sync devices <ArrowRight />
            </Link>
          </div>
        </div>
        <div {...revealProps("card", { enterDelay: 220 })}>
          <Preview />
        </div>

        {/* Features: Dark bento grid with #c6f24e visuals */}
        <section id="features" className="site-features site-section">
          <div className="section-heading">
            <small className="site-badge" {...revealProps("text")}>
              Features
            </small>
            <h2 {...revealProps("text")}>A day with LifeOS.</h2>
            <p className="site-lead" {...revealProps("text")}>
              From a passing thought to a finished task.
            </p>
          </div>

          <div className="bento-grid">
            <article className="bento-card bento-wide" {...revealProps("card")}>
              <div className="bento-copy">
                <h3>Capture a whole list in seconds</h3>
                <p>
                  Paste tasks into Today, one per line. Schedule future work in
                  Tasks or Planner. Unfinished work carries forward each
                  morning.
                </p>
              </div>
              <div className="bento-widget bento-wave" aria-hidden="true">
                <div className="bento-widget-top">
                  <strong>Today</strong>
                  <span>AUTO CARRYOVER</span>
                  <span>TOMORROW</span>
                </div>
                <svg className="bento-graph" viewBox="0 0 300 96" fill="none">
                  <defs>
                    <linearGradient id="bento-line" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#476c06" />
                      <stop offset="55%" stopColor="#7eb214" />
                      <stop offset="100%" stopColor="#a7dc2b" />
                    </linearGradient>
                    <linearGradient id="bento-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="#c6f24e"
                        stopOpacity="0.48"
                      />
                      <stop
                        offset="100%"
                        stopColor="#c6f24e"
                        stopOpacity="0.04"
                      />
                    </linearGradient>
                  </defs>
                  <line
                    x1="0"
                    y1="32"
                    x2="300"
                    y2="32"
                    stroke="rgba(13,17,28,0.08)"
                    strokeDasharray="3 4"
                  />
                  <line
                    x1="0"
                    y1="64"
                    x2="300"
                    y2="64"
                    stroke="rgba(13,17,28,0.08)"
                    strokeDasharray="3 4"
                  />
                  <path
                    d="M0 72 C36 68, 48 40, 80 48 C110 55, 122 22, 152 38 C184 54, 198 78, 224 62 C252 44, 266 16, 300 28 L300 96 L0 96 Z"
                    fill="url(#bento-fill)"
                  />
                  <path
                    d="M0 72 C36 68, 48 40, 80 48 C110 55, 122 22, 152 38 C184 54, 198 78, 224 62 C252 44, 266 16, 300 28"
                    stroke="url(#bento-line)"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="272"
                    cy="22"
                    r="5"
                    fill="#0d111c"
                    stroke="#c6f24e"
                    strokeWidth="2.5"
                  />
                </svg>
              </div>
            </article>

            <article
              className="bento-card bento-tall"
              {...revealProps("card", { scrollDelay: 60 })}
            >
              <div className="bento-copy">
                <h3>Give it ten minutes</h3>
                <p>
                  Choose a preset or set your own focus time. The timer keeps
                  running as you switch pages and adds finished minutes to
                  Today.
                </p>
              </div>
              <div className="bento-widget bento-bars" aria-hidden="true">
                <div className="bento-widget-top">
                  <strong>Focus</strong>
                  <span>10 · 25 · 45 MIN</span>
                </div>
                <div className="bento-bar-grid">
                  {FOCUS_BARS.map(([label, height]) => (
                    <div key={label} className="bento-bar-col">
                      <span style={{ height: `${height}%` }} />
                      <small>{label}</small>
                    </div>
                  ))}
                </div>
              </div>
            </article>

            <div className="bento-stack">
              <article
                className="bento-card bento-orbit-card"
                {...revealProps("card", { scrollDelay: 100 })}
              >
                <div className="bento-copy">
                  <h3>Pick one priority</h3>
                  <p>
                    Star a task to pin it to the top and surface matching local
                    notes, subpages, and @mentions right beside your work.
                  </p>
                </div>
                <div className="bento-orbit" aria-hidden="true">
                  <div className="bento-orbit-core">
                    <Star />
                  </div>
                  <span className="orbit-node n1">
                    <CalendarCheck />
                  </span>
                  <span className="orbit-node n2">
                    <Notebook />
                  </span>
                  <span className="orbit-node n3">
                    <Timer />
                  </span>
                  <span className="orbit-node n4">
                    <FileText />
                  </span>
                  <span className="orbit-node n5">
                    <Layers />
                  </span>
                  <span className="orbit-node n6">
                    <Check />
                  </span>
                </div>
              </article>

              <article
                className="bento-card bento-banner"
                {...revealProps("card", { scrollDelay: 140 })}
              >
                <Sparkles className="bento-star" aria-hidden="true" />
                <div>
                  <h3>Get a second opinion</h3>
                  <p>
                    Ask Ollama for a realistic plan or fall back to timed
                    blocks.
                  </p>
                </div>
                <Sparkles className="bento-star" aria-hidden="true" />
              </article>

              <article
                className="bento-card bento-strip"
                {...revealProps("card", { scrollDelay: 180 })}
              >
                <div className="bento-copy-inline">
                  <h3>Continue anywhere</h3>
                  <p>Encrypted Cloud sync keeps devices in step.</p>
                </div>
                <div className="bento-badges" aria-hidden="true">
                  <span>
                    <Monitor />
                  </span>
                  <span>
                    <Cloud />
                  </span>
                  <span>
                    <HardDrive />
                  </span>
                  <span>
                    <Globe />
                  </span>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Getting started: 2-column numbered step cards */}
        <section id="getting-started" className="site-guide site-section">
          <div className="guide-heading">
            <h2 {...revealProps("text")}>Your first five minutes</h2>
            <p {...revealProps("text")}>
              Try a small project you actually want to finish. Each step builds
              on the last without setup overhead.
            </p>
          </div>
          <div className="guide-grid">
            {GUIDE_STEPS.map(([title, copy], index) => (
              <article
                key={title}
                className="guide-card"
                {...revealProps("row", { scrollDelay: (index % 2) * 70 })}
              >
                <span className="guide-num" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3>{title}</h3>
                <p>{copy}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Privacy: Architectural 3x2 grid */}
        <section id="privacy" className="site-privacy site-section">
          <div className="section-heading">
            <small className="site-badge" {...revealProps("text")}>
              Privacy
            </small>
            <h2 {...revealProps("text")}>Where your data lives.</h2>
            <p className="site-lead" {...revealProps("text")}>
              What stays in your browser and when data leaves it.
            </p>
          </div>
          <div className="arch-grid">
            {PRIVACY_ITEMS.map(([Icon, title, copy], index) => (
              <article
                key={title}
                className="arch-cell"
                {...revealProps("row", { scrollDelay: (index % 3) * 60 })}
              >
                <div className="arch-pattern" aria-hidden="true" />
                <Icon />
                <h3>{title}</h3>
                <p>{copy}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
      <MotionFooter />
    </div>
  );
}
