import { dropKey, getKey } from "./storage";
import { createContext, useContext, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Cloud, CloudOff } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "./AuthContext";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "../components/ui/dialog";
import {
  attach,
  preference,
  reconcile,
  unlock,
  selection,
  types,
} from "./sync";

const Context = createContext({});
export const useDevice = () => useContext(Context);
export function DeviceSync({ children }) {
  const { user, token, api } = useAuth();
  const id = user?.id;
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(() => params.get("sync") === "1");
  useEffect(() => {
    if (params.get("sync") !== "1") return;
    setOpen(true);
    const next = new URLSearchParams(params);
    next.delete("sync");
    setParams(next, { replace: true });
  }, [params, setParams]);
  const [revision, refresh] = useState(0);
  const state = id && localStorage.getItem(preference(id));
  const [status, setStatus] = useState("");
  const enabled = state === "on" && !!token;
  async function toggle(kinds, secret) {
    try {
      if (!enabled) {
        if (secret) await unlock(api, id, secret);
        else if (!(await getKey(id))) throw Error("Missing password");
        localStorage.setItem(preference(id) + ".kinds", kinds.join(","));
      }
      if (!state) attach(id);
      else localStorage.setItem(preference(id), enabled ? "paused" : "on");
      setStatus("");
      refresh((n) => n + 1);
      return true;
    } catch {
      toast.error(
        "Could not unlock sync. Check the sync password and connection.",
      );
      return false;
    }
  }
  useEffect(() => {
    function changed(e) {
      if (id && e.key === preference(id)) refresh((n) => n + 1);
    }
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, [id]);
  useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    let timer,
      running = false,
      again = false;
    const valid = () =>
      !ctrl.signal.aborted && localStorage.getItem("lifeos_token") === token;
    function schedule(delay) {
      clearTimeout(timer);
      timer = setTimeout(run, delay);
    }
    async function run() {
      if (!valid()) return;
      if (running) {
        again = true;
        return;
      }
      if (!navigator.onLine) {
        setStatus("Offline · saved here");
        return;
      }
      running = true;
      try {
        const sync = () => reconcile(api, id, ctrl.signal, valid);
        const count = navigator.locks
          ? await navigator.locks.request(
              "lifeos-sync-" + id,
              { signal: ctrl.signal },
              sync,
            )
          : await sync();
        if (!valid()) return;
        if (count) toast.info("Concurrent edits kept as offline copies.");
        if (count !== 0) again = true;
        setStatus(again ? "Pending" : "Synced");
      } catch (error) {
        if (!valid()) return;
        if (error.message === "Locked" || error.name === "OperationError") {
          localStorage.setItem(preference(id), "paused");
          refresh((n) => n + 1);
          return;
        }
        if (error.message === "Record too large") {
          setStatus("Large record saved locally · reduce its size to sync");
          return;
        }
        if (error.response?.status === 409) again = true;
        setStatus(
          error.name === "QuotaExceededError"
            ? "Storage full"
            : "Pending · retrying",
        );
      } finally {
        running = false;
        if (valid() && !document.hidden) schedule(again ? 1200 : 20000);
        again = false;
      }
    }
    function edited() {
      setStatus("Pending");
      schedule(900);
    }
    function wake() {
      if (!document.hidden) schedule(50);
      else clearTimeout(timer);
    }
    function storage(e) {
      if (e.key?.endsWith("." + id)) wake();
    }
    window.addEventListener("online", wake);
    window.addEventListener("offline", wake);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("lifeos-edit", edited);
    window.addEventListener("storage", storage);
    run();
    return () => {
      ctrl.abort();
      clearTimeout(timer);
      window.removeEventListener("online", wake);
      window.removeEventListener("offline", wake);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("lifeos-edit", edited);
      window.removeEventListener("storage", storage);
    };
  }, [api, id, token, enabled, revision]);
  const scope = state ? id : null;
  return (
    <Context.Provider
      value={{
        scope,
        enabled,
        status:
          !token && scope
            ? "Sign in to sync"
            : enabled
              ? status || "Connecting"
              : scope
                ? "Paused"
                : "Local",
        showSync: () => setOpen(true),
        toggle,
        retry: () => refresh((n) => n + 1),
      }}
    >
      <div style={{ display: "contents" }} key={scope || "guest"}>
        {children}
        {open && <SyncDialog close={() => setOpen(false)} />}
      </div>
    </Context.Provider>
  );
}
export function SyncControl({ showLabel = false }) {
  const { enabled, status, showSync } = useDevice();
  return (
    <button
      className="sync-control"
      title={"Cloud sync · " + status}
      aria-label="Cloud sync"
      onClick={showSync}
    >
      {enabled ? <Cloud /> : <CloudOff />}
      {showLabel && "Cloud sync"}
      <span>{status}</span>
    </button>
  );
}
function SyncDialog({ close }) {
  const { scope, enabled, status, toggle, retry } = useDevice();
  const { user, token, logout } = useAuth();
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [known, setKnown] = useState(false);
  const [kinds, setKinds] = useState(() => selection(user?.id));
  useEffect(() => {
    if (user) getKey(user.id).then((k) => setKnown(!!k));
  }, [user]);
  return (
    <Dialog
      open
      onOpenChange={(visible) => {
        if (!visible && !busy) close();
      }}
    >
      <DialogContent className="note-popup">
        <DialogTitle>Cloud sync</DialogTitle>
        <DialogDescription>
          {scope
            ? status + " · " + user.email
            : "Your work stays in this browser until you enable sync."}
        </DialogDescription>
        <p>
          Choose what to share across your devices. Running timers and note
          history stay here.
        </p>
        {!scope && (
          <p>
            Enabling sync merges this browser’s local data with{" "}
            {user?.email || "your account"}. Sign out to hide the account copy.
            It will stay stored on this device.
          </p>
        )}
        {token && user ? (
          <>
            <fieldset>
              <legend>
                {enabled
                  ? "Pause sync to change these choices"
                  : "Choose what to sync on this device"}
              </legend>
              {types.map((kind, i) => (
                <label className="flex gap-2 items-center py-1" key={kind}>
                  <input
                    type="checkbox"
                    checked={kinds.includes(kind)}
                    disabled={enabled}
                    onChange={(e) =>
                      setKinds(
                        e.target.checked
                          ? [...kinds, kind]
                          : kinds.filter((k) => k !== kind),
                      )
                    }
                  />
                  {
                    [
                      "Notes",
                      "Tasks and lists",
                      "Focus sessions",
                      "Projects, reminders and habits",
                      "Sticky Notes",
                    ][i]
                  }
                </label>
              ))}
              <small>
                Selected data is encrypted on this device. Unselected cloud
                records remain unchanged. Your device remembers the key until
                sign-out.
              </small>
            </fieldset>
            {!enabled && !known && (
              <label>
                Sync password
                <input
                  type="password"
                  autoComplete="off"
                  placeholder="At least 12 characters"
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                />
                <small>
                  Use a separate password. Save it securely and enter it on
                  every device. LifeOS cannot recover it.
                </small>
              </label>
            )}
            <button
              disabled={
                busy ||
                (!enabled && (!kinds.length || (!known && secret.length < 12)))
              }
              className="new-note"
              onClick={async () => {
                setBusy(true);
                if (await toggle(kinds, secret)) close();
                setBusy(false);
              }}
            >
              {busy
                ? "Unlocking…"
                : enabled
                  ? "Pause sync"
                  : scope
                    ? "Resume sync"
                    : "Enable sync"}
            </button>
          </>
        ) : (
          <Link className="new-note" to="/login?sync=1">
            Sign in to enable sync
          </Link>
        )}
        {user && (
          <div className="flex items-center justify-between gap-4">
            {enabled && <button onClick={retry}>Sync now</button>}
            <button
              disabled={busy}
              onClick={async () => {
                if (scope) localStorage.setItem(preference(user.id), "paused");
                await dropKey(user.id);
                logout();
                close();
              }}
            >
              Sign out
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
