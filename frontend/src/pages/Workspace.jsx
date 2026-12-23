import { dateKey } from "./daily";
import { useReminders } from "./Organizer";
import { toast } from "sonner";
import { storage } from "../contexts/storage";
import { useEffect, useState, useRef, useCallback } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Sun,
  ListChecks,
  Flame,
  StickyNote,
  Notebook,
  CalendarDays,
  Sparkles,
  Settings,
  User,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Timer,
  X,
} from "lucide-react";
import { LifeOSMark } from "../components/LifeOSLogo";
import { useAuth } from "../contexts/AuthContext";
import { DeviceSync, SyncControl, useDevice } from "../contexts/DeviceSync";
import { dayKey, notesKey, scoped, store } from "../contexts/sync";
import { migrateStickies } from "../contexts/stickyMigration";
import "./workspace.css";
import "./notes.css";
import "./today.css";

const primaryTabs = [
  ["Today", Sun, "/today", "Today"],
  ["Tasks", ListChecks, "/tasks", "Tasks"],
  ["Notes", Notebook, "/notes", "Notes"],
  ["Sticky Notes", StickyNote, "/sticky-notes", "Sticky"],
];

const secondaryTabs = [
  ["Habits", Flame, "/habits"],
  ["Planner", CalendarDays, "/planner"],
  ["Ask AI", Sparkles, "/ask-ai"],
  ["Settings", Settings, "/settings"],
];

export default function Workspace() {
  return (
    <DeviceSync>
      <WorkspaceLayout />
    </DeviceSync>
  );
}

function loadDay(key) {
  try {
    return JSON.parse(storage.getItem(key)) || { tasks: [], sessions: [] };
  } catch {
    return null;
  }
}

// The layout stays mounted across routes and is keyed by the device profile.
function useDay(scope) {
  const key = scoped(dayKey, scope);
  const [day, setDay] = useState(() => loadDay(key));
  const latest = useRef(day);
  function update(value) {
    latest.current = value;
    setDay(value);
  }
  useEffect(() => {
    function sync(event) {
      if (event.key === key) update(loadDay(key));
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [key]);
  const save = useCallback(
    (change) => {
      if (!latest.current) return false;
      const next = { ...latest.current, ...change };
      try {
        store(key, next);
        update(next);
        return true;
      } catch {
        toast.error("Storage full. Export your data before clearing space.");
        return false;
      }
    },
    [key],
  );
  useEffect(() => {
    const current = latest.current;
    if (!current || current.stickiesMigrated) return;
    try {
      const notes = JSON.parse(
        storage.getItem(scoped(notesKey, scope)) || "[]",
      );
      save(migrateStickies(current, notes));
    } catch {
      toast.error("Could not read saved notes. Your data is unchanged.");
    }
  }, [scope, save]);
  // The timer continues across tabs within the workspace.
  const end = day?.timer?.end;
  useEffect(() => {
    if (!end) return;
    function finish() {
      const current = latest.current;
      if (current?.timer?.end !== end || Date.now() < end) return;
      if (
        save({
          timer: null,
          sessions: [
            ...current.sessions,
            {
              id: crypto.randomUUID(),
              day: dateKey(new Date(end)),
              minutes: current.timer.duration / 60,
            },
          ],
        })
      )
        toast.success("Focus session complete. Take a break.");
    }
    const timeout = setTimeout(finish, Math.max(0, end - Date.now()));
    window.addEventListener("focus", finish);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("focus", finish);
    };
  }, [end, save]);
  useReminders(day?.planner);
  return { day, readDay: () => latest.current, save };
}

function useLiveTimerLabel(end) {
  const [label, setLabel] = useState("");
  useEffect(() => {
    if (!end) {
      setLabel("");
      return undefined;
    }
    function tick() {
      const secs = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLabel(
        `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`,
      );
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [end]);
  return label;
}

function WorkspaceLayout() {
  const { scope } = useDevice();
  const workspaceDay = useDay(scope);
  const [messages, setMessages] = useState([]);
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const timerLabel = useLiveTimerLabel(workspaceDay.day?.timer?.end);
  const [collapsed, setCollapsed] = useState(() => {
    const saved = localStorage.getItem("lifeos.sidebarCollapsed");
    return saved === null
      ? window.matchMedia("(min-width: 901px) and (max-width: 1119px)").matches
      : saved === "true";
  });
  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";
  function toggleSidebar() {
    setCollapsed(!collapsed);
    localStorage.setItem("lifeos.sidebarCollapsed", String(!collapsed));
  }
  const accountName = user?.username || user?.email || "Local device";
  const initial = accountName.trim().charAt(0).toUpperCase();
  const moreActive = secondaryTabs.some(([, , to]) => pathname === to);
  const desktopClass = ({ isActive }) =>
    "rail-desktop-only" + (isActive ? " active" : "");

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <div className="workspace">
      <aside className="rail" data-collapsed={collapsed} aria-label="Workspace">
        <div className="rail-header">
          <NavLink className="rail-brand" to="/today">
            <LifeOSMark size={28} />
            <span className="rail-label">LifeOS</span>
          </NavLink>
          <button
            className="rail-toggle"
            type="button"
            aria-label={toggleLabel}
            title={toggleLabel}
            aria-expanded={!collapsed}
            aria-controls="workspace-links"
            onClick={toggleSidebar}
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </button>
        </div>

        <nav className="rail-links" id="workspace-links">
          {primaryTabs.map(([name, Icon, to, short]) => (
            <NavLink key={to} to={to} title={name}>
              <Icon />
              <span className="rail-label rail-label-full">{name}</span>
              <span className="rail-label rail-label-short">{short}</span>
            </NavLink>
          ))}
          {secondaryTabs.map(([name, Icon, to]) => (
            <NavLink key={to} className={desktopClass} to={to} title={name}>
              <Icon />
              <span className="rail-label">{name}</span>
            </NavLink>
          ))}
          <button
            type="button"
            className={
              "rail-more-btn" + (menuOpen || moreActive ? " active" : "")
            }
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X /> : <Menu />}
            <span className="rail-label">Menu</span>
          </button>
        </nav>

        <div className="rail-foot">
          {timerLabel && (
            <NavLink
              className="rail-timer-pill"
              to="/today"
              title="Focus timer running — open Today"
              aria-label={`Focus timer ${timerLabel} remaining`}
            >
              <Timer />
              <span className="rail-label">{timerLabel}</span>
            </NavLink>
          )}
          <SyncControl />
          <NavLink
            className="rail-profile"
            to={user ? "/settings" : "/login?sync=1"}
            title={accountName}
          >
            <span className="rail-avatar" aria-hidden="true">
              {user ? initial : <User />}
            </span>
            <span className="rail-label">{accountName}</span>
          </NavLink>
        </div>
      </aside>

      {menuOpen && (
        <>
          <button
            type="button"
            className="rail-more-backdrop"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
          />
          <nav
            id="mobile-nav-menu"
            className="rail-more-sheet"
            aria-label="More workspace links"
          >
            {secondaryTabs.map(([name, Icon, to]) => (
              <NavLink key={to} to={to} onClick={() => setMenuOpen(false)}>
                <Icon />
                <span>{name}</span>
              </NavLink>
            ))}
            <div className="rail-more-divider" />
            <NavLink
              to={user ? "/settings" : "/login?sync=1"}
              onClick={() => setMenuOpen(false)}
            >
              <span className="rail-avatar" aria-hidden="true">
                {user ? initial : <User />}
              </span>
              <span>{user ? accountName : "Sign in & sync"}</span>
            </NavLink>
          </nav>
        </>
      )}

      <div className="workspace-pane">
        <Outlet
          context={{
            ...workspaceDay,
            messages,
            setMessages,
            timerLabel,
          }}
        />
      </div>
    </div>
  );
}
