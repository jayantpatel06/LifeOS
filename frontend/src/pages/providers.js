export const modelDefaults = {
  Ollama: "",
  "LM Studio": "",
  OpenAI: "gpt-4.1-mini",
  Gemini: "gemini-2.5-flash",
  Claude: "claude-sonnet-4-5",
};
export function provider() {
  return localStorage.getItem("lifeos.provider") || "Ollama";
}
export function modelName(p) {
  return localStorage.getItem("lifeos.model." + p) || modelDefaults[p];
}
const studio = "http://127.0.0.1:1234/v1/";
export async function generate(p, text, instruction, signal) {
  let model = modelName(p);
  const key = sessionStorage.getItem("lifeos.key." + p);
  const headers = { "Content-Type": "application/json" };
  if (p !== "LM Studio" && !key)
    throw Error("Set the provider key in Settings.");
  if (
    p !== "LM Studio" &&
    !window.confirm(
      "Send this request to " + p + "?\n\n" + instruction + "\n\n" + text,
    )
  )
    throw Error("Request cancelled.");
  const messages = [
    { role: "system", content: instruction },
    { role: "user", content: text },
  ];
  let url, body;
  if (p === "Gemini") {
    url =
      "https://generativelanguage.googleapis.com/v1beta/models/" +
      encodeURIComponent(model) +
      ":generateContent";
    headers["x-goog-api-key"] = key;
    body = {
      systemInstruction: { parts: [{ text: instruction }] },
      contents: [{ parts: [{ text }] }],
    };
  } else if (p === "Claude") {
    url = "https://api.anthropic.com/v1/messages";
    headers["x-api-key"] = key;
    headers["anthropic-version"] = "2023-06-01";
    headers["anthropic-dangerous-direct-browser-access"] = "true";
    body = {
      model,
      system: instruction,
      messages: messages.slice(1),
      max_tokens: 800,
    };
  } else if (p === "OpenAI" || p === "LM Studio") {
    if (p === "OpenAI") {
      headers.Authorization = "Bearer " + key;
      url = "https://api.openai.com/v1/chat/completions";
    } else {
      url = studio + "chat/completions";
      if (!model)
        model = (
          await (
            await fetch(studio + "models", { signal, redirect: "error" })
          ).json()
        ).data.find((m) => !/embed/i.test(m.id))?.id;
    }
    body = { model, messages };
  } else throw Error("Unknown provider");
  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    credentials: "omit",
    signal,
    redirect: "error",
  });
  if (!response.ok)
    throw Error(p + " could not answer. Check model access in Settings.");
  const data = await response.json();
  const answer =
    data.choices?.[0]?.message?.content ||
    data.candidates?.[0]?.content?.parts?.[0]?.text ||
    data.content?.[0]?.text;
  if (!answer) throw Error("Empty response");
  return { text: answer, model };
}

export async function semantic(notes, question, signal) {
  const base = "http://127.0.0.1:11434/api/";
  const models = await (
    await fetch(base + "tags", { signal, redirect: "error" })
  ).json();
  const model = models.models.find(
    (m) => /embed/i.test(m.name) && !/cloud/i.test(m.name),
  )?.name;
  if (!model)
    throw Error("Download an Ollama embedding model to search by meaning.");
  const scores = [];
  for (let i = 0; i < notes.length; i += 16) {
    const batch = notes.slice(i, i + 16);
    const req = await fetch(base + "embed", {
      method: "POST",
      signal,
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        input: [
          question,
          ...batch.map((n) => n.title + " " + n.body.slice(0, 1800)),
        ],
      }),
    });
    const [query, ...vectors] = (await req.json()).embeddings;
    const dot = (a, b) => a.reduce((sum, x, j) => sum + x * b[j], 0);
    vectors.forEach((v, j) =>
      scores.push({
        ...batch[j],
        score: dot(v, query) / (Math.sqrt(dot(v, v) * dot(query, query)) || 1),
      }),
    );
  }
  return scores.sort((a, b) => b.score - a.score).slice(0, 3);
}
