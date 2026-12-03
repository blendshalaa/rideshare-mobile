"use client";
import Link from "next/link";
import { tekstiNjoftimit, useNjoftimet } from "./Njoftimet";

export default function ListaNjoftimeve() {
  const { data, rilidhje, jashte } = useNjoftimet();

  if (jashte) {
    return (
      <section className="kutia">
        <p>Hyr për të parë njoftimet e tua.</p>
        <Link href="/panel" className="buton">Hyr</Link>
      </section>
    );
  }
  if (!data) {
    return <p className="i-zbehte">{rilidhje ? "Po rilidhemi…" : "Po lexojmë njoftimet nga serveri…"}</p>;
  }

  return (
    <>
      {rilidhje && (
        <p role="alert" className="njoftim njoftim-paralajmerim">
          Pa lidhje · pamja e fundit. Rilexojmë sapo të kthehet rrjeti.
        </p>
      )}
      <p className="i-zbehte" data-testid="lista-palexuar">
        {data.njoftimet.length} njoftime · {data.palexuar} të palexuara
      </p>
      {data.njoftimet.length === 0 ? (
        <section className="kutia bosh">
          <p>🔔 Ende pa njoftime</p>
        </section>
      ) : (
        data.njoftimet.map((n) => (
          <section
            key={n.id}
            className={n.lexuar ? "kutia njoftim-karta" : "kutia njoftim-karta i-palexuar"}
            data-testid="njoftimi"
            data-id={n.id}
            data-lexuar={n.lexuar ? "po" : "jo"}
          >
            <span className={n.lexuar ? "etiketa etiketa-gri" : "etiketa"}>
              N-{n.id} · {n.lexuar ? "I lexuar" : "I palexuar"}
            </span>
            <strong>{tekstiNjoftimit(n)}</strong>
            <span className="i-zbehte">
              Kërkesa K-{n.kerkesaId} · udhëtimi {n.udhetimId} · {n.rruga}
            </span>
            <small className="i-zbehte">{new Date(n.krijuar).toLocaleString("sq-AL")}</small>
            <Link href={`/kerkesat/${n.kerkesaId}?njoftimi=${n.id}`} className={n.lexuar ? "buton buton-kufi" : "buton"}>
              Hap kërkesën K-{n.kerkesaId}
            </Link>
          </section>
        ))
      )}
    </>
  );
}
