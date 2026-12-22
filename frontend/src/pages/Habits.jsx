import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { format, subDays } from "date-fns";
import { Check, Flame, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Icon } from "./DayControls";
import { habitStreak, toggleDay, toolsFor } from "./Organizer";
import { dateKey } from "./daily";

export default function Habits() {
  const { day, readDay, save, today, date } = useOutletContext();
  const { rows, add, patch, remove } = toolsFor(day, save, "planner");
  const [editing, setEditing] = useState(null);
  const habits = rows.filter((h) => h.type === "Habit");
  const count = habits.filter((h) => h.days?.includes(today)).length;
  const week = Array.from({ length: 7 }, (_, i) => subDays(date, 6 - i));
  function create(e) {
    e.preventDefault();
    const { entry } = e.currentTarget.elements;
    const title = entry.value.trim();
    if (title && add({ type: "Habit", title, day: today, days: [] })) {
      entry.value = "";
      entry.focus();
    }
  }
  function deleteHabit(habit) {
    if (remove(habit))
      toast("Habit removed", {
        action: {
          label: "Undo",
          onClick: () => {
            const planner = readDay()?.planner || [];
            if (!planner.some((h) => h.id === habit.id))
              save({ planner: [habit, ...planner] });
          },
        },
      });
  }
  return (
    <main className="section-page habits-page">
      <div className="day-row page-heading">
        <div>
          <h1>Habits</h1>
          <p>
            {count} of {habits.length} completed today
          </p>
        </div>
      </div>
      <form className="item-form page-entry" onSubmit={create}>
        <input
          name="entry"
          aria-label="New daily habit"
          placeholder="Add a daily habit, like reading 10 pages"
          required
        />
        <button className="primary">
          <Plus />
          Add habit
        </button>
      </form>
      {!habits.length ? (
        <section className="day-box day-empty">
          <Flame />
          <h2>Start a daily routine</h2>
          <p>
            Add a habit to track your streak here and check it off on Today.
          </p>
        </section>
      ) : (
        <section className="day-box">
          <div className="day-row">
            <h2>Last seven days</h2>
            <small>
              {format(week[0], "MMM d")} – {format(date, "MMM d")}
            </small>
          </div>
          <ul>
            {habits.map((habit) => {
              const days = habit.days || [];
              const streak = habitStreak(days, today);
              return (
                <li key={habit.id} className="habit-row">
                  <div className="habit-info">
                    {editing === habit.id ? (
                      <form
                        className="item-form"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const title =
                            e.currentTarget.elements.entry.value.trim();
                          if (title && patch(habit, { title }))
                            setEditing(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setEditing(null);
                        }}
                      >
                        <input
                          autoFocus
                          required
                          name="entry"
                          defaultValue={habit.title}
                          aria-label="Habit name"
                        />
                        <button className="primary">Save</button>
                        <button type="button" onClick={() => setEditing(null)}>
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <div className="day-row">
                        <div>
                          <label className="habit-check">
                            <input
                              type="checkbox"
                              checked={days.includes(today)}
                              onChange={() =>
                                patch(habit, { days: toggleDay(days, today) })
                              }
                              aria-label={"Complete " + habit.title + " today"}
                            />
                            <strong>{habit.title}</strong>
                          </label>
                          <small>
                            <Flame />
                            {streak} day streak · {days.length} total
                          </small>
                        </div>
                        <div className="day-actions">
                          <Icon
                            label={"Edit " + habit.title}
                            icon={Pencil}
                            onClick={() => setEditing(habit.id)}
                          />
                          <Icon
                            label={"Remove " + habit.title}
                            icon={Trash2}
                            onClick={() => deleteHabit(habit)}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="habit-week">
                    {week.map((d) => {
                      const key = dateKey(d);
                      const checked = days.includes(key);
                      const label =
                        key === today ? "today" : format(d, "MMMM d");
                      return (
                        <button
                          key={key}
                          aria-label={"Check " + habit.title + " " + label}
                          title={format(d, "EEEE, MMMM d")}
                          aria-pressed={checked}
                          aria-current={key === today ? "date" : undefined}
                          onClick={() =>
                            patch(habit, { days: toggleDay(days, key) })
                          }
                        >
                          {key === today ? "Today" : format(d, "EEE")}
                          <b>{checked ? <Check /> : format(d, "d")}</b>
                        </button>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}
