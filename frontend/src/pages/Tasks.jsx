import { useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  Kanban,
  LayoutGrid,
  List,
  ListPlus,
  Plus,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { TaskRow, Icon, TaskListPicker } from "./DayControls";
import { groupTasks } from "./daily";

const views = [
  ["list", List, "Notes"],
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
  const { day, today, save } = useOutletContext();
  const [view, setView] = useState(
    () => localStorage.getItem("lifeos.taskView") || "list",
  );
  const lists = day.lists || [];
  const [editor, setEditor] = useState(null);
  const [target, setTarget] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [due, setDue] = useState(today);
  const composerRef = useRef(null);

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
    if (
      !window.confirm(
        "Remove “" + list.title + "”? Its tasks will move to My tasks.",
      )
    )
      return;
    if (
      save({
        lists: lists.filter((l) => l.id !== list.id),
        tasks: day.tasks.map((t) =>
          t.listId === list.id ? { ...t, listId: null } : t,
        ),
      })
    ) {
      setEditor(null);
      setTarget("");
    }
  }

  const { open, upcoming, done } = groupTasks(day.tasks, today);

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
    const listId = e.currentTarget.elements.listId?.value || target || null;
    if (createTask(draft, listId, due)) {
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
            {open.length} due now · {upcoming.length} upcoming ·{" "}
            {done.filter((task) => task.done === today).length} completed today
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
                key={target}
                lists={lists}
                value={target}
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
          <KeepCard title="Completed" items={done} />
        </div>
      )}

      {view !== "kanban" && done.length > 0 && (
        <details className="keep-completed">
          <summary>Completed · {done.length}</summary>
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
