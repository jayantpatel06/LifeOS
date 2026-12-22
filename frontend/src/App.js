import { lazy, Suspense } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { AppearanceProvider } from "./contexts/Appearance";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { RouteSeo } from "./components/Seo";

import PublicSite from "./pages/PublicSite";
const Today = lazy(() => import("./pages/Today"));
const Notes = lazy(() =>
  import("./pages/Notes").then((m) => ({ default: m.Notes })),
);
const Welcome = lazy(() => import("./pages/Welcome"));
const Workspace = lazy(async () => {
  const { openStorage } = await import("./contexts/storage");
  try {
    await openStorage();
  } catch {
    return {
      default: () => (
        <main className="p-10">
          <h1>Couldn’t open this device’s storage</h1>
          <p>
            Use HTTPS or localhost, allow browser storage and reload. Your
            records haven’t been reset.
          </p>
          <button onClick={() => window.location.reload()}>Retry</button>
        </main>
      ),
    };
  }
  return import("./pages/Workspace");
});

const Auth = lazy(() =>
  import("./pages/Auth").then((m) => ({ default: m.Auth })),
);
const PublicRoute = ({ children }) => {
  const { isAuthenticated } = useAuth();
  return !isAuthenticated ? (
    children
  ) : (
    <Navigate
      to={
        new URLSearchParams(window.location.search).get("sync") === "1"
          ? "/today?sync=1"
          : "/today"
      }
      replace
    />
  );
};

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<PublicSite />} />
      <Route
        element={
          <AuthProvider>
            <Outlet />
          </AuthProvider>
        }
      >
        <Route
          path="/welcome"
          element={
            <PublicRoute>
              <Welcome />
            </PublicRoute>
          }
        />
        <Route
          path="/login"
          element={
            <PublicRoute>
              <Auth />
            </PublicRoute>
          }
        />
        <Route element={<Workspace />}>
          {["Today", "Inbox", "Planner", "Timeline", "Tools", "Settings"].map(
            (section) => (
              <Route
                key={section}
                path={"/" + section.toLowerCase()}
                element={<Today key={section} section={section} />}
              />
            ),
          )}
          <Route path="/notes" element={<Notes />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <AppearanceProvider>
      <BrowserRouter>
        <RouteSeo />
        <ErrorBoundary>
          <Suspense
            fallback={
              <div className="min-h-screen grid place-items-center">
                Loading…
              </div>
            }
          >
            <AppRoutes />
          </Suspense>
        </ErrorBoundary>
      </BrowserRouter>
    </AppearanceProvider>
  );
}

export default App;
