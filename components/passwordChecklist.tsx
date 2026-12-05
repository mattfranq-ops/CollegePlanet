"use client";

import { checkPasswordRules, passwordStrength, type PasswordContext } from "@/lib/security/passwordPolicy";

const LABELS = ["", "Weak", "Fair", "Strong", "Very strong"];

/** Live password rules and a strength bar for the sign-up form (Sprint 3). */
export default function PasswordChecklist({ password, context }: { password: string; context: PasswordContext }) {
  const rules = checkPasswordRules(password, context);
  const strength = passwordStrength(password, context);
  return (
    <div className="password-help" aria-live="polite">
      <div className="strength" data-strength={strength}>
        <div className="strength-bar"><span style={{ width: `${strength * 25}%` }} /></div>
        <span className="strength-label">{password ? LABELS[strength] : "Your password must have:"}</span>
      </div>
      <ul className="rules">
        {rules.map((rule) => (
          <li key={rule.id} className={rule.passes ? "pass" : "fail"}>
            <span aria-hidden="true">{rule.passes ? "✓" : "○"}</span> {rule.label}
            <span className="sr-only">{rule.passes ? " (done)" : " (not yet)"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
