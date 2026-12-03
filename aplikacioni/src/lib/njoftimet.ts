import "server-only";
import { getSql } from "./db";
import type { Statusi } from "./kerkesat";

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

// Vetëm njoftimet e marrësit nga sesioni. Kjo rrugë vetëm lexon: nuk krijon njoftime.
export async function lexoNjoftimet(marresiId: string): Promise<{ njoftimet: Njoftim[]; palexuar: number }> {
  const sql = getSql();
  const rows = await sql`
    SELECT n.id, n.kerkesa_id AS "kerkesaId", k.udhetim_id AS "udhetimId", n.lloji,
           COALESCE(p.emri, 'Shoferi') AS shoferi,
           u.nisja || ' → ' || u.destinacioni || ' · ' || u.ora AS rruga,
           n.created_at AS krijuar, n.read_at AS lexuar
    FROM njoftimet n
    JOIN kerkesat k ON k.id = n.kerkesa_id
    JOIN udhetimet u ON u.id = k.udhetim_id
    LEFT JOIN profilet p ON p.github_id = u.shofer_id
    WHERE n.marresi_id = ${marresiId}
    ORDER BY n.created_at DESC, n.id DESC
    LIMIT 50`;
  const njoftimet = rows as Njoftim[];
  return { njoftimet, palexuar: njoftimet.filter((n) => !n.lexuar).length };
}

export type RezultatiLeximit = "lexuar" | "tashme" | "ndaluar";

// ID-ja e njoftimit nuk mjafton: kushti marresi_id = përdoruesi i sesionit është autorizimi.
// Vetëm read_at ndryshon; kërkesa dhe vendet nuk preken.
export async function shenoSiLexuar(njoftimId: number, marresiId: string): Promise<RezultatiLeximit> {
  const sql = getSql();
  const [r] = await sql`UPDATE njoftimet SET read_at = now()
    WHERE id = ${njoftimId} AND marresi_id = ${marresiId} AND read_at IS NULL
    RETURNING id`;
  if (r) return "lexuar";
  const [ekziston] = await sql`SELECT 1 FROM njoftimet WHERE id = ${njoftimId} AND marresi_id = ${marresiId}`;
  return ekziston ? "tashme" : "ndaluar";
}

export type DetajetKerkeses = {
  id: number;
  udhetimId: string;
  nisja: string;
  destinacioni: string;
  ora: string;
  vende: number;
  statusi: Statusi;
  udhetari: string;
};

// Kërkesa lejohet vetëm për udhëtarin e saj ose për shoferin pronar të udhëtimit.
export async function lexoKerkesen(kerkesaId: number, perdoruesi: string): Promise<DetajetKerkeses | null> {
  const sql = getSql();
  const [k] = await sql`
    SELECT k.id, k.udhetim_id AS "udhetimId", u.nisja, u.destinacioni, u.ora, u.vende, k.statusi,
           COALESCE(p.emri, 'Udhëtari') AS udhetari
    FROM kerkesat k
    JOIN udhetimet u ON u.id = k.udhetim_id
    LEFT JOIN profilet p ON p.github_id = k.udhetar_id
    WHERE k.id = ${kerkesaId} AND (k.udhetar_id = ${perdoruesi} OR u.shofer_id = ${perdoruesi})`;
  return (k as DetajetKerkeses | undefined) ?? null;
}
