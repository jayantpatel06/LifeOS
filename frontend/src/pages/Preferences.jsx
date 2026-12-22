import { useContext, useState } from "react";
import { Appearance } from "../contexts/Appearance";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import { modelDefaults } from "./providers";

export function Preferences() {
  const { user } = useAuth();
  const [provider, set] = useState(
    localStorage.getItem("lifeos.provider") || "Ollama",
  );
  const { theme, changeTheme } = useContext(Appearance);
  const remote = !["Ollama", "LM Studio"].includes(provider);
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
        <h2>AI provider</h2>
        <p>
          Ollama and LM Studio run on your device. Cloud providers receive only
          the prompts and excerpts you approve. Keys stay in this tab until you
          close it or clear them.
        </p>
        <form
          className="ask-form"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            localStorage.setItem("lifeos.provider", provider);
            localStorage.setItem(
              "lifeos.model." + provider,
              form.get("model").trim(),
            );
            if (remote)
              sessionStorage.setItem(
                "lifeos.key." + provider,
                form.get("key").trim(),
              );
            toast.success("AI preferences saved");
          }}
        >
          <select
            aria-label="AI provider"
            value={provider}
            onChange={(e) => set(e.target.value)}
          >
            {Object.keys(modelDefaults).map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <input
            key={provider}
            aria-label="Model"
            name="model"
            defaultValue={
              localStorage.getItem("lifeos.model." + provider) || ""
            }
            placeholder={
              modelDefaults[provider] || "Use a downloaded chat model"
            }
          />
          {remote && (
            <input
              aria-label="Provider API key"
              key={provider + "Key"}
              type="password"
              autoComplete="off"
              name="key"
              placeholder="API key"
              defaultValue={
                sessionStorage.getItem("lifeos.key." + provider) || ""
              }
            />
          )}
          <div className="actions">
            <button className="primary">Save preferences</button>
            <button
              type="button"
              onClick={(e) => {
                Object.keys(modelDefaults).forEach((k) =>
                  sessionStorage.removeItem("lifeos.key." + k),
                );
                if (remote)
                  e.currentTarget.form.elements.namedItem("key").value = "";
                toast.success("Keys cleared");
              }}
            >
              Clear keys
            </button>
          </div>
        </form>
      </section>
      <section className="day-box">
        <h2>Account</h2>
        {user?.email || "Using this device without an account"}
      </section>
    </>
  );
}
