import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import CampusHero from "@/components/campusHero";
import SignupForm from "@/components/signupForm";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

export const metadata = { title: "Create account · CollegePlanet" };

export default async function SignupPage() {
  const session = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (session) redirect("/dashboard");

  return (
    <main className="login-page">
      <CampusHero />
      <SignupForm />
    </main>
  );
}
