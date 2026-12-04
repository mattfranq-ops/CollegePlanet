import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import EmployerJobs from "@/components/employerJobs";
import { EMPLOYER_COOKIE, verifyEmployerSession } from "@/lib/employerSession";
import { getDb } from "@/lib/firebase/admin";
import { JobRepository } from "@/lib/repositories/jobRepository";
import type { Job } from "@/types/job";

export const dynamic = "force-dynamic";

export default async function EmployerDashboardPage() {
  const employer = await verifyEmployerSession((await cookies()).get(EMPLOYER_COOKIE)?.value);
  if (!employer) redirect("/employer");

  let jobs: Job[] = [];
  let loadError: string | undefined;
  try {
    jobs = await new JobRepository(getDb()).listJobsByEmployer(employer.id);
  } catch (err) {
    console.error("Employer dashboard could not load listings:", err);
    loadError = "We couldn't load your listings. Check that the database is running, then refresh.";
  }

  return (
    <main className="dashboard">
      <header>
        <div>
          <p className="eyebrow">Employer dashboard</p>
          <h1>{employer.company}</h1>
          <p>@{employer.username}</p>
        </div>
        <form action="/api/employer/logout" method="post">
          <button type="submit" className="secondary">Log out</button>
        </form>
      </header>
      <EmployerJobs initialJobs={jobs} loadError={loadError} />
    </main>
  );
}
