import { pranoNgaSesioni } from "@/lib/pranimi";

export const dynamic = "force-dynamic";

// Rruga e provës për pranimin: e njëjta logjikë si butoni, por me kod HTTP të dukshëm.
// Trupi i kërkesës injorohet: role, ownerId ose vende nga klienti nuk kanë efekt.
export async function POST(req: Request, ctx: RouteContext<"/api/kerkesat/[id]/prano">) {
  const koka = { "Cache-Control": "no-store" };
  // Vetëm nga i njëjti origjinë (mbrojtje shtesë kundër CSRF përveç SameSite=Lax të cookie-t).
  const origjina = req.headers.get("origin");
  if (origjina && origjina !== new URL(req.url).origin) {
    return Response.json({ ok: false, kodi: 403, mesazh: "Origjinë e palejuar." }, { status: 403, headers: koka });
  }
  const { id } = await ctx.params;
  const r = await pranoNgaSesioni(id);
  return Response.json(r, { status: r.kodi, headers: koka });
}
