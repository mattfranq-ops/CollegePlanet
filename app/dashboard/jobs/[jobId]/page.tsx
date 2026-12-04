import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getDb } from "@/lib/firebase/admin";
import { applyHref } from "@/lib/jobValidation";
import { JobRepository } from "@/lib/repositories/jobRepository";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function JobPage({ params }: { params: Promise<{ jobId: string }> }) {
  const session = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect("/");

  const job = await new JobRepository(getDb()).getJob((await params).jobId);
  if (!job) notFound();
  const href = applyHref(job);

  return (
    <main className="dashboard">
      <p><Link href="/dashboard/jobs">← All jobs</Link></p>
      <article className="card">
        <p className="eyebrow">{job.company}</p>
        <h1>{job.title}</h1>
        <p className="muted">{job.location} · {job.workMode} · {job.employmentType}</p>
        <p className="job-description">{job.description}</p>
        <h2>Duties</h2>
        <ul>{job.duties.map((d, i) => <li key={i}>{d}</li>)}</ul>
        <h2>Requirements</h2>
        <ul>{job.requirements.map((r, i) => <li key={i}>{r}</li>)}</ul>
        {job.skills && job.skills.length > 0 && (
          <>
            <h2>Skills</h2>
            <ul>{job.skills.map((s) => <li key={s.name}>{s.name} ({s.level})</li>)}</ul>
          </>
        )}
        {href && (
          <p>
            <a className="apply-button" href={href} target={job.applyMethod === "link" ? "_blank" : undefined} rel="noopener noreferrer">
              {job.applyMethod === "email" ? "Apply by email" : "Apply on company site"}
            </a>
          </p>
        )}
      </article>
    </main>
  );
}
