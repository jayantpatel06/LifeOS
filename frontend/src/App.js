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
import { LifeOSMark } from "./components/LifeOSLogo";
import { RouteSeo } from "./components/Seo";

import PublicSite from "./pages/PublicSite";
const DayLayout = lazy(() => import("./pages/DayLayout"));
const Tasks = lazy(() => import("./pages/Tasks"));
const StickyNotes = lazy(() => import("./pages/StickyNotes"));
const Habits = lazy(() => import("./pages/Habits"));
const AskAI = lazy(() => import("./pages/AskAI"));
const Sections = lazy(() => import("./pages/Sections"));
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
          <Route element={<DayLayout />}>
            <Route path="/today" element={<Today />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/sticky-notes" element={<StickyNotes />} />
            <Route
              path="/projects"
              element={<Navigate to="/sticky-notes?tab=projects" replace />}
            />
            <Route
              path="/reminders"
              element={<Navigate to="/sticky-notes?tab=reminders" replace />}
            />
            <Route path="/habits" element={<Habits />} />
            <Route path="/ask-ai" element={<AskAI />} />
            {["Planner", "Settings"].map((section) => (
              <Route
                key={section}
                path={"/" + section.toLowerCase()}
                element={<Sections key={section} section={section} />}
              />
            ))}
          </Route>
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
              <div
                className="min-h-screen grid place-items-center"
                style={{ background: "var(--paper)", color: "var(--soft)" }}
              >
                <div className="flex flex-col items-center gap-3 text-sm font-medium">
                  <LifeOSMark size={38} />
                  <span>Loading LifeOS…</span>
                </div>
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
