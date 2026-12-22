import { encrypt, decrypt } from "./crypto";

let db, device, channel;
const memory = new Map();
const pending = new Map();
let writing = false,
  failed = false;
function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function transaction(fn) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("workspace", "readwrite");
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
    fn(tx.objectStore("workspace"));
  });
}
function read(k) {
  return request(db.transaction("workspace").objectStore("workspace").get(k));
}
const managed = (k) =>
  /^(lifeos\.day\.v1|lifeos\.local\.notes\.v1|lifeos\.sync\..+\.versions|lifeos\.history\.|lifeos\.secret\.)/.test(
    k,
  );
export const storage = {
  getItem(k) {
    return db && managed(k) ? (memory.get(k) ?? null) : localStorage.getItem(k);
  },
  setItem(k, v) {
    if (!db || !managed(k)) return localStorage.setItem(k, v);
    if (memory.get(k) === v) return;
    memory.set(k, v);
    pending.set(k, v);
    queueMicrotask(flush);
  },
  removeItem(k) {
    if (!db || !managed(k)) return localStorage.removeItem(k);
    memory.delete(k);
    pending.set(k, null);
    queueMicrotask(flush);
  },
};
export async function flush() {
  if (writing || !pending.size) return;
  writing = true;
  const batch = [...pending];
  try {
    const encoded = await Promise.all(
      batch.map(async ([k, v]) => [
        k,
        v === null ? null : await encrypt(device, k, v),
      ]),
    );
    await transaction((store) => {
      for (const [k, v] of encoded)
        if (v === null) store.delete(k);
        else store.put(v, k);
    });
    for (const [k, v] of batch) if (pending.get(k) === v) pending.delete(k);
    channel?.postMessage(batch.map(([k]) => k));
    if (failed) window.dispatchEvent(new Event("lifeos-recovered"));
    failed = false;
  } catch {
    failed = true;
    window.dispatchEvent(new Event("lifeos-storage-error"));
  } finally {
    writing = false;
    if (pending.size) setTimeout(flush, failed ? 5000 : 0);
  }
}
export async function openStorage() {
  if (!globalThis.indexedDB || !crypto.subtle)
    throw Error("Use HTTPS or localhost with browser storage enabled.");
  const req = indexedDB.open("lifeos-local", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("workspace");
  db = await request(req);
  device = await read("device");
  if (!device) {
    const candidate = await crypto.subtle.generateKey(
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
    await transaction((store) => {
      const get = store.get("device");
      get.onsuccess = () => {
        device = get.result || candidate;
        if (!get.result) store.add(device, "device");
      };
    });
  }
  const keys = await request(
    db.transaction("workspace").objectStore("workspace").getAllKeys(),
  );
  async function load(k, notify) {
    const encoded = await read(k);
    const plain = encoded ? await decrypt(device, k, encoded) : null;
    if (pending.has(k)) return;
    if (plain === null) memory.delete(k);
    else memory.set(k, plain);
    if (notify) window.dispatchEvent(new StorageEvent("storage", { key: k }));
  }
  await Promise.all(keys.filter(managed).map((k) => load(k, false)));
  // Do not remove legacy records until their encrypted copy commits.
  const legacy = Object.keys(localStorage).filter(managed);
  for (const k of legacy) {
    const v = localStorage.getItem(k);
    if (!memory.has(k) && v !== null) {
      const box = await encrypt(device, k, v);
      await transaction((store) => store.put(box, k));
      memory.set(k, v);
    }
    if (memory.get(k) === v) localStorage.removeItem(k);
  }
  if (localStorage.getItem("lifeos.history-migrated") !== "1") {
    if (
      !indexedDB.databases ||
      (await indexedDB.databases()).some((db) => db.name === "lifeos-recovery")
    )
      await migrateHistory();
    localStorage.setItem("lifeos.history-migrated", "1");
  }
  if (globalThis.BroadcastChannel) {
    channel = new BroadcastChannel("lifeos-local");
    channel.onmessage = (e) => e.data.forEach((k) => load(k, true));
  }
  window.addEventListener("beforeunload", (e) => {
    if (pending.size) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
}

export async function rememberKey(id, key) {
  await transaction((store) => store.put(key, "vault:" + id));
}
export function getKey(id) {
  return read("vault:" + id);
}
export function dropKey(id) {
  return transaction((store) => store.delete("vault:" + id));
}

// Older builds kept recovery copies in a separate store. Delete old copies
// only once the matching encrypted row has committed successfully.
async function migrateHistory() {
  const req = indexedDB.open("lifeos-recovery", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("notes");
  const old = await request(req);
  try {
    const ids = await request(
      old.transaction("notes").objectStore("notes").getAllKeys(),
    );
    for (const id of ids) {
      const k = "lifeos.history." + id.join(".");
      const oldRows = await request(
        old.transaction("notes").objectStore("notes").get(id),
      );
      if (!oldRows) continue;
      const raw = JSON.stringify(
        [...JSON.parse(memory.get(k) || "[]"), ...oldRows].slice(0, 10),
      );
      const box = await encrypt(device, k, raw);
      await transaction((store) => store.put(box, k));
      memory.set(k, raw);
      await request(
        old.transaction("notes", "readwrite").objectStore("notes").delete(id),
      );
    }
  } finally {
    old.close();
  }
}
