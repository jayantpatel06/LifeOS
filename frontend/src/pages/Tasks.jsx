import { useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { addDays } from "date-fns";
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
import { dateKey, groupTasks } from "./daily";

const views = [
  ["list", List, "Lists"],
  ["kanban", Kanban, "Kanban"],
  ["matrix", LayoutGrid, "Matrix"],
];

function KeepCard({
  title,
  items,
  completedItems = [],
  onClearCompleted,
  onUncheckCompleted,
  description,
  accent,
  children,
  grouped = false,
  onQuickAdd,
  cardKey = null,
  dragState = null,
  onCardDragOver,
  onCardDragLeave,
  onCardDrop,
  makeRowDrag = null,
}) {
  const [draft, setDraft] = useState("");
  function handleQuickAdd(e) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !onQuickAdd) return;
    if (onQuickAdd(text)) setDraft("");
  }
  const isDropCard =
    Boolean(dragState?.dragId) &&
    cardKey !== null &&
    dragState.hoverCard === cardKey;
  return (
    <section
      className={
        "keep-card" +
        (accent ? " accent-" + accent : "") +
        (isDropCard ? " is-drop-target" : "")
      }
      onDragOver={onCardDragOver}
      onDragLeave={onCardDragLeave}
      onDrop={onCardDrop}
    >
      <div className="keep-card-head">
        <div className="keep-card-title">
          <h2>
            {accent && <i className="keep-accent-dot" aria-hidden="true" />}
            {title}
          </h2>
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
            <TaskRow
              key={task.id}
              task={task}
              grouped={grouped}
              drag={makeRowDrag ? makeRowDrag(task, cardKey) : null}
            />
          ))}
        </ul>
      ) : (
        <small className="keep-card-empty">
          {isDropCard ? "Drop task here" : "No items yet."}
        </small>
      )}
      {onQuickAdd && (
        <form className="keep-inline-add" onSubmit={handleQuickAdd}>
          <Plus aria-hidden="true" />
          <input
            aria-label={`Add item to ${title}`}
            placeholder="List item"
            autoComplete="off"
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
      {completedItems.length > 0 && (
        <details className="keep-card-completed">
          <summary className="keep-card-completed-head">
            <span>Completed · {completedItems.length}</span>
            {(onUncheckCompleted || onClearCompleted) && (
              <div className="keep-completed-actions">
                {onUncheckCompleted && (
                  <button
                    type="button"
                    className="keep-inline-submit"
                    onClick={(e) => {
                      e.preventDefault();
                      onUncheckCompleted();
                    }}
                  >
                    Uncheck all
                  </button>
                )}
                {onClearCompleted && (
                  <button
                    type="button"
                    className="keep-inline-submit"
                    onClick={(e) => {
                      e.preventDefault();
                      onClearCompleted();
                    }}
                  >
                    Clear
                  </button>
                )}
              </div>
            )}
          </summary>
          <ul className="keep-card-list">
            {completedItems.map((task) => (
              <TaskRow key={task.id} task={task} grouped={grouped} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

export default function Tasks() {
  const { day, readDay, today, date, save } = useOutletContext();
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
  const [dragId, setDragId] = useState(null);
  const [hoverCard, setHoverCard] = useState(null);
  const [dropRow, setDropRow] = useState(null);
  const dragIdRef = useRef(null);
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

  function uncheckCompleted(listKey = null) {
    const matchesList = (t) => {
      if (listKey === null) return true;
      if (listKey === "")
        return !t.listId || !lists.some((l) => l.id === t.listId);
      return t.listId === listKey;
    };
    const finished = day.tasks.filter((t) => t.done && matchesList(t));
    if (!finished.length) return;
    const prevDone = new Map(finished.map((t) => [t.id, t.done]));
    if (
      save({
        tasks: day.tasks.map((t) =>
          prevDone.has(t.id) ? { ...t, done: null } : t,
        ),
      })
    ) {
      toast(
        `Reopened ${finished.length} ${finished.length === 1 ? "task" : "tasks"}`,
        {
          action: {
            label: "Undo",
            onClick: () => {
              const current = readDay()?.tasks || [];
              save({
                tasks: current.map((t) =>
                  prevDone.has(t.id) ? { ...t, done: prevDone.get(t.id) } : t,
                ),
              });
            },
          },
        },
      );
    }
  }

  function clearCompleted(listKey = null) {
    const matchesList = (t) => {
      if (listKey === null) return true;
      if (listKey === "")
        return !t.listId || !lists.some((l) => l.id === t.listId);
      return t.listId === listKey;
    };
    const finished = day.tasks.filter((t) => t.done && matchesList(t));
    if (!finished.length) return;
    const finishedIds = new Set(finished.map((t) => t.id));
    if (save({ tasks: day.tasks.filter((t) => !finishedIds.has(t.id)) })) {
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

  function clearDragState() {
    dragIdRef.current = null;
    setDragId(null);
    setHoverCard(null);
    setDropRow(null);
  }

  function moveTask(
    sourceId,
    targetTaskId = null,
    position = "after",
    patch = {},
  ) {
    if (!sourceId) return;
    const all = day.tasks || [];
    const source = all.find((t) => t.id === sourceId);
    if (!source) return;
    const updated = { ...source, ...patch };
    const rest = all.filter((t) => t.id !== sourceId);
    let next;
    if (targetTaskId && targetTaskId !== sourceId) {
      const idx = rest.findIndex((t) => t.id === targetTaskId);
      if (idx === -1) {
        next = [...rest, updated];
      } else {
        const insertAt = position === "before" ? idx : idx + 1;
        next = [...rest.slice(0, insertAt), updated, ...rest.slice(insertAt)];
      }
    } else {
      next = [...rest, updated];
    }
    const unchanged =
      next.length === all.length &&
      next.every(
        (t, i) =>
          t.id === all[i].id &&
          t.listId === all[i].listId &&
          t.day === all[i].day &&
          t.done === all[i].done,
      );
    if (!unchanged) save({ tasks: next });
  }

  function patchForDrop(cardKey) {
    if (view === "list") {
      return { listId: cardKey || null };
    }
    if (view === "kanban") {
      const source = (day.tasks || []).find((t) => t.id === dragIdRef.current);
      if (cardKey === "today") {
        return {
          done: null,
          day: source && source.day <= today ? source.day : today,
        };
      }
      if (cardKey === "upcoming") {
        return {
          done: null,
          day:
            source && source.day > today
              ? source.day
              : dateKey(addDays(date, 1)),
        };
      }
      if (cardKey === "completed") {
        return { done: source?.done || today };
      }
    }
    return {};
  }

  function cardDropProps(cardKey) {
    return {
      cardKey,
      dragState: { dragId, hoverCard },
      onCardDragOver: (e) => {
        if (!dragIdRef.current) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (hoverCard !== cardKey) setHoverCard(cardKey);
        if (dropRow) setDropRow(null);
      },
      onCardDragLeave: (e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setHoverCard((prev) => (prev === cardKey ? null : prev));
        }
      },
      onCardDrop: (e) => {
        const sourceId =
          dragIdRef.current || e.dataTransfer.getData("text/plain");
        if (!sourceId) return;
        e.preventDefault();
        moveTask(sourceId, null, "after", patchForDrop(cardKey));
        clearDragState();
      },
      makeRowDrag: (task, currentCardKey) => ({
        active: dragId === task.id,
        indicator: dropRow?.taskId === task.id ? dropRow.position : null,
        onDragStart: (e) => {
          dragIdRef.current = task.id;
          setDragId(task.id);
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", task.id);
        },
        onDragOver: (e) => {
          if (!dragIdRef.current || dragIdRef.current === task.id) return;
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = "move";
          const rect = e.currentTarget.getBoundingClientRect();
          const position =
            e.clientY < rect.top + rect.height / 2 ? "before" : "after";
          if (hoverCard !== currentCardKey) setHoverCard(currentCardKey);
          if (
            dropRow?.taskId !== task.id ||
            dropRow?.position !== position
          ) {
            setDropRow({ taskId: task.id, position });
          }
        },
        onDragLeave: (e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            setDropRow((prev) => (prev?.taskId === task.id ? null : prev));
          }
        },
        onDrop: (e) => {
          const sourceId =
            dragIdRef.current || e.dataTransfer.getData("text/plain");
          if (!sourceId) return;
          e.preventDefault();
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          const position =
            e.clientY < rect.top + rect.height / 2 ? "before" : "after";
          moveTask(sourceId, task.id, position, patchForDrop(currentCardKey));
          clearDragState();
        },
        onDragEnd: clearDragState,
      }),
    };
  }

  const grouped = new Map([["", []], ...lists.map((l) => [l.id, []])]);
  for (const t of filteredTasks) {
    if (!t.done) (grouped.get(t.listId) || grouped.get("")).push(t);
  }
  const groupedDone = new Map([["", []], ...lists.map((l) => [l.id, []])]);
  for (const t of done)
    (groupedDone.get(t.listId) || groupedDone.get("")).push(t);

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
          autoComplete="off"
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
              autoComplete="off"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              required
            />
            {!composerOpen && view === "list" && (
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
            autoComplete="off"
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
            accent="lime"
            title="My tasks"
            items={grouped.get("")}
            completedItems={groupedDone.get("")}
            onUncheckCompleted={() => uncheckCompleted("")}
            onClearCompleted={() => clearCompleted("")}
            onQuickAdd={(text) => createTask(text, null, today)}
            {...cardDropProps("")}
          />
          {lists.map((l, idx) => (
            <KeepCard
              grouped
              key={l.id}
              accent={["sky", "amber", "mint", "rose", "violet"][idx % 5]}
              title={l.title}
              items={grouped.get(l.id)}
              completedItems={groupedDone.get(l.id)}
              onUncheckCompleted={() => uncheckCompleted(l.id)}
              onClearCompleted={() => clearCompleted(l.id)}
              onQuickAdd={(text) => createTask(text, l.id, today)}
              {...cardDropProps(l.id)}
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
            accent="rose"
            title="Do first"
            description="Important and due now"
            items={open.filter((t) => t.star)}
          />
          <KeepCard
            accent="sky"
            title="Schedule"
            description="Important and upcoming"
            items={upcoming.filter((t) => t.star)}
          />
          <KeepCard
            accent="amber"
            title="Quick tasks"
            description="Other tasks due now"
            items={open.filter((t) => !t.star)}
          />
          <KeepCard
            accent="mint"
            title="Later"
            description="Other upcoming tasks"
            items={upcoming.filter((t) => !t.star)}
          />
        </div>
      ) : (
        <div className="task-kanban">
          <KeepCard
            accent="lime"
            title="Today"
            items={open}
            onQuickAdd={(text) => createTask(text, null, today)}
            {...cardDropProps("today")}
          />
          <KeepCard
            accent="sky"
            title="Upcoming"
            items={upcoming}
            {...cardDropProps("upcoming")}
          />
          <KeepCard
            accent="mint"
            title="Completed"
            items={done}
            {...cardDropProps("completed")}
          >
            {done.length > 0 && (
              <>
                <button
                  type="button"
                  className="keep-inline-submit"
                  onClick={() => uncheckCompleted()}
                >
                  Uncheck all
                </button>
                <Icon
                  icon={Trash2}
                  label="Clear completed tasks"
                  onClick={() => clearCompleted()}
                />
              </>
            )}
          </KeepCard>
        </div>
      )}

      {view === "matrix" && done.length > 0 && (
        <details className="keep-completed">
          <summary className="keep-completed-head">
            <span>Completed · {done.length}</span>
            <div className="keep-completed-actions">
              <button
                type="button"
                className="keep-inline-submit"
                onClick={(e) => {
                  e.preventDefault();
                  uncheckCompleted();
                }}
              >
                Uncheck all
              </button>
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
            </div>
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
