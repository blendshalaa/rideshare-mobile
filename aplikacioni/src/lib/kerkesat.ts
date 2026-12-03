import "server-only";
import { getSql } from "./db";

export type Statusi = "ne_pritje" | "pranuar";

export type Gjendja = {
  udhetim: { id: string; nisja: string; destinacioni: string; ora: string; vende: number };
  roli: "shofer" | "udhetar" | "jashte";
  // Shoferi pronar sheh kërkesat e udhëtimit të vet; udhëtari vetëm të vetën.
  kerkesat: { id: number; emri: string; statusi: Statusi }[];
  kerkesaIme: { id: number; statusi: Statusi } | null;
  lexuar: string;
};

export async function lexoGjendjen(udhetimId: string, perdoruesi: string | null): Promise<Gjendja | null> {
  const sql = getSql();
  const [u] = await sql`SELECT id, nisja, destinacioni, ora, vende, shofer_id FROM udhetimet WHERE id = ${udhetimId}`;
  if (!u) return null;
  const udhetim = { id: u.id, nisja: u.nisja, destinacioni: u.destinacioni, ora: u.ora, vende: u.vende };
  const lexuar = new Date().toISOString();
  if (!perdoruesi) return { udhetim, roli: "jashte", kerkesat: [], kerkesaIme: null, lexuar };
  if (u.shofer_id === perdoruesi) {
    const rows = await sql`SELECT k.id, p.emri, k.statusi FROM kerkesat k
      JOIN profilet p ON p.github_id = k.udhetar_id
      WHERE k.udhetim_id = ${udhetimId} ORDER BY k.krijuar`;
    return { udhetim, roli: "shofer", kerkesat: rows as Gjendja["kerkesat"], kerkesaIme: null, lexuar };
  }
  const [k] = await sql`SELECT id, statusi FROM kerkesat WHERE udhetim_id = ${udhetimId} AND udhetar_id = ${perdoruesi}`;
  return { udhetim, roli: "udhetar", kerkesat: [], kerkesaIme: k ? { id: k.id, statusi: k.statusi } : null, lexuar };
}

export type RezultatiKerkeses = "derguar" | "ekziston" | "shoferi" | "plot" | "nuk-u-gjet";

export async function dergoKerkesen(udhetimId: string, udhetarId: string): Promise<RezultatiKerkeses> {
  const sql = getSql();
  const [u] = await sql`SELECT vende, shofer_id FROM udhetimet WHERE id = ${udhetimId}`;
  if (!u) return "nuk-u-gjet";
  if (u.shofer_id === udhetarId) return "shoferi";
  const [ekziston] = await sql`SELECT 1 FROM kerkesat WHERE udhetim_id = ${udhetimId} AND udhetar_id = ${udhetarId}`;
  if (ekziston) return "ekziston";
  if (u.vende <= 0) return "plot";
  // UNIQUE (udhetim_id, udhetar_id): klikimet e përsëritura nuk krijojnë kopje.
  await sql`INSERT INTO kerkesat (udhetim_id, udhetar_id) VALUES (${udhetimId}, ${udhetarId})
    ON CONFLICT (udhetim_id, udhetar_id) DO NOTHING`;
  return "derguar";
}

export type RezultatiPranimit = "pranuar" | "tashme" | "plot" | "ndaluar" | "nuk-u-gjet";

// Pranimi i mbrojtur (Java 12). Klienti dërgon vetëm ID-në e kërkesës; shoferi vjen nga
// sesioni dhe pronari nga udhëtimi në databazë. Një deklaratë e vetme = një transaksion:
//  1. `k` bllokon rreshtin e kërkesës (FOR UPDATE) vetëm nëse është 'ne_pritje' dhe
//     udhëtimi i përket shoferit. Një pranim paralel i së njëjtës kërkesë pret këtu,
//     pastaj e sheh 'pranuar' dhe nuk ndryshon asgjë.
//  2. `v` ul vendin vetëm nëse vende > 0. Dy pranime për vendin e fundit presin njëri-tjetrin
//     te rreshti i udhëtimit; i dyti e rilexon vende = 0 dhe nuk ndryshon asnjë rresht.
//  3. `a` e bën statusin 'pranuar' vetëm nëse `v` uli realisht një vend.
//  4. `n` krijon njoftimin (Java 11) vetëm për kërkesën e pranuar.
// Statusi dhe vendet ndryshojnë bashkë ose aspak. CHECK (vende >= 0) mbetet mbrojtje e fundit.
export async function pranoKerkesen(kerkesaId: number, shoferId: string): Promise<RezultatiPranimit> {
  const sql = getSql();
  const [r] = await sql`
    WITH k AS (
      SELECT k.id, k.udhetim_id, k.udhetar_id
      FROM kerkesat k JOIN udhetimet u ON u.id = k.udhetim_id
      WHERE k.id = ${kerkesaId} AND k.statusi = 'ne_pritje' AND u.shofer_id = ${shoferId}
      FOR UPDATE OF k
    ), v AS (
      UPDATE udhetimet SET vende = vende - 1
      WHERE id IN (SELECT udhetim_id FROM k) AND vende > 0
      RETURNING id
    ), a AS (
      UPDATE kerkesat SET statusi = 'pranuar', perditesuar = now()
      WHERE id IN (SELECT k.id FROM k JOIN v ON v.id = k.udhetim_id) AND statusi = 'ne_pritje'
      RETURNING id, udhetar_id
    ), n AS (
      INSERT INTO njoftimet (marresi_id, kerkesa_id, lloji)
      SELECT udhetar_id, id, 'pranuar' FROM a
      ON CONFLICT (kerkesa_id, lloji) DO NOTHING
      RETURNING id
    )
    SELECT (SELECT count(*) FROM a)::int AS pranuar, (SELECT count(*) FROM n)::int AS njoftime`;
  if (r.pranuar === 1) return "pranuar";
  // Asnjë rresht nuk ndryshoi: gjej arsyen pa e trajtuar si sukses.
  const [k] = await sql`SELECT k.statusi, u.shofer_id, u.vende FROM kerkesat k
    JOIN udhetimet u ON u.id = k.udhetim_id WHERE k.id = ${kerkesaId}`;
  if (!k) return "nuk-u-gjet";
  if (k.shofer_id !== shoferId) return "ndaluar";
  if (k.statusi === "pranuar") return "tashme";
  return "plot";
}
