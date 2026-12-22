const originField = document.querySelector("#origin");
chrome.storage.local.get("origin").then(({ origin }) => {
  if (origin) originField.value = origin;
});
document.querySelector("#clip").onclick = async () => {
  try {
    const dest = new URL(originField.value);
    if (
      dest.protocol !== "https:" &&
      !(
        dest.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(dest.hostname)
      )
    )
      throw Error("Use HTTPS or a local LifeOS address.");
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (!/^https?:/.test(tab.url)) throw Error("Open a web page first.");
    const mode = document.querySelector("#mode").value;
    let text = "";
    if (mode !== "bookmark") {
      const [capture] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        args: [mode],
        func: (kind) => {
          const body =
            kind === "selection"
              ? window.getSelection().toString()
              : (
                  document.querySelector("article") ||
                  document.querySelector("main") ||
                  document.body
                ).innerText;
          return body.trim().slice(0, 50000);
        },
      });
      text = capture.result;
      if (!text) throw Error("No text found. Select text or choose Bookmark.");
    }
    await chrome.storage.local.set({ origin: dest.origin });
    const data = encodeURIComponent(
      JSON.stringify({ title: tab.title, url: tab.url, text }),
    );
    await chrome.tabs.create({ url: dest.origin + "/notes#clip=" + data });
    window.close();
  } catch (e) {
    document.querySelector("[role=alert]").textContent = e.message;
  }
};
