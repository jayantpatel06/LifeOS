import { useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  Kanban,
  LayoutGrid,
  List,
  ListPlus,
  Plus,
  Pencil,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { TaskRow, Icon, TaskListPicker } from "./DayControls";
import { groupTasks } from "./daily";

const views = [
  ["list", List, "Lists"],
  ["kanban", Kanban, "Kanban"],
  ["matrix", LayoutGrid, "Matrix"],
];

function KeepCard({
  title,
  items,
  description,
  children,
  grouped = false,
  onQuickAdd,
}) {
  const [draft, setDraft] = useState("");
  function handleQuickAdd(e) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !onQuickAdd) return;
    if (onQuickAdd(text)) setDraft("");
  }
  return (
    <section className="keep-card">
      <div className="keep-card-head">
        <div className="keep-card-title">
          <h2>{title}</h2>
          {description && <small>{description}</small>}
        </div>
        <div className="keep-card-actions">
          {children}
          <span className="keep-count">{items.length}</span>
        </div>
      </div>
      {items.length ? (
        <ul className="keep-card-list">
          {items.map((task) => (
            <TaskRow key={task.id} task={task} grouped={grouped} />
          ))}
        </ul>
      ) : (
        <small className="keep-card-empty">No items yet.</small>
      )}
      {onQuickAdd && (
        <form className="keep-inline-add" onSubmit={handleQuickAdd}>
          <Plus aria-hidden="true" />
          <input
            aria-label={`Add item to ${title}`}
            placeholder="List item"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          {draft.trim() && (
            <button type="submit" className="keep-inline-submit">
              Add
            </button>
          )}
        </form>
      )}
    </section>
  );
}

export default function Tasks() {
  const { day, readDay, today, save } = useOutletContext();
  const [view, setView] = useState(
    () => localStorage.getItem("lifeos.taskView") || "list",
  );
  const lists = useMemo(() => day.lists || [], [day.lists]);
  const [editor, setEditor] = useState(null);
  const [target, setTarget] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [due, setDue] = useState(today);
  const [search, setSearch] = useState("");
  const [starredOnly, setStarredOnly] = useState(false);
  const composerRef = useRef(null);

  useEffect(() => {
    if (!composerOpen) return undefined;
    function onPointerDown(e) {
      if (
        composerRef.current &&
        !composerRef.current.contains(e.target) &&
        !draft.trim()
      ) {
        setComposerOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [composerOpen, draft]);

  useEffect(() => {
    if (target && !lists.some((l) => l.id === target)) setTarget("");
  }, [lists, target]);

  function saveList(event) {
    event.preventDefault();
    const title = event.currentTarget.elements.entry.value.trim();
    if (!title) return;
    if (
      title.toLowerCase() === "my tasks" ||
      lists.some(
        (l) =>
          l.id !== editor.id && l.title.toLowerCase() === title.toLowerCase(),
      )
    )
      return toast.error("Choose another list name.");
    const id = editor.id || crypto.randomUUID();
    if (
      save({
        lists: editor.id
          ? lists.map((l) => (l.id === id ? { id, title } : l))
          : [...lists, { id, title }],
      })
    ) {
      setEditor(null);
      setTarget(id);
      setView("list");
      localStorage.setItem("lifeos.taskView", "list");
    }
  }

  function removeList(list) {
    const previousTasks = day.tasks.filter((t) => t.listId === list.id);
    const affectedIds = new Set(previousTasks.map((t) => t.id));
    if (
      save({
        lists: lists.filter((l) => l.id !== list.id),
        tasks: day.tasks.map((t) =>
          t.listId === list.id ? { ...t, listId: null } : t,
        ),
      })
    ) {
      setEditor(null);
      if (target === list.id) setTarget("");
      toast(`Removed “${list.title}”`, {
        description: previousTasks.length
          ? "Its tasks moved to My tasks."
          : undefined,
        action: {
          label: "Undo",
          onClick: () => {
            const current = readDay();
            if (!current) return;
            const currentLists = current.lists || [];
            if (currentLists.some((l) => l.id === list.id)) return;
            save({
              lists: [...currentLists, list],
              tasks: (current.tasks || []).map((t) =>
                affectedIds.has(t.id) ? { ...t, listId: list.id } : t,
              ),
            });
          },
        },
      });
    }
  }

  function clearCompleted() {
    const finished = day.tasks.filter((t) => t.done);
    if (!finished.length) return;
    if (save({ tasks: day.tasks.filter((t) => !t.done) })) {
      toast(
        `Cleared ${finished.length} completed ${finished.length === 1 ? "task" : "tasks"}`,
        {
          action: {
            label: "Undo",
            onClick: () => {
              const current = readDay()?.tasks || [];
              const existing = new Set(current.map((t) => t.id));
              save({
                tasks: [
                  ...current,
                  ...finished.filter((t) => !existing.has(t.id)),
                ],
              });
            },
          },
        },
      );
    }
  }

  const query = search.trim().toLowerCase();
  const filteredTasks = day.tasks.filter((t) => {
    if (starredOnly && !t.star) return false;
    if (query && !t.title.toLowerCase().includes(query)) return false;
    return true;
  });

  const { open, upcoming, done } = groupTasks(filteredTasks, today);
  const completedToday = day.tasks.filter((task) => task.done === today).length;
  const totalOpen = day.tasks.filter((t) => !t.done && t.day <= today).length;
  const totalUpcoming = day.tasks.filter((t) => !t.done && t.day > today).length;

  function createTask(title, listId = null, taskDay = today) {
    const clean = title.trim();
    if (!clean) return false;
    return save({
      tasks: [
        ...day.tasks,
        {
          id: crypto.randomUUID(),
          title: clean,
          day: taskDay || today,
          listId: listId || null,
        },
      ],
    });
  }

  function add(e) {
    e.preventDefault();
    if (!draft.trim()) return;
    if (createTask(draft, target || null, due)) {
      setDraft("");
      setComposerOpen(true);
    }
  }

  const grouped = new Map([["", []], ...lists.map((l) => [l.id, []])]);
  for (const t of [...open, ...upcoming])
    (grouped.get(t.listId) || grouped.get("")).push(t);

  return (
    <main className="section-page tasks-page keep-tasks-page">
      <div className="day-row page-heading">
        <div>
          <h1>Tasks</h1>
          <p>
            {totalOpen} due now · {totalUpcoming} upcoming · {completedToday}{" "}
            completed today
          </p>
        </div>
        <div className="day-modes" role="group" aria-label="Task view">
          {views.map(([key, Symbol, label]) => (
            <button
              key={key}
              aria-pressed={view === key}
              onClick={() => {
                setView(key);
                localStorage.setItem("lifeos.taskView", key);
              }}
            >
              <Symbol />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="tasks-toolbar">
        <form
          ref={composerRef}
          className={"keep-composer" + (composerOpen ? " is-open" : "")}
          onSubmit={add}
          onFocus={() => setComposerOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setComposerOpen(false);
              e.currentTarget.querySelector("input")?.blur();
            }
          }}
        >
          <div className="keep-composer-row">
            <input
              name="entry"
              placeholder="Take a task…"
              aria-label="New task"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              required
            />
            {!composerOpen && (
              <button
                type="button"
                className="keep-composer-icon"
                title="New list"
                aria-label="New list"
                onClick={(e) => {
                  e.stopPropagation();
                  setEditor({});
                }}
              >
                <ListPlus />
              </button>
            )}
          </div>
          {composerOpen && (
            <div className="keep-composer-foot">
              <div className="keep-composer-meta">
                <input
                  type="date"
                  name="due"
                  aria-label="Due date"
                  value={due}
                  onChange={(e) => setDue(e.target.value)}
                  required
                />
                <TaskListPicker
                  lists={lists}
                  value={target}
                  onChange={setTarget}
                />
                <button
                  type="button"
                  className="keep-chip-btn"
                  onClick={() => setEditor({})}
                >
                  <ListPlus />
                  New list
                </button>
              </div>
              <div className="keep-composer-btns">
                <button
                  type="button"
                  className="keep-text-btn"
                  onClick={() => setComposerOpen(false)}
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="primary"
                  disabled={!draft.trim()}
                >
                  <Plus />
                  Add
                </button>
              </div>
            </div>
          )}
        </form>

        <div className="tasks-toolbar-filters">
          <label className="find tool-search">
            <Search aria-hidden="true" />
            <input
              type="search"
              placeholder="Filter tasks…"
              aria-label="Filter tasks"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                className="tool-clear-btn"
                aria-label="Clear filter"
                onClick={() => setSearch("")}
              >
                <X />
              </button>
            )}
          </label>
          <button
            type="button"
            className="soft tool-toggle-btn"
            aria-pressed={starredOnly}
            onClick={() => setStarredOnly((v) => !v)}
          >
            <Star fill={starredOnly ? "currentColor" : "none"} />
            Starred
          </button>
        </div>
      </div>

      {editor && (
        <form
          key={editor.id || "new"}
          className="keep-list-editor"
          onSubmit={saveList}
          onKeyDown={(e) => {
            if (e.key === "Escape") setEditor(null);
          }}
        >
          <input
            autoFocus
            required
            maxLength={80}
            aria-label="List name"
            placeholder="New list title…"
            name="entry"
            defaultValue={editor.title || ""}
          />
          <button className="primary">
            {editor.id ? "Save list" : "Create"}
          </button>
          <button
            type="button"
            className="keep-text-btn"
            onClick={() => setEditor(null)}
          >
            Cancel
          </button>
        </form>
      )}

      {view === "list" ? (
        <div className="keep-board">
          <KeepCard
            grouped
            title="My tasks"
            items={grouped.get("")}
            onQuickAdd={(text) => createTask(text, null, today)}
          />
          {lists.map((l) => (
            <KeepCard
              grouped
              key={l.id}
              title={l.title}
              items={grouped.get(l.id)}
              onQuickAdd={(text) => createTask(text, l.id, today)}
            >
              <Icon
                icon={Pencil}
                label={"Rename " + l.title}
                onClick={() => setEditor(l)}
              />
              <Icon
                icon={Trash2}
                label={"Remove list " + l.title}
                onClick={() => removeList(l)}
              />
            </KeepCard>
          ))}
        </div>
      ) : view === "matrix" ? (
        <div className="task-matrix">
          <KeepCard
            title="Do first"
            description="Important and due now"
            items={open.filter((t) => t.star)}
          />
          <KeepCard
            title="Schedule"
            description="Important and upcoming"
            items={upcoming.filter((t) => t.star)}
          />
          <KeepCard
            title="Quick tasks"
            description="Other tasks due now"
            items={open.filter((t) => !t.star)}
          />
          <KeepCard
            title="Later"
            description="Other upcoming tasks"
            items={upcoming.filter((t) => !t.star)}
          />
        </div>
      ) : (
        <div className="task-kanban">
          <KeepCard
            title="Today"
            items={open}
            onQuickAdd={(text) => createTask(text, null, today)}
          />
          <KeepCard title="Upcoming" items={upcoming} />
          <KeepCard title="Completed" items={done}>
            {done.length > 0 && (
              <Icon
                icon={Trash2}
                label="Clear completed tasks"
                onClick={clearCompleted}
              />
            )}
          </KeepCard>
        </div>
      )}

      {view !== "kanban" && done.length > 0 && (
        <details className="keep-completed">
          <summary className="keep-completed-head">
            <span>Completed · {done.length}</span>
            <button
              type="button"
              className="keep-inline-submit"
              onClick={(e) => {
                e.preventDefault();
                clearCompleted();
              }}
            >
              Clear all
            </button>
          </summary>
          <ul className="keep-card-list">
            {done.map((task) => (
              <TaskRow key={task.id} task={task} />
            ))}
          </ul>
        </details>
      )}
    </main>
  );
}
