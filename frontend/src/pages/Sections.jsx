import { Tools, Files, PlannerDetails, Insights } from "./Organizer";
import { Preferences } from "./Preferences";
import { useState } from "react";
import { addDays, format, parseISO, startOfWeek } from "date-fns";
import { Link } from "react-router-dom";
import { FileText, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { dateKey } from "./daily";
import { SyncControl } from "../contexts/DeviceSync";
import { exportLocalData, mergeBackup, unprotect } from "./backup";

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
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      <button className="primary">Add</button>
    </form>
  );
}

function NoteLink({ note }) {
  return (
    <Link className="record" to={"/notes?id=" + encodeURIComponent(note.id)}>
      <FileText />
      <span>{note.title || "Untitled"}</span>
      <small>{note.categories?.[0] || "Notes"}</small>
    </Link>
  );
}

function Planner({ day, save, row, today }) {
  const [selected, select] = useState(today);
  const date = parseISO(selected);
  const week = startOfWeek(date, { weekStartsOn: 1 });
  const move = (n) => select(dateKey(addDays(date, n)));
  const items = day.tasks.filter((t) => t.day === selected);
  return (
    <>
      <section className="day-box">
        <div className="day-row">
          <button aria-label="Previous week" onClick={() => move(-7)}>
            <ChevronLeft />
          </button>
          <input
            className="date-field"
            aria-label="Plan date"
            type="date"
            value={selected}
            onChange={(e) => e.target.value && select(e.target.value)}
          />
          <button aria-label="Next week" onClick={() => move(7)}>
            <ChevronRight />
          </button>
        </div>
        <div className="week">
          {Array.from({ length: 7 }, (_, i) => {
            const d = addDays(week, i),
              key = dateKey(d);
            return (
              <button
                key={key}
                aria-pressed={key === selected}
                onClick={() => select(key)}
              >
                {format(d, "EEE")}
                <b>{format(d, "d")}</b>
                <i
                  style={{
                    opacity: day.tasks.some((t) => t.day === key && !t.done)
                      ? 1
                      : 0,
                  }}
                />
              </button>
            );
          })}
        </div>
        <div className="day-row">
          <h2>{format(date, "EEEE, MMMM d")}</h2>
          <button onClick={() => select(today)}>Today</button>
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
        <ul>{items.map(row)}</ul>
        {!items.length && <p>No tasks scheduled.</p>}
      </section>
      <PlannerDetails day={day} save={save} date={selected} />
    </>
  );
}

function Timeline({ day, today, notes, create }) {
  const groups = new Map();
  function group(key) {
    if (!groups.has(key)) groups.set(key, { notes: [], tasks: [], minutes: 0 });
    return groups.get(key);
  }
  group(today);
  for (const n of notes)
    if (n.created_at && Number.isFinite(Date.parse(n.created_at)))
      group(dateKey(new Date(n.created_at))).notes.push(n);
  for (const t of day.tasks) if (t.done) group(t.done).tasks.push(t);
  for (const s of day.sessions) group(s.day).minutes += s.minutes;
  return (
    <>
      <Insights {...{ notes, day, today }} />
      {[...groups.keys()]
        .sort()
        .reverse()
        .map((key) => {
          const g = groups.get(key);
          return (
            <section key={key} className="day-box">
              <h2>{format(parseISO(key), "EEEE, MMMM d, yyyy")}</h2>
              <p>
                {g.tasks.length} completed · {g.minutes} focus minutes ·{" "}
                {g.notes.length} notes
              </p>
              {key === today && (
                <Entry
                  placeholder="Write a daily reflection"
                  onSave={(title) =>
                    create({
                      title,
                      content: "",
                      categories: ["Journal"],
                      tags: [],
                    })
                  }
                />
              )}
              {g.tasks.map((t) => (
                <div className="record" key={t.id}>
                  ✓ {t.title}
                </div>
              ))}
              {g.notes.map((n) => (
                <NoteLink key={n.id} note={n} />
              ))}
            </section>
          );
        })}
    </>
  );
}

export default function Sections({
  section,
  notes,
  create,
  day,
  save,
  row,
  today,
  scope,
}) {
  const [password, setPassword] = useState("");
  if (!notes) return null;
  const inbox =
    section === "Inbox" &&
    notes.filter(
      (n) => n.categories?.[0] === "Inbox" || n.categories?.[0] === "Web clips",
    );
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
      if (
        window.confirm(
          "Add missing records to this workspace? Existing records stay unchanged. Enabled sync will include restored items.",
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
      {section === "Inbox" && (
        <section className="day-box">
          <h2>Quick notes and web clips</h2>
          <Entry
            placeholder="Capture a thought"
            onSave={(title) =>
              create({ title, content: "", categories: ["Inbox"], tags: [] })
            }
          />
          {inbox.map((n) => (
            <NoteLink key={n.id} note={n} />
          ))}
          {!inbox.length && (
            <p>Notes captured in Today and new web clips will appear here.</p>
          )}
        </section>
      )}
      {section === "Inbox" && <Files {...{ day, save, today }} />}
      {section === "Tools" && <Tools {...{ day, save, today }} />}
      {section === "Planner" && <Planner {...{ day, save, row, today }} />}
      {section === "Timeline" && (
        <Timeline {...{ day, today, notes, create }} />
      )}
      {section === "Settings" && (
        <>
          <Preferences />
          <section className="day-box">
            <h2>Cloud sync</h2>
            <p>
              Work offline or connect your devices. Your browser keeps a local
              copy.
            </p>
            <SyncControl />
          </section>
          <section className="day-box">
            <h2>Backup and restore</h2>
            <p>
              Export notes, files, planner, tools and focus sessions. Keep the
              JSON file private. Use a password of 12 or more characters for an
              encrypted export. Enter it again before restoring. Restoring adds
              missing records and skips existing IDs.
            </p>
            <div className="flex flex-wrap gap-3">
              <input
                type="password"
                autoComplete="off"
                placeholder="Optional backup password"
                aria-label="Backup password"
                className="date-field"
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
              <label className="primary">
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
