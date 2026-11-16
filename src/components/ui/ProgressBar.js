import styles from "./ProgressBar.module.css";

/** Segmented, pixel-style progress bar. `value` is 0–1. */
export default function ProgressBar({ value, label, tone = "sage", segments = 20, valueText }) {
  const clamped = Math.max(0, Math.min(1, Number(value) || 0));
  const filled = Math.round(clamped * segments);
  return (
    <div
      className={`${styles.bar} ${styles[tone] ?? ""}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      aria-valuetext={valueText}
    >
      {Array.from({ length: segments }, (_, i) => (
        <span key={i} className={i < filled ? styles.on : styles.off} />
      ))}
    </div>
  );
}
