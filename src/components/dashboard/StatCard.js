import PixelIcon from "@/components/ui/PixelIcon";
import styles from "./Dashboard.module.css";

export function StatCard({ label, value, hint, icon }) {
  return (
    <div className={styles.stat}>
      <span className={styles.statLabel}>
        {icon && <PixelIcon name={icon} size={16} />}
        {label}
      </span>
      <span className={styles.statValue}>{value}</span>
      {hint && <span className={styles.statHint}>{hint}</span>}
    </div>
  );
}

const fmt = (n) => Number(n ?? 0).toLocaleString("en-US");

/** The five headline statistics, all computed by the streak engine. */
export default function StatsGrid({ stats }) {
  return (
    <div className={styles.stats}>
      <StatCard
        label="Current streak"
        icon="flame"
        value={`${fmt(stats.currentStreak)}d`}
        hint={stats.streakAtRisk ? "Contribute today to extend it" : stats.activeToday ? "Today counted ✓" : "Start a new streak today"}
      />
      <StatCard label="Longest streak" icon="star" value={`${fmt(stats.longestStreak)}d`} hint="Your personal best" />
      <StatCard label="Total" icon="heart" value={fmt(stats.totalContributions)} hint={`${fmt(stats.activeDays)} active days`} />
      <StatCard label="This week" icon="paw" value={fmt(stats.thisWeek)} hint="Since Sunday" />
      <StatCard label="This year" icon="calendar" value={fmt(stats.thisYear)} hint={`${fmt(stats.thisMonth)} this month`} />
    </div>
  );
}
