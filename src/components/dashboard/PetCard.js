import PetPlayground from "@/components/pet/PetPlayground";
import ProgressBar from "@/components/ui/ProgressBar";
import { animationForMood, expressionForMood, introAnimation } from "@/lib/pet/presentation";
import styles from "./Dashboard.module.css";

/** Large pet area: animated Mochi + stage, mood, streak and evolution progress. */
export default function PetCard({ viewer, size = 240, children }) {
  const { state, pet } = viewer;
  const { stage, mood, progress, stats, level } = state;
  const progressText = progress.isMaxStage
    ? "Final form reached — Mochi is fully grown!"
    : `${progress.current} / ${progress.required} streak days to ${progress.nextStage.name}`;

  return (
    <section className={styles.petCard} aria-label={`${pet.name}, your GitPet`}>
      <PetPlayground
        stageId={stage.id}
        accessory={pet.accessory}
        petName={pet.name}
        message={state.message}
        baseAnimation={animationForMood(mood.id, stage.id)}
        baseExpression={expressionForMood(mood.id)}
        intro={introAnimation(viewer.events, viewer.now)}
        size={size}
      />
      <div className={styles.petInfo}>
        <div>
          <p className="eyebrow">Your companion</p>
          <h2 className={styles.petName}>{pet.name}</h2>
        </div>
        <div className={styles.badges}>
          <span className="badge">{stage.name}</span>
          <span className="badge badge-peach">{mood.label}</span>
          <span className="badge badge-neutral">Level {level.level}</span>
        </div>
        <div className={styles.streakRow}>
          <span className={styles.streakNumber}>{stats.currentStreak}</span>
          <span>
            day streak
            {stats.streakAtRisk && <span className="visually-hidden"> (contribute today to keep it)</span>}
          </span>
        </div>
        <div className={styles.meter}>
          <div className={styles.meterLabel}>
            <span>Evolution</span>
            <span>{Math.round(progress.ratio * 100)}%</span>
          </div>
          <ProgressBar value={progress.ratio} label="Evolution progress" valueText={progressText} />
          <span className="field-hint">{progressText}</span>
        </div>
        <div className={styles.meter}>
          <div className={styles.meterLabel}>
            <span>Energy · {state.status}</span>
            <span>{state.energy}%</span>
          </div>
          <ProgressBar value={state.energy / 100} label="Energy" tone="peach" />
        </div>
        {children}
      </div>
    </section>
  );
}
