import { Suspense } from "react";
import AchievementCard from "@/components/achievements/AchievementCard";
import DemoBanner from "@/components/dashboard/DemoBanner";
import PageHeader, { PageSkeleton } from "@/components/dashboard/PageHeader";
import ProgressBar from "@/components/ui/ProgressBar";
import styles from "@/components/dashboard/Dashboard.module.css";
import { requireViewer } from "@/lib/viewer";

export const metadata = { title: "Achievements" };

export default function AchievementsPage() {
  return (
    <Suspense fallback={<PageSkeleton title="achievements" />}>
      <Achievements />
    </Suspense>
  );
}

async function Achievements() {
  const viewer = await requireViewer("/achievements");
  const all = viewer.state.achievements;
  const unlocked = all.filter((a) => a.unlocked);
  const locked = all.filter((a) => !a.unlocked).sort((a, b) => b.progress - a.progress);

  return (
    <>
      <PageHeader
        eyebrow="Achievements"
        title="Achievement collection"
        description="Every badge is earned from your real contribution history. Unlock dates show the day you first reached each milestone."
      />
      <DemoBanner viewer={viewer} />
      <div className="card" style={{ display: "grid", gap: "var(--space-3)" }}>
        <div className={styles.meterLabel}>
          <span>
            {unlocked.length} of {all.length} unlocked
          </span>
          <span>{Math.round((unlocked.length / all.length) * 100)}%</span>
        </div>
        <ProgressBar value={unlocked.length / all.length} tone="gold" label="Achievements unlocked" />
      </div>

      <section className={styles.section} aria-labelledby="unlocked-heading">
        <h2 id="unlocked-heading">Unlocked</h2>
        {unlocked.length === 0 ? (
          <p className={styles.empty}>Your first contribution will unlock the first badge.</p>
        ) : (
          <div className={styles.achievementGrid}>
            {unlocked.map((a) => (
              <AchievementCard key={a.id} achievement={a} />
            ))}
          </div>
        )}
      </section>

      {locked.length > 0 && (
        <section className={styles.section} aria-labelledby="locked-heading">
          <h2 id="locked-heading">Still to earn</h2>
          <div className={styles.achievementGrid}>
            {locked.map((a) => (
              <AchievementCard key={a.id} achievement={a} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
