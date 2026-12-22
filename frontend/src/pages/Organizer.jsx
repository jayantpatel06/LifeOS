import { useEffect, useRef, useState } from "react";
import { format, parseISO, subDays } from "date-fns";
import { Link } from "react-router-dom";
import {
  Mic,
  Paperclip,
  Trash2,
  BookOpen,
  Wallet,
  Activity,
  Square,
  Bell,
  Check,
  Folder,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { dateKey } from "./daily";

function Items({ items, remove, children }) {
  return (
    <ul>
      {items.map((x) => (
        <li key={x.id}>
          {children(x)}
          <button
            className="day-icon"
            aria-label={"Remove " + x.title}
            onClick={() => {
              if (window.confirm("Remove " + x.title + "?")) remove(x);
            }}
          >
            <Trash2 />
          </button>
        </li>
      ))}
    </ul>
  );
}
export function toolsFor(day, save, kind) {
  const rows = day[kind] || [];
  const write = (next) => save({ [kind]: next });
  return {
    rows,
    add: (data) => write([{ ...data, id: crypto.randomUUID() }, ...rows]),
    remove: (x) => write(rows.filter((r) => r.id !== x.id)),
    patch: (x, change) =>
      write(rows.map((r) => (r.id === x.id ? { ...r, ...change } : r))),
  };
}

export function Files({ day, save, today }) {
  const { rows, add, remove } = toolsFor(day, save, "files");
  const [recording, setRecording] = useState(false);
  const recorder = useRef(null);
  const latest = useRef(add);
  latest.current = add;
  const attached = useRef(true);
  useEffect(
    () => () => {
      attached.current = false;
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  async function file(blob, title, voice = false) {
    if (!blob || !blob.size) return;
    if (blob.size > 4000000) return toast.error("Choose a file up to 4 MB.");
    const reader = new FileReader();
    reader.onload = () => {
      if (attached.current)
        latest.current({ title, voice, day: today, data: reader.result });
    };
    reader.onerror = () => toast.error("Unable to read this file.");
    reader.readAsDataURL(blob);
  }
  async function record() {
    if (recording) {
      recorder.current.stop();
      return;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!attached.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const r = new MediaRecorder(stream);
      recorder.current = r;
      const chunks = [];
      r.ondataavailable = (e) => chunks.push(e.data);
      const timer = setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 120000);
      r.onstop = () => {
        clearTimeout(timer);
        stream.getTracks().forEach((t) => t.stop());
        if (!attached.current) return;
        setRecording(false);
        const ext = r.mimeType.includes("mp4")
          ? "m4a"
          : r.mimeType.includes("ogg")
            ? "ogg"
            : "webm";
        file(
          new Blob(chunks, { type: r.mimeType }),
          "Voice " + format(new Date(), "MMM d HH-mm-ss") + "." + ext,
          true,
        );
      };
      r.start();
      setRecording(true);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      toast.error(
        "Allow microphone access in a browser that supports recording.",
      );
    }
  }
  return (
    <section className="day-box">
      <h2>Files and voice notes</h2>
      <p>Up to 4 MB per file. Stay here while recording, up to two minutes.</p>
      <div className="actions">
        <label className="soft">
          <Paperclip />
          Save file
          <input
            type="file"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files[0];
              if (f) file(f, f.name);
              e.target.value = "";
            }}
          />
        </label>
        <button className="soft" onClick={record}>
          {recording ? (
            <>
              <Square />
              Stop and save
            </>
          ) : (
            <>
              <Mic />
              Record voice
            </>
          )}
        </button>
      </div>
      <Items items={rows} remove={remove}>
        {(x) => (
          <span>
            <a download={x.title} href={x.data}>
              {x.title}
            </a>
            <small>{x.day}</small>
            {x.voice && <audio controls preload="none" src={x.data} />}
          </span>
        )}
      </Items>
    </section>
  );
}

export function PlannerDetails({ day, save, date }) {
  const { rows, add, remove, patch } = toolsFor(day, save, "planner");
  const [tab, choose] = useState("Habit");
  const items = rows.filter(
    (r) => r.type === tab && (tab !== "Reminder" || r.day === date),
  );
  return (
    <section className="day-box">
      <div className="actions">
        {[
          ["Habit", Activity],
          ["Project", Folder],
          ["Reminder", Bell],
        ].map(([k, I]) => (
          <button
            key={k}
            className="soft"
            aria-pressed={tab === k}
            onClick={() => choose(k)}
          >
            <I />
            {k}s
          </button>
        ))}
      </div>
      <p>
        {tab === "Habit"
          ? "Check off a routine for " + date + "."
          : tab === "Project"
            ? "Keep a checklist for each project."
            : "Alerts appear while LifeOS is open on " + date + "."}
      </p>
      <form
        className="item-form"
        key={tab}
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const title = f.elements.entry.value.trim();
          if (
            title &&
            add({
              type: tab,
              title,
              day: date,
              time: f.elements.time?.value || "",
            })
          )
            f.reset();
        }}
      >
        <input name="entry" required placeholder={"New " + tab.toLowerCase()} />
        {tab === "Reminder" && (
          <input name="time" type="time" aria-label="Reminder time" required />
        )}
        <button className="primary">Add</button>
      </form>
      <Items items={items} remove={remove}>
        {(x) => {
          const days = x.days || [];
          const done = tab === "Habit" ? days.includes(date) : x.done;
          return (
            <>
              <button
                aria-label={"Check " + x.title}
                aria-pressed={!!done}
                className="day-check"
                onClick={() =>
                  patch(
                    x,
                    tab === "Habit"
                      ? {
                          days: done
                            ? days.filter((d) => d !== date)
                            : [...days, date],
                        }
                      : { done: !done },
                  )
                }
              >
                {done && <Check />}
              </button>
              <span>
                {x.title} {x.time}
                <small>
                  {tab === "Habit"
                    ? days.length + " days logged"
                    : done
                      ? "Completed"
                      : ""}
                </small>
                {tab === "Project" && (
                  <details>
                    <summary>
                      Checklist · {(x.steps || []).filter((t) => t.done).length}
                      /{x.steps?.length || 0}
                    </summary>
                    {(x.steps || []).map((t, i) => (
                      <label className="step" key={i}>
                        <input
                          type="checkbox"
                          checked={t.done}
                          onChange={() =>
                            patch(x, {
                              steps: x.steps.map((s, j) =>
                                i === j ? { ...s, done: !s.done } : s,
                              ),
                            })
                          }
                        />
                        {t.title}
                      </label>
                    ))}
                    <form
                      className="item-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const field = e.currentTarget.elements.step;
                        if (field.value.trim())
                          patch(x, {
                            steps: [
                              ...(x.steps || []),
                              { title: field.value.trim(), done: false },
                            ],
                          });
                        field.value = "";
                      }}
                    >
                      <input name="step" placeholder="Next step" required />
                      <button aria-label="Add step">
                        <Plus />
                      </button>
                    </form>
                  </details>
                )}
              </span>
            </>
          );
        }}
      </Items>
    </section>
  );
}

export function useReminders(planner) {
  useEffect(() => {
    if (!planner?.length) return;
    let timer;
    function check() {
      clearTimeout(timer);
      const now = new Date();
      const today = dateKey(now);

      let next = Infinity;
      for (const r of planner) {
        if (r.type !== "Reminder" || r.done || r.day < today || !r.time)
          continue;
        const due = Date.parse(r.day + "T" + r.time);
        if (!Number.isFinite(due)) continue;
        if (due > now) {
          next = Math.min(next, due);
          continue;
        }
        const key = "lifeos.alert." + r.id + "." + today + "." + r.time;
        if (sessionStorage.getItem(key)) continue;
        sessionStorage.setItem(key, "1");
        toast(r.title, {
          description: "Reminder · " + r.time,
          duration: 30000,
        });
      }
      if (Number.isFinite(next))
        timer = setTimeout(check, Math.min(next - Date.now(), 2147483647));
    }
    check();
    window.addEventListener("focus", check);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", check);
    };
  }, [planner]);
}

export function Tools({ day, save, today }) {
  const { rows, add, remove, patch } = toolsFor(day, save, "tools");
  const [tab, set] = useState("Money");
  const items = rows.filter((x) => x.type === tab);
  const money = tab === "Money",
    reading = tab === "Reading";
  const totals = new Map();
  for (const x of items)
    totals.set(x.title, (totals.get(x.title) || 0) + x.amount);
  const balance =
    items.reduce((n, x) => n + Math.round(x.amount * 100), 0) / 100;
  return (
    <section className="day-box">
      <div className="actions">
        {[
          ["Money", Wallet],
          ["Reading", BookOpen],
          ["Trackers", Activity],
        ].map(([k, I]) => (
          <button
            key={k}
            aria-pressed={tab === k}
            className="soft"
            onClick={() => set(k)}
          >
            <I />
            {k}
          </button>
        ))}
      </div>
      <h2 className="mt-6">
        {money
          ? "Net balance · " + balance.toFixed(2)
          : reading
            ? "Reading list · " +
              items.filter((x) => x.done).length +
              " finished"
            : "Custom trackers"}
      </h2>
      <p>
        {money
          ? "Log deposits and spending in your usual currency."
          : reading
            ? "Save books or articles and mark them as read."
            : "Use the same name to add another measurement, such as Water (cups)."}
      </p>
      {!reading && !money && (
        <div className="actions">
          {[...totals].map(([name, n]) => (
            <b className="pill" key={name}>
              {name} · {+n.toFixed(3)}
            </b>
          ))}
        </div>
      )}
      <form
        className="item-form"
        key={tab}
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const v = Object.fromEntries(new FormData(f));
          if (!v.title.trim()) return;
          if (v.url && !/^https?:\/\//i.test(v.url))
            return toast.error("Use an HTTP or HTTPS link.");
          if (
            add({
              day: today,
              title: v.title.trim(),
              type: tab,
              amount: Number(v.amount || 0) * (v.sign === "expense" ? -1 : 1),
              url: v.url || "",
            })
          )
            f.reset();
        }}
      >
        <input
          required
          name="title"
          placeholder={
            money ? "Description" : reading ? "Title" : "Tracker name"
          }
          list="previous"
        />
        <datalist id="previous">
          {[...totals.keys()].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </datalist>
        {money && (
          <select name="sign" aria-label="Transaction type">
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
        )}
        {reading ? (
          <input name="url" type="url" placeholder="Link (optional)" />
        ) : (
          <input
            name="amount"
            required
            type="number"
            step={money ? "0.01" : "any"}
            min={money ? "0.01" : undefined}
            placeholder="Amount"
          />
        )}
        <button className="primary">Add</button>
      </form>
      <Items items={items} remove={remove}>
        {(x) => (
          <>
            {reading && (
              <button
                className="day-check"
                aria-label={"Read " + x.title}
                aria-pressed={!!x.done}
                onClick={() => patch(x, { done: !x.done })}
              >
                {x.done && <Check />}
              </button>
            )}
            <span>
              {x.url ? (
                <a target="_blank" rel="noreferrer" href={x.url}>
                  {x.title} ↗
                </a>
              ) : (
                x.title
              )}
              <small>{x.day}</small>
            </span>
            {!reading && <b>{money ? x.amount.toFixed(2) : x.amount}</b>}
          </>
        )}
      </Items>
    </section>
  );
}

export function Insights({ notes, day, today }) {
  const since = dateKey(subDays(parseISO(today), 6));
  const last = notes.find(
    (n) =>
      n.created_at?.slice(5, 10) === today.slice(5) &&
      n.created_at.slice(0, 4) < today.slice(0, 4),
  );
  const count = day.tasks.filter(
    (t) => t.done >= since && t.done <= today,
  ).length;
  const minutes = day.sessions
    .filter((t) => t.day >= since && t.day <= today)
    .reduce((n, t) => n + t.minutes, 0);
  const habits = (day.planner || []).reduce(
    (n, t) => n + (t.days || []).filter((d) => d >= since && d <= today).length,
    0,
  );
  return (
    <section className="weekly">
      <small>Last seven days</small>
      <div>
        <strong>{count} tasks</strong>
        <strong>{minutes} min focused</strong>
        <strong>{habits} check-ins</strong>
      </div>
      {last && (
        <Link to={"/notes?id=" + last.id}>
          On this day in {last.created_at.slice(0, 4)} · {last.title} →
        </Link>
      )}
    </section>
  );
}
