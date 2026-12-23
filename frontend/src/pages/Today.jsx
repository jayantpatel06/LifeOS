import { Icon, TaskRow } from "./DayControls";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { format } from "date-fns";
import {
  ArrowUp,
  ArrowRight,
  ArrowUpRight,
  Play,
  Pause,
  RotateCcw,
  Check,
  FileText,
  Plus,
  Timer,
  Flame,
} from "lucide-react";
import { toast } from "sonner";
import { useNotebook } from "./notebook";
import { groupTasks, parseTasks, related } from "./daily";
import { habitStreak, toggleDay, toolsFor } from "./Organizer";

function Clock({ timer, save, task, count }) {
  const [now, tick] = useState(Date.now);
  const [minutes, setMinutes] = useState(25);
  const valid = Number.isInteger(minutes) && minutes >= 1 && minutes <= 1440;
  const duration = timer?.duration || (valid ? minutes * 60 : 0);
  const seconds = timer?.end
    ? Math.max(0, Math.ceil((timer.end - now) / 1000))
    : (timer?.left ?? duration);
  useEffect(() => {
    if (!timer?.end) return;
    const update = () => tick(Date.now());
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [timer?.end]);
  function toggle() {
    const at = Date.now();
    tick(at);
    save(
      timer?.end
        ? {
            ...timer,
            end: null,
            left: Math.max(1, Math.ceil((timer.end - at) / 1000)),
          }
        : {
            duration,
            end: at + seconds * 1000,
            title: timer?.title || task?.title || "Open focus",
          },
    );
  }
  return (
    <section className="day-box day-clock">
      <div className="day-row">
        <h2>
          <Timer />
          Focus
        </h2>
        <small>{count} min today</small>
      </div>
      <p>{timer?.title || task?.title || "A little time for yourself"}</p>
      <div className="day-row">
        <strong>
          {String(Math.floor(seconds / 60)).padStart(2, "0")}:
          {String(seconds % 60).padStart(2, "0")}
        </strong>
        <div className="day-actions">
          {timer && (
            <Icon
              icon={RotateCcw}
              label="Reset timer"
              onClick={() => save(null)}
            />
          )}
          <button
            className="day-start"
            aria-label={timer?.end ? "Pause focus" : "Start focus"}
            disabled={!timer && !valid}
            onClick={toggle}
          >
            {timer?.end ? <Pause /> : <Play />}
          </button>
        </div>
      </div>
      {timer ? (
        <progress
          aria-label="Focus progress"
          max={duration}
          value={duration - seconds}
        />
      ) : (
        <>
          <div className="day-modes">
            {[10, 25, 45].map((n) => (
              <button
                key={n}
                aria-pressed={n === minutes}
                onClick={() => setMinutes(n)}
              >
                {n} min
              </button>
            ))}
          </div>
          <label className="custom-time">
            Custom minutes{" "}
            <input
              type="number"
              min="1"
              max="1440"
              step="1"
              required
              value={minutes}
              onChange={(e) =>
                setMinutes(e.target.value === "" ? "" : Number(e.target.value))
              }
            />
          </label>
          {!valid && <small>Enter 1 to 1,440 whole minutes.</small>}
        </>
      )}
    </section>
  );
}

export default function Today() {
  const { day, save, today, date } = useOutletContext();
  const { notes, status } = useNotebook();
  const [mode, setMode] = useState("Task");
  const [text, setText] = useState("");
  const navigate = useNavigate();
  const tasks = day.tasks;
  const { open, done: completed } = groupTasks(tasks, today);
  const done = completed.filter((t) => t.done === today);
  const { rows, patch } = toolsFor(day, save, "planner");
  const habits = rows.filter((x) => x.type === "Habit");
  const reminders = rows.filter(
    (x) => x.type === "Reminder" && x.day === today && !x.done,
  );
  const current = open[0];
  const links = useMemo(
    () => related(notes || [], current?.title),
    [notes, current?.title],
  );
  const localNotes = "/notes";
  function capture(e) {
    e.preventDefault();
    if (!text.trim()) return;
    if (mode === "Task") {
      const items = parseTasks(text, date).map((task) => ({
        ...task,
        id: crypto.randomUUID(),
      }));
      if (!items.length || !save({ tasks: [...tasks, ...items] })) return;
    } else {
      if (
        !toolsFor(day, save, "stickies").add({
          text: text.trim(),
          tint: "butter",
          created: Date.now(),
        })
      )
        return;
      toast.success("Saved to Sticky Notes", {
        action: {
          label: "Open",
          onClick: () => navigate("/sticky-notes"),
        },
      });
    }
    setText("");
  }
  const row = (task) => <TaskRow key={task.id} task={task} quick />;
  const totalToday = open.length + done.length;
  const period =
    date.getHours() < 12
      ? "morning"
      : date.getHours() < 17
        ? "afternoon"
        : "evening";
  return (
    <main>
      <section className="day-hero">
        <div>Today · {format(date, "EEEE, MMMM d")}</div>
        <h1>Good {period}.</h1>
        <p>
          {open.length
            ? open.length +
              " open " +
              (open.length === 1 ? "task" : "tasks") +
              " · " +
              done.length +
              " completed"
            : done.length
              ? "All caught up. " + done.length + " completed today."
              : "What would make today a good day?"}
        </p>
        {totalToday > 0 && (
          <div
            className="hero-track"
            role="progressbar"
            aria-label="Today's task completion"
            aria-valuenow={done.length}
            aria-valuemin={0}
            aria-valuemax={totalToday}
          >
            <span
              style={{ width: `${Math.round((done.length / totalToday) * 100)}%` }}
            />
          </div>
        )}
      </section>
      <form className="day-capture" onSubmit={capture}>
        <div className="day-modes">
          {["Task", "Sticky"].map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setMode(k)}
              aria-pressed={mode === k}
            >
              {k}
            </button>
          ))}
        </div>
        <textarea
          aria-label="Quick capture"
          placeholder={
            mode === "Task"
              ? "Add to today, one task per line…"
              : "Write a sticky note… Shift + Enter adds a line."
          }
          rows={Math.min(5, text.split("\n").length)}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              e.currentTarget.form.requestSubmit();
            }
          }}
        />
        <button
          className="day-start"
          aria-label={"Add " + mode}
          disabled={!text.trim()}
        >
          <ArrowUp />
        </button>
      </form>
      <div className="day-grid">
        <div>
          {reminders.length > 0 && (
            <section className="day-box">
              <div className="day-row">
                <h2>Reminders</h2>
                <Link to="/sticky-notes?tab=reminders">
                  All reminders <ArrowRight />
                </Link>
              </div>
              {reminders.map((r) => (
                <Link
                  className="record"
                  key={r.id}
                  to="/sticky-notes?tab=reminders"
                >
                  {r.time} · {r.title}
                </Link>
              ))}
            </section>
          )}
          <section className="day-box">
            <div className="day-row">
              <h2>
                <Link to="/tasks">
                  Tasks <ArrowRight />
                </Link>
              </h2>
            </div>
            <ul>{open.map(row)}</ul>
            {!open.length && (
              <div className="day-empty">
                <Check />
                <p>
                  {done.length
                    ? "You finished today’s list."
                    : "Your day is open."}
                </p>
                <small>Use the bar above to add a task.</small>
              </div>
            )}
            {done.length > 0 && (
              <details>
                <summary>Completed · {done.length}</summary>
                <ul>{done.map(row)}</ul>
              </details>
            )}
          </section>
          <section className="day-box">
            <div className="day-row">
              <h2>
                <Flame />
                Daily habits
              </h2>
              <Link to="/habits">
                All habits <ArrowRight />
              </Link>
            </div>
            <ul>
              {habits.map((h) => {
                const days = h.days || [];
                const checked = days.includes(today);
                const streak = habitStreak(days, today);
                return (
                  <li key={h.id} className={checked ? "finished" : ""}>
                    <button
                      type="button"
                      className="day-check"
                      aria-label={"Check " + h.title}
                      aria-pressed={checked}
                      onClick={() => patch(h, { days: toggleDay(days, today) })}
                    >
                      {checked && <Check />}
                    </button>
                    <span className="habit-row-text">
                      <span>{h.title}</span>
                      <small className="habit-streak-meta">
                        <Flame className="streak-flame" />
                        {streak}d streak · {days.length} total
                      </small>
                    </span>
                  </li>
                );
              })}
            </ul>
            {!habits.length && (
              <p className="mt-3 text-sm">
                <Link to="/habits">
                  <Plus />
                  Add your first habit
                </Link>
              </p>
            )}
          </section>
        </div>
        <div>
          <Clock
            timer={day.timer}
            task={current}
            count={(day.sessions || [])
              .filter((s) => s.day === today)
              .reduce((n, s) => n + s.minutes, 0)}
            save={(timer) => save({ timer })}
          />
          <section className="day-box day-notes">
            {status === "Load failed" && <p>Could not load notes.</p>}
            <div className="day-row">
              <h2>{links[0]?.score ? "Related notes" : "Recent notes"}</h2>
              <Link title="New note" to={localNotes + "?new=1"}>
                <Plus />
              </Link>
            </div>
            {links.map((n) => (
              <Link key={n.id} to={localNotes + "?id=" + n.id}>
                <FileText />
                <span>{n.title || "Untitled"}</span>
                <ArrowUpRight />
              </Link>
            ))}
            {!links.length && (
              <Link to={localNotes + "?new=1"}>
                <FileText />
                Write a note
                <ArrowRight />
              </Link>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
