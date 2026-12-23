import { createContext, useLayoutEffect, useState } from "react";
import { Toaster } from "sonner";

export const Appearance = createContext(null);

export function AppearanceProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("lifeos.theme") || "Light";
    } catch {
      return "Light";
    }
  });
  useLayoutEffect(() => {
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    function apply() {
      const dark = theme === "Dark" || (theme === "System" && system.matches);
      const root = document.documentElement;
      root.dataset.theme = dark ? "Dark" : "Light";
      root.classList.toggle("dark", dark);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta)
        meta.content = getComputedStyle(root)
          .getPropertyValue("--paper")
          .trim();
    }
    apply();
    if (theme === "System") {
      system.addEventListener("change", apply);
      return () => system.removeEventListener("change", apply);
    }
  }, [theme]);
  function changeTheme(value) {
    try {
      localStorage.setItem("lifeos.theme", value);
    } catch {
      // Ignore storage failures so theme switching still works in memory.
    }
    setTheme(value);
  }
  return (
    <Appearance.Provider value={{ theme, changeTheme }}>
      {children}
      <Toaster theme={theme.toLowerCase()} position="bottom-right" richColors />
    </Appearance.Provider>
  );
}
