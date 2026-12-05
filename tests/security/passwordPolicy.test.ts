import { checkPasswordRules, passwordStrength, validateNewPassword } from "@/lib/security/passwordPolicy";
import { validateSignupInput } from "@/lib/validation";

const ctx = { username: "kdoan", email: "kdoan@charlotte.edu", name: "Kevin Doan" };

describe("Sprint 3: CollegePlanet-only password rules", () => {
  it("accepts a long password with every character type and nothing personal", () => {
    expect(validateNewPassword("Ledger-Lantern-58!", ctx)).toBeNull();
    expect(checkPasswordRules("Ledger-Lantern-58!", ctx).every((r) => r.passes)).toBe(true);
  });

  it.each([
    ["", "Create a password."],
    ["Short-1a!", "Use at least 12 characters."],
    ["lowercase-only-12!", "Add an uppercase letter."],
    ["UPPERCASE-ONLY-12!", "Add a lowercase letter."],
    ["No-Numbers-Here!", "Add a number."],
    ["NoSymbolsHere123", "Add a symbol, like ! ? # or -."],
    ["Kdoan-Is-Great-1!", "Don't use your username, email or name in your password."],
    ["Kevin-Rules-2026!", "Don't use your username, email or name in your password."],
    ["Go-Niners-2026!!", "That password is too common or uses a school word. Make up a new one just for CollegePlanet."],
    ["MyUNCC-Login-26!", "That password is too common or uses a school word. Make up a new one just for CollegePlanet."],
    ["Password123456!", "That password is too common or uses a school word. Make up a new one just for CollegePlanet."],
    ["Aaaaaaaa-1234!x", "That password is too common or uses a school word. Make up a new one just for CollegePlanet."],
    ["x".repeat(129), "Use at most 128 characters."],
  ])("rejects %p", (password, message) => {
    expect(validateNewPassword(password, ctx)).toBe(message);
  });

  it("rates strength from 0 (empty) to 4 (long and passes every rule)", () => {
    expect(passwordStrength("")).toBe(0);
    expect(passwordStrength("abc")).toBe(1);
    expect(passwordStrength("Ledger-Lantern-58!", ctx)).toBe(4);
    expect(passwordStrength("Ledger-Lamp-58", ctx)).toBe(3);
  });
});

describe("Sprint 3: sign-up form validation", () => {
  const valid = {
    name: "Kevin Doan",
    email: "kdoan@charlotte.edu",
    username: "kdoan",
    major: "Accounting",
    password: "Ledger-Lantern-58!",
    confirmPassword: "Ledger-Lantern-58!",
    newPasswordConfirmed: true,
    captchaToken: "t",
    captchaAnswer: "9",
  };

  it("accepts a complete form", () => {
    expect(validateSignupInput(valid)).toEqual({});
  });

  it("reports every problem at once", () => {
    expect(
      validateSignupInput({ ...valid, email: "kdoan@gmail.com", confirmPassword: "nope", newPasswordConfirmed: false, captchaAnswer: "" }),
    ).toEqual({
      email: "Use your UNC Charlotte email (ends in @charlotte.edu).",
      confirmPassword: "The passwords don't match.",
      newPasswordConfirmed: "Confirm this is a new password just for CollegePlanet, not your NinerNET password.",
      captchaAnswer: "Answer the math question.",
    });
  });

  it("checks the password against the name, username and email being typed", () => {
    expect(validateSignupInput({ ...valid, password: "Doan-Family-2026!", confirmPassword: "Doan-Family-2026!" }).password).toBe(
      "Don't use your username, email or name in your password.",
    );
  });
});
