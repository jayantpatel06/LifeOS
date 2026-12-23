import ReactDOM from "react-dom/client";
import "@/index.css";
import App from "@/App";

ReactDOM.createRoot(document.getElementById("root")).render(<App />);

const warning = document.createElement("div");
warning.style.cssText =
  "position:fixed;top:0;z-index:9999;background:#852528;color:white;padding:12px;width:100%";
warning.textContent =
  "Local save failed. Keep this tab open and export a backup. Free space to retry.";
window.addEventListener("lifeos-storage-error", () =>
  document.body.append(warning),
);
window.addEventListener("lifeos-recovered", () => warning.remove());

if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
  window.addEventListener("load", () =>
    navigator.serviceWorker
      .register("/service-worker.js")
      .then((reg) => {
        reg.update().catch(() => {});
        document.addEventListener("visibilitychange", () => {
          if (!document.hidden) reg.update().catch(() => {});
        });
      })
      .catch(() => console.warn("Offline cache unavailable")),
  );
}
