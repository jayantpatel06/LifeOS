import { useRef, useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import {
  Bell,
  Copy,
  FilePlus2,
  Folder,
  Pin,
  Plus,
  Search,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { Projects, Reminders, toolsFor } from "./Organizer";
import { storage } from "../contexts/storage";
import { notesKey, scoped, store, notify } from "../contexts/sync";
import { toast } from "sonner";

const TINTS = ["butter", "lime", "mint", "sky", "peach"];
const TABS = [
  ["sticky", "Sticky Notes", StickyNote],
  ["projects", "Projects", Folder],
  ["reminders", "Reminders", Bell],
];

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export default function StickyNotes() {
  const { day, save, readDay, today, scope } = useOutletContext();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const requestedTab = params.get("tab");
  const activeTab = TABS.some(([id]) => id === requestedTab)
    ? requestedTab
    : "sticky";
  const tabRefs = useRef([]);

  const { rows, add, patch, remove } = toolsFor(day, save, "stickies");
  const [draft, setDraft] = useState("");
  const [tint, setTint] = useState("butter");
  const [search, setSearch] = useState("");
  const [pinnedOnly, setPinnedOnly] = useState(false);

  const plannerRows = day.planner || [];
  const counts = {
    sticky: rows.length,
    projects: plannerRows.filter((r) => r.type === "Project").length,
    reminders: plannerRows.filter((r) => r.type === "Reminder").length,
  };

  const query = search.trim().toLowerCase();
  const stickies = [...rows]
    .filter((note) => {
      if (pinnedOnly && !note.star) return false;
      if (query && !(note.text || "").toLowerCase().includes(query)) return false;
      return true;
    })
    .sort(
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

  function copySticky(note) {
    if (!note.text) return;
    navigator.clipboard?.writeText(note.text).then(
      () => toast.success("Copied to clipboard"),
      () => toast.error("Could not copy text"),
    );
  }

  function promoteToNote(sticky) {
    const lines = (sticky.text || "").trim().split(/\r?\n/);
    const noteTitle = (lines[0] || "Untitled").slice(0, 100);
    const body = lines.slice(1).join("\n").trim();
    const content = body
      ? body
          .split(/\n+/)
          .map((line) => `<p>${escapeHtml(line)}</p>`)
          .join("")
      : "";
    try {
      const key = scoped(notesKey, scope);
      const current = JSON.parse(storage.getItem(key) || "[]");
      const now = new Date().toISOString();
      const note = {
        id: crypto.randomUUID(),
        title: noteTitle,
        content,
        categories: ["Sticky Notes"],
        tags: sticky.tint ? [`tint:${sticky.tint}`] : [],
        is_favorite: !!sticky.star,
        created_at: now,
        updated_at: now,
      };
      store(key, [note, ...current]);
      notify(key);
      toast.success("Copied to Notes", {
        action: {
          label: "Open",
          onClick: () => navigate("/notes?id=" + encodeURIComponent(note.id)),
        },
      });
    } catch {
      toast.error("Could not create note from sticky.");
    }
  }

  function selectTab(id) {
    setParams(id === "sticky" ? {} : { tab: id }, { replace: true });
  }

  function onTabKeyDown(e, index) {
    let next = null;
    if (e.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TABS.length - 1;
    if (next === null) return;
    e.preventDefault();
    selectTab(TABS[next][0]);
    tabRefs.current[next]?.focus();
  }

  const activeTitle = TABS.find(([id]) => id === activeTab)?.[1] || "Sticky Notes";

  return (
    <main className="section-page sticky-page">
      <div className="day-row page-heading">
        <h1>{activeTitle}</h1>
        <div
          className="day-modes hub-tabs"
          role="tablist"
          aria-label="Board tools"
        >
          {TABS.map(([id, label, TabIcon], index) => {
            const selected = activeTab === id;
            return (
              <button
                key={id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`tab-${id}`}
                type="button"
                role="tab"
                tabIndex={selected ? 0 : -1}
                aria-selected={selected}
                onClick={() => selectTab(id)}
                onKeyDown={(e) => onTabKeyDown(e, index)}
              >
                <TabIcon aria-hidden="true" />
                <span className="hub-label-full">{label}</span>
                <span className="hub-label-short">
                  {id === "sticky" ? "Stickies" : label}
                </span>
                <small>{counts[id]}</small>
              </button>
            );
          })}
        </div>
      </div>

      <div role="tabpanel" aria-labelledby={`tab-${activeTab}`}>
        {activeTab === "sticky" && (
          <>
            <div className="tool-filter-bar">
              <label className="find tool-search">
                <Search aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Search stickies…"
                  aria-label="Search sticky notes"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button
                    type="button"
                    className="tool-clear-btn"
                    aria-label="Clear search"
                    onClick={() => setSearch("")}
                  >
                    <X />
                  </button>
                )}
              </label>
              <button
                type="button"
                className="soft tool-toggle-btn"
                aria-pressed={pinnedOnly}
                onClick={() => setPinnedOnly((v) => !v)}
              >
                <Pin fill={pinnedOnly ? "currentColor" : "none"} />
                Pinned
              </button>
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
              <div className="sticky-composer-foot">
                <div
                  className="sticky-palette"
                  role="group"
                  aria-label="Default sticky color"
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
                <button className="primary" type="submit" disabled={!draft.trim()}>
                  <Plus />
                  Add sticky
                </button>
              </div>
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
                          type="button"
                          className="sticky-color-circle"
                          title="Randomize color"
                          aria-label="Randomize sticky color"
                          onClick={() => {
                            const others = TINTS.filter((c) => c !== color);
                            const next =
                              others[Math.floor(Math.random() * others.length)];
                            patch(note, { tint: next });
                          }}
                        />
                        <button
                          type="button"
                          title="Copy text"
                          aria-label="Copy sticky text"
                          onClick={() => copySticky(note)}
                        >
                          <Copy />
                        </button>
                        <button
                          type="button"
                          title="Copy to Notes"
                          aria-label="Copy sticky to Notes"
                          onClick={() => promoteToNote(note)}
                        >
                          <FilePlus2 />
                        </button>
                        <button
                          type="button"
                          title="Pin to top"
                          aria-label="Pin to top"
                          aria-pressed={!!note.star}
                          onClick={() => patch(note, { star: !note.star })}
                        >
                          <Pin fill={note.star ? "currentColor" : "none"} />
                        </button>
                        <button
                          type="button"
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
                <h2>
                  {query || pinnedOnly
                    ? "No matching stickies"
                    : "No sticky notes yet"}
                </h2>
                <p>
                  {query || pinnedOnly
                    ? "Try clearing your search or filter."
                    : "Quick notes captured here or in Today appear on this board."}
                </p>
              </section>
            )}
          </>
        )}

        {activeTab === "projects" && (
          <Projects {...{ day, readDay, save, today }} />
        )}

        {activeTab === "reminders" && (
          <Reminders {...{ day, readDay, save, today }} />
        )}
      </div>
    </main>
  );
}
