import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import EmployerSignupForm from "@/components/employerSignupForm";
import { EMPLOYER_COOKIE, verifyEmployerSession } from "@/lib/employerSession";

export const metadata = { title: "Create employer account · CollegePlanet" };

export default async function EmployerSignupPage() {
  const employer = await verifyEmployerSession((await cookies()).get(EMPLOYER_COOKIE)?.value);
  if (employer) redirect("/employer/dashboard");

  return (
    <main className="login-page">
      <section className="hero">
        <p className="eyebrow">CollegePlanet for employers</p>
        <h1>Find your next great hire</h1>
        <p>Create an account to post openings and connect with UNC Charlotte students.</p>
        <p><Link href="/">Student login</Link></p>
      </section>
      <EmployerSignupForm />
    </main>
  );
}
