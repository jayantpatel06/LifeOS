import { act } from "react";
import { createRoot } from "react-dom/client";
import { toast } from "sonner";
import { habitStreak, toggleDay, useReminders } from "./Organizer";

jest.mock("react-router-dom", () => ({ Link: "a" }), { virtual: true });
jest.mock("sonner", () => ({ toast: jest.fn() }));

function Clock({ rows }) {
  useReminders(rows);
  return null;
}

test("reminders reschedule after edits, fire once across midnight and stop when removed", () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 11, 31, 23, 59, 30));
  const root = createRoot(document.createElement("div"));
  const reminder = {
    type: "Reminder",
    title: "Water plants",
    day: "2027-01-01",
    time: "00:00",
    id: "one",
  };
  const render = (rows) => act(() => root.render(<Clock rows={rows} />));
  try {
    render([{ ...reminder, time: "01:00" }]);
    render([reminder, { ...reminder, id: "two", done: true }]);
    act(() => {
      jest.advanceTimersByTime(29999);
    });
    expect(toast).not.toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(toast).toHaveBeenCalledWith("Water plants", expect.any(Object));
    window.dispatchEvent(new Event("focus"));
    render([reminder, { ...reminder, id: "three", time: "00:01" }]);
    render([]);
    act(() => {
      jest.advanceTimersByTime(60000);
    });
    expect(toast).toHaveBeenCalledTimes(1);
  } finally {
    act(() => root.unmount());
    jest.useRealTimers();
    sessionStorage.clear();
    delete global.IS_REACT_ACT_ENVIRONMENT;
  }
});

test("habitStreak counts consecutive days ending today or yesterday and resets after a gap", () => {
  expect(
    habitStreak(["2026-12-20", "2026-12-21", "2026-12-22"], "2026-12-22"),
  ).toBe(3);
  expect(habitStreak(["2026-12-20", "2026-12-21"], "2026-12-22")).toBe(2);
  expect(habitStreak(["2026-12-19", "2026-12-20"], "2026-12-22")).toBe(0);
});

test("changing a habit check-in only affects the selected day", () => {
  const first = toggleDay(undefined, "2026-12-31");
  const both = toggleDay(first, "2027-01-01");
  expect(habitStreak(both, "2027-01-01")).toBe(2);
  expect(toggleDay(both, "2027-01-01")).toEqual(first);
  expect(toggleDay(both, "2026-12-31")).toEqual(["2027-01-01"]);
});
