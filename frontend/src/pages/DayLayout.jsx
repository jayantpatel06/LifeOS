import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useOutletContext } from "react-router-dom";
import { Timer } from "lucide-react";
import { LifeOSMark } from "../components/LifeOSLogo";
import { SyncControl, useDevice } from "../contexts/DeviceSync";
import { dateKey } from "./daily";

export default function DayLayout() {
  const { scope } = useDevice();
  const { pathname } = useLocation();
  const workspace = useOutletContext();
  const [date, setDate] = useState(() => new Date());
  useEffect(() => {
    let timer;
    function updateDate() {
      clearTimeout(timer);
      const now = new Date();
      setDate(now);
      const hour = now.getHours();
      const next = hour < 12 ? 12 : hour < 17 ? 17 : 24;
      timer = setTimeout(
        updateDate,
        new Date(now).setHours(next, 0, 0, 0) - now,
      );
    }
    updateDate();
    window.addEventListener("focus", updateDate);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", updateDate);
    };
  }, []);

  return (
    <div className="day">
      <header className="day-mobile-header">
        <div className="day-row">
          <div className="day-logo">
            <LifeOSMark size={30} />
            LifeOS
          </div>
          <div className="day-actions">
            {workspace.timerLabel && (
              <Link
                className="mobile-timer-pill"
                to="/today"
                aria-label={`Focus timer ${workspace.timerLabel} remaining`}
              >
                <Timer />
                <span>{workspace.timerLabel}</span>
              </Link>
            )}
            {pathname !== "/settings" && <SyncControl />}
          </div>
        </div>
      </header>

      {workspace.day ? (
        <Outlet context={{ ...workspace, scope, date, today: dateKey(date) }} />
      ) : (
        <main>
          Unable to open local storage. Check your browser settings and reload.
        </main>
      )}
    </div>
  );
}
