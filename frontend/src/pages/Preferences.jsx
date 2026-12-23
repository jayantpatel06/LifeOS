import { useContext, useState } from "react";
import { Appearance } from "../contexts/Appearance";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import { SyncControl } from "../contexts/DeviceSync";
import { dropKey } from "../contexts/storage";
import { preference } from "../contexts/sync";
import {
  PROVIDERS,
  clearApiKey,
  getApiKey,
  isExternalProvider,
  isKeyRemembered,
  modelDefaults,
  provider as readProvider,
  saveApiKey,
} from "./providers";

const PROVIDER_HINTS = {
  Ollama: "Local model on 127.0.0.1:11434. Leave blank to auto-pick a downloaded chat model.",
  "LM Studio": "Local server on 127.0.0.1:1234. Leave blank to auto-pick the loaded model.",
  OpenAI: "Calls api.openai.com directly from this browser. Your key is never sent to LifeOS.",
  Gemini: "Calls generativelanguage.googleapis.com directly from this browser. Your key is never sent to LifeOS.",
  Claude: "Calls api.anthropic.com directly from this browser. Your key is never sent to LifeOS.",
};

export function Preferences() {
  const { user, deleteAccount } = useAuth();
  const { theme, changeTheme } = useContext(Appearance);
  const [deleting, setDeleting] = useState(false);

  const [selectedProvider, setSelectedProvider] = useState(readProvider);
  const [modelValue, setModelValue] = useState(
    () => localStorage.getItem("lifeos.model." + readProvider()) || "",
  );
  const [apiKeyValue, setApiKeyValue] = useState(() =>
    getApiKey(readProvider()),
  );
  const [rememberKey, setRememberKey] = useState(() =>
    isKeyRemembered(readProvider()),
  );

  const external = isExternalProvider(selectedProvider);

  function switchProvider(next) {
    setSelectedProvider(next);
    setModelValue(localStorage.getItem("lifeos.model." + next) || "");
    setApiKeyValue(getApiKey(next));
    setRememberKey(isKeyRemembered(next));
  }

  function handleSaveAI(e) {
    e.preventDefault();
    localStorage.setItem("lifeos.provider", selectedProvider);
    localStorage.setItem(
      "lifeos.model." + selectedProvider,
      modelValue.trim(),
    );
    if (external) {
      saveApiKey(selectedProvider, apiKeyValue, rememberKey);
    }
    toast.success(`AI provider set to ${selectedProvider}`);
  }

  function handleClearKey() {
    clearApiKey(selectedProvider);
    setApiKeyValue("");
    setRememberKey(false);
    toast.success(`${selectedProvider} API key cleared`);
  }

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
        <div className="day-row settings-inline-row">
          <h2>Appearance</h2>
          <div className="day-modes settings-theme-tabs" role="group" aria-label="Appearance">
            {["Light", "Dark", "System"].map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={theme === t}
                onClick={() => changeTheme(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </section>
      <section className="day-box">
        <h2>AI provider</h2>
        <p>
          Choose a local model (Ollama / LM Studio) or connect your own API key
          for OpenAI, Gemini, or Claude.
        </p>
        <form className="ask-form" onSubmit={handleSaveAI}>
          <div className="actions" role="group" aria-label="AI provider">
            {PROVIDERS.map((p) => (
              <button
                key={p}
                type="button"
                className="soft"
                aria-pressed={selectedProvider === p}
                onClick={() => switchProvider(p)}
              >
                {p}
              </button>
            ))}
          </div>
          <small>{PROVIDER_HINTS[selectedProvider]}</small>
          <label className="grid gap-1 text-sm font-medium">
            Model
            <input
              aria-label={`${selectedProvider} model`}
              name="model"
              value={modelValue}
              onChange={(e) => setModelValue(e.target.value)}
              placeholder={
                modelDefaults[selectedProvider] ||
                `Auto-detect installed ${selectedProvider} chat model`
              }
            />
          </label>
          {external && (
            <>
              <label className="grid gap-1 text-sm font-medium">
                {selectedProvider} API key
                <input
                  type="password"
                  name="apiKey"
                  autoComplete="off"
                  aria-label={`${selectedProvider} API key`}
                  value={apiKeyValue}
                  onChange={(e) => setApiKeyValue(e.target.value)}
                  placeholder={`Paste your ${selectedProvider} API key`}
                />
              </label>
              <label className="flex items-center gap-2 text-sm text-[var(--secondary-ink)]">
                <input
                  type="checkbox"
                  checked={rememberKey}
                  onChange={(e) => setRememberKey(e.target.checked)}
                />
                Remember on this device (encrypted in browser, never synced)
              </label>
            </>
          )}
          <div className="actions">
            <button type="submit" className="primary">
              Save AI settings
            </button>
            {external && apiKeyValue && (
              <button type="button" className="soft" onClick={handleClearKey}>
                Clear key
              </button>
            )}
          </div>
        </form>
      </section>
      <section className="day-box">
        <div className="day-row settings-inline-row">
          <div>
            <h2>Account and cloud sync</h2>
            <p className="!mb-0">
              {user?.email ||
                "Your workspace stays on this device unless you enable sync."}
            </p>
          </div>
          <div className="settings-sync-pill">
            <SyncControl showLabel />
          </div>
        </div>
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
