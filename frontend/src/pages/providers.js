import { storage } from "../contexts/storage";

export const PROVIDERS = ["Ollama", "LM Studio", "OpenAI", "Gemini", "Claude"];

export const modelDefaults = {
  Ollama: "",
  "LM Studio": "",
  OpenAI: "gpt-4.1-mini",
  Gemini: "gemini-2.5-flash",
  Claude: "claude-sonnet-4-5",
};

const EXTERNAL = new Set(["OpenAI", "Gemini", "Claude"]);
const LM_STUDIO_BASE = "http://127.0.0.1:1234/v1/";
const sessionKeyName = (p) => "lifeos.key." + p;
const deviceKeyName = (p) => "lifeos.secret.key." + p;

export function provider() {
  const saved = localStorage.getItem("lifeos.provider");
  return PROVIDERS.includes(saved) ? saved : "Ollama";
}

export function isExternalProvider(p = provider()) {
  return EXTERNAL.has(p);
}

export function modelName(p = provider()) {
  const saved = localStorage.getItem("lifeos.model." + p);
  return saved ? saved.trim() : modelDefaults[p] || "";
}

export function getApiKey(p = provider()) {
  if (!isExternalProvider(p)) return "";
  try {
    return (
      sessionStorage.getItem(sessionKeyName(p)) ||
      storage.getItem(deviceKeyName(p)) ||
      ""
    );
  } catch {
    return "";
  }
}

export function isKeyRemembered(p = provider()) {
  try {
    return Boolean(storage.getItem(deviceKeyName(p)));
  } catch {
    return false;
  }
}

export function saveApiKey(p, rawKey, remember = false) {
  if (!isExternalProvider(p)) return;
  const key = (rawKey || "").trim();
  if (!key) {
    clearApiKey(p);
    return;
  }
  if (remember) {
    storage.setItem(deviceKeyName(p), key);
    sessionStorage.removeItem(sessionKeyName(p));
  } else {
    sessionStorage.setItem(sessionKeyName(p), key);
    storage.removeItem(deviceKeyName(p));
  }
}

export function clearApiKey(p) {
  try {
    sessionStorage.removeItem(sessionKeyName(p));
  } catch {
    // Ignore storage access failures.
  }
  try {
    storage.removeItem(deviceKeyName(p));
  } catch {
    // Ignore storage access failures.
  }
}

export async function generate(p, text, instruction, signal, history = []) {
  let model = modelName(p);
  const key = getApiKey(p);
  const headers = { "Content-Type": "application/json" };

  if (isExternalProvider(p) && !key) {
    throw new Error(`Add your ${p} API key in Settings to use chat.`);
  }

  const turns = history
    .filter((m) => m && (m.role === "user" || m.role === "assistant"))
    .map((m) => ({ role: m.role, content: String(m.content || "") }));

  let url;
  let body;

  if (p === "Gemini") {
    url =
      "https://generativelanguage.googleapis.com/v1beta/models/" +
      encodeURIComponent(model) +
      ":generateContent";
    headers["x-goog-api-key"] = key;
    body = {
      systemInstruction: { parts: [{ text: instruction }] },
      contents: [
        ...turns.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        { role: "user", parts: [{ text }] },
      ],
      generationConfig: {
        maxOutputTokens: 2048,
      },
    };
  } else if (p === "Claude") {
    url = "https://api.anthropic.com/v1/messages";
    headers["x-api-key"] = key;
    headers["anthropic-version"] = "2023-06-01";
    headers["anthropic-dangerous-direct-browser-access"] = "true";
    body = {
      model,
      system: instruction,
      messages: [...turns, { role: "user", content: text }],
      max_tokens: 2048,
    };
  } else if (p === "OpenAI" || p === "LM Studio") {
    if (p === "OpenAI") {
      headers.Authorization = "Bearer " + key;
      url = "https://api.openai.com/v1/chat/completions";
    } else {
      url = LM_STUDIO_BASE + "chat/completions";
      if (!model) {
        const res = await fetch(LM_STUDIO_BASE + "models", {
          signal,
          redirect: "error",
          credentials: "omit",
        });
        if (!res.ok) {
          throw new Error("Could not load models from local LM Studio.");
        }
        const catalog = await res.json();
        model = catalog.data?.find((m) => !/embed/i.test(m.id))?.id;
        if (!model) throw new Error("No loaded chat model in LM Studio.");
      }
    }
    body = {
      model,
      messages: [
        { role: "system", content: instruction },
        ...turns,
        { role: "user", content: text },
      ],
    };
  } else {
    throw new Error("Unknown provider");
  }

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    credentials: "omit",
    signal,
    redirect: "error",
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error(`${p} rejected your API key. Check it in Settings.`);
    }
    if (response.status === 404) {
      throw new Error(`${p} model “${model}” was not found. Check Settings.`);
    }
    throw new Error(`${p} could not answer (${response.status}). Check Settings.`);
  }

  const data = await response.json();
  const geminiParts = data.candidates?.[0]?.content?.parts;
  const geminiText = Array.isArray(geminiParts)
    ? geminiParts
        .filter((part) => !part?.thought && typeof part?.text === "string")
        .map((part) => part.text)
        .join("")
    : "";
  const claudeText = Array.isArray(data.content)
    ? data.content
        .filter((block) => block?.type === "text" || typeof block?.text === "string")
        .map((block) => block.text)
        .join("")
    : "";
  const answer =
    data.choices?.[0]?.message?.content || geminiText || claudeText;

  if (!answer || !answer.trim()) {
    const blockReason = data.promptFeedback?.blockReason;
    if (blockReason) {
      throw new Error(`${p} blocked this request (${blockReason}).`);
    }
    throw new Error("Empty response");
  }
  return { text: answer.trim(), model };
}
