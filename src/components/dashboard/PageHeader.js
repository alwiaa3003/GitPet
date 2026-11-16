import styles from "./Dashboard.module.css";

export default function PageHeader({ eyebrow, title, description, children }) {
  return (
    <header className={styles.header}>
      <div className={styles.headerText}>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className={styles.headerActions}>{children}</div>}
    </header>
  );
}

export function PageSkeleton({ title }) {
  return (
    <div className={styles.skeleton} aria-busy="true" aria-label={`Loading ${title}`}>
      <div className={styles.skeletonBlock} style={{ height: 64, maxWidth: 420 }} />
      <div className={styles.skeletonBlock} style={{ height: 320 }} />
      <div className={styles.skeletonBlock} />
    </div>
  );
}
