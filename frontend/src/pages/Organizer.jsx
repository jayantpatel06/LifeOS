import { useEffect, useState } from "react";
import { parseISO, subDays } from "date-fns";
import { Trash2, Check, Plus } from "lucide-react";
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

export function toggleDay(days = [], date) {
  return days.includes(date) ? days.filter((d) => d !== date) : [...days, date];
}

export function habitStreak(days = [], today = dateKey(new Date())) {
  if (!days.length) return 0;
  const set = new Set(days);
  let cursor = parseISO(today);
  if (!set.has(dateKey(cursor))) cursor = subDays(cursor, 1);
  let streak = 0;
  while (set.has(dateKey(cursor))) {
    streak++;
    cursor = subDays(cursor, 1);
  }
  return streak;
}

export function Projects({ day, save, today }) {
  const { rows, add, remove, patch } = toolsFor(day, save, "planner");
  const items = rows.filter((r) => r.type === "Project");
  return (
    <section className="day-box">
      <p>Keep multi-step checklists organized by project.</p>
      <form
        className="item-form"
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const title = f.elements.entry.value.trim();
          if (title && add({ type: "Project", title, day: today, time: "" }))
            f.reset();
        }}
      >
        <input name="entry" required placeholder="New project" />
        <button className="primary">Add project</button>
      </form>
      <ul className="project-list">
        {items.map((x) => {
          const steps = x.steps || [];
          const doneSteps = steps.filter((t) => t.done).length;
          return (
            <li key={x.id} className="project-row">
              <div className="project-row-head">
                <button
                  aria-label={"Check " + x.title}
                  aria-pressed={!!x.done}
                  className="day-check"
                  onClick={() => patch(x, { done: !x.done })}
                >
                  {x.done && <Check />}
                </button>
                <span className={x.done ? "project-title done" : "project-title"}>
                  {x.title}
                </span>
                <button
                  className="day-icon"
                  aria-label={"Remove " + x.title}
                  onClick={() => {
                    if (window.confirm("Remove " + x.title + "?")) remove(x);
                  }}
                >
                  <Trash2 />
                </button>
              </div>
              <details className="project-accordion" open={!x.done}>
                <summary className="project-acc-head">
                  <span>Checklist</span>
                  <small className="project-acc-count">
                    {doneSteps}/{steps.length}
                  </small>
                </summary>
                <div className="project-acc-body">
                  {steps.map((t, i) => (
                    <div
                      className={"project-step" + (t.done ? " is-done" : "")}
                      key={i}
                    >
                      <label>
                        <input
                          type="checkbox"
                          checked={t.done}
                          onChange={() =>
                            patch(x, {
                              steps: steps.map((s, j) =>
                                i === j ? { ...s, done: !s.done } : s,
                              ),
                            })
                          }
                        />
                        <span>{t.title}</span>
                      </label>
                      <button
                        type="button"
                        className="project-step-del"
                        aria-label={"Remove step " + t.title}
                        onClick={() =>
                          patch(x, {
                            steps: steps.filter((_, j) => j !== i),
                          })
                        }
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <form
                    className="project-step-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const field = e.currentTarget.elements.step;
                      if (field.value.trim())
                        patch(x, {
                          steps: [
                            ...steps,
                            { title: field.value.trim(), done: false },
                          ],
                        });
                      field.value = "";
                    }}
                  >
                    <input name="step" placeholder="Add a step…" required />
                    <button aria-label="Add step" type="submit">
                      <Plus />
                    </button>
                  </form>
                </div>
              </details>
            </li>
          );
        })}
      </ul>
      {!items.length && <p className="mt-3">No projects yet.</p>}
    </section>
  );
}

export function Reminders({ day, save, today }) {
  const { rows, add, remove, patch } = toolsFor(day, save, "planner");
  const items = rows
    .filter((r) => r.type === "Reminder")
    .sort((a, b) =>
      `${a.day || ""} ${a.time || ""}`.localeCompare(
        `${b.day || ""} ${b.time || ""}`,
      ),
    );
  return (
    <section className="day-box">
      <p>Alerts appear while LifeOS is open on the scheduled day and time.</p>
      <form
        className="item-form"
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const title = f.elements.entry.value.trim();
          const due = f.elements.day.value || today;
          const time = f.elements.time.value;
          if (title && add({ type: "Reminder", title, day: due, time }))
            f.reset();
        }}
      >
        <input name="entry" required placeholder="New reminder" />
        <input
          name="day"
          type="date"
          aria-label="Reminder date"
          defaultValue={today}
          required
        />
        <input name="time" type="time" aria-label="Reminder time" required />
        <button className="primary">Add reminder</button>
      </form>
      <Items items={items} remove={remove}>
        {(x) => (
          <>
            <button
              aria-label={"Check " + x.title}
              aria-pressed={!!x.done}
              className="day-check"
              onClick={() => patch(x, { done: !x.done })}
            >
              {x.done && <Check />}
            </button>
            <span>
              {x.title}
              <small>
                {(x.day === today ? "Today" : x.day) +
                  (x.time ? " · " + x.time : "")}
                {x.done ? " · Done" : ""}
              </small>
            </span>
          </>
        )}
      </Items>
      {!items.length && <p className="mt-3">No reminders scheduled.</p>}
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
