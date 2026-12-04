import { MAX_SKILLS, validateSkills } from "@/lib/skillValidation";

describe("Issue #9: skill requirement validation", () => {
  it("accepts real skill names and tidies spacing", () => {
    const names = ["C++", "C#", "Node.js", ".NET", "UI/UX", "  User   research "];
    const result = validateSkills(names.map((name) => ({ name, level: "Beginner" })));
    expect(result.ok && result.value.map((s) => s.name)).toEqual(["C++", "C#", "Node.js", ".NET", "UI/UX", "User research"]);
  });

  it.each([
    [[{ name: "", level: "Beginner" }]],
    [[{ name: "<script>", level: "Beginner" }]],
    [[{ name: "x".repeat(41), level: "Beginner" }]],
    [[{ name: "SQL", level: "Wizard" }]],
    [[{ name: "SQL", level: "Beginner" }, { name: "sql", level: "Advanced" }]],
    [Array.from({ length: MAX_SKILLS + 1 }, (_, i) => ({ name: `Skill ${i}`, level: "Beginner" }))],
    ["SQL"],
  ])("rejects invalid input %#", (input) => {
    expect(validateSkills(input).ok).toBe(false);
  });
});
