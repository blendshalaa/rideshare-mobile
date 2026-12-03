"use client";
import { useCallback, useEffect, useRef, useState } from "react";

// Leximi periodik i Javës 10, i nxjerrë që ta ripërdorin gjendja e udhëtimit dhe njoftimet.
// Lexon menjëherë, pastaj çdo `intervali` ms dhe sapo kthehet rrjeti.
export function useLeximiPeriodik<T>(url: string, intervali = 5000, kurVjen?: (data: T) => void) {
  const [data, setData] = useState<T | null>(null);
  const [rilidhje, setRilidhje] = useState(false);
  const [jashte, setJashte] = useState(false);
  const kontrolli = useRef<AbortController | null>(null);
  const callback = useRef(kurVjen);
  useEffect(() => {
    callback.current = kurVjen;
  });

  // Një lexim në herë. Me `menjehere` anulohet leximi i vjetër, që përgjigjja
  // e tij të mos e mbishkruajë gjendjen e re pas një veprimi.
  const lexo = useCallback(async (menjehere = false) => {
    if (kontrolli.current) {
      if (!menjehere) return;
      kontrolli.current.abort();
    }
    const ac = new AbortController();
    kontrolli.current = ac;
    try {
      const r = await fetch(url, { cache: "no-store", signal: ac.signal });
      if (r.status === 401) {
        if (!ac.signal.aborted) {
          setJashte(true);
          setRilidhje(false);
        }
        return;
      }
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as T;
      if (ac.signal.aborted) return;
      setData(d);
      setJashte(false);
      // Paralajmërimi hiqet vetëm pas një përgjigjeje të suksesshme.
      setRilidhje(false);
      callback.current?.(d);
    } catch {
      // Mbaj vlerat e fundit dhe shëno që mund të jenë të vjetra.
      if (!ac.signal.aborted) setRilidhje(true);
    } finally {
      if (kontrolli.current === ac) kontrolli.current = null;
    }
  }, [url]);

  useEffect(() => {
    const fillimi = setTimeout(() => lexo(), 0);
    const timer = setInterval(() => lexo(), intervali);
    const kurKthehetRrjeti = () => lexo(true);
    window.addEventListener("online", kurKthehetRrjeti);
    return () => {
      clearTimeout(fillimi);
      clearInterval(timer);
      window.removeEventListener("online", kurKthehetRrjeti);
      kontrolli.current?.abort();
    };
  }, [lexo, intervali]);

  return { data, rilidhje, jashte, lexo };
}
