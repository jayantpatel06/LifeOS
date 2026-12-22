import { toast } from "sonner";
import { dateKey } from "./daily";
import { derive, encrypt, decrypt, pack } from "../contexts/crypto";
import { storage } from "../contexts/storage";
import { z } from "zod";
import { dayKey, notesKey, scoped, notify } from "../contexts/sync";

const id = z.string().uuid();
const date = z.string().date();
const note = z.object({
  id,
  title: z.string(),
  content: z.string().default(""),
  categories: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  parent_id: id.nullish(),
  is_favorite: z.boolean().optional(),
  has_cover: z.boolean().optional(),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z
    .string()
    .transform((v) => v.replace(/Z\.[a-f0-9]+$/i, "Z"))
    .pipe(z.string().datetime({ offset: true })),
});
const backup = z.object({
  notes: z.array(note),
  day: z.object({
    planner: z
      .array(
        z.object({
          id,
          type: z.enum(["Reminder", "Habit", "Project"]),
          title: z.string(),
          day: date,
          time: z.string().optional(),
          done: z.boolean().optional(),
          days: z.array(date).optional(),
          steps: z
            .array(z.object({ title: z.string(), done: z.boolean() }))
            .optional(),
        }),
      )
      .default([]),
    tools: z
      .array(
        z.object({
          id,
          type: z.enum(["Money", "Trackers", "Reading"]),
          day: date,
          title: z.string(),
          amount: z.number().finite(),
          done: z.boolean().optional(),
          url: z.string().regex(/^(https?:\/\/.*|)$/i),
        }),
      )
      .default([]),
    files: z
      .array(
        z.object({
          id,
          title: z.string(),
          day: date,
          voice: z.boolean(),
          data: z
            .string()
            .max(5400000)
            .regex(/^data:[^,]*;base64,/),
        }),
      )
      .default([]),
    tasks: z.array(
      z.object({
        id,
        title: z.string(),
        day: date,
        done: date.nullish(),
        star: z.boolean().optional(),
      }),
    ),
    sessions: z.array(
      z.object({
        id: id.default(() => crypto.randomUUID()),
        day: date,
        minutes: z.number().int().min(1).max(1440),
      }),
    ),
  }),
});

export function snapshot(scope) {
  const day = JSON.parse(storage.getItem(scoped(dayKey, scope)) || "{}");
  const notes = JSON.parse(storage.getItem(scoped(notesKey, scope)) || "[]");
  delete day.timer;
  return { day: { tasks: [], sessions: [], ...day }, notes };
}

export async function exportLocalData(scope, password = "") {
  try {
    if (password && password.length < 12) throw Error("Short password");
    const data = snapshot(scope);
    const payload = password ? await protect(data, password) : data;
    const link = document.createElement("a");
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(payload)], { type: "application/json" }),
    );
    link.href = url;
    link.download =
      "LifeOS-" +
      dateKey(new Date()) +
      (password ? "-encrypted" : "") +
      ".json";
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    link.click();
    return true;
  } catch {
    toast.error("Could not export your backup. Your local data is unchanged.");
    return false;
  }
}

export function mergeBackup(input, scope) {
  const data = backup.parse(input);
  const keys = [scoped(notesKey, scope), scoped(dayKey, scope)];
  const [before, previous] = keys.map((k) => storage.getItem(k));
  const day = JSON.parse(previous || '{"tasks":[],"sessions":[]}');
  const merge = (current, incoming) => {
    const all = new Map(current.map((row) => [row.id, row]));
    for (const row of incoming) if (!all.has(row.id)) all.set(row.id, row);
    return [...all.values()];
  };
  const notes = merge(JSON.parse(before || "[]"), data.notes);
  for (const k of ["tasks", "sessions", "planner", "files", "tools"])
    day[k] = merge(day[k] || [], data.day[k]);
  storage.setItem(keys[0], JSON.stringify(notes));
  try {
    storage.setItem(keys[1], JSON.stringify(day));
  } catch (error) {
    if (before === null) storage.removeItem(keys[0]);
    else storage.setItem(keys[0], before);
    throw error;
  }
  keys.forEach(notify);
  window.dispatchEvent(new Event("lifeos-edit"));
}

export async function protect(data, password) {
  const salt = pack(crypto.getRandomValues(new Uint8Array(16)));
  const key = await derive(password, "lifeos-backup:" + salt);
  return {
    format: "lifeos-encrypted-1",
    salt,
    box: await encrypt(key, "lifeos-json", JSON.stringify(data)),
  };
}

export async function unprotect(data, password) {
  const key = await derive(password, "lifeos-backup:" + data.salt);
  return JSON.parse(await decrypt(key, "lifeos-json", data.box));
}
