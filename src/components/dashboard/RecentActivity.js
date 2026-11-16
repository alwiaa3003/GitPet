import PixelIcon from "@/components/ui/PixelIcon";
import RelativeTime from "@/components/ui/RelativeTime";
import { EVENT_ICONS } from "@/lib/progression/events";
import styles from "./Dashboard.module.css";

export default function RecentActivity({ events, now, limit = 8, emptyText }) {
  const items = events.slice(0, limit);
  if (items.length === 0) {
    return <p className={styles.empty}>{emptyText ?? "No activity yet. Your first sync will fill this in."}</p>;
  }
  return (
    <ul className={styles.feed}>
      {items.map((event) => (
        <li key={event.id} className={styles.feedItem}>
          <PixelIcon name={EVENT_ICONS[event.type] ?? "sparkle"} size={20} />
          <span className={styles.feedText}>{event.text}</span>
          <span className={styles.feedTime}>
            <RelativeTime iso={event.occurredAt} now={now} />
          </span>
        </li>
      ))}
    </ul>
  );
}
