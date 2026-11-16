import Link from "next/link";
import Mochi from "@/components/pet/Mochi";
import styles from "./Logo.module.css";

export default function Logo({ href = "/" }) {
  return (
    <Link href={href} className={styles.logo} aria-label="GitPet home">
      <span className={styles.mark} aria-hidden="true">
        <Mochi stageId="baby" expression="happy" animation="static" size={34} label="" />
      </span>
      <span className={styles.word}>GitPet</span>
    </Link>
  );
}
