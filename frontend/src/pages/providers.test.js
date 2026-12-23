import {
  clearApiKey,
  generate,
  getApiKey,
  isExternalProvider,
  isKeyRemembered,
  saveApiKey,
} from "./providers";

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  jest.restoreAllMocks();
});

test("detects external providers accurately", () => {
  expect(isExternalProvider("Ollama")).toBe(false);
  expect(isExternalProvider("LM Studio")).toBe(false);
  expect(isExternalProvider("OpenAI")).toBe(true);
  expect(isExternalProvider("Gemini")).toBe(true);
  expect(isExternalProvider("Claude")).toBe(true);
});

test("stores and clears API keys in session storage by default", () => {
  saveApiKey("OpenAI", "sk-test-123", false);
  expect(getApiKey("OpenAI")).toBe("sk-test-123");
  expect(isKeyRemembered("OpenAI")).toBe(false);
  clearApiKey("OpenAI");
  expect(getApiKey("OpenAI")).toBe("");
});

test("external provider fails cleanly when API key is missing", async () => {
  await expect(
    generate("OpenAI", "Hello", "Be brief"),
  ).rejects.toThrow("Add your OpenAI API key in Settings");
});

test("OpenAI, Gemini, and Claude send expected headers and history", async () => {
  const original = global.fetch;
  try {
    saveApiKey("OpenAI", "sk-openai", false);
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "OpenAI reply" } }],
      }),
    });
    const openai = await generate("OpenAI", "Next?", "Brief", undefined, [
      { role: "user", content: "Hi" },
      { role: "assistant", content: "Hello" },
    ]);
    expect(openai.text).toBe("OpenAI reply");
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe(
      "Bearer sk-openai",
    );

    saveApiKey("Gemini", "gem-key", false);
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "Gemini reply" }] } }],
      }),
    });
    const gemini = await generate("Gemini", "Next?", "Brief", undefined, [
      { role: "assistant", content: "Prev" },
    ]);
    expect(gemini.text).toBe("Gemini reply");
    expect(global.fetch.mock.calls[0][1].headers["x-goog-api-key"]).toBe(
      "gem-key",
    );
    expect(JSON.parse(global.fetch.mock.calls[0][1].body).contents[0].role).toBe(
      "model",
    );

    saveApiKey("Claude", "cl-key", false);
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        content: [{ text: "Claude reply" }],
      }),
    });
    const claude = await generate("Claude", "Next?", "Brief");
    expect(claude.text).toBe("Claude reply");
    expect(global.fetch.mock.calls[0][1].headers["x-api-key"]).toBe("cl-key");

    // Gemini 2.5/3.x may emit thought parts before the real answer part.
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                { thought: true, text: "Internal reasoning" },
                { text: "Part one. " },
                { text: "Part two." },
              ],
            },
          },
        ],
      }),
    });
    const geminiMulti = await generate("Gemini", "Today?", "Brief");
    expect(geminiMulti.text).toBe("Part one. Part two.");
  } finally {
    global.fetch = original;
  }
});
