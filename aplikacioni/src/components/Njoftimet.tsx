"use client";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { shenoLexuarVeprim, type PergjigjaLeximit } from "@/app/njoftimet/actions";
import { useLeximiPeriodik } from "@/lib/useLeximiPeriodik";

export type Njoftim = {
  id: number;
  kerkesaId: number;
  udhetimId: string;
  lloji: "pranuar";
  shoferi: string;
  rruga: string;
  krijuar: string;
  lexuar: string | null;
};

type Pergjigja = { njoftimet: Njoftim[]; palexuar: number };

type Konteksti = {
  data: Pergjigja | null;
  rilidhje: boolean;
  jashte: boolean;
  shenoLexuar: (id: number) => Promise<PergjigjaLeximit>;
};

const NjoftimetKonteksti = createContext<Konteksti | null>(null);

export function useNjoftimet() {
  const k = useContext(NjoftimetKonteksti);
  if (!k) throw new Error("useNjoftimet duhet brenda <NjoftimetProvider>");
  return k;
}

export const tekstiNjoftimit = (n: Njoftim) => `${n.shoferi} e pranoi kërkesën`;

export default function NjoftimetProvider({ children }: { children: React.ReactNode }) {
  // ID-të e para në këtë sesion të hapur. `null` = ende pa leximin e parë të suksesshëm.
  const tePara = useRef<Set<number> | null>(null);
  const [toast, setToast] = useState<Njoftim | null>(null);

  const kurVjen = useCallback((d: Pergjigja) => {
    const ids = d.njoftimet.map((n) => n.id);
    if (tePara.current === null) {
      // Hapja fillestare ose pas Refresh: historia ngarkohet pa alarme.
      tePara.current = new Set(ids);
      return;
    }
    const pare = tePara.current;
    const reja = d.njoftimet.filter((n) => !pare.has(n.id) && !n.lexuar);
    ids.forEach((id) => pare.add(id));
    // Toast vetëm për ID të re; leximet e tjera të së njëjtës ID nuk e përsërisin.
    if (reja.length > 0) setToast(reja[0]);
  }, []);

  const { data, rilidhje, jashte, lexo } = useLeximiPeriodik<Pergjigja>("/api/njoftimet", 5000, kurVjen);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const shenoLexuar = useCallback(async (id: number) => {
    let r: PergjigjaLeximit;
    try {
      r = await shenoLexuarVeprim(id);
    } catch {
      r = { ok: false, mesazh: "Leximi nuk arriti te serveri. Njoftimi mbetet i palexuar." };
    }
    // Numri merret përsëri nga serveri; nuk ulet para konfirmimit.
    await lexo(true);
    return r;
  }, [lexo]);

  return (
    <NjoftimetKonteksti.Provider value={{ data, rilidhje, jashte, shenoLexuar }}>
      {!jashte && data && (
        <Link href="/njoftimet" className="zilja" data-testid="zilja" aria-label={`Njoftimet: ${data.palexuar} të palexuara`}>
          <span aria-hidden="true">🔔</span> Njoftimet
          <span className={data.palexuar > 0 ? "zilja-numri" : "zilja-numri zero"} data-testid="palexuar">
            {data.palexuar}
          </span>
          {rilidhje && <span className="zilja-rilidhje">· pa lidhje, pamja e fundit</span>}
        </Link>
      )}
      {toast && (
        <div className="toast" role="status" data-testid="toast" data-id={toast.id}>
          <span>
            🔔 <strong>{tekstiNjoftimit(toast)}</strong>
            <br />
            <small>Kërkesa K-{toast.kerkesaId} · udhëtimi {toast.udhetimId}</small>
          </span>
          <Link href={`/kerkesat/${toast.kerkesaId}?njoftimi=${toast.id}`} className="buton" onClick={() => setToast(null)}>
            Hap
          </Link>
          <button type="button" className="toast-mbyll" aria-label="Mbyll" onClick={() => setToast(null)}>×</button>
        </div>
      )}
      {children}
    </NjoftimetKonteksti.Provider>
  );
}
