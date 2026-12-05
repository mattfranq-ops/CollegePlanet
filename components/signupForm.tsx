"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CaptchaField, { type CaptchaValue } from "@/components/captchaField";
import PasswordChecklist from "@/components/passwordChecklist";
import { validateSignupInput, type SignupErrors, type SignupField } from "@/lib/validation";

const EMPTY = { name: "", email: "", username: "", major: "", password: "", confirmPassword: "" };

/**
 * Sprint 3: create a CollegePlanet account with a password made just for this app.
 * The same rules are checked here and again by POST /api/auth/signup.
 */
export default function SignupForm() {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY);
  const [newPasswordConfirmed, setNewPasswordConfirmed] = useState(false);
  const [captcha, setCaptcha] = useState<CaptchaValue>({ token: "", answer: "" });
  const [captchaKey, setCaptchaKey] = useState(0);
  const [errors, setErrors] = useState<SignupErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const set = (field: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [field]: e.target.value }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = { ...form, newPasswordConfirmed, captchaToken: captcha.token, captchaAnswer: captcha.answer };
    const invalid = validateSignupInput(payload);
    setErrors(invalid);
    if (Object.keys(invalid).length > 0) {
      setFormError("Check the highlighted fields.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrors(data.fieldErrors ?? {});
        setFormError(data.error ?? "Sign-up failed. Try again.");
        if (data.refreshCaptcha) setCaptchaKey((k) => k + 1);
        return;
      }
      router.push(data.redirectTo ?? "/dashboard");
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const field = (id: SignupField & keyof typeof EMPTY, label: string, props: Record<string, string> = {}) => (
    <>
      <label htmlFor={id}>{label}</label>
      <input id={id} name={id} value={form[id]} onChange={set(id)} aria-invalid={Boolean(errors[id])} {...props} />
      {errors[id] && <p className="field-error">{errors[id]}</p>}
    </>
  );

  return (
    <form className="login-form signup-form" onSubmit={handleSubmit} noValidate aria-label="Create account">
      <h2>Create your account</h2>
      <p className="muted small">
        Make a new password just for CollegePlanet. <strong>Don&apos;t use your NinerNET password.</strong>
      </p>

      {field("name", "Full name", { autoComplete: "name" })}
      {field("email", "UNC Charlotte email", { type: "email", autoComplete: "email", placeholder: "you@charlotte.edu" })}
      {field("username", "Username", { autoComplete: "username" })}
      {field("major", "Major", { autoComplete: "off" })}
      {field("password", "CollegePlanet password", { type: "password", autoComplete: "new-password" })}
      <PasswordChecklist password={form.password} context={{ username: form.username, email: form.email, name: form.name }} />
      {field("confirmPassword", "Confirm password", { type: "password", autoComplete: "new-password" })}

      <label className="checkbox">
        <input
          type="checkbox"
          checked={newPasswordConfirmed}
          onChange={(e) => setNewPasswordConfirmed(e.target.checked)}
          aria-invalid={Boolean(errors.newPasswordConfirmed)}
        />
        <span>This is a new password I made for CollegePlanet. It is not my NinerNET or school password.</span>
      </label>
      {errors.newPasswordConfirmed && <p className="field-error">{errors.newPasswordConfirmed}</p>}

      <CaptchaField refreshKey={captchaKey} value={captcha} onChange={setCaptcha} error={errors.captchaAnswer} />

      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}

      <button type="submit" disabled={submitting}>
        {submitting ? "Creating account…" : "Create account"}
      </button>
      <p className="form-footer">
        Already have an account? <Link href="/">Log in</Link>
      </p>
    </form>
  );
}
