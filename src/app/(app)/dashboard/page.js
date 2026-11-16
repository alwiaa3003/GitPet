import Link from "next/link";
import { Suspense } from "react";
import ContributionHeatmap from "@/components/activity/ContributionHeatmap";
import { AchievementStrip } from "@/components/achievements/AchievementCard";
import DemoBanner from "@/components/dashboard/DemoBanner";
import PageHeader, { PageSkeleton } from "@/components/dashboard/PageHeader";
import PetCard from "@/components/dashboard/PetCard";
import RecentActivity from "@/components/dashboard/RecentActivity";
import StatsGrid from "@/components/dashboard/StatCard";
import SyncStatus from "@/components/dashboard/SyncStatus";
import { formatRelative } from "@/components/ui/RelativeTime";
import styles from "@/components/dashboard/Dashboard.module.css";
import { buildHeatmap } from "@/lib/activity/calendar";
import { requireViewer } from "@/lib/viewer";

export const metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton title="dashboard" />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const viewer = await requireViewer("/dashboard");
  const { state, user, sync } = viewer;
  const heatmap = buildHeatmap(viewer.days, state.stats.today);
  const unlocked = state.achievements.filter((a) => a.unlocked).length;
  const greetingName = user.name?.split(" ")[0] || user.login;

  return (
    <>
      <PageHeader
        eyebrow="Dashboard"
        title={`Welcome back, ${greetingName}`}
        description={`${viewer.pet.name} grows with every day you contribute — commits, pull requests, reviews and issues all count.`}
      >
        <SyncStatus
          demo={viewer.mode === "demo"}
          lastSyncedLabel={sync.lastSyncedAt ? formatRelative(sync.lastSyncedAt, viewer.now) : "never"}
          lastError={sync.lastError}
          tokenStatus={sync.tokenStatus}
        />
      </PageHeader>
      <DemoBanner viewer={viewer} />

      <PetCard viewer={viewer}>
        <Link href="/pet" className="btn btn-secondary btn-sm" style={{ justifySelf: "start" }}>
          Visit {viewer.pet.name}&apos;s room
        </Link>
      </PetCard>

      <section className={styles.section} aria-labelledby="stats-heading">
        <h2 id="stats-heading" className="visually-hidden">
          Statistics
        </h2>
        <StatsGrid stats={state.stats} />
      </section>

      <section className={`${styles.section} card`} aria-labelledby="calendar-heading">
        <div className={styles.sectionHead}>
          <h2 id="calendar-heading">{heatmap.total.toLocaleString("en-US")} contributions in the last year</h2>
          <Link href="/activity">Full activity →</Link>
        </div>
        <ContributionHeatmap heatmap={heatmap} />
      </section>

      <div className={`${styles.columns} ${styles.section}`}>
        <section className="card" aria-labelledby="recent-heading">
          <div className={styles.sectionHead} style={{ marginBottom: "var(--space-3)" }}>
            <h2 id="recent-heading">Recent activity</h2>
          </div>
          <RecentActivity events={viewer.events} now={viewer.now} />
        </section>
        <section className="card" aria-labelledby="achievements-heading">
          <div className={styles.sectionHead} style={{ marginBottom: "var(--space-3)" }}>
            <h2 id="achievements-heading">Achievements</h2>
            <Link href="/achievements">
              {unlocked}/{state.achievements.length} →
            </Link>
          </div>
          <AchievementStrip achievements={state.achievements} />
        </section>
      </div>
    </>
  );
}
