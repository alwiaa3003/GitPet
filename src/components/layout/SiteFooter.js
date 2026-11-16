import Link from "next/link";
import Mochi from "@/components/pet/Mochi";
import { siteConfig } from "@/lib/site";
import styles from "./SiteChrome.module.css";

export default function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.grass} aria-hidden="true" />
      <div className={styles.footerInner}>
        <div className={styles.footerBrand}>
          <Mochi stageId="adult" animation="sleeping" size={72} label="Mochi napping" />
          <div>
            <p className="pixel-font">GitPet</p>
            <p>{siteConfig.tagline}</p>
          </div>
        </div>
        <nav aria-label="Footer" className={styles.footerNav}>
          <div>
            <p className={styles.footerHeading}>Explore</p>
            <a href="/demo">Live demo</a>
            <Link href="/graphql-lab">GraphQL Lab</Link>
            <Link href="/signin">Sign in</Link>
          </div>
          <div>
            <p className={styles.footerHeading}>About</p>
            <a href="#how-it-works">How it works</a>
            <a href="#evolution">Evolution stages</a>
            <a href="#readme">README widget</a>
          </div>
        </nav>
      </div>
      <p className={styles.legal}>
        GitPet is an independent project and is not affiliated with GitHub. Mochi is original pixel art.
      </p>
    </footer>
  );
}
