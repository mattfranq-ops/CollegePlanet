"use client";

import { useState, type FormEvent } from "react";
import SkillEditor from "@/components/skillEditor";
import { validateJobInput, type JobErrors } from "@/lib/jobValidation";
import { EMPLOYMENT_TYPES, WORK_MODES, type Job, type JobInput } from "@/types/job";

interface Props {
  initialJobs: Job[];
  loadError?: string;
}

/** The form keeps duties and requirements as text, one per line. */
function toForm(job?: Job) {
  return {
    title: job?.title ?? "",
    location: job?.location ?? "",
    workMode: job?.workMode ?? "On-site",
    employmentType: job?.employmentType ?? "Full-time",
    description: job?.description ?? "",
    duties: job?.duties.join("\n") ?? "",
    requirements: job?.requirements.join("\n") ?? "",
    applyMethod: job?.applyMethod ?? "link",
    applyTo: job?.applyTo ?? "",
  };
}

type FormValues = ReturnType<typeof toForm>;

/** User story #6: employers post listings and edit them later. */
export default function EmployerJobs({ initialJobs, loadError }: Props) {
  const [jobs, setJobs] = useState(initialJobs);
  const [editing, setEditing] = useState<Job | undefined>();
  const [values, setValues] = useState<FormValues>(toForm());
  const [fieldErrors, setFieldErrors] = useState<JobErrors>({});
  const [error, setError] = useState<string | null>(loadError ?? null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [skillsFor, setSkillsFor] = useState<Job | undefined>();

  function open(job?: Job) {
    setEditing(job);
    setValues(toForm(job));
    setFieldErrors({});
    setError(null);
    setStatus(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);
    const checked = validateJobInput({ ...values, duties: values.duties.split("\n"), requirements: values.requirements.split("\n") });
    if (!checked.ok) {
      setFieldErrors(checked.errors);
      setError("Check the highlighted fields.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(editing ? `/api/employer/jobs/${editing.id}` : "/api/employer/jobs", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(checked.value satisfies JobInput),
      });
      const data = (await res.json()) as { ok: boolean; job?: Job; error?: string; fieldErrors?: JobErrors };
      if (!res.ok || !data.job) {
        setFieldErrors(data.fieldErrors ?? {});
        setError(data.error ?? "Could not save the listing.");
        return;
      }
      const saved = data.job;
      setJobs((list) => (editing ? list.map((j) => (j.id === saved.id ? saved : j)) : [saved, ...list]));
      open();
      setStatus(`${editing ? "Updated" : "Posted"} ${saved.title}.`);
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function field(name: keyof FormValues, label: string, kind: "input" | "textarea" = "input") {
    const props = {
      id: `job-${name}`,
      value: values[name],
      onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [name]: e.target.value })),
      "aria-invalid": Boolean(fieldErrors[name]),
    };
    return (
      <>
        <label htmlFor={props.id}>{label}</label>
        {kind === "textarea" ? <textarea rows={4} {...props} /> : <input {...props} />}
        {fieldErrors[name] && <p className="field-error">{fieldErrors[name]}</p>}
      </>
    );
  }

  function choice(name: keyof FormValues, label: string, options: ReadonlyArray<readonly [string, string]>) {
    return (
      <>
        <label htmlFor={`job-${name}`}>{label}</label>
        <select id={`job-${name}`} value={values[name]} onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}>
          {options.map(([value, text]) => (
            <option key={value} value={value}>{text}</option>
          ))}
        </select>
      </>
    );
  }

  return (
    <>
      {error && <p className="form-error" role="alert">{error}</p>}
      {status && <p className="form-status" role="status">{status}</p>}

      <section className="card">
        <h2>Your job listings</h2>
        {jobs.length === 0 ? (
          <p className="empty">You haven&apos;t posted a job yet.</p>
        ) : (
          <ul className="saved-list" aria-label="Your job listings">
            {jobs.map((job) => (
              <li key={job.id} className="saved-item">
                <div>
                  <strong>{job.title}</strong>
                  <span className="term">{job.location} · {job.workMode} · {job.employmentType}</span>
                </div>
                <div className="actions">
                  <button type="button" className="secondary" disabled={busy} onClick={() => open(job)} aria-label={`Edit ${job.title}`}>
                    Edit
                  </button>
                  <button type="button" className="secondary" disabled={busy} onClick={() => setSkillsFor(job)} aria-label={`Skills for ${job.title}`}>
                    Skills
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {skillsFor && (
        <SkillEditor
          key={skillsFor.id}
          job={skillsFor}
          onClose={() => setSkillsFor(undefined)}
          onSaved={(saved) => setJobs((list) => list.map((j) => (j.id === saved.id ? saved : j)))}
        />
      )}

      <section className="card">
        <form className="saved-form job-form" onSubmit={handleSubmit} noValidate aria-label="Job listing">
          <h2>{editing ? `Edit ${editing.title}` : "Post a job"}</h2>
          {field("title", "Job title")}
          {field("location", "Location")}
          {choice("workMode", "Work mode", WORK_MODES.map((m) => [m, m]))}
          {choice("employmentType", "Employment type", EMPLOYMENT_TYPES.map((t) => [t, t]))}
          {field("description", "Description", "textarea")}
          {field("duties", "Duties (one per line)", "textarea")}
          {field("requirements", "Requirements (one per line)", "textarea")}
          {choice("applyMethod", "Students apply by", [["link", "Outside application page"], ["email", "Email"]])}
          {field("applyTo", values.applyMethod === "email" ? "Application email" : "Application web address")}
          <div className="actions">
            <button type="submit" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Post job"}</button>
            {editing && <button type="button" className="secondary" onClick={() => open()}>Cancel</button>}
          </div>
        </form>
      </section>
    </>
  );
}
