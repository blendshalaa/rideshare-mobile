import Link from "next/link";
import Ikona from "@/components/Ikona";
import ListaNjoftimeve from "@/components/ListaNjoftimeve";
import MenyjaPoshte from "@/components/MenyjaPoshte";

export const dynamic = "force-dynamic";

export default function Njoftimet() {
  return (
    <>
      <header className="koka">
        <Link href="/" className="mbrapa" aria-label="Kthehu te udhëtimet">
          <Ikona emri="mbrapa" madhesia={22} />
        </Link>
        <h1>Njoftimet</h1>
      </header>
      <main className="permbajtja me-menu">
        <ListaNjoftimeve />
      </main>
      <MenyjaPoshte aktiv="njoftimet" />
    </>
  );
}
