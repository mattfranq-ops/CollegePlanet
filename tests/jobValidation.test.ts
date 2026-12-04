import { applyHref, validateJobInput } from "@/lib/jobValidation";

const valid = {
  title: "User Researcher",
  location: "Charlotte, NC",
  workMode: "Hybrid",
  employmentType: "Internship",
  description: "Help the product team understand what patients need.",
  duties: ["Run interviews", "  "],
  requirements: ["Clear writing"],
  applyMethod: "link",
  applyTo: "https://example.com/apply",
};

describe("Issue #6: job listing validation", () => {
  it("accepts a complete listing, trims lines and drops unknown fields", () => {
    const result = validateJobInput({ ...valid, employerId: "someone-else" });
    expect(result).toMatchObject({ ok: true, value: { duties: ["Run interviews"] } });
    expect(result.ok && "employerId" in result.value).toBe(false);
  });

  it("reports every missing field", () => {
    const result = validateJobInput({});
    expect(result.ok).toBe(false);
    expect(!result.ok && Object.keys(result.errors)).toHaveLength(9);
  });

  it.each(["javascript:alert(1)", "data:text/html,hi", "example.com", "https://user:pw@example.com"])("rejects the application link %s", (applyTo) => {
    expect(validateJobInput({ ...valid, applyTo })).toMatchObject({ ok: false, errors: { applyTo: expect.any(String) } });
  });

  it("builds a mailto link for email applications and refuses extra headers", () => {
    expect(applyHref({ applyMethod: "email", applyTo: "jobs@example.com", title: "A & B" })).toBe("mailto:jobs@example.com?subject=Application%3A%20A%20%26%20B");
    expect(applyHref({ applyMethod: "email", applyTo: "jobs@example.com?bcc=x@y.com", title: "A" })).toBeNull();
  });
});
