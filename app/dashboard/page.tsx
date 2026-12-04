import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import SavedRoles from "@/components/savedRoles";
import { repositories } from "@/lib/repositories";
import { SESSION_COOKIE, verifySession } from "@/lib/session";
import type { CareerRole, SavedRole } from "@/types/roadmap";
import type { RoadmapProgress } from "@/types/progress";

// Saved roles come from Firestore on every visit, so never serve a cached copy.
export const dynamic = "force-dynamic";

type RoadmapData = { roles: CareerRole[]; savedRoles: SavedRole[]; progress: Record<string, RoadmapProgress>; loadError?: string };

async function loadRoadmapData(userId: string): Promise<RoadmapData> {
  try {
    const repos = repositories();
    const [roles, savedRoles, progress] = await Promise.all([
      repos.roles.listRoles(),
      repos.savedRoles.listSavedRoles(userId),
      repos.progress.listProgress(userId),
    ]);
    if (roles.length === 0) {
      return { roles, savedRoles, progress, loadError: "The career role list is empty. Run npm run seed to load it." };
    }
    return { roles, savedRoles, progress };
  } catch (err) {
    console.error("Dashboard could not load Firestore data:", err);
    return { roles: [], savedRoles: [], progress: {}, loadError: "We couldn't load your saved roles. Check that the database is running, then refresh." };
  }
}

export default async function DashboardPage() {
  const session = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect("/");

  const { roles, savedRoles, progress, loadError } = await loadRoadmapData(session.sub);

  return (
    <main className="dashboard">
      <header>
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1>Welcome, {session.name}</h1>
          <p>{session.major} · @{session.username}</p>
        </div>
        <form action="/api/auth/logout" method="post">
          <button type="submit" className="secondary">Log out</button>
        </form>
      </header>
      <p><a href="/dashboard/jobs">Browse job listings →</a></p>
      <SavedRoles roles={roles} initialSavedRoles={savedRoles} initialProgress={progress} loadError={loadError} />
    </main>
  );
}
