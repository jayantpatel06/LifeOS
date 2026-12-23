import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { addDays, format, parseISO } from "date-fns";
import { CalendarPlus, Check, Pencil, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { dateKey } from "./daily";
import { toolsFor } from "./Organizer";

function shortDate(iso) {
  if (!iso || typeof iso !== "string") return "";
  try {
    return format(parseISO(iso), "MMM d");
  } catch {
    return iso;
  }
}

export function Icon({ label, icon: Symbol, onClick, active }) {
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

export function TaskListPicker({ lists = [], value = "", onChange }) {
  const selectProps = onChange
    ? { value: value || "", onChange: (e) => onChange(e.target.value) }
    : { defaultValue: value || "" };
  return (
    <select name="listId" aria-label="Task list" {...selectProps}>
      <option value="">My tasks</option>
      {lists.map((list) => (
        <option key={list.id} value={list.id}>
          {list.title}
        </option>
      ))}
    </select>
  );
}
export function TaskRow({ task, quick = false, grouped = false, drag = null }) {
  const { day, readDay, save, today, date } = useOutletContext();
  const { patch, remove } = toolsFor(day, save, "tasks");
  const [editing, setEditing] = useState(false);
  const later = task.day > today;
  function deleteTask() {
    if (remove(task))
      toast("Task removed", {
        action: {
          label: "Undo",
          onClick: () => {
            const tasks = readDay()?.tasks;
            if (tasks && !tasks.some((t) => t.id === task.id))
              save({ tasks: [...tasks, task] });
          },
        },
      });
  }
  function edit(e) {
    e.preventDefault();
    const { entry, due } = e.currentTarget.elements;
    const title = entry.value.trim();
    if (
      title &&
      patch(task, {
        title,
        day: due.value,
        listId: e.currentTarget.elements.listId.value || null,
      })
    )
      setEditing(false);
  }
  if (editing)
    return (
      <li>
        <form
          className="item-form task-edit"
          onSubmit={edit}
          onKeyDown={(e) => {
            if (e.key === "Escape") setEditing(false);
          }}
        >
          <input
            autoFocus
            name="entry"
            autoComplete="off"
            aria-label="Task name"
            defaultValue={task.title}
            required
          />
          <input
            name="due"
            aria-label={"Reschedule " + task.title}
            type="date"
            defaultValue={task.day}
            required
          />
          <TaskListPicker lists={day.lists} value={task.listId} />
          <button className="primary">Save</button>
          <button type="button" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </form>
      </li>
    );
  const rowClass = [
    "task-row",
    task.done && "finished",
    drag && "is-draggable",
    drag?.active && "is-dragging",
    drag?.indicator === "before" && "drop-before",
    drag?.indicator === "after" && "drop-after",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <li
      className={rowClass}
      draggable={Boolean(drag)}
      onDragStart={drag?.onDragStart}
      onDragOver={drag?.onDragOver}
      onDragLeave={drag?.onDragLeave}
      onDrop={drag?.onDrop}
      onDragEnd={drag?.onDragEnd}
    >
      <button
        className="day-check"
        aria-label={(task.done ? "Reopen " : "Complete ") + task.title}
        onClick={() => patch(task, { done: task.done ? null : today })}
      >
        {task.done && <Check />}
      </button>
      <span className="task-text">
        <span className="task-title">{task.title}</span>
        {!grouped && task.listId && (
          <small>{day.lists?.find((l) => l.id === task.listId)?.title}</small>
        )}
        {!task.done && task.day < today && (
          <small className="overdue-label">
            Overdue{!quick && " · " + shortDate(task.day)}
          </small>
        )}
        {!quick && (task.done || later) && (
          <small className="task-meta-date">
            {task.done
              ? "Completed " + shortDate(task.done)
              : shortDate(task.day)}
          </small>
        )}
      </span>
      <div className="day-actions">
        {!task.done && (
          <>
            <Icon
              label={(task.star ? "Unstar " : "Star ") + task.title}
              icon={Star}
              active={task.star}
              onClick={() => patch(task, { star: !task.star })}
            />
            <Icon
              label={later ? "Move to today" : "Move to tomorrow"}
              icon={CalendarPlus}
              onClick={() =>
                patch(task, { day: later ? today : dateKey(addDays(date, 1)) })
              }
            />
          </>
        )}
        <Icon
          label={"Edit " + task.title}
          icon={Pencil}
          onClick={() => setEditing(true)}
        />
        <Icon
          label={"Remove " + task.title}
          icon={Trash2}
          onClick={deleteTask}
        />
      </div>
    </li>
  );
}
