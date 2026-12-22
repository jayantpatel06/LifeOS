import { mergeChanges } from "./merge";
import { encrypt, decrypt, derive } from "./crypto";
import { rememberKey, getKey, storage } from "./storage";
export const notesKey = "lifeos.local.notes.v1";
export const dayKey = "lifeos.day.v1";
export const preference = (id) => "lifeos.sync." + id;
export const scoped = (key, id) => (id ? key + "." + id : key);
export function notify(key) {
  window.dispatchEvent(new StorageEvent("storage", { key }));
}
export function store(key, value) {
  storage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event("lifeos-edit"));
}
export const types = [
  "notes",
  "tasks",
  "sessions",
  "planner",
  "tools",
  "files",
];
export function selection(id) {
  const stored = storage.getItem(preference(id) + ".kinds");
  return stored === null
    ? types
    : types.filter((k) => stored.split(",").includes(k));
}
const fields = {
  notes: [
    "title",
    "content",
    "categories",
    "tags",
    "is_favorite",
    "has_cover",
    "parent_id",
  ],
  tasks: ["title", "day", "done", "star"],
  sessions: ["day", "minutes"],
};
const defaults = {
  content: "",
  categories: [],
  tags: [],
  is_favorite: false,
  has_cover: false,
  parent_id: null,
  star: false,
  done: null,
};
function value(kind, row) {
  if (!fields[kind])
    return Object.fromEntries(
      Object.entries(row)
        .filter(([key]) => key !== "id")
        .sort(([a], [b]) => a.localeCompare(b)),
    );
  return Object.fromEntries(
    fields[kind].map((k) => [k, row[k] ?? defaults[k]]),
  );
}
async function fingerprint(record) {
  const bytes = new TextEncoder().encode(JSON.stringify(record));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

// Only records known to have existed on both sides can imply a deletion.
export function decision(base, local, remote) {
  if (!base)
    return local && remote
      ? local === remote
        ? "same"
        : "copy"
      : local
        ? "push"
        : "pull";
  if (local === remote) return "same";
  if (local === base.hash) return "pull";
  if (remote === base.hash) return "push";
  return local ? "copy" : "pull";
}

export function attach(id) {
  if (storage.getItem(preference(id))) return;
  const notes = JSON.parse(storage.getItem(notesKey) || "[]");
  const day = JSON.parse(
    storage.getItem(dayKey) || '{"tasks":[],"sessions":[]}',
  );
  day.sessions = day.sessions.map((s) => ({
    ...s,
    id: s.id || crypto.randomUUID(),
  }));
  for (const n of notes) {
    const key = "lifeos.history." + notesKey + "." + n.id;
    const data = storage.getItem(key);
    if (data) {
      storage.setItem(
        "lifeos.history." + scoped(notesKey, id) + "." + n.id,
        data,
      );
      storage.removeItem(key);
    }
  }
  storage.setItem(scoped(notesKey, id), JSON.stringify(notes));
  storage.setItem(scoped(dayKey, id), JSON.stringify(day));
  storage.setItem(preference(id), "on");
  // Move this profile's guest data under the account so a later sign-in can't inherit it.
  storage.removeItem(notesKey);
  storage.removeItem(dayKey);
}

export async function unlock(api, id, secret) {
  const key = await derive(secret, "lifeos:sync:v1:" + id);
  const { data } = await api.get("/vault");
  const context = "lifeos-check:" + id;
  if (data.check) {
    if ((await decrypt(key, context, data.check)) !== id)
      throw Error("Wrong sync password");
  } else {
    const check = await encrypt(key, context, id);
    await api.post("/vault", { check });
  }
  await rememberKey(id, key);
}

const partSize = 3000000;
async function upload(api, path, change, options) {
  const box = change.box;
  if (!box || box.length <= partSize) return api.put(path, change, options);
  if (box.length > 9000000) throw new Error("Record too large");
  const transferId = crypto.randomUUID();
  for (let offset = 0; offset < box.length; offset += partSize) {
    const more = offset + partSize < box.length;
    const response = await api.put(
      path,
      {
        ...change,
        upload: transferId,
        index: offset / partSize,
        more,
        box: box.slice(offset, offset + partSize),
      },
      options,
    );
    if (!more) return response;
  }
}

async function download(api, path, row, options) {
  if (!Number.isInteger(row.size) || row.size < 1 || row.size > 9000000)
    throw Error("Invalid record size");
  let box = "";
  while (box.length < row.size) {
    const { data } = await api.get(path, {
      ...options,
      params: { version: row.version, offset: box.length },
    });
    if (
      typeof data.part !== "string" ||
      !data.part.length ||
      box.length + data.part.length > row.size
    )
      throw Error("Incomplete record");
    box += data.part;
  }
  return box;
}

export async function reconcile(api, id, signal, valid) {
  const root = preference(id);
  const vault = await getKey(id);
  if (!vault) throw Error("Locked");
  const metaKey = root + ".versions";
  const noteKey = scoped(notesKey, id),
    dayStore = scoped(dayKey, id);
  const raw = [noteKey, dayStore, metaKey].map((k) => storage.getItem(k));
  if (!raw[0] || !raw[1]) throw Error("Missing local storage");
  const day = JSON.parse(raw[1]);
  const rows = {
    planner: day.planner || [],
    tools: day.tools || [],
    files: day.files || [],
    notes: JSON.parse(raw[0]),
    tasks: day.tasks,
    sessions: day.sessions,
  };
  const versions = JSON.parse(raw[2] || "{}");
  const options = { signal, timeout: 15000 };
  const kinds = selection(id);
  const { data } = await api.get("/sync", {
    ...options,
    params: { kinds: kinds.join(","), compact: 1 },
  });
  const { check } = data;
  if (!check || (await decrypt(vault, "lifeos-check:" + id, check)) !== id)
    throw Error("Locked");
  function active() {
    return (
      !signal.aborted &&
      valid() &&
      storage.getItem(root) === "on" &&
      selection(id).join(",") === kinds.join(",") &&
      data.owner === id
    );
  }
  if (!active()) throw Error("Account changed");
  let copies = 0,
    merged = false;
  const result = { ...rows };
  for (const kind of kinds) {
    if (!Array.isArray(data[kind]) || !Array.isArray(rows[kind]))
      throw Error("Incomplete snapshot");
    const remote = new Map();
    const base = versions[kind] || {};
    for (const row of data[kind]) {
      if (row.size) {
        const previous = base[row.id];
        if (previous?.version === row.version && previous?.hash) {
          remote.set(row.id, { version: row.version, unchanged: true });
          continue;
        }
        row.box = await download(
          api,
          "/sync/" + kind + "/" + encodeURIComponent(row.id),
          row,
          options,
        );
      }
      if (row.box) {
        const payload = JSON.parse(
          await decrypt(vault, id + "/" + kind + "/" + row.id, row.box),
        );
        remote.set(row.id, { ...row, ...payload });
      } else if (row.value && ["notes", "tasks", "sessions"].includes(kind)) {
        remote.set(row.id, { ...row, legacy: true });
      } else throw Error("Invalid record");
    }
    const local = new Map(rows[kind].map((r) => [r.id, r]));
    const next = {};
    for (const key of new Set([
      ...local.keys(),
      ...remote.keys(),
      ...Object.keys(base),
    ])) {
      const item = local.get(key),
        cloud = remote.get(key);
      const a = item && (await fingerprint(value(kind, item)));
      const b = cloud?.unchanged
        ? base[key].hash
        : cloud && (await fingerprint(value(kind, cloud.value)));
      let op = decision(base[key], a, b);
      if (op === "copy" && item && cloud && base[key]?.previous) {
        const combined = mergeChanges(
          base[key].previous,
          value(kind, item),
          value(kind, cloud.value),
        );
        if (combined) {
          local.set(key, { ...item, ...combined });
          // Commit the merged local draft first. Its next upload compares against
          // the cloud version we just merged, so an intervening edit stays safe.
          op = "same";
          merged = true;
        }
      }
      const context = id + "/" + kind + "/" + key;
      if (cloud?.legacy && op !== "push") {
        const box = await encrypt(
          vault,
          context,
          JSON.stringify({ value: cloud.value, created_at: cloud.created_at }),
        );
        if (!active()) return false;
        const r = await upload(
          api,
          "/sync/" + kind + "/" + key,
          { base: cloud.version, box, check },
          options,
        );
        cloud.version = r.data.version;
      }

      if (op === "copy") {
        const copy = { ...item, id: crypto.randomUUID() };
        if (kind !== "sessions")
          copy.title = (item.title || "Untitled") + " (offline copy)";
        local.set(copy.id, copy);
        copies++;
      }
      if (op === "push") {
        if (!active()) throw Error("Sync paused");
        const { data: saved } = await upload(
          api,
          "/sync/" + kind + "/" + key,
          {
            base: cloud?.version || null,
            check,
            box: item
              ? await encrypt(
                  vault,
                  context,
                  JSON.stringify({
                    value: value(kind, item),
                    created_at: item.created_at,
                  }),
                )
              : null,
          },
          options,
        );
        if (!active()) return false;
        if (item)
          next[key] = {
            hash: a,
            version: saved.version,
            previous: kind === "files" ? undefined : value(kind, item),
          };
        // Checkpoint uploads so edits typed during a slow response stay pending.
        if (storage.getItem(metaKey) !== raw[2]) return false;
        const checkpoint = JSON.parse(raw[2] || "{}");
        checkpoint[kind] ??= {};
        if (item) checkpoint[kind][key] = next[key];
        else delete checkpoint[kind][key];
        raw[2] = JSON.stringify(checkpoint);
        storage.setItem(metaKey, raw[2]);
      } else {
        if (cloud)
          next[key] = cloud.unchanged
            ? base[key]
            : {
                hash: b,
                version: cloud.version,
                previous:
                  kind === "files" ? undefined : value(kind, cloud.value),
              };
        if (op !== "same") {
          if (!cloud) local.delete(key);
          else
            local.set(key, {
              id: key,
              ...cloud.value,
              ...(kind === "notes"
                ? {
                    created_at: cloud.created_at,
                    updated_at: cloud.version.replace(/Z\.[a-f0-9]+$/i, "Z"),
                  }
                : {}),
            });
        }
      }
    }
    versions[kind] = next;
    result[kind] = Array.from(local.values());
  }
  // Never replace edits made while requests were in flight.
  if (
    !active() ||
    [noteKey, dayStore, metaKey].some((k, i) => storage.getItem(k) !== raw[i])
  )
    return false;
  const out = [
    JSON.stringify(result.notes),
    JSON.stringify({
      ...day,
      ...Object.fromEntries(types.slice(1).map((k) => [k, result[k]])),
    }),
    JSON.stringify(versions),
  ];
  for (const [i, k] of [noteKey, dayStore, metaKey].entries()) {
    if (raw[i] !== out[i]) {
      storage.setItem(k, out[i]);
      if (i < 2) notify(k);
    }
  }
  return merged && !copies ? false : copies;
}
