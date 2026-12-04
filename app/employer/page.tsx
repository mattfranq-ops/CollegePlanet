import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import EmployerLoginForm from "@/components/employerLoginForm";
import { EMPLOYER_COOKIE, verifyEmployerSession } from "@/lib/employerSession";

export default async function EmployerLoginPage() {
  const employer = await verifyEmployerSession((await cookies()).get(EMPLOYER_COOKIE)?.value);
  if (employer) redirect("/employer/dashboard");

  return (
    <main className="login-page">
      <section className="hero">
        <p className="eyebrow">CollegePlanet for employers</p>
        <h1>Recruit students</h1>
        <p>Post openings, keep them up to date and send applicants to your own application page or inbox.</p>
        <p><a href="/">Student login</a></p>
      </section>
      <EmployerLoginForm />
    </main>
  );
}
