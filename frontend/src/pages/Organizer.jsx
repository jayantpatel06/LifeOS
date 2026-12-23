import { useEffect, useState } from "react";
import { parseISO, subDays } from "date-fns";
import { Trash2, Check, Plus, Folder } from "lucide-react";
import { toast } from "sonner";
import { dateKey } from "./daily";

function Items({ items, onRemove, children }) {
  return (
    <ul>
      {items.map((x) => (
        <li key={x.id}>
          {children(x)}
          <button
            type="button"
            className="day-icon"
            aria-label={"Remove " + x.title}
            onClick={() => onRemove(x)}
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

export function Projects({ day, readDay, save, today }) {
  const { rows, add, remove, patch } = toolsFor(day, save, "planner");
  const items = rows.filter((r) => r.type === "Project");
  function discard(project) {
    if (remove(project))
      toast("Project removed", {
        action: {
          label: "Undo",
          onClick: () => {
            const planner = (readDay ? readDay() : day)?.planner || [];
            if (!planner.some((p) => p.id === project.id))
              save({ planner: [project, ...planner] });
          },
        },
      });
  }
  return (
    <section className="projects-wrap">
      <div className="day-box projects-composer">
        <p className="projects-lead">
          Break larger goals into focused checklists and track progress at a glance.
        </p>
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
          <input name="entry" required autoComplete="off" placeholder="New project" />
          <button className="primary">
            <Plus />
            Add project
          </button>
        </form>
      </div>
      {items.length ? (
        <ul className="project-list">
          {items.map((x) => {
            const steps = x.steps || [];
            const doneSteps = steps.filter((t) => t.done).length;
            const pct = steps.length
              ? Math.round((doneSteps / steps.length) * 100)
              : x.done
                ? 100
                : 0;
            return (
              <li
                key={x.id}
                className={"project-card" + (x.done ? " is-complete" : "")}
              >
                <div className="project-card-head">
                  <button
                    type="button"
                    aria-label={"Check " + x.title}
                    aria-pressed={!!x.done}
                    className={"day-check project-check" + (x.done ? " is-done" : "")}
                    onClick={() => patch(x, { done: !x.done })}
                  >
                    {x.done && <Check />}
                  </button>
                  <div className="project-heading">
                    <span
                      className={x.done ? "project-title done" : "project-title"}
                    >
                      {x.title}
                    </span>
                    {!x.done && steps.length === 0 && (
                      <div className="project-meta">
                        <span>No steps yet</span>
                      </div>
                    )}
                  </div>
                  {x.done ? (
                    <span className="project-done-badge">Done</span>
                  ) : (
                    steps.length > 0 && (
                      <span className="project-pct">{pct}%</span>
                    )
                  )}
                  <button
                    type="button"
                    className="day-icon project-remove"
                    aria-label={"Remove " + x.title}
                    onClick={() => discard(x)}
                  >
                    <Trash2 />
                  </button>
                </div>

                {steps.length > 0 && (
                  <div
                    className="project-track"
                    role="progressbar"
                    aria-label={`${x.title} progress`}
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <span style={{ width: `${pct}%` }} />
                  </div>
                )}

                <details className="project-checklist" open={!x.done}>
                  <summary className="project-checklist-toggle">
                    <span>Checklist</span>
                    <small>
                      {doneSteps}/{steps.length}
                    </small>
                  </summary>
                  <div className="project-checklist-body">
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
                      <Plus aria-hidden="true" className="project-step-plus" />
                      <input name="step" autoComplete="off" placeholder="Add a step…" required />
                      <button aria-label="Add step" type="submit">
                        Add
                      </button>
                    </form>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      ) : (
        <section className="day-box day-empty">
          <Folder />
          <h2>No projects yet</h2>
          <p>Add a project above to organize multi-step checklists.</p>
        </section>
      )}
    </section>
  );
}

export function formatReminderTime(time) {
  if (!time) return "";
  const [hStr, mStr] = time.split(":");
  const h = Number(hStr);
  if (!Number.isFinite(h)) return time;
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 || 12;
  return `${hour12}:${mStr || "00"} ${suffix}`;
}

export function Reminders({ day, readDay, save, today }) {
  const { rows, add, remove, patch } = toolsFor(day, save, "planner");
  const items = rows
    .filter((r) => r.type === "Reminder")
    .sort((a, b) =>
      `${a.day || ""} ${a.time || ""}`.localeCompare(
        `${b.day || ""} ${b.time || ""}`,
      ),
    );
  function discard(reminder) {
    if (remove(reminder))
      toast("Reminder removed", {
        action: {
          label: "Undo",
          onClick: () => {
            const planner = (readDay ? readDay() : day)?.planner || [];
            if (!planner.some((r) => r.id === reminder.id))
              save({ planner: [reminder, ...planner] });
          },
        },
      });
  }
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
        <input name="entry" required autoComplete="off" placeholder="New reminder" />
        <input
          name="day"
          type="date"
          aria-label="Reminder date"
          defaultValue={today}
          required
        />
        <input name="time" type="time" aria-label="Reminder time" required />
        <button className="primary">
          <Plus />
          Add reminder
        </button>
      </form>
      <Items items={items} onRemove={discard}>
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
                  (x.time ? " · " + formatReminderTime(x.time) : "")}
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
