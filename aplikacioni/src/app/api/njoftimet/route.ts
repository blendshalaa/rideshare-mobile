import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { lexoNjoftimet } from "@/lib/njoftimet";

export const dynamic = "force-dynamic";

// Njoftimet janë personale: pa cache të përbashkët.
const koka = { "Cache-Control": "private, no-store" };

export async function GET() {
  const session = await getServerSession(authOptions);
  const id = session?.user?.id;
  if (!id) return Response.json({ error: "Hyr për të parë njoftimet." }, { status: 401, headers: koka });
  try {
    return Response.json(await lexoNjoftimet(id), { headers: koka });
  } catch {
    return Response.json({ error: "Njoftimet nuk mund të lexohen tani." }, { status: 503, headers: koka });
  }
}
