import { useRef } from "react";
import { NavLink } from "react-router-dom";
import { ArrowRight, Cloud } from "lucide-react";
import { LifeOSMark } from "../components/LifeOSLogo";
import { revealProps, usePublicScroll, useScrollReveal } from "./publicMotion";
import "./workspace.css";
import "./public-motion.css";

export default function Welcome() {
  const welcomeRef = useRef(null);
  usePublicScroll();
  useScrollReveal(welcomeRef, "welcome");
  return (
    <main ref={welcomeRef} className="welcome">
      <section {...revealProps("card", { enterDelay: 0 })}>
        <div className="welcome-art">
          <LifeOSMark size={62} className="welcome-mark" />
        </div>
        <div>
          <h1 {...revealProps("text", { enterDelay: 60 })}>
            Welcome to LifeOS
          </h1>
          <p {...revealProps("text", { enterDelay: 110 })}>
            Your personal space for everything.
          </p>
          <NavLink to="/today" {...revealProps("text", { enterDelay: 150 })}>
            Continue on this device <ArrowRight />
          </NavLink>
          <NavLink
            to="/login?sync=1"
            {...revealProps("text", { enterDelay: 190 })}
          >
            <Cloud />
            Sign in and sync devices
          </NavLink>
          <small {...revealProps("fade", { enterDelay: 230 })}>
            You can enable sync anytime.
          </small>
        </div>
      </section>
      <footer {...revealProps("fade", { enterDelay: 260 })}>
        <NavLink to="/">Discover LifeOS</NavLink>
        <NavLink to="/#getting-started">Guide</NavLink>
        <NavLink to="/#privacy">Privacy</NavLink>
      </footer>
    </main>
  );
}
