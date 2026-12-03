"use client";
import { useCallback, useEffect, useState } from "react";
import { useNjoftimet } from "./Njoftimet";

type Gjendja = { lloji: "duke" | "ok" | "gabim"; tekst: string };

export default function ShenimiLexuar({ njoftimId }: { njoftimId: number }) {
  const { shenoLexuar } = useNjoftimet();
  const [gjendja, setGjendja] = useState<Gjendja>({ lloji: "duke", tekst: "Po shënojmë njoftimin si të lexuar…" });

  const provo = useCallback(async () => {
    setGjendja({ lloji: "duke", tekst: "Po shënojmë njoftimin si të lexuar…" });
    const r = await shenoLexuar(njoftimId);
    // Sukses vetëm kur serveri e konfirmon; përndryshe njoftimi mbetet i palexuar.
    setGjendja({ lloji: r.ok ? "ok" : "gabim", tekst: r.mesazh });
  }, [njoftimId, shenoLexuar]);

  useEffect(() => {
    // Leximi i përsëritur (p.sh. dy montime në zhvillim) nuk ndryshon asgjë në server.
    const t = setTimeout(provo, 0);
    return () => clearTimeout(t);
  }, [provo]);

  return (
    <div data-testid="shenimi" data-gjendja={gjendja.lloji}>
      <p
        role={gjendja.lloji === "gabim" ? "alert" : "status"}
        className={gjendja.lloji === "ok" ? "njoftim njoftim-sukses" : gjendja.lloji === "gabim" ? "njoftim njoftim-gabim" : "i-zbehte"}
      >
        {gjendja.tekst}
      </p>
      {gjendja.lloji === "gabim" && (
        <button type="button" className="buton" onClick={provo}>
          Provo përsëri
        </button>
      )}
    </div>
  );
}
