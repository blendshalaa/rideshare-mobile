import Link from "next/link";
import Ikona from "./Ikona";

// "Njoftimet" hap historinë personale; "Profili" hap panelin.
type Aktiv = "udhetimet" | "njoftimet" | "profili";

export default function MenyjaPoshte({ aktiv = "udhetimet" }: { aktiv?: Aktiv }) {
  const klasa = (emri: Aktiv) => (aktiv === emri ? "menyja-elementi aktiv" : "menyja-elementi");
  return (
    <nav className="menyja-poshte" aria-label="Menyja kryesore">
      <Link href="/" className={klasa("udhetimet")}>
        <Ikona emri="shtepia" madhesia={22} />
        Udhëtimet
      </Link>
      <Link href="/njoftimet" className={klasa("njoftimet")}>
        <Ikona emri="ora" madhesia={22} />
        Njoftimet
      </Link>
      <Link href="/panel" className={klasa("profili")}>
        <Ikona emri="personi" madhesia={22} />
        Profili
      </Link>
    </nav>
  );
}
