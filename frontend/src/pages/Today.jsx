import { exportLocalData } from "./backup";
import { provider } from "./providers";
import Sections from "./Sections";
import { SyncControl, useDevice } from "../contexts/DeviceSync";
import { useEffect, useMemo, useState, useRef } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { format, addDays } from "date-fns";
import {
  ArrowUp,
  ArrowRight,
  ArrowUpRight,
  Sparkles,
  Play,
  Pause,
  RotateCcw,
  Check,
  CalendarPlus,
  Trash2,
  FileText,
  Plus,
  Star,
  X,
  Download,
  Pencil,
  Timer,
} from "lucide-react";
import { toast } from "sonner";
import { useNotebook } from "./notebook";
import { dateKey, parseTasks, related, suggestPlan } from "./daily";
import { LifeOSMark } from "../components/LifeOSLogo";

function Icon({ label, icon: Symbol, onClick, active }) {
  return (
    <button
      className={"day-icon " + (active ? "on" : "")}
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
    >
      <Symbol />
    </button>
  );
}
function Clock({ timer, save, task, complete, count }) {
  const [now, tick] = useState(Date.now);
  const [minutes, setMinutes] = useState(25);
  const duration = timer?.duration || minutes * 60;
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
  useEffect(() => {
    if (timer?.end && seconds === 0) complete(timer.end);
  }, [timer?.end, seconds, complete]);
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
      )}
    </section>
  );
}

export default function Today({ section }) {
  const { scope } = useDevice();
  const { day, readDay, save } = useOutletContext();
  const { notes, create, status } = useNotebook(
    ["Today", "Inbox", "Timeline"].includes(section),
  );
  const [date, setDate] = useState(() => new Date());
  const [mode, setMode] = useState("Task");
  const [text, setText] = useState("");
  const [later, setLater] = useState(false);
  const [plan, setPlan] = useState(null);
  const [planning, setPlanning] = useState(false);
  const request = useRef(null);
  const navigate = useNavigate();
  const today = dateKey(date),
    tomorrow = dateKey(addDays(date, 1));
  useEffect(() => {
    let timer;
    function updateDate() {
      clearTimeout(timer);
      const now = new Date();
      setDate(now);
      const hour = now.getHours();
      const next =
        section !== "Today" ? 24 : hour < 12 ? 12 : hour < 17 ? 17 : 24;
      timer = setTimeout(
        updateDate,
        new Date(now).setHours(next, 0, 0, 0) - now,
      );
    }
    updateDate();
    window.addEventListener("focus", updateDate);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", updateDate);
      request.current?.abort();
    };
  }, [section]);
  const tasks = day?.tasks || [];
  const todayTasks = section === "Today" ? tasks : [];
  const open = todayTasks
    .filter((t) => !t.done && t.day <= today)
    .sort((a, b) => Number(!!b.star) - Number(!!a.star));
  const next = todayTasks.filter((t) => !t.done && t.day === tomorrow);
  const done = todayTasks.filter((t) => t.done === today);
  const reminders = (section === "Today" ? day?.planner || [] : []).filter(
    (x) => x.type === "Reminder" && x.day === today && !x.done,
  );
  const current = open[0];
  const taskKey = open.map((t) => t.title + (t.star ? "*" : "")).join("\n");
  useEffect(() => {
    setPlan(null);
    request.current?.abort();
  }, [taskKey]);
  const links = useMemo(
    () => (section === "Today" ? related(notes || [], current?.title) : []),
    [section, notes, current?.title],
  );
  const localNotes = "/notes";
  function update(item, patch) {
    const list = readDay()?.tasks || [];
    return save({
      tasks: list.map((t) => (t.id === item.id ? { ...t, ...patch } : t)),
    });
  }
  function remove(item) {
    if (save({ tasks: tasks.filter((t) => t.id !== item.id) }))
      toast("Task removed", {
        action: {
          label: "Undo",
          onClick: () => save({ tasks: [...(readDay()?.tasks || []), item] }),
        },
      });
  }
  function finish(end) {
    const previous = readDay();
    if (previous?.timer?.end !== end) return;
    if (
      save({
        sessions: [
          ...previous.sessions,
          {
            id: crypto.randomUUID(),
            day: dateKey(new Date(end)),
            minutes: previous.timer.duration / 60,
          },
        ],
        timer: null,
      })
    )
      toast.success("Focus session complete. Take a break.");
  }
  async function capture(e) {
    e.preventDefault();
    if (!text.trim()) return;
    if (mode === "Task") {
      const items = parseTasks(text, date, later).map((t) => ({
        ...t,
        id: crypto.randomUUID(),
      }));
      if (!items.length || !save({ tasks: [...tasks, ...items] })) return;
      setLater(items.every((t) => t.day === tomorrow));
    } else {
      const [title, ...lines] = text.trim().split("\n");
      const body = document.createElement("div");
      lines.forEach((line) => {
        const p = document.createElement("p");
        p.textContent = line;
        body.append(p);
      });
      const note = await create({
        title,
        content: body.innerHTML,
        categories: ["Inbox"],
        tags: [],
        is_favorite: false,
      });
      if (!note) return;
      toast.success("Saved to Inbox", {
        action: {
          label: "Open",
          onClick: () => navigate(localNotes + "?id=" + note.id),
        },
      });
    }
    setText("");
  }
  async function planDay() {
    const ordered = [current, ...open.filter((t) => t !== current)].filter(
      Boolean,
    );
    const input = ordered.map((t) => t.title).join("\n");
    if (!input) return;
    const ctrl = new AbortController();
    request.current = ctrl;
    let timeoutReached = false;
    const timeout = setTimeout(() => {
      timeoutReached = true;
      ctrl.abort();
    }, 60000);
    setPlanning(true);
    try {
      setPlan(await suggestPlan(input, ctrl.signal));
    } catch {
      if (ctrl.signal.aborted && !timeoutReached) return;
      const start = new Date();
      const blocks = ordered
        .slice(0, 3)
        .map(
          (t, i) =>
            format(new Date(start.getTime() + i * 1800000), "h:mm a") +
            "   " +
            t.title,
        );
      setPlan({
        model: "Offline schedule",
        text:
          blocks.join("\n") + "\n\n25 minutes per task, with a 5-minute break.",
      });
    } finally {
      clearTimeout(timeout);
      setPlanning(false);
    }
  }
  function row(t) {
    return (
      <li key={t.id} className={t.done ? "finished" : ""}>
        <button
          className="day-check"
          aria-label={(t.done ? "Reopen " : "Complete ") + t.title}
          onClick={() => update(t, { done: t.done ? null : today })}
        >
          {t.done && <Check />}
        </button>
        <span>
          {t.title}
          {!t.done && t.day < today && <small>Carried over</small>}
        </span>
        <div className="day-actions">
          {!t.done && !later && (
            <Icon
              label={t.star ? "Unpin" : "Make next priority"}
              icon={Star}
              active={t.star}
              onClick={() =>
                save({
                  tasks: tasks.map((v) => ({
                    ...v,
                    star: v.id === t.id && !t.star,
                  })),
                })
              }
            />
          )}
          <Icon
            label="Rename task"
            icon={Pencil}
            onClick={() => {
              const title = window.prompt("Task name", t.title)?.trim();
              if (title) update(t, { title });
            }}
          />
          {!t.done && section === "Planner" ? (
            <input
              aria-label={"Reschedule " + t.title}
              type="date"
              className="w-6"
              value={t.day}
              onChange={(e) =>
                e.target.value && update(t, { day: e.target.value })
              }
            />
          ) : (
            !t.done && (
              <Icon
                label={later ? "Move to today" : "Move to tomorrow"}
                icon={CalendarPlus}
                onClick={() =>
                  update(t, { day: later ? today : tomorrow, star: false })
                }
              />
            )
          )}
          <Icon label="Remove task" icon={Trash2} onClick={() => remove(t)} />
        </div>
      </li>
    );
  }
  if (!day || status === "Load failed")
    return (
      <main className="day">
        Unable to open local storage. Check your browser settings and reload.
      </main>
    );
  const period =
    date.getHours() < 12
      ? "morning"
      : date.getHours() < 17
        ? "afternoon"
        : "evening";
  return (
    <div className="day">
      <header className="day-mobile-header">
        <div className="day-row">
          <div className="day-logo">
            <LifeOSMark size={30} />
            LifeOS
          </div>
          <div className="day-actions">
            {section !== "Settings" && <SyncControl />}
            {notes && (
              <Icon
                label="Export local data"
                icon={Download}
                onClick={() => exportLocalData(scope)}
              />
            )}
          </div>
        </div>
      </header>
      {section !== "Today" ? (
        <Sections
          {...{ section, notes, create, day, save, row, today, scope }}
        />
      ) : (
        <main>
          <section className="day-hero">
            <div>{format(date, "EEEE, MMMM d")}</div>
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
          </section>
          <form className="day-capture" onSubmit={capture}>
            <div className="day-modes">
              {["Task", "Note"].map((k) => (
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
                  ? later
                    ? "Add a task for tomorrow…"
                    : "Add a task, or paste a list…"
                  : "Note title, then Shift + Enter for details…"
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
              disabled={!text.trim() || !notes}
            >
              <ArrowUp />
            </button>
          </form>
          <div className="day-grid">
            <div>
              {reminders.length > 0 && (
                <section className="day-box">
                  <h2>Reminders</h2>
                  {reminders.map((r) => (
                    <Link className="record" key={r.id} to="/planner">
                      {r.time} · {r.title}
                    </Link>
                  ))}
                </section>
              )}
              <section className="day-box">
                <div className="day-row">
                  <h2>My day</h2>
                  <div className="day-modes">
                    <button
                      aria-pressed={!later}
                      onClick={() => setLater(false)}
                    >
                      Today
                    </button>
                    <button aria-pressed={later} onClick={() => setLater(true)}>
                      Tomorrow
                    </button>
                  </div>
                </div>
                <ul>{(later ? next : open).map(row)}</ul>
                {!(later ? next : open).length && (
                  <div className="day-empty">
                    <Check />
                    <p>
                      {later
                        ? "Tomorrow is clear."
                        : done.length
                          ? "You finished today’s list."
                          : "Your day is open."}
                    </p>
                    <small>
                      {later
                        ? "Move a task here with the calendar button."
                        : "End a task with “tomorrow” to schedule it for the next day."}
                    </small>
                  </div>
                )}
                {!later && done.length > 0 && (
                  <details>
                    <summary>Completed · {done.length}</summary>
                    <ul>{done.map(row)}</ul>
                  </details>
                )}
              </section>
              {!later && open.length > 0 && (
                <section className="day-box day-ai">
                  <div className="day-row">
                    <h2>
                      <Sparkles />
                      Plan my day
                    </h2>
                    {plan ? (
                      <Icon
                        label="Close plan"
                        icon={X}
                        onClick={() => setPlan(null)}
                      />
                    ) : (
                      <button disabled={planning} onClick={planDay}>
                        {planning ? "Thinking…" : "Ask " + provider()}
                        <ArrowRight />
                      </button>
                    )}
                  </div>
                  {plan ? (
                    <>
                      <small>{plan.model}</small>
                      <p>{plan.text}</p>
                    </>
                  ) : (
                    <small>
                      Uses today’s open task titles with {provider()}.
                    </small>
                  )}
                </section>
              )}
            </div>
            <div>
              <Clock
                timer={day.timer}
                task={current}
                count={day.sessions
                  .filter((s) => s.day === today)
                  .reduce((n, s) => n + s.minutes, 0)}
                complete={finish}
                save={(timer) => save({ timer })}
              />
              <section className="day-box day-notes">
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
              <section className="day-box">
                <h2>Daily review</h2>
                <p className="my-3">
                  {done.length} completed · {open.length} still open
                </p>
                <Link to="/timeline">
                  Write a reflection <ArrowRight />
                </Link>
              </section>
            </div>
          </div>
        </main>
      )}
    </div>
  );
}
