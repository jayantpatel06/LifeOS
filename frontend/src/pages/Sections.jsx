import { Preferences } from "./Preferences";
import { useMemo, useState } from "react";
import { addDays, format, parseISO, startOfWeek } from "date-fns";
import { TaskRow } from "./DayControls";
import { Link, useOutletContext } from "react-router-dom";
import { ArrowRight, Bell, ChevronLeft, ChevronRight, Folder, Plus } from "lucide-react";
import { toast } from "sonner";
import { storage } from "../contexts/storage";
import { notesKey, scoped } from "../contexts/sync";
import { dateKey } from "./daily";
import { exportLocalData, mergeBackup, unprotect } from "./backup";
import { formatReminderTime } from "./Organizer";

function Entry({ placeholder, onSave }) {
  const [value, set] = useState("");
  return (
    <form
      className="item-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (value.trim() && (await onSave(value.trim()))) set("");
      }}
    >
      <input
        required
        autoComplete="off"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      <button className="primary">
        <Plus />
        Add
      </button>
    </form>
  );
}

function Planner({ day, save, today }) {
  const [selected, select] = useState(today);
  const date = parseISO(selected);
  const week = startOfWeek(date, { weekStartsOn: 1 });
  const move = (n) => select(dateKey(addDays(date, n)));
  const items = day.tasks.filter((t) => t.day === selected);
  const overdue = day.tasks.filter((t) => !t.done && t.day < today);
  const dayReminders = (day.planner || []).filter(
    (r) => r.type === "Reminder" && r.day === selected,
  );
  const dayProjects = (day.planner || []).filter(
    (r) => r.type === "Project" && r.day === selected && !r.done,
  );

  function rescheduleOverdue() {
    if (!overdue.length) return;
    if (
      save({
        tasks: day.tasks.map((t) =>
          !t.done && t.day < today ? { ...t, day: today } : t,
        ),
      })
    ) {
      select(today);
      toast.success(
        `Moved ${overdue.length} overdue ${overdue.length === 1 ? "task" : "tasks"} to today`,
      );
    }
  }

  return (
    <>
      {overdue.length > 0 && (
        <section className="day-box overdue-banner">
          <div className="day-row">
            <div>
              <h2>
                {overdue.length} overdue{" "}
                {overdue.length === 1 ? "task" : "tasks"}
              </h2>
              <small>Scheduled before today and still open.</small>
            </div>
            <button type="button" className="primary" onClick={rescheduleOverdue}>
              Move to today
            </button>
          </div>
        </section>
      )}
      <section className="day-box">
        <div className="day-row">
          <button
            type="button"
            aria-label="Previous week"
            onClick={() => move(-7)}
          >
            <ChevronLeft />
          </button>
          <input
            className="date-field"
            aria-label="Plan date"
            type="date"
            value={selected}
            onChange={(e) => e.target.value && select(e.target.value)}
          />
          <button
            type="button"
            aria-label="Next week"
            onClick={() => move(7)}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="week">
          {Array.from({ length: 7 }, (_, i) => {
            const d = addDays(week, i),
              key = dateKey(d);
            const openCount = day.tasks.filter(
              (t) => t.day === key && !t.done,
            ).length;
            const reminderCount = (day.planner || []).filter(
              (r) => r.type === "Reminder" && r.day === key && !r.done,
            ).length;
            const totalBadge = openCount + reminderCount;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={key === selected}
                aria-current={key === today ? "date" : undefined}
                onClick={() => select(key)}
              >
                {format(d, "EEE")}
                <b>{format(d, "d")}</b>
                <span
                  className={
                    "week-count" + (totalBadge > 0 ? " has-items" : "")
                  }
                  aria-label={
                    totalBadge > 0 ? `${totalBadge} scheduled` : "Nothing scheduled"
                  }
                >
                  {totalBadge > 0 ? totalBadge : ""}
                </span>
              </button>
            );
          })}
        </div>
        <div className="day-row">
          <h2>{format(date, "EEEE, MMMM d")}</h2>
          {selected !== today && (
            <button type="button" onClick={() => select(today)}>
              Today
            </button>
          )}
        </div>
        <Entry
          placeholder="Schedule a task"
          onSave={(title) =>
            save({
              tasks: [
                ...day.tasks,
                { id: crypto.randomUUID(), title, day: selected },
              ],
            })
          }
        />
        <ul>
          {items.map((task) => (
            <TaskRow key={task.id} task={task} />
          ))}
        </ul>
        {!items.length && <p>No tasks scheduled for this day.</p>}
      </section>
      {(dayReminders.length > 0 || dayProjects.length > 0) && (
        <section className="day-box">
          <div className="day-row">
            <h2>Also on this day</h2>
            <Link to="/sticky-notes?tab=reminders">
              Reminders &amp; projects <ArrowRight />
            </Link>
          </div>
          {dayReminders.map((r) => (
            <Link
              className="record"
              key={r.id}
              to="/sticky-notes?tab=reminders"
            >
              <span className="record-badge badge-amber" aria-hidden="true">
                <Bell />
              </span>
              <span>{r.title}</span>
              <small>
                {r.time ? formatReminderTime(r.time) : "Reminder"}
                {r.done ? " · Done" : ""}
              </small>
            </Link>
          ))}
          {dayProjects.map((p) => (
            <Link
              className="record"
              key={p.id}
              to="/sticky-notes?tab=projects"
            >
              <span className="record-badge badge-sky" aria-hidden="true">
                <Folder />
              </span>
              <span>{p.title}</span>
              <small>
                Project · {(p.steps || []).filter((s) => s.done).length}/
                {(p.steps || []).length} steps
              </small>
            </Link>
          ))}
        </section>
      )}
    </>
  );
}

const SHORTCUTS = [
  ["Ctrl / ⌘ + K", "Search notes in Notes"],
  ["/", "Insert blocks inside a note"],
  ["@", "Link or create a subpage inside a note"],
  [":", "Insert emoji inside a note"],
  ["Ctrl / ⌘ + F", "Find & replace inside a note"],
  ["Shift + Enter", "Add a new line in Today or Sticky capture"],
];

function WorkspaceSummary({ day, scope }) {
  const stats = useMemo(() => {
    let notesCount = 0;
    try {
      const notes = JSON.parse(
        storage.getItem(scoped(notesKey, scope)) || "[]",
      );
      notesCount = Array.isArray(notes) ? notes.length : 0;
    } catch {
      notesCount = 0;
    }
    const planner = day?.planner || [];
    const focusMin = (day?.sessions || []).reduce(
      (sum, s) => sum + (s.minutes || 0),
      0,
    );
    return [
      ["Notes", notesCount, "#75a817"],
      ["Open tasks", (day?.tasks || []).filter((t) => !t.done).length, "#2563eb"],
      ["Stickies", (day?.stickies || []).length, "#d97706"],
      ["Habits", planner.filter((r) => r.type === "Habit").length, "#ea580c"],
      ["Projects", planner.filter((r) => r.type === "Project").length, "#7c3aed"],
      ["Reminders", planner.filter((r) => r.type === "Reminder").length, "#0d9488"],
      ["Focus min", focusMin, "#65a30d"],
    ];
  }, [day, scope]);

  return (
    <section className="day-box">
      <h2>Workspace overview</h2>
      <div className="summary-grid">
        {stats.map(([label, value, color]) => (
          <div className="summary-cell" key={label}>
            <strong>{value}</strong>
            <span>
              <i style={{ background: color }} aria-hidden="true" />
              {label}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Sections({ section }) {
  const { day, save, today, scope } = useOutletContext();
  const [password, setPassword] = useState("");

  async function restore(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      let data = JSON.parse(await file.text());
      if (data.format === "lifeos-encrypted-1") {
        if (!password)
          return toast.error(
            "Enter the backup password before choosing the file.",
          );
        try {
          data = await unprotect(data, password);
          setPassword("");
        } catch {
          return toast.error("Incorrect password or damaged backup.");
        }
      }
      const noteTotal = Array.isArray(data.notes) ? data.notes.length : 0;
      const taskTotal = Array.isArray(data.day?.tasks)
        ? data.day.tasks.length
        : 0;
      if (
        window.confirm(
          `Add missing records (${noteTotal} notes, ${taskTotal} tasks, plus stickies and planner items) to this workspace? Existing records stay unchanged.`,
        )
      ) {
        mergeBackup(data, scope);
        toast.success("Backup merged");
      }
    } catch {
      toast.error(
        "Could not restore. Check the backup format and available storage.",
      );
    }
  }

  return (
    <main className="section-page">
      <h1>{section}</h1>
      {section === "Planner" && <Planner {...{ day, save, today }} />}
      {section === "Settings" && (
        <>
          <Preferences />
          <WorkspaceSummary day={day} scope={scope} />
          <section className="day-box">
            <h2>Backup and restore</h2>
            <p>
              Export notes, stickies, task lists, planner and focus
              sessions. Keep the JSON file private. Use a password of 12 or more
              characters for an encrypted export. Enter it again before
              restoring. Restoring adds missing records and skips existing IDs.
            </p>
            <div className="backup-row">
              <input
                type="password"
                autoComplete="off"
                placeholder="Optional backup password (12+ chars)"
                aria-label="Backup password"
                className="date-field backup-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                className="primary"
                disabled={!!password && password.length < 12}
                onClick={async () => {
                  if (await exportLocalData(scope, password)) setPassword("");
                }}
              >
                {password ? "Export encrypted" : "Export JSON"}
              </button>
              <label className="soft backup-restore-btn">
                Restore backup
                <input
                  className="sr-only"
                  type="file"
                  accept=".json"
                  onChange={restore}
                />
              </label>
            </div>
          </section>
          <section className="day-box">
            <h2>Keyboard shortcuts</h2>
            <ul className="shortcut-list">
              {SHORTCUTS.map(([keys, desc]) => (
                <li key={keys}>
                  <span>{desc}</span>
                  <kbd>{keys}</kbd>
                </li>
              ))}
            </ul>
          </section>
          <section className="day-box">
            <h2>Privacy</h2>
            <p>
              Device records are encrypted in IndexedDB with a key held by this
              browser. Use your device lock to protect access. Anyone using this
              browser profile can open your workspace.
            </p>{" "}
            <Link to="/#privacy">Privacy and storage →</Link>
          </section>
        </>
      )}
    </main>
  );
}
