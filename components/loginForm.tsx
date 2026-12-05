"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CaptchaField, { type CaptchaValue } from "@/components/captchaField";
import { validateLoginInput } from "@/lib/validation";

export default function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Sprint 3: the server asks for a CAPTCHA after a few failures and pauses login after too many.
  const [captchaRequired, setCaptchaRequired] = useState(false);
  const [captcha, setCaptcha] = useState<CaptchaValue>({ token: "", answer: "" });
  const [captchaKey, setCaptchaKey] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [, setTick] = useState(0);

  // Re-render once a second while locked so the countdown and the button stay current.
  useEffect(() => {
    if (!lockedUntil) return;
    const timer = setInterval(() => {
      if (Date.now() >= lockedUntil) {
        setLockedUntil(null);
        setError(null);
      }
      setTick((n) => n + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [lockedUntil]);

  const locked = lockedUntil !== null && Date.now() < lockedUntil;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked) return;
    const invalid = validateLoginInput({ username, password });
    if (invalid) {
      setError(invalid);
      return;
    }
    if (captchaRequired && !captcha.answer.trim()) {
      setError("Answer the math question to continue.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setWarning(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          password,
          ...(captchaRequired ? { captchaToken: captcha.token, captchaAnswer: captcha.answer } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Sign-in failed. Try again.");
        if (data.captchaRequired) {
          // A question works once, so load a fresh one for the next try.
          if (captchaRequired) setCaptchaKey((k) => k + 1);
          setCaptchaRequired(true);
        }
        if (res.status === 429 && data.retryAfterSeconds) setLockedUntil(Date.now() + data.retryAfterSeconds * 1000);
        if (typeof data.attemptsLeft === "number") {
          setWarning(
            `${data.attemptsLeft} attempt${data.attemptsLeft === 1 ? "" : "s"} left before login is paused for 15 minutes.`,
          );
        }
        return;
      }
      router.push(data.redirectTo ?? "/dashboard");
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUncc() {
    const res = await fetch("/api/auth/uncc");
    const data = await res.json();
    setError(data.error);
  }

  const secondsLeft = locked ? Math.ceil((lockedUntil! - Date.now()) / 1000) : 0;

  return (
    <form className="login-form" onSubmit={handleSubmit} noValidate aria-label="Student login">
      <h2>Student login</h2>

      <label htmlFor="username">Username</label>
      <input
        id="username"
        name="username"
        autoComplete="username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        aria-invalid={Boolean(error)}
      />

      <label htmlFor="password">Password</label>
      <input
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        aria-invalid={Boolean(error)}
      />

      {captchaRequired && !locked && <CaptchaField refreshKey={captchaKey} value={captcha} onChange={setCaptcha} />}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {warning && !locked && <p className="form-warning">{warning}</p>}

      <button type="submit" disabled={submitting || locked}>
        {locked
          ? `Try again in ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`
          : submitting
            ? "Signing in…"
            : "Log in"}
      </button>

      <div className="divider"><span>or</span></div>

      <button type="button" className="secondary" onClick={handleUncc}>
        Sign in with UNCC account
      </button>

      <p className="form-footer">
        New to CollegePlanet? <Link href="/signup">Create an account</Link>
      </p>
    </form>
  );
}
