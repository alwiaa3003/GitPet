import { cacheLife } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import ContributionHeatmap from "@/components/activity/ContributionHeatmap";
import CodeBlock from "@/components/graphql/CodeBlock";
import SiteFooter from "@/components/layout/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";
import Mochi from "@/components/pet/Mochi";
import PetPlayground from "@/components/pet/PetPlayground";
import PixelIcon from "@/components/ui/PixelIcon";
import { buildHeatmap } from "@/lib/activity/calendar";
import { generateDemoContributions } from "@/lib/demo/demo-data";
import { STAGES } from "@/lib/progression/config";
import { buildPetState } from "@/lib/progression/engine";
import { siteConfig } from "@/lib/site";
import styles from "./landing.module.css";

const LANDING_QUERY = `query {
  viewer {
    login
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
          }
        }
      }
    }
  }
}`;

const FEATURES = [
  { icon: "flame", title: "Real streaks", body: "Current and longest streaks from your actual GitHub calendar, in your own time zone." },
  { icon: "star", title: "Six evolutions", body: "Egg to Mythical. Stages are earned with streaks and never lost after a missed day." },
  { icon: "heart", title: "Moods that mean something", body: "Mochi is happy, excited, sleepy or celebrating based on what you actually did." },
  { icon: "trophy", title: "Achievements", body: "Ten badges with real unlock dates, from your first contribution to 100 days in a row." },
  { icon: "gem", title: "GraphQL Lab", body: "Learn GitHub's GraphQL API through the exact queries that power your pet." },
  { icon: "calendar", title: "README widget", body: "Embed a live pixel card of your pet in your GitHub profile README." },
];

const STEPS = [
  { title: "Connect GitHub", body: "Sign in with GitHub. GitPet asks for no extra permissions — just your public profile." },
  { title: "Mochi reads your calendar", body: "A GraphQL query fetches your contribution calendar; the streak engine does the maths." },
  { title: "Code, and watch them grow", body: "Every active day keeps Mochi happy. Streaks unlock new stages and badges." },
];

export default function LandingPage() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <section className={styles.hero}>
          <div className={styles.heroText}>
            <p className="eyebrow">Your coding companion</p>
            <h1 className={styles.heroTitle}>{siteConfig.tagline}</h1>
            <p className={styles.lead}>
              GitPet turns your GitHub contribution streak into a cozy pixel cat named Mochi. Show up and code — Mochi
              hatches, grows and evolves. Take a break and Mochi simply naps until you&apos;re back.
            </p>
            <div className={styles.ctas}>
              <a href="/api/auth/github" className="btn btn-primary">
                <PixelIcon name="paw" size={18} />
                Connect GitHub
              </a>
              <a href="/demo" className="btn btn-secondary">
                Try the demo
              </a>
            </div>
            <p className={styles.small}>Read-only access to your public profile. No repository permissions.</p>
          </div>
          <div className={styles.heroArt}>
            <PetPlayground
              stageId="teen"
              accessory="scarf"
              petName="Mochi"
              message="Day 12 of our streak! Commit something cozy today?"
              baseAnimation="idle"
              baseExpression="open"
              size={260}
              showActions={false}
            />
            <ul className={styles.chips} aria-label="Example stats">
              <li>
                <PixelIcon name="flame" size={16} /> 12-day streak
              </li>
              <li>
                <PixelIcon name="star" size={16} /> Teen · Level 9
              </li>
              <li>
                <PixelIcon name="heart" size={16} /> Happy
              </li>
            </ul>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="calendar-title">
          <div className={styles.sectionHead}>
            <p className="eyebrow">Your activity, visualised</p>
            <h2 id="calendar-title">Every green square feeds Mochi</h2>
            <p>
              GitPet reads the same contribution calendar you see on your profile — commits, pull requests, reviews and
              issues all count.
            </p>
          </div>
          <div className="card">
            <Suspense fallback={<div className={styles.calendarPlaceholder} />}>
              <DemoCalendar />
            </Suspense>
          </div>
        </section>

        <section id="evolution" className={styles.section} aria-labelledby="evolution-title">
          <div className={styles.sectionHead}>
            <p className="eyebrow">Evolution</p>
            <h2 id="evolution-title">Six stages, earned with streaks</h2>
            <p>Reach a streak milestone once and that stage is yours for good. Missing a day never undoes growth.</p>
          </div>
          <ol className={styles.stages}>
            {STAGES.map((stage, i) => (
              <li key={stage.id} className={styles.stage}>
                <Mochi stageId={stage.id} animation={i === 2 ? "idle" : "static"} expression="happy" size={96} label={`${stage.name} Mochi`} />
                <strong>{stage.name}</strong>
                <span className="badge badge-neutral">
                  {stage.minStreak === 0 ? "Start here" : `${stage.minStreak}+ day streak`}
                </span>
                <p>{stage.description}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className={styles.section} aria-labelledby="features-title">
          <div className={styles.sectionHead}>
            <p className="eyebrow">Features</p>
            <h2 id="features-title">A tiny world built on your real activity</h2>
          </div>
          <ul className={styles.features}>
            {FEATURES.map((f) => (
              <li key={f.title} className={styles.feature}>
                <span className={styles.featureIcon}>
                  <PixelIcon name={f.icon} size={28} />
                </span>
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="how-it-works" className={styles.section} aria-labelledby="how-title">
          <div className={styles.sectionHead}>
            <p className="eyebrow">How it works</p>
            <h2 id="how-title">Three steps to a happier commit history</h2>
          </div>
          <ol className={styles.steps}>
            {STEPS.map((s, i) => (
              <li key={s.title} className={styles.step}>
                <span className={styles.stepNum}>{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className={`${styles.section} ${styles.split}`} aria-labelledby="lab-title">
          <div className={styles.sectionHead}>
            <p className="eyebrow">GraphQL Lab</p>
            <h2 id="lab-title">Learn the API behind your pet</h2>
            <p>
              GitPet asks GitHub for exactly the fields it needs in a single request. The GraphQL Lab walks through
              every field, variable and response — using the real queries the app sends.
            </p>
            <Link href="/graphql-lab" className="btn btn-secondary" style={{ justifySelf: "start" }}>
              Open the GraphQL Lab
            </Link>
          </div>
          <CodeBlock code={LANDING_QUERY} title="The essence of GitPet's calendar query" highlight={["contributionCalendar", "contributionCount"]} />
        </section>

        <section id="readme" className={`${styles.section} ${styles.split}`} aria-labelledby="readme-title">
          <div className={styles.sectionHead}>
            <p className="eyebrow">README widget</p>
            <h2 id="readme-title">Bring Mochi to your GitHub profile</h2>
            <p>
              Paste one line of Markdown into your profile README. The card updates as GitPet syncs, and you choose
              exactly what&apos;s shared.
            </p>
            <CodeBlock code="![My GitPet](https://your-gitpet-domain/api/pet/YOUR_USERNAME)" language="text" />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/api/pet/_demo" alt="Example GitPet README widget showing Mochi" width={480} height={170} className={styles.widget} />
        </section>

        <section className={styles.final}>
          <Mochi stageId="baby" animation="happy" size={120} label="Baby Mochi hopping" />
          <h2>Mochi is waiting to hatch.</h2>
          <p>Your next contribution could be the one.</p>
          <div className={styles.ctas}>
            <a href="/api/auth/github" className="btn btn-primary">
              Connect GitHub
            </a>
            <a href="/demo" className="btn btn-secondary">
              Explore the demo
            </a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

async function DemoCalendar() {
  "use cache";
  cacheLife("hours");
  const now = new Date();
  const days = generateDemoContributions({ now });
  const { stats } = buildPetState({ days, now });
  const heatmap = buildHeatmap(days, stats.today);
  return (
    <div className={styles.calendar}>
      <ContributionHeatmap heatmap={heatmap} caption="Sample contribution calendar" compact />
      <ul className={styles.calendarStats}>
        <li>
          <strong>{stats.currentStreak}</strong> day streak
        </li>
        <li>
          <strong>{stats.longestStreak}</strong> longest
        </li>
        <li>
          <strong>{heatmap.total.toLocaleString("en-US")}</strong> this year
        </li>
      </ul>
    </div>
  );
}
