"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CaptchaField, { type CaptchaValue } from "@/components/captchaField";
import PasswordChecklist from "@/components/passwordChecklist";
import { validateEmployerSignupInput, type EmployerSignupErrors, type EmployerSignupField } from "@/lib/validation";

const EMPTY = { company: "", username: "", password: "", confirmPassword: "" };

export default function EmployerSignupForm() {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY);
  const [captcha, setCaptcha] = useState<CaptchaValue>({ token: "", answer: "" });
  const [captchaKey, setCaptchaKey] = useState(0);
  const [errors, setErrors] = useState<EmployerSignupErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const set = (field: keyof typeof EMPTY) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = { ...form, captchaToken: captcha.token, captchaAnswer: captcha.answer };
    const invalid = validateEmployerSignupInput(payload);
    setErrors(invalid);
    if (Object.keys(invalid).length > 0) {
      setFormError("Check the highlighted fields.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const response = await fetch("/api/employer/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        setErrors(data.fieldErrors ?? {});
        setFormError(data.error ?? "Sign-up failed. Try again.");
        if (data.refreshCaptcha) setCaptchaKey((key) => key + 1);
        return;
      }
      router.push(data.redirectTo ?? "/employer/dashboard");
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const field = (id: EmployerSignupField & keyof typeof EMPTY, label: string, props: Record<string, string> = {}) => (
    <>
      <label htmlFor={`employer-${id}`}>{label}</label>
      <input
        id={`employer-${id}`}
        name={id}
        value={form[id]}
        onChange={set(id)}
        aria-invalid={Boolean(errors[id])}
        {...props}
      />
      {errors[id] && <p className="field-error">{errors[id]}</p>}
    </>
  );

  return (
    <form className="login-form signup-form" onSubmit={handleSubmit} noValidate aria-label="Create employer account">
      <h2>Create an employer account</h2>
      <p className="muted small">Use a unique password for CollegePlanet, not one you use for another service.</p>
      {field("company", "Company name", { autoComplete: "organization" })}
      {field("username", "Username", { autoComplete: "username" })}
      {field("password", "Password", { type: "password", autoComplete: "new-password" })}
      <PasswordChecklist password={form.password} context={{ username: form.username, name: form.company }} />
      {field("confirmPassword", "Confirm password", { type: "password", autoComplete: "new-password" })}
      <CaptchaField refreshKey={captchaKey} value={captcha} onChange={setCaptcha} error={errors.captchaAnswer} />
      {formError && <p className="form-error" role="alert">{formError}</p>}
      <button type="submit" disabled={submitting}>{submitting ? "Creating account…" : "Create account"}</button>
      <p className="form-footer">
        Already have an employer account? <Link href="/employer">Log in</Link>
      </p>
    </form>
  );
}
