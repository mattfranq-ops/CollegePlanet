"use client";

import { useState, type FormEvent } from "react";
import { MAX_SKILLS, validateSkills } from "@/lib/skillValidation";
import { SKILL_LEVELS, type Job, type SkillRequirement } from "@/types/job";

/** User story #9: add, change and remove the skill requirements on a listing. */
export default function SkillEditor({ job, onSaved, onClose }: { job: Job; onSaved: (job: Job) => void; onClose: () => void }) {
  const [skills, setSkills] = useState<SkillRequirement[]>(job.skills ?? []);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function change(index: number, changes: Partial<SkillRequirement>) {
    setStatus(null);
    setSkills((list) => list.map((s, i) => (i === index ? { ...s, ...changes } : s)));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);
    const checked = validateSkills(skills);
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/employer/jobs/${job.id}/skills`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skills: checked.value }),
      });
      const data = (await res.json()) as { job?: Job; error?: string };
      if (!res.ok || !data.job) {
        setError(data.error ?? "Could not save the skills.");
        return;
      }
      setSkills(data.job.skills ?? []);
      setStatus("Skills saved.");
      onSaved(data.job);
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <form className="saved-form job-form" onSubmit={handleSubmit} noValidate aria-label="Skill requirements">
        <h2>Skill requirements: {job.title}</h2>
        {skills.length === 0 && <p className="empty">No skills listed yet.</p>}
        {skills.map((skill, i) => (
          <div className="skill-row" key={i}>
            <input aria-label={`Skill ${i + 1} name`} value={skill.name} onChange={(e) => change(i, { name: e.target.value })} />
            <select aria-label={`Skill ${i + 1} level`} value={skill.level} onChange={(e) => change(i, { level: e.target.value as SkillRequirement["level"] })}>
              {SKILL_LEVELS.map((level) => (
                <option key={level} value={level}>{level}</option>
              ))}
            </select>
            <button type="button" className="secondary" onClick={() => setSkills((list) => list.filter((_, n) => n !== i))} aria-label={`Remove skill ${i + 1}`}>
              Remove
            </button>
          </div>
        ))}
        {error && <p className="form-error" role="alert">{error}</p>}
        {status && <p className="form-status" role="status">{status}</p>}
        <div className="actions">
          <button type="button" className="secondary" disabled={skills.length >= MAX_SKILLS} onClick={() => setSkills((list) => [...list, { name: "", level: "Beginner" }])}>
            Add skill
          </button>
          <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save skills"}</button>
          <button type="button" className="secondary" onClick={onClose}>Close</button>
        </div>
      </form>
    </section>
  );
}
