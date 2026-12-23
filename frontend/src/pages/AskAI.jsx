import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { ArrowUp, RotateCcw, Sparkles } from "lucide-react";
import { storage } from "../contexts/storage";
import { useDevice } from "../contexts/DeviceSync";
import { dayKey, notesKey, scoped } from "../contexts/sync";
import { noteText, related, suggestPlan } from "./daily";
import {
  buildSystemInstruction,
  buildWorkspaceSnapshot,
  formatCountsSummary,
  getWorkspaceCounts,
} from "./aiContext";
import { getApiKey, isExternalProvider, modelName, provider } from "./providers";

const MODES = ["Ask", "Search", "Summarize", "Organize", "Plan"];
const STARTERS = [
  "What do I have to do today?",
  "Plan the rest of my day from now",
  "Summarize my tasks, projects, and notes",
];

function readJson(key, fallback) {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export default function AskAI() {
  const { scope } = useDevice();
  const { messages, setMessages, day, readDay } = useOutletContext();
  const [prompt, setPrompt] = useState("");
  const [mode, setMode] = useState("Ask");
  const [busy, setBusy] = useState(false);
  const request = useRef(null);
  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [],
  );
  const bottomRef = useRef(null);

  const activeProvider = provider();
  const external = isExternalProvider(activeProvider);
  const missingKey = external && !getApiKey(activeProvider);
  const activeModel = modelName(activeProvider);

  const liveCounts = useMemo(() => {
    const activeDay = day || readJson(scoped(dayKey, scope), null);
    const notes = readJson(scoped(notesKey, scope), []);
    return getWorkspaceCounts(activeDay, notes);
  }, [day, scope]);
  const countsLabel = formatCountsSummary(liveCounts);

  useEffect(() => {
    const thread = bottomRef.current?.parentElement;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [messages, busy]);

  async function send(textInput, overrideMode) {
    const activeMode = overrideMode || mode;
    const question = (textInput ?? prompt).trim();
    if (!question || busy) return;
    if (overrideMode) setMode(overrideMode);
    setPrompt("");
    const userMsg = { id: crypto.randomUUID(), role: "user", text: question };
    setMessages((prev) => [...prev, userMsg]);
    setBusy(true);
    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 60000);

    try {
      const notes = readJson(scoped(notesKey, scope), []);
      const nonEmptyDocs = notes
        .map((n) => ({ ...n, body: noteText(n?.content) }))
        .filter((n) => (n?.title || "").trim() || n.body);

      if (activeMode === "Search") {
        const found = related(nonEmptyDocs, question).filter((n) => n.score > 0);
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            text: found.length
              ? `Found ${found.length} matching note${found.length === 1 ? "" : "s"} locally:`
              : "No matching notes found locally.",
            matches: found,
          },
        ]);
        return;
      }

      const activeDay =
        readDay?.() || day || readJson(scoped(dayKey, scope), null);
      const isLocalOllama = activeProvider === "Ollama";
      const includeRecentNotesWhenNoMatch =
        activeMode === "Summarize" || /recent|latest|notes/i.test(question);

      const snapshot = buildWorkspaceSnapshot({
        day: activeDay,
        notes,
        question,
        now: new Date(),
        includeRecentNotesWhenNoMatch,
        maxChars: isLocalOllama ? 7200 : 22000,
      });
      const systemInstruction = buildSystemInstruction(
        activeMode,
        snapshot.text,
      );

      const result = await suggestPlan(
        question,
        controller.signal,
        systemInstruction,
        messages
          .filter((m) => !m.error)
          .slice(-8)
          .map((m) => ({ role: m.role, content: m.text.slice(0, 1500) })),
        {
          maxChars: 4000,
          maxTokens: isLocalOllama ? 700 : 2048,
        },
      );
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: result.text,
          model: result.model,
          matches: snapshot.matchedNotes,
        },
      ]);
    } catch (error) {
      if (!request.current) return;
      const isUnreachable = error.message === "Failed to fetch";
      const needsKey = error.message?.includes("API key in Settings");
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          error: true,
          openSettings: needsKey,
          retryQuery: isUnreachable ? question : undefined,
          text: controller.signal.aborted
            ? "Response stopped."
            : isUnreachable
              ? external
                ? `Cannot reach ${activeProvider}. Check your connection or search your notes offline.`
                : `Cannot reach local ${activeProvider}${activeProvider === "Ollama" ? " on 127.0.0.1:11434" : " on 127.0.0.1:1234"}. Start it or search your notes offline.`
              : error.message,
        },
      ]);
    } finally {
      clearTimeout(timeout);
      setBusy(false);
    }
  }

  return (
    <main className="ask-chat-page">
      <header className="ask-chat-head">
        <div>
          <h1>Ask AI</h1>
          <div className="ask-provider-row">
            <Link to="/settings" className="ask-provider-pill">
              <i
                className={
                  "ask-status-dot" + (missingKey ? " is-warn" : "")
                }
                aria-hidden="true"
              />
              {mode === "Search"
                ? "Offline keyword search"
                : external
                  ? `${activeProvider}${activeModel ? ` · ${activeModel}` : ""}`
                  : `Local ${activeProvider}`}
            </Link>
            {mode !== "Search" && (
              <small
                className="ask-context-summary"
                title="Live workspace context included with every message"
              >
                Context: {countsLabel}
              </small>
            )}
          </div>
        </div>
        <div className="day-actions">
          {missingKey && mode !== "Search" && (
            <Link className="soft" to="/settings">
              Add API key
            </Link>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              className="soft"
              disabled={busy}
              onClick={() => {
                setMessages([]);
                setPrompt("");
              }}
            >
              <RotateCcw />
              New chat
            </button>
          )}
        </div>
      </header>

      <div className="ask-thread" role="log" aria-label="Conversation">
        {!messages.length ? (
          <div className="ask-empty">
            <div className="ask-empty-icon">
              <Sparkles />
            </div>
            <h2>How can I help with your day?</h2>
            <p>
              Ask about your tasks, reminders, habits, projects, stickies, or
              notes — or switch to Search mode for offline note lookup.
            </p>
            <div className="ask-starters">
              {STARTERS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="ask-starter"
                  onClick={() => send(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className={"ask-msg " + msg.role}>
              <div className={"ask-bubble " + (msg.error ? "is-error" : "")}>
                {msg.model && <small className="ask-model">{msg.model}</small>}
                <p>{msg.text}</p>
                {(msg.retryQuery || msg.openSettings) && (
                  <div className="ask-matches">
                    {msg.openSettings && (
                      <Link className="ask-match-pill" to="/settings">
                        Open Settings
                      </Link>
                    )}
                    {msg.retryQuery && (
                      <button
                        type="button"
                        className="ask-match-pill"
                        onClick={() => send(msg.retryQuery, "Search")}
                      >
                        Search notes offline
                      </button>
                    )}
                  </div>
                )}
                {msg.matches?.length > 0 && (
                  <div className="ask-matches">
                    {msg.matches.map((n) => (
                      <Link
                        key={n.id}
                        className="ask-match-pill"
                        to={"/notes?id=" + encodeURIComponent(n.id)}
                      >
                        {n.title || "Untitled"}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
        {busy && (
          <div className="ask-msg assistant">
            <div className="ask-bubble ask-typing">Thinking…</div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        className="ask-composer"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <div
          className="ask-mode-bar day-modes"
          role="group"
          aria-label="Assistant mode"
        >
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
            >
              {m}
            </button>
          ))}
        </div>
        <div className="ask-input-row">
          <textarea
            aria-label="Message Ask AI"
            placeholder={
              mode === "Search"
                ? "Search notes locally without a model…"
                : "Ask about your day, tasks, reminders, habits, or notes…"
            }
            rows={Math.min(5, Math.max(1, prompt.split("\n").length))}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                send();
              }
            }}
          />
          {busy ? (
            <button
              type="button"
              className="soft"
              onClick={() => request.current?.abort()}
            >
              Stop
            </button>
          ) : (
            <button
              type="submit"
              className="day-start"
              aria-label="Send message"
              disabled={busy || !prompt.trim()}
            >
              <ArrowUp />
            </button>
          )}
        </div>
      </form>
    </main>
  );
}
