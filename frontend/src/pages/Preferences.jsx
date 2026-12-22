import { useContext, useState } from "react";
import { Appearance } from "../contexts/Appearance";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import { SyncControl } from "../contexts/DeviceSync";
import { dropKey } from "../contexts/storage";
import { preference } from "../contexts/sync";

export function Preferences() {
  const { user, deleteAccount } = useAuth();
  const { theme, changeTheme } = useContext(Appearance);
  const [deleting, setDeleting] = useState(false);

  async function handleDeleteAccount() {
    if (!user) return;
    if (
      !window.confirm(
        `Permanently delete account ${user.email || ""} and all cloud-synced records? Local device data will stay in this browser.`,
      )
    )
      return;
    setDeleting(true);
    try {
      const uid = user.id;
      await deleteAccount();
      if (uid) {
        localStorage.removeItem(preference(uid));
        await dropKey(uid);
      }
      toast.success("Account deleted from cloud sync.");
    } catch (error) {
      toast.error(
        error.response?.data?.detail ||
          "Could not delete account. Please try again.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <section className="day-box">
        <h2>Appearance</h2>
        <div className="actions">
          {["Light", "Dark", "System"].map((t) => (
            <button
              key={t}
              className="soft"
              aria-pressed={theme === t}
              onClick={() => changeTheme(t)}
            >
              {t}
            </button>
          ))}
        </div>
      </section>
      <section className="day-box">
        <h2>Local AI (Ollama)</h2>
        <p>
          Optional on-device planning and summaries via Ollama on{" "}
          <code>127.0.0.1:11434</code>. Leave blank to auto-pick a downloaded
          chat model.
        </p>
        <form
          className="ask-form"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            localStorage.setItem(
              "lifeos.model.Ollama",
              form.get("model").trim(),
            );
            toast.success("AI preferences saved");
          }}
        >
          <input
            aria-label="Ollama model"
            name="model"
            defaultValue={localStorage.getItem("lifeos.model.Ollama") || ""}
            placeholder="Auto-detect installed Ollama chat model"
          />
          <div className="actions">
            <button className="primary">Save preferences</button>
          </div>
        </form>
      </section>
      <section className="day-box">
        <h2>Account and cloud sync</h2>
        <p>
          {user?.email ||
            "Your workspace stays on this device unless you enable sync."}
        </p>
        <SyncControl showLabel />
        {user && (
          <div className="actions mt-3">
            <button
              type="button"
              className="soft delete-account-btn"
              disabled={deleting}
              onClick={handleDeleteAccount}
            >
              {deleting ? "Deleting account…" : "Delete account"}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
