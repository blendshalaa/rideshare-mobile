import Link from "next/link";
import GabimLidhjeje from "@/components/GabimLidhjeje";
import Ikona from "@/components/Ikona";
import ShenimiLexuar from "@/components/ShenimiLexuar";
import { profiliIm } from "@/lib/lejet";
import { lexoKerkesen, type DetajetKerkeses } from "@/lib/njoftimet";

export const dynamic = "force-dynamic";

const statusiTekst = { ne_pritje: "Në pritje", pranuar: "U pranua" } as const;

function Koka() {
  return (
    <header className="koka">
      <Link href="/njoftimet" className="mbrapa" aria-label="Kthehu te njoftimet">
        <Ikona emri="mbrapa" madhesia={22} />
      </Link>
      <h1>Detajet e kërkesës</h1>
    </header>
  );
}

export default async function Kerkesa({ params, searchParams }: PageProps<"/kerkesat/[id]">) {
  const { id } = await params;
  const { njoftimi } = await searchParams;
  const kerkesaId = /^\d+$/.test(id) ? Number(id) : null;
  const njoftimId = typeof njoftimi === "string" && /^\d+$/.test(njoftimi) ? Number(njoftimi) : null;

  let profili;
  let kerkesa: DetajetKerkeses | null = null;
  try {
    profili = await profiliIm();
    // Serveri kontrollon që kjo kërkesë i lejohet përdoruesit të sesionit.
    if (profili && kerkesaId !== null) kerkesa = await lexoKerkesen(kerkesaId, profili.id);
  } catch {
    return (
      <>
        <Koka />
        <main className="permbajtja">
          <GabimLidhjeje>
            <Link href="/njoftimet" className="buton buton-kufi">← Kthehu te njoftimet</Link>
          </GabimLidhjeje>
        </main>
      </>
    );
  }

  return (
    <>
      <Koka />
      <main className="permbajtja">
        {!profili ? (
          <section className="kutia">
            <p>Hyr për të hapur këtë kërkesë.</p>
            <Link href="/panel" className="buton">Hyr</Link>
          </section>
        ) : !kerkesa ? (
          <p role="alert" className="njoftim njoftim-gabim" data-testid="pa-leje">
            Kjo kërkesë nuk u gjet ose nuk të lejohet.
          </p>
        ) : (
          <section className="kutia" data-testid="detajet-kerkeses" data-kerkesa={kerkesa.id}>
            <span className="i-zbehte">KËRKESA K-{kerkesa.id} · UDHËTIMI {kerkesa.udhetimId}</span>
            <h2>Kërkesa e {kerkesa.udhetari}</h2>
            <p>
              {kerkesa.nisja} → {kerkesa.destinacioni} · {kerkesa.ora}
            </p>
            <p>
              Statusi: <strong data-testid="statusi-kerkeses">{statusiTekst[kerkesa.statusi]}</strong>
            </p>
            <p>
              Vende të lira: <strong>{kerkesa.vende}</strong>
            </p>
            <Link href={`/udhetimi/${kerkesa.udhetimId}`} className="buton buton-kufi">
              Hap udhëtimin {kerkesa.udhetimId}
            </Link>
          </section>
        )}

        {/* Leximi shënohet vetëm kur kërkesa u hap realisht për këtë përdorues. */}
        {kerkesa && njoftimId !== null && <ShenimiLexuar njoftimId={njoftimId} />}

        <Link href="/njoftimet" className="buton buton-kufi" data-testid="kthehu">
          ← Kthehu te njoftimet
        </Link>
      </main>
    </>
  );
}
