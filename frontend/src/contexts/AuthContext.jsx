import { createContext, useContext, useEffect, useMemo, useState } from "react";
import axios from "axios";

const AuthContext = createContext(null);

const API = "/api";

function readSession() {
  const token = localStorage.getItem("lifeos_token");
  try {
    return { token, user: JSON.parse(localStorage.getItem("lifeos_user")) };
  } catch {
    return { token, user: null };
  }
}

function persist({ access_token: token, user }) {
  if (!token || !user?.id) throw Error("Sync service unavailable");
  localStorage.setItem("lifeos_user", JSON.stringify(user));
  localStorage.setItem("lifeos_token", token);
  return { token, user };
}

export function AuthProvider({ children }) {
  const [{ token, user }, setSession] = useState(readSession);
  useEffect(() => {
    function changed(event) {
      if (
        event.key === null ||
        event.key === "lifeos_token" ||
        event.key === "lifeos_user"
      )
        setSession(readSession());
    }
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);
  const api = useMemo(
    () =>
      axios.create({
        baseURL: API,
        timeout: 15000,
        headers: token ? { Authorization: "Bearer " + token } : {},
      }),
    [token],
  );

  useEffect(() => {
    if (!token) return;
    const ctrl = new AbortController();
    const current = () =>
      !ctrl.signal.aborted && localStorage.getItem("lifeos_token") === token;
    const interceptor = api.interceptors.response.use(undefined, (error) => {
      if (error.response?.status === 401 && current()) {
        // Expiry stops sync, but preserves the active local workspace.
        localStorage.removeItem("lifeos_token");
        setSession({ token: null, user });
      }
      return Promise.reject(error);
    });
    // Login and refresh already return the profile. Only recover a missing cache.
    if (!user) {
      api
        .get("/auth/me", { signal: ctrl.signal })
        .then(({ data }) => {
          if (current())
            setSession(persist({ access_token: token, user: data }));
        })
        .catch(() => {
          if (current()) setSession({ token: null, user: null });
        });
    }
    const timer = setInterval(
      async () => {
        if (!current() || !navigator.onLine) return;
        try {
          const { data } = await api.post("/auth/refresh", null, {
            signal: ctrl.signal,
          });
          if (current()) setSession(persist(data));
        } catch {
          // A connection failure leaves offline access intact.
        }
      },
      20 * 60 * 60 * 1000,
    );
    return () => {
      ctrl.abort();
      clearInterval(timer);
      api.interceptors.response.eject(interceptor);
    };
  }, [api, token, user]);

  async function authenticate(action, credentials) {
    const { data } = await axios.post(API + "/auth/" + action, credentials, {
      timeout: 30000,
    });
    setSession(persist(data));
  }
  function logout() {
    localStorage.removeItem("lifeos_user");
    localStorage.removeItem("lifeos_token");
    setSession({ token: null, user: null });
  }
  async function deleteAccount() {
    await api.delete("/auth/me", { timeout: 20000 });
    logout();
  }
  if (token && !user) return <main className="p-10">Opening workspace…</main>;
  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        api,
        logout,
        deleteAccount,
        isAuthenticated: !!token && !!user,
        login: (email, password) => authenticate("login", { email, password }),
        register: (email, password, username) =>
          authenticate("register", { email, password, username }),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
