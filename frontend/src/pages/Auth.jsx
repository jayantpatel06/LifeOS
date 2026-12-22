import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import motionVideo from "../assets/lifeos-motion.mp4";
import brandPoster from "../assets/lifeos-logo.png";
import { z } from "zod";
import { useAuth } from "../contexts/AuthContext";
import "./public-motion.css";
import "./notes.css";
import {
  prefersReducedMotion,
  revealProps,
  usePublicScroll,
  useScrollReveal,
} from "./publicMotion";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});
const registerSchema = loginSchema.extend({
  username: z
    .string()
    .trim()
    .min(2, "Use at least 2 characters for your name.")
    .max(30, "Use at most 30 characters for your name."),
  password: z.string().min(6, "Use at least 6 characters for your password."),
});

export function Auth() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [signUp, setSignUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const authRef = useRef(null);
  const reduced = prefersReducedMotion();
  const mode = signUp ? "register" : "login";
  usePublicScroll();
  useScrollReveal(authRef, "auth");
  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const result = (signUp ? registerSchema : loginSchema).safeParse(fields);
    if (!result.success) {
      setError(result.error.issues[0].message);
      return;
    }
    const { email, password, username } = result.data;
    setError("");
    setBusy(true);
    try {
      if (signUp) await register(email, password, username);
      else await login(email, password);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(
        typeof detail === "string"
          ? detail
          : "Couldn’t connect to your account. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main ref={authRef} className="account-page">
      <section {...revealProps("card", { enterDelay: 0 })}>
        <div className="account-cover">
          {reduced ? (
            <img
              src={brandPoster}
              alt="LifeOS — Run your day. Level up."
              width={1920}
              height={720}
            />
          ) : (
            <video
              src={motionVideo}
              poster={brandPoster}
              width={1920}
              height={720}
              autoPlay
              muted
              playsInline
              preload="auto"
            />
          )}
        </div>
        <div className="account-body mt-6">
          <div className="account-head">
            <h1>{signUp ? "Create your account" : "Sign in to LifeOS"}</h1>
            <button
              type="button"
              className="account-back"
              aria-label="Go back"
              onClick={() =>
                window.history.state?.idx > 0 ? navigate(-1) : navigate("/")
              }
            >
              <ArrowLeft size={16} />
              Back
            </button>
          </div>
          <form onSubmit={submit} key={mode}>
            {signUp && (
              <label>
                Name
                <input
                  required
                  name="username"
                  autoComplete="username"
                  data-testid="register-username-input"
                />
              </label>
            )}
            <label>
              Email
              <input
                required
                name="email"
                type="email"
                autoComplete="email"
                data-testid={mode + "-email-input"}
              />
            </label>
            <label>
              Password
              <input
                required
                type="password"
                name="password"
                autoComplete={signUp ? "new-password" : "current-password"}
                data-testid={mode + "-password-input"}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button
              className="new-note"
              disabled={busy}
              data-testid={mode + "-submit-btn"}
            >
              {busy ? "Connecting…" : signUp ? "Create account" : "Sign in"}
            </button>
          </form>
          <p>
            {signUp ? "Already have an account?" : "New to LifeOS?"}{" "}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setSignUp(!signUp);
                setError("");
              }}
            >
              {signUp ? "Sign in" : "Create an account"}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}
