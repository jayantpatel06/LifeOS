import { useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import {
  Bell,
  Folder,
  Palette,
  Plus,
  Star,
  StickyNote,
  Trash2,
} from "lucide-react";
import { Projects, Reminders, toolsFor } from "./Organizer";
import { toast } from "sonner";

const TINTS = ["butter", "lime", "mint", "sky", "peach"];
const TABS = [
  ["sticky", "Sticky Notes", StickyNote],
  ["projects", "Projects", Folder],
  ["reminders", "Reminders", Bell],
];

export default function StickyNotes() {
  const { day, save, readDay, today } = useOutletContext();
  const [params, setParams] = useSearchParams();
  const requestedTab = params.get("tab");
  const activeTab = TABS.some(([id]) => id === requestedTab)
    ? requestedTab
    : "sticky";

  const { rows, add, patch, remove } = toolsFor(day, save, "stickies");
  const [draft, setDraft] = useState("");
  const [tint, setTint] = useState("butter");

  const plannerRows = day.planner || [];
  const counts = {
    sticky: rows.length,
    projects: plannerRows.filter((r) => r.type === "Project").length,
    reminders: plannerRows.filter((r) => r.type === "Reminder").length,
  };

  const stickies = [...rows].sort(
    (a, b) =>
      Number(!!b.star) - Number(!!a.star) ||
      (b.created || 0) - (a.created || 0),
  );

  function addSticky(e) {
    e.preventDefault();
    const text = draft.trim();
    if (text && add({ text, tint, created: Date.now() })) setDraft("");
  }

  function discard(note) {
    if (remove(note))
      toast("Sticky removed", {
        action: {
          label: "Undo",
          onClick: () => {
            const current = readDay()?.stickies || [];
            if (!current.some((n) => n.id === note.id))
              save({ stickies: [note, ...current] });
          },
        },
      });
  }

  function selectTab(id) {
    setParams(id === "sticky" ? {} : { tab: id }, { replace: true });
  }

  return (
    <main className="section-page sticky-page">
      <div className="day-modes hub-tabs" role="tablist" aria-label="Workspace tools">
        {TABS.map(([id, label, TabIcon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            aria-pressed={activeTab === id}
            onClick={() => selectTab(id)}
          >
            <TabIcon />
            <span>{label}</span>
            <small>{counts[id]}</small>
          </button>
        ))}
      </div>

      {activeTab === "sticky" && (
        <>
          <div className="day-row sticky-subbar">
            <p className="sticky-subcount">
              {stickies.length}{" "}
              {stickies.length === 1 ? "sticky" : "stickies"} on this board
            </p>
            <div
              className="sticky-palette"
              role="group"
              aria-label="Sticky color"
            >
              {TINTS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={"sticky-swatch tint-" + c}
                  aria-label={`Use ${c} color`}
                  aria-pressed={tint === c}
                  onClick={() => setTint(c)}
                />
              ))}
            </div>
          </div>

          <form className="day-box sticky-composer" onSubmit={addSticky}>
            <textarea
              aria-label="New sticky note"
              placeholder="Jot something down… Shift + Enter adds a line."
              rows={Math.min(5, Math.max(2, draft.split("\n").length))}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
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
            <button className="primary" type="submit" disabled={!draft.trim()}>
              <Plus />
              Add sticky
            </button>
          </form>

          {stickies.length ? (
            <div className="sticky-grid">
              {stickies.map((note) => {
                const color = TINTS.includes(note.tint) ? note.tint : "butter";
                return (
                  <article
                    key={note.id}
                    className={"sticky-card tint-" + color}
                  >
                    <textarea
                      aria-label="Sticky text"
                      placeholder="Write a note…"
                      value={note.text}
                      onChange={(e) => patch(note, { text: e.target.value })}
                    />
                    <div className="sticky-card-actions">
                      <button
                        title="Change color"
                        aria-label="Change sticky color"
                        onClick={() =>
                          patch(note, {
                            tint: TINTS[
                              (TINTS.indexOf(color) + 1) % TINTS.length
                            ],
                          })
                        }
                      >
                        <Palette />
                      </button>
                      <button
                        title="Pin to top"
                        aria-label="Pin to top"
                        aria-pressed={!!note.star}
                        onClick={() => patch(note, { star: !note.star })}
                      >
                        <Star fill={note.star ? "currentColor" : "none"} />
                      </button>
                      <button
                        title="Delete sticky"
                        aria-label="Delete sticky"
                        onClick={() => discard(note)}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <section className="day-box day-empty">
              <StickyNote />
              <h2>No sticky notes yet</h2>
              <p>Quick notes captured here or in Today appear on this board.</p>
            </section>
          )}
        </>
      )}

      {activeTab === "projects" && <Projects {...{ day, save, today }} />}

      {activeTab === "reminders" && <Reminders {...{ day, save, today }} />}
    </main>
  );
}
