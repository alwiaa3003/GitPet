import Link from "next/link";
import CodeBlock from "@/components/graphql/CodeBlock";
import FieldExplorer from "@/components/graphql/FieldExplorer";
import PageHeader from "@/components/dashboard/PageHeader";
import { GITHUB_GRAPHQL_ENDPOINT } from "@/lib/github/client";
import { CONTRIBUTION_CALENDAR_QUERY, VIEWER_PROFILE_QUERY } from "@/lib/github/queries";
import {
  CALENDAR_FIELDS,
  COMMON_ERRORS,
  ERROR_EXAMPLE,
  EXAMPLE_RESPONSE,
  EXAMPLE_VARIABLES,
  REST_EXAMPLE,
  SIMPLE_QUERY,
  SIMPLE_RESPONSE,
} from "@/lib/graphql/lessons";
import styles from "./lab.module.css";

export const metadata = {
  title: "GraphQL Lab",
  description: "Learn how GitHub's GraphQL API works using the exact queries that power GitPet.",
};

const LESSONS = [
  ["what", "What is GraphQL?"],
  ["rest", "GraphQL vs REST"],
  ["github", "How GitHub GraphQL works"],
  ["writing", "Writing a query"],
  ["nested", "Nested fields"],
  ["variables", "Query variables"],
  ["responses", "Reading responses"],
  ["calendar", "The contribution calendar query"],
  ["data", "Understanding contribution data"],
  ["errors", "Errors & rate limits"],
];

function Lesson({ id, number, title, children }) {
  return (
    <section id={id} className={styles.lesson} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>
        <span className={styles.num}>{String(number).padStart(2, "0")}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function GraphQLLabPage() {
  return (
    <>
      <PageHeader
        eyebrow="GraphQL Lab"
        title="How Mochi reads your contributions"
        description="A hands-on tour of GitHub's GraphQL API using the exact queries GitPet runs. Examples here are read-only — nothing is sent to GitHub from this page."
      />

      <nav className={`card ${styles.toc}`} aria-label="Lessons">
        <ol>
          {LESSONS.map(([id, title]) => (
            <li key={id}>
              <a href={`#${id}`}>{title}</a>
            </li>
          ))}
        </ol>
      </nav>

      <div className={styles.lessons}>
        <Lesson id="what" number={1} title="What is GraphQL?">
          <p>
            GraphQL is a query language for APIs. Instead of calling many endpoints that each return a fixed shape,
            you send <strong>one request describing exactly the data you want</strong>, and the server responds with
            JSON in that same shape. GitHub exposes its GraphQL API at <code>{GITHUB_GRAPHQL_ENDPOINT}</code>.
          </p>
        </Lesson>

        <Lesson id="rest" number={2} title="GraphQL vs REST">
          <p>
            REST APIs organise data by URL — <code>/user</code>, <code>/repos</code> — and each endpoint decides what
            it returns. GraphQL has a single endpoint and a typed schema; the client decides. For GitPet this matters:
            the contribution calendar simply isn&apos;t available from GitHub&apos;s REST API.
          </p>
          <CodeBlock code={REST_EXAMPLE} language="text" title="Two ways to ask" />
        </Lesson>

        <Lesson id="github" number={3} title="How GitHub GraphQL works">
          <ul className={styles.list}>
            <li>
              Every request is a <code>POST</code> to <code>/graphql</code> with a JSON body:{" "}
              <code>{`{ "query": "…", "variables": { … } }`}</code>.
            </li>
            <li>
              Authentication uses an <code>Authorization: bearer &lt;token&gt;</code> header. GitPet&apos;s token comes from
              GitHub OAuth, is encrypted in the database and only ever used on the server.
            </li>
            <li>
              The <code>viewer</code> field means &ldquo;the user who owns this token&rdquo;.
            </li>
            <li>The schema is typed, so invalid fields are rejected before anything runs.</li>
          </ul>
        </Lesson>

        <Lesson id="writing" number={4} title="Writing a query">
          <p>Start small: ask for the viewer&apos;s login and name. Only those two fields come back.</p>
          <div className={styles.pair}>
            <CodeBlock code={SIMPLE_QUERY} title="Query" />
            <CodeBlock code={SIMPLE_RESPONSE} language="json" title="Response" />
          </div>
        </Lesson>

        <Lesson id="nested" number={5} title="Nested fields">
          <p>
            Fields can return objects, and you keep selecting inside them with braces. GitPet&apos;s first query nests
            <code> contributionsCollection → contributionYears</code> inside <code>viewer</code> to learn which years
            have activity, and requests <code>avatarUrl(size: 160)</code> with an argument.
          </p>
          <CodeBlock code={VIEWER_PROFILE_QUERY} title="GitPet query #1 — ViewerProfile (actual)" />
        </Lesson>

        <Lesson id="variables" number={6} title="Query variables">
          <p>
            Values that change between requests are declared as variables (<code>$from</code>, <code>$to</code>) and
            sent separately as JSON. This keeps the query text constant, lets GitHub validate types, and avoids
            building queries by string concatenation — the GraphQL equivalent of SQL injection protection.
          </p>
          <CodeBlock code={EXAMPLE_VARIABLES} language="json" title="Variables sent with query #2" />
        </Lesson>

        <Lesson id="responses" number={7} title="Reading responses">
          <p>
            Successful responses put results under <code>data</code>, mirroring your query&apos;s shape. Problems are
            listed under <code>errors</code> — and GraphQL can return HTTP 200 with errors, so clients must always
            check for them. GitPet validates every field it reads before trusting it.
          </p>
          <CodeBlock code={EXAMPLE_RESPONSE} language="json" title="Example response (sample data, trimmed)" />
        </Lesson>

        <Lesson id="calendar" number={8} title="The contribution calendar query">
          <p>This is GitPet&apos;s main query, exactly as the app sends it. Select a field to see what it means.</p>
          <CodeBlock code={CONTRIBUTION_CALENDAR_QUERY} title="GitPet query #2 — ContributionCalendar (actual)" />
          <FieldExplorer fields={CALENDAR_FIELDS} />
        </Lesson>

        <Lesson id="data" number={9} title="Understanding contribution data">
          <ul className={styles.list}>
            <li>
              <strong>Contributions ≠ commits.</strong> GitHub counts commits to default branches, opened issues and
              pull requests, pull request reviews, discussions and more.
            </li>
            <li>
              <strong>weeks → days.</strong> GitPet flattens <code>weeks[].contributionDays[]</code> into one list,
              removes duplicates and ignores dates after &ldquo;today&rdquo; in your time zone.
            </li>
            <li>
              <strong>From data to dashboard.</strong> The days feed the{" "}
              <Link href="/activity">heatmap</Link>, the streak engine (current and longest streak), statistics,
              Mochi&apos;s evolution stage and every <Link href="/achievements">achievement</Link>.
            </li>
            <li>
              <strong>Private activity.</strong> If you enable &ldquo;Private contributions&rdquo; on your GitHub
              profile, they&apos;re included as anonymous counts — GitPet never sees private repository details.
            </li>
          </ul>
        </Lesson>

        <Lesson id="errors" number={10} title="Common API errors & rate limits">
          <div className={styles.errors}>
            {COMMON_ERRORS.map((e) => (
              <div key={e.title} className={styles.errorCard}>
                <h3>{e.title}</h3>
                <p>{e.body}</p>
              </div>
            ))}
          </div>
          <CodeBlock code={ERROR_EXAMPLE} language="json" title="What a rate-limit error looks like" />
        </Lesson>
      </div>
    </>
  );
}
