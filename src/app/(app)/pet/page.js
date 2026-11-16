import { Suspense } from "react";
import DemoBanner from "@/components/dashboard/DemoBanner";
import PageHeader, { PageSkeleton } from "@/components/dashboard/PageHeader";
import PetCard from "@/components/dashboard/PetCard";
import Mochi from "@/components/pet/Mochi";
import { AccessoryForm, RenameForm } from "@/components/pet/PetForms";
import { formatDateLabel } from "@/lib/utils/dates";
import { ACCESSORIES } from "@/lib/pet/sprites";
import { PERSONALITY } from "@/lib/pet/presentation";
import { STAGES } from "@/lib/progression/config";
import { requireViewer } from "@/lib/viewer";
import styles from "./pet.module.css";

export const metadata = { title: "My Pet" };

export default function PetPage() {
  return (
    <Suspense fallback={<PageSkeleton title="your pet" />}>
      <PetRoom />
    </Suspense>
  );
}

async function PetRoom() {
  const viewer = await requireViewer("/pet");
  const { state, pet } = viewer;
  const reached = new Map(state.evolutionHistory.map((e) => [e.stageId, e]));
  const isDemo = viewer.mode === "demo";

  return (
    <>
      <PageHeader
        eyebrow="My Pet"
        title={`${pet.name}'s room`}
        description="Pet, feed and play with your companion. Interactions make them happy, but only real contributions help them grow."
      />
      <DemoBanner viewer={viewer} />
      <PetCard viewer={viewer} size={300} />

      <div className={styles.grid}>
        <section className="card" aria-labelledby="personality-heading">
          <h2 id="personality-heading">Mood &amp; personality</h2>
          <dl className={styles.facts}>
            <div>
              <dt>Mood</dt>
              <dd>{state.mood.label}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{state.status}</dd>
            </div>
            <div>
              <dt>Affection</dt>
              <dd>{pet.affection} ♥</dd>
            </div>
            <div>
              <dt>Experience</dt>
              <dd>
                {state.level.xp.toLocaleString("en-US")} XP · Level {state.level.level}
              </dd>
            </div>
          </dl>
          <p className={styles.traitsLabel}>Personality</p>
          <ul className={styles.traits}>
            {PERSONALITY[state.stage.id].map((t) => (
              <li key={t} className="badge badge-neutral">
                {t}
              </li>
            ))}
          </ul>
          <p className={styles.note}>
            Mood follows your real activity: active days make {pet.name} happy, big days make them excited, milestones
            start a celebration, and quiet days mean a cozy nap — never anything worse.
          </p>
        </section>

        <section className="card" aria-labelledby="customize-heading">
          <h2 id="customize-heading">Customize</h2>
          <div className={styles.forms}>
            <RenameForm currentName={pet.name} disabled={isDemo} />
            <AccessoryForm accessories={ACCESSORIES} current={pet.accessory} stageId={state.stage.id} disabled={isDemo} />
          </div>
        </section>
      </div>

      <section className={`card ${styles.evolution}`} aria-labelledby="evolution-heading">
        <h2 id="evolution-heading">Evolution history</h2>
        <p>
          Stages unlock when a streak reaches the threshold. Once reached, a stage is kept forever — a missed day never
          undoes growth.
        </p>
        <ol className={styles.timeline}>
          {STAGES.map((stage) => {
            const entry = reached.get(stage.id);
            const isCurrent = stage.id === state.stage.id;
            return (
              <li
                key={stage.id}
                className={`${styles.stageItem} ${entry ? styles.reached : styles.locked} ${isCurrent ? styles.current : ""}`}
              >
                <Mochi
                  stageId={stage.id}
                  accessory={pet.accessory}
                  animation={isCurrent ? "idle" : "static"}
                  expression="happy"
                  size={88}
                  label={`${stage.name} stage${entry ? "" : " (locked)"}`}
                />
                <strong>{stage.name}</strong>
                <span className={styles.stageMeta}>
                  {stage.minStreak === 0 ? "Start" : `${stage.minStreak}-day streak`}
                </span>
                <span className={styles.stageMeta}>
                  {entry
                    ? entry.reachedOn
                      ? `Reached ${formatDateLabel(entry.reachedOn)}`
                      : stage.minStreak === 0
                        ? "Where it all began"
                        : "Reached"
                    : "Locked"}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
