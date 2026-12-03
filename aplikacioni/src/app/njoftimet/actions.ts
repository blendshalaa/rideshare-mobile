"use server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { shenoSiLexuar } from "@/lib/njoftimet";

export type PergjigjaLeximit = { ok: boolean; mesazh: string };

export async function shenoLexuarVeprim(njoftimId: number): Promise<PergjigjaLeximit> {
  try {
    const session = await getServerSession(authOptions);
    const id = session?.user?.id;
    if (!id) return { ok: false, mesazh: "Hyr për të hapur njoftimin." };
    // Dështim prove para shkrimit (vetëm me NJOFTIM_GABIM_PROVE=1 në .env.local).
    if (process.env.NJOFTIM_GABIM_PROVE === "1") {
      await new Promise((r) => setTimeout(r, 800));
      throw new Error("Dështim prove");
    }
    const r = await shenoSiLexuar(Number(njoftimId), id);
    if (r === "lexuar") return { ok: true, mesazh: `Njoftimi N-${njoftimId} u shënua si i lexuar.` };
    if (r === "tashme") return { ok: true, mesazh: `Njoftimi N-${njoftimId} ishte lexuar tashmë.` };
    return { ok: false, mesazh: "Ky njoftim nuk është yti." };
  } catch {
    return { ok: false, mesazh: "Leximi nuk u ruajt. Njoftimi mbetet i palexuar." };
  }
}
