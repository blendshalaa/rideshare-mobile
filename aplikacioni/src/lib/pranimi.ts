import "server-only";
import { getServerSession } from "next-auth";
import { authOptions } from "./auth";
import { pranoKerkesen } from "./kerkesat";

export type PergjigjaPranimit = { ok: boolean; kodi: number; mesazh: string };

// kerkesat.id është SERIAL (INTEGER): vetëm numër i plotë pozitiv brenda kufirit të PostgreSQL.
export function validoIdKerkese(hyrja: unknown): number | null {
  const tekst = typeof hyrja === "number" ? String(hyrja) : hyrja;
  if (typeof tekst !== "string" || !/^[1-9][0-9]{0,9}$/.test(tekst)) return null;
  const id = Number(tekst);
  return id <= 2147483647 ? id : null;
}

const pergjigjet: Record<Awaited<ReturnType<typeof pranoKerkesen>>, PergjigjaPranimit> = {
  pranuar: { ok: true, kodi: 200, mesazh: "Pranimi u ruajt. Vendi u konfirmua." },
  tashme: { ok: true, kodi: 200, mesazh: "Kërkesa ishte pranuar tashmë; vendet nuk ndryshuan." },
  plot: { ok: false, kodi: 409, mesazh: "Nuk ka vende të lira. Kërkesa mbetet në pritje." },
  ndaluar: { ok: false, kodi: 403, mesazh: "Pranimi kërkon shoferin pronar të udhëtimit." },
  "nuk-u-gjet": { ok: false, kodi: 404, mesazh: "Kërkesa nuk u gjet. Rifresko listën." },
};

// I vetmi vend ku pranohet një kërkesë: e përdorin butoni (server action) dhe rruga e provës.
// Rendi: hyrja → sesioni → pronari + shkrimi atomik. Asgjë nga klienti përveç ID-së.
export async function pranoNgaSesioni(hyrja: unknown): Promise<PergjigjaPranimit> {
  const kerkesaId = validoIdKerkese(hyrja);
  if (kerkesaId === null) {
    return { ok: false, kodi: 400, mesazh: "ID e kërkesës është e pavlefshme. Asgjë nuk ndryshoi." };
  }
  try {
    const session = await getServerSession(authOptions);
    const perdoruesi = session?.user?.id;
    if (!perdoruesi) return { ok: false, kodi: 401, mesazh: "Hyr si shofer për të pranuar." };
    return pergjigjet[await pranoKerkesen(kerkesaId, perdoruesi)];
  } catch {
    // Gabimi i databazës nuk është sukses; deklarata e vetme nuk lë gjysmë ndryshimi.
    return { ok: false, kodi: 500, mesazh: "Pranimi nuk u ruajt. Provo përsëri." };
  }
}
