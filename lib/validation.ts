import type { LoginRequest, SignupRequest } from "@/types/auth";
import { validateNewPassword } from "@/lib/security/passwordPolicy";

// Shared by the login form (browser) and the login API (server), so it must not import server-only code.
export const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,32}$/;

/** Checks the shape of the login form before any lookup. Returns an error message, or null when valid. */
export function validateLoginInput(input: Partial<LoginRequest>): string | null {
  const username = (input.username ?? "").trim();
  const password = input.password ?? "";
  if (!username && !password) return "Enter your username and password.";
  if (!username) return "Enter your username.";
  if (!password) return "Enter your password.";
  if (!USERNAME_PATTERN.test(username)) return "Usernames are 3 to 32 letters, numbers, dots, dashes or underscores.";
  if (password.length < 8) return "Passwords are at least 8 characters.";
  return null;
}

// ---- Sign-up (Sprint 3) ----

/** School email domains that can sign up. */
export const SCHOOL_EMAIL_PATTERN = /^[a-z0-9._%+-]+@(charlotte\.edu|uncc\.edu)$/i;

export type SignupField = "name" | "email" | "username" | "major" | "password" | "confirmPassword" | "newPasswordConfirmed" | "captchaAnswer";
export type SignupErrors = Partial<Record<SignupField, string>>;

/** Checks the sign-up form. Returns an error per field; an empty object means it is valid. */
export function validateSignupInput(input: Partial<SignupRequest>): SignupErrors {
  const errors: SignupErrors = {};
  const name = (input.name ?? "").trim();
  const email = (input.email ?? "").trim();
  const username = (input.username ?? "").trim();
  const major = (input.major ?? "").trim();
  const password = input.password ?? "";

  if (name.length < 2 || name.length > 60) errors.name = "Enter your name (2 to 60 characters).";
  if (!SCHOOL_EMAIL_PATTERN.test(email)) errors.email = "Use your UNC Charlotte email (ends in @charlotte.edu).";
  if (!USERNAME_PATTERN.test(username)) errors.username = "Usernames are 3 to 32 letters, numbers, dots, dashes or underscores.";
  if (!major || major.length > 60) errors.major = "Enter your major.";

  const passwordError = validateNewPassword(password, { username, email, name });
  if (passwordError) errors.password = passwordError;
  if (!input.confirmPassword) errors.confirmPassword = "Type your password again.";
  else if (input.confirmPassword !== password) errors.confirmPassword = "The passwords don't match.";
  if (input.newPasswordConfirmed !== true) {
    errors.newPasswordConfirmed = "Confirm this is a new password just for CollegePlanet, not your NinerNET password.";
  }
  if (!(input.captchaAnswer ?? "").trim()) errors.captchaAnswer = "Answer the math question.";
  return errors;
}

export type EmployerSignupField = "company" | "username" | "password" | "confirmPassword" | "captchaAnswer";
export type EmployerSignupErrors = Partial<Record<EmployerSignupField, string>>;

export interface EmployerSignupRequest {
  company: string;
  username: string;
  password: string;
  confirmPassword: string;
  captchaToken: string;
  captchaAnswer: string;
}

/** Checks the employer sign-up form. An empty object means it is valid. */
export function validateEmployerSignupInput(input: Partial<EmployerSignupRequest>): EmployerSignupErrors {
  const errors: EmployerSignupErrors = {};
  const company = (input.company ?? "").trim();
  const username = (input.username ?? "").trim();
  const password = input.password ?? "";

  if (company.length < 2 || company.length > 80) errors.company = "Enter your company name (2 to 80 characters).";
  if (!USERNAME_PATTERN.test(username)) errors.username = "Usernames are 3 to 32 letters, numbers, dots, dashes or underscores.";

  const passwordError = validateNewPassword(password, { username, name: company });
  if (passwordError) errors.password = passwordError;
  if (!input.confirmPassword) errors.confirmPassword = "Type your password again.";
  else if (input.confirmPassword !== password) errors.confirmPassword = "The passwords don't match.";
  if (!(input.captchaAnswer ?? "").trim()) errors.captchaAnswer = "Answer the math question.";
  return errors;
}
