import ProgressBar from "@/components/ui/ProgressBar";
import PixelIcon from "@/components/ui/PixelIcon";
import { formatDateLabel } from "@/lib/utils/dates";
import styles from "@/components/dashboard/Dashboard.module.css";

const fmt = (n) => Number(n).toLocaleString("en-US");

export default function AchievementCard({ achievement }) {
  const { unlocked } = achievement;
  const dateLabel = achievement.unlockedOn && achievement.unlockedOn !== "unknown" ? formatDateLabel(achievement.unlockedOn) : null;
  return (
    <article className={`${styles.achievement} ${unlocked ? styles.achievementUnlocked : styles.achievementLocked}`}>
      <span className={styles.achievementIcon}>
        <PixelIcon name={unlocked ? achievement.icon : "lock"} size={30} />
      </span>
      <div className={styles.achievementBody}>
        <h3 className={styles.achievementName}>{achievement.name}</h3>
        <p className={styles.achievementDesc}>{achievement.description}</p>
        <p className={styles.achievementMeta}>
          {unlocked ? (dateLabel ? `Unlocked ${dateLabel}` : "Unlocked") : achievement.condition}
        </p>
        {!unlocked && (
          <>
            <ProgressBar
              value={achievement.progress}
              segments={12}
              tone="gold"
              label={`${achievement.name} progress`}
              valueText={`${fmt(achievement.currentValue)} of ${fmt(achievement.threshold)}`}
            />
            <span className="field-hint">
              {fmt(achievement.currentValue)} / {fmt(achievement.threshold)}
            </span>
          </>
        )}
      </div>
    </article>
  );
}

export function AchievementStrip({ achievements }) {
  return (
    <ul className={styles.compactAchievements} aria-label="Achievements">
      {achievements.map((a) => (
        <li
          key={a.id}
          className={`${styles.miniBadge} ${a.unlocked ? "" : styles.miniBadgeLocked}`}
          title={`${a.name} — ${a.unlocked ? "unlocked" : a.condition}`}
          style={{ listStyle: "none" }}
        >
          <PixelIcon name={a.icon} size={28} label={`${a.name}${a.unlocked ? " (unlocked)" : " (locked)"}`} />
        </li>
      ))}
    </ul>
  );
}
