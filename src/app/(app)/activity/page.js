import { Suspense } from "react";
import ContributionHeatmap from "@/components/activity/ContributionHeatmap";
import DemoBanner from "@/components/dashboard/DemoBanner";
import PageHeader, { PageSkeleton } from "@/components/dashboard/PageHeader";
import RecentActivity from "@/components/dashboard/RecentActivity";
import { StatCard } from "@/components/dashboard/StatCard";
import { buildHeatmap } from "@/lib/activity/calendar";
import { summarizeByMonth, normalizeContributionDays } from "@/lib/streaks/engine";
import { addDays, formatDateLabel, monthShortName } from "@/lib/utils/dates";
import { requireViewer } from "@/lib/viewer";
import styles from "./activity.module.css";

export const metadata = { title: "Activity" };

const fmt = (n) => Number(n ?? 0).toLocaleString("en-US");

export default function ActivityPage() {
  return (
    <Suspense fallback={<PageSkeleton title="activity" />}>
      <Activity />
    </Suspense>
  );
}

async function Activity() {
  const viewer = await requireViewer("/activity");
  const { stats } = viewer.state;
  const timeZone = viewer.preferences.timeZone;
  const now = new Date(viewer.now);
  const heatmap = buildHeatmap(viewer.days, stats.today);

  const months = summarizeByMonth(viewer.days, { timeZone, now }).slice(-12).reverse();
  const maxMonth = Math.max(1, ...months.map((m) => m.total));

  const map = normalizeContributionDays(viewer.days);
  const recentDays = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(stats.today, -i);
    return { date, count: map.get(date) ?? 0 };
  });

  const years = new Map();
  for (const [date, count] of map) {
    if (date > stats.today) continue;
    const y = date.slice(0, 4);
    years.set(y, (years.get(y) ?? 0) + count);
  }
  const yearRows = [...years.entries()].sort(([a], [b]) => (a < b ? 1 : -1));

  return (
    <>
      <PageHeader
        eyebrow="Activity"
        title="Your contribution activity"
        description={`Every figure here is calculated from your GitHub contribution calendar, using the ${timeZone} time zone to decide what “today” is.`}
      />
      <DemoBanner viewer={viewer} />

      <div className={styles.stats}>
        <StatCard label="Current streak" icon="flame" value={`${fmt(stats.currentStreak)}d`} hint={stats.currentStreakStart ? `Since ${formatDateLabel(stats.currentStreakStart)}` : "No active streak"} />
        <StatCard
          label="Longest streak"
          icon="star"
          value={`${fmt(stats.longestStreak)}d`}
          hint={stats.longestStreakStart ? `${formatDateLabel(stats.longestStreakStart)} – ${formatDateLabel(stats.longestStreakEnd)}` : "—"}
        />
        <StatCard label="Total contributions" icon="heart" value={fmt(stats.totalContributions)} hint={`${fmt(stats.activeDays)} active days`} />
        <StatCard label="Today" icon="paw" value={fmt(stats.todayCount)} hint={formatDateLabel(stats.today)} />
      </div>

      <section className={`card ${styles.section}`} aria-labelledby="year-heading">
        <h2 id="year-heading">Last 12 months · {fmt(heatmap.total)} contributions</h2>
        <ContributionHeatmap heatmap={heatmap} caption="Contributions over the last year" />
        {viewer.sync.hasRestrictedContributions && (
          <p className="field-hint">Includes private contributions that GitHub reports as anonymous counts.</p>
        )}
      </section>

      <div className={styles.columns}>
        <section className={`card ${styles.section}`} aria-labelledby="months-heading">
          <h2 id="months-heading">Monthly summary</h2>
          {months.length === 0 ? (
            <p>No contributions recorded yet.</p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col">Contributions</th>
                  <th scope="col">Active days</th>
                  <th scope="col">Best day</th>
                </tr>
              </thead>
              <tbody>
                {months.map((m) => {
                  const [y, mo] = m.month.split("-");
                  return (
                    <tr key={m.month}>
                      <th scope="row">
                        {monthShortName(Number(mo) - 1)} {y}
                      </th>
                      <td>
                        <span className={styles.barCell}>
                          <span className={styles.bar} style={{ width: `${(m.total / maxMonth) * 100}%` }} />
                          {fmt(m.total)}
                        </span>
                      </td>
                      <td>{m.activeDays}</td>
                      <td>{m.bestDay ? `${m.bestDay.count} on ${formatDateLabel(m.bestDay.date, { withYear: false })}` : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        <section className={`card ${styles.section}`} aria-labelledby="daily-heading">
          <h2 id="daily-heading">Daily activity</h2>
          <ul className={styles.days}>
            {recentDays.map((d) => (
              <li key={d.date}>
                <span>{d.date === stats.today ? "Today" : formatDateLabel(d.date)}</span>
                <span className={d.count > 0 ? styles.dayActive : styles.dayQuiet}>
                  {d.count > 0 ? `${d.count} contribution${d.count === 1 ? "" : "s"}` : "Quiet day"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className={styles.columns}>
        <section className={`card ${styles.section}`} aria-labelledby="history-heading">
          <h2 id="history-heading">Activity history</h2>
          <RecentActivity events={viewer.events} now={viewer.now} limit={20} />
        </section>
        <section className={`card ${styles.section}`} aria-labelledby="years-heading">
          <h2 id="years-heading">Contributions by year</h2>
          {yearRows.length === 0 ? (
            <p>No history yet.</p>
          ) : (
            <ul className={styles.days}>
              {yearRows.map(([year, total]) => (
                <li key={year}>
                  <span>{year}</span>
                  <span className={styles.dayActive}>{fmt(total)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
