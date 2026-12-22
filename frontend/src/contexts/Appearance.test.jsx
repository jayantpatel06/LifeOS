import { act, useContext } from "react";
import { createRoot } from "react-dom/client";
import { Appearance, AppearanceProvider } from "./Appearance";

jest.mock("sonner", () => ({ Toaster: () => null }));

test("System tracks device changes and an explicit choice survives a reload", () => {
  const original = window.matchMedia;
  const media = Object.assign(new EventTarget(), { matches: true });
  window.matchMedia = () => media;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const html = document.documentElement;
  const root = createRoot(document.createElement("div"));
  let preferences;
  function Probe() {
    preferences = useContext(Appearance);
    return null;
  }
  function mount() {
    act(() =>
      root.render(
        <AppearanceProvider>
          <Probe />
        </AppearanceProvider>,
      ),
    );
  }
  try {
    localStorage.setItem("lifeos.theme", "System");
    mount();
    expect(html.dataset.theme).toBe("Dark");
    media.matches = false;
    media.dispatchEvent(new Event("change"));
    expect(html.dataset.theme).toBe("Light");
    act(() => preferences.changeTheme("Dark"));
    expect(html.dataset.theme).toBe("Dark");
    media.dispatchEvent(new Event("change"));
    expect(html.dataset.theme).toBe("Dark");
    act(() => root.render(null));
    mount();
    expect(preferences.theme).toBe("Dark");
    act(() => preferences.changeTheme("Light"));
    expect(html.dataset.theme).toBe("Light");
  } finally {
    act(() => root.unmount());
    localStorage.removeItem("lifeos.theme");
    delete html.dataset.theme;
    window.matchMedia = original;
    delete global.IS_REACT_ACT_ENVIRONMENT;
  }
});
