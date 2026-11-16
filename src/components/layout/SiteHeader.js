import Link from "next/link";
import Logo from "./Logo";
import styles from "./SiteChrome.module.css";

export default function SiteHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Logo />
        <nav aria-label="Primary" className={styles.nav}>
          <a href="#how-it-works">How it works</a>
          <a href="#evolution">Evolution</a>
          <Link href="/graphql-lab">GraphQL Lab</Link>
          <a href="#readme">README widget</a>
        </nav>
        <div className={styles.actions}>
          <a href="/demo" className="btn btn-ghost btn-sm">
            Demo
          </a>
          <a href="/api/auth/github" className="btn btn-primary btn-sm">
            Connect GitHub
          </a>
        </div>
      </div>
    </header>
  );
}
