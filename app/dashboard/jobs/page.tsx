import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/firebase/admin";
import { JobRepository } from "@/lib/repositories/jobRepository";
import { SESSION_COOKIE, verifySession } from "@/lib/session";
import type { Job } from "@/types/job";

export const dynamic = "force-dynamic";

/** Students see what employers have posted. */
export default async function JobsPage() {
  const session = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect("/");

  let jobs: Job[] = [];
  let loadError: string | undefined;
  try {
    jobs = await new JobRepository(getDb()).listJobs();
  } catch (err) {
    console.error("Jobs page could not load listings:", err);
    loadError = "We couldn't load job listings. Check that the database is running, then refresh.";
  }

  return (
    <main className="dashboard">
      <p><Link href="/dashboard">← Dashboard</Link></p>
      <section className="card">
        <h1>Job listings</h1>
        {loadError && <p className="form-error" role="alert">{loadError}</p>}
        {!loadError && jobs.length === 0 && <p className="empty">No jobs have been posted yet.</p>}
        <ul className="saved-list">
          {jobs.map((job) => (
            <li key={job.id} className="saved-item">
              <div>
                <strong><Link href={`/dashboard/jobs/${job.id}`}>{job.title}</Link></strong>
                <span className="term">{job.company} · {job.location} · {job.workMode}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
