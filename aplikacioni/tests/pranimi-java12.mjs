// Prova e Javës 12: pranimi i sigurt kundër serverit dhe Neon-it real.
// Përdorimi (nga aplikacioni/, me `npm run build && npm start` në një terminal tjetër):
//   node tests/pranimi-java12.mjs
// Prek vetëm të dhënat fiktive: udhëtimet 2 dhe 5, udhëtaret e provës 1000000002 dhe 1000000003.
// Sesionet krijohen me NEXTAUTH_SECRET nga .env.local; asnjë sekret ose token nuk printohet.
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { encode } = require("next-auth/jwt");
const { neon } = require("@neondatabase/serverless");

const env = Object.fromEntries(
  fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n").filter((l) => l.includes("="))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; }),
);
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const sql = neon(env.DATABASE_URL);
const ARTA = "1000000002", LIRA = "1000000003", SHOFER_TJETER = "DEMO-SHOFER-2";
const [{ shofer_id: SHOFER }] = await sql`SELECT shofer_id FROM udhetimet WHERE id = '2'`;

let deshtime = 0;
const t0 = performance.now();
const ms = () => (performance.now() - t0).toFixed(0);
function kontrollo(kushti, pershkrimi) {
  console.log(`  ${kushti ? "✓" : "✗"} ${pershkrimi}`);
  if (!kushti) deshtime++;
}

async function cookie(sub, name) {
  const token = await encode({ token: { sub, name }, secret: env.NEXTAUTH_SECRET, maxAge: 600 });
  return `next-auth.session-token=${token}`;
}
const sesioni = { shofer: await cookie(SHOFER, "Shoferi"), arta: await cookie(ARTA, "Arta (provë)"),
  lira: await cookie(LIRA, "Lira (provë)"), tjetri: await cookie(SHOFER_TJETER, "Shoferi tjetër") };

async function prano(id, cookieHeader, { trupi, origin } = {}) {
  const headers = { "content-type": "application/json" };
  if (cookieHeader) headers.cookie = cookieHeader;
  if (origin) headers.origin = origin;
  const fillimi = performance.now();
  const r = await fetch(`${BASE}/api/kerkesat/${encodeURIComponent(id)}/prano`, {
    method: "POST", headers, body: JSON.stringify(trupi ?? {}),
  });
  const fundi = performance.now();
  return { status: r.status, body: await r.json(), fillimi, fundi };
}
async function gjendja(udhetimId, cookieHeader) {
  const r = await fetch(`${BASE}/api/udhetimi/${udhetimId}/gjendja`, { headers: { cookie: cookieHeader }, cache: "no-store" });
  return r.json();
}
const vende = async (u) => (await sql`SELECT vende FROM udhetimet WHERE id = ${u}`)[0].vende;
const fotoja = async () => JSON.stringify([
  await sql`SELECT id, vende FROM udhetimet ORDER BY id`,
  await sql`SELECT id, statusi, perditesuar FROM kerkesat ORDER BY id`,
  await sql`SELECT id FROM njoftimet ORDER BY id`,
]);

// Rivendos vetëm të dhënat fiktive të një udhëtimi: N vende dhe kërkesa në pritje.
async function rivendos(udhetimId, vendet, udhetaret) {
  await sql`DELETE FROM kerkesat WHERE udhetim_id = ${udhetimId}`;
  await sql`UPDATE udhetimet SET vende = ${vendet} WHERE id = ${udhetimId}`;
  const ids = [];
  for (const u of udhetaret) {
    const [k] = await sql`INSERT INTO kerkesat (udhetim_id, udhetar_id) VALUES (${udhetimId}, ${u}) RETURNING id`;
    ids.push(k.id);
  }
  return ids;
}

// ---------------- Rasti 1 ----------------
console.log("\n=== Rasti 1 · Pranimi i vlefshëm (udhëtimi 2)");
const [k1] = await rivendos("2", 2, [ARTA]);
console.log(`  K-${k1} në pritje · vende para: ${await vende("2")}`);
let r = await prano(k1, sesioni.shofer);
console.log(`  shoferi pronar → ${r.status} ${r.body.mesazh}`);
const [ruajtur] = await sql`SELECT statusi FROM kerkesat WHERE id = ${k1}`;
kontrollo(r.status === 200 && ruajtur.statusi === "pranuar" && (await vende("2")) === 1, `statusi '${ruajtur.statusi}', vende pas: ${await vende("2")}`);
let g = await gjendja("2", sesioni.arta);
kontrollo(g.kerkesaIme?.statusi === "pranuar" && g.udhetim.vende === 1, `Arta rilexon: kërkesa '${g.kerkesaIme?.statusi}', vende ${g.udhetim.vende}`);
r = await prano(k1, sesioni.shofer);
kontrollo(r.status === 200 && (await vende("2")) === 1, `përsëritja e K-${k1} → ${r.status} "${r.body.mesazh}" · vende ${await vende("2")}`);
const dyPerseritje = await Promise.all([prano(k1, sesioni.shofer), prano(k1, sesioni.shofer)]);
kontrollo((await vende("2")) === 1, `dy përsëritje paralele → ${dyPerseritje.map((x) => x.status).join(", ")} · vende ${await vende("2")}`);
const [{ n }] = await sql`SELECT count(*)::int AS n FROM njoftimet WHERE kerkesa_id = ${k1}`;
kontrollo(n === 1, `njoftime për K-${k1}: ${n}`);

// ---------------- Rasti 2 ----------------
console.log("\n=== Rasti 2 · Serveri refuzon veprimin e palejuar");
const [k2] = await sql`INSERT INTO kerkesat (udhetim_id, udhetar_id) VALUES ('2', ${LIRA}) RETURNING id`.then((x) => [x[0].id]);
console.log(`  K-${k2} (Lira) në pritje · vende ${await vende("2")}`);
const para = await fotoja();
const provat = [
  ["udhëtarja Lira (sesion udhëtari) me trup {roli:'shofer', vende:99, ownerId}", k2, sesioni.lira,
    { trupi: { roli: "shofer", vende: 99, ownerId: SHOFER } }, 403],
  ["udhëtarja Arta për kërkesën e Lirës", k2, sesioni.arta, {}, 403],
  ["shofer tjetër (jo pronar)", k2, sesioni.tjetri, {}, 403],
  ["pa sesion", k2, null, {}, 401],
  ["shoferi pronar, ID 'abc'", "abc", sesioni.shofer, {}, 400],
  ["shoferi pronar, ID '-1'", "-1", sesioni.shofer, {}, 400],
  ["shoferi pronar, ID '0'", "0", sesioni.shofer, {}, 400],
  ["shoferi pronar, ID '1.5'", "1.5", sesioni.shofer, {}, 400],
  ["shoferi pronar, ID '99999999999'", "99999999999", sesioni.shofer, {}, 400],
  [`shoferi pronar, ID '${k2} OR 1=1'`, `${k2} OR 1=1`, sesioni.shofer, {}, 400],
  ["shoferi pronar, ID që nuk ekziston (999999)", "999999", sesioni.shofer, {}, 404],
  ["shoferi pronar nga origjinë e huaj", k2, sesioni.shofer, { origin: "https://shembull.invalid" }, 403],
];
for (const [emri, id, c, opsionet, pritet] of provat) {
  r = await prano(id, c, opsionet);
  kontrollo(r.status === pritet, `${emri} → ${r.status} · ${r.body.mesazh}`);
}
kontrollo((await fotoja()) === para, `databaza e pandryshuar pas ${provat.length} provave (vende ${await vende("2")}, K-${k2} ne_pritje)`);
g = await gjendja("2", sesioni.lira);
kontrollo(g.kerkesaIme?.statusi === "ne_pritje" && g.udhetim.vende === 1, `Lira rilexon: '${g.kerkesaIme?.statusi}', vende ${g.udhetim.vende}`);

// ---------------- Rasti 3 ----------------
console.log("\n=== Rasti 3 · Vendi i fundit, vetëm një fitues (udhëtimi 5)");
for (const [raundi, rendi] of [[1, "Arta, Lira"], [2, "Lira, Arta"], [3, "Arta, Lira"], [4, "Lira, Arta"], [5, "Arta, Lira"], [6, "Lira, Arta"]]) {
  const [ka, kl] = await rivendos("5", 1, [ARTA, LIRA]);
  const radha = rendi.startsWith("Arta") ? [ka, kl] : [kl, ka];
  // Të dyja nisen pa pritur përfundimin e së parës.
  const pergjigjet = await Promise.all(radha.map((id) => prano(id, sesioni.shofer)));
  const mbivendosur = Math.max(...pergjigjet.map((p) => p.fillimi)) < Math.min(...pergjigjet.map((p) => p.fundi));
  const kerkesat = await sql`SELECT id, udhetar_id, statusi FROM kerkesat WHERE udhetim_id = '5' ORDER BY id`;
  const pranuara = kerkesat.filter((k) => k.statusi === "pranuar");
  const v = await vende("5");
  console.log(`  raundi ${raundi} (rendi: ${rendi}) K-${ka}=Arta, K-${kl}=Lira · ` +
    pergjigjet.map((p, i) => `K-${radha[i]} ${p.status} [${(p.fillimi - t0).toFixed(0)}–${(p.fundi - t0).toFixed(0)} ms]`).join(" · "));
  kontrollo(mbivendosur && pranuara.length === 1 && v === 0 &&
    pergjigjet.filter((p) => p.status === 200).length === 1 && pergjigjet.filter((p) => p.status === 409).length === 1,
  `mbivendosur: ${mbivendosur} · pranuara: ${pranuara.map((k) => "K-" + k.id).join(",")} · vende: ${v}`);
  if (raundi <= 2) {
    const [ga, gl] = [await gjendja("5", sesioni.arta), await gjendja("5", sesioni.lira)];
    console.log(`    Arta sheh '${ga.kerkesaIme.statusi}', vende ${ga.udhetim.vende} · Lira sheh '${gl.kerkesaIme.statusi}', vende ${gl.udhetim.vende}`);
  }
}
const humbesi = (await sql`SELECT id FROM kerkesat WHERE udhetim_id = '5' AND statusi = 'ne_pritje'`)[0].id;
r = await prano(humbesi, sesioni.shofer);
kontrollo(r.status === 409 && (await vende("5")) === 0, `me 0 vende, K-${humbesi} → ${r.status} · ${r.body.mesazh} · vende ${await vende("5")}`);

console.log(`\n${deshtime === 0 ? "TË GJITHA PROVAT KALUAN" : `${deshtime} PROVA DËSHTUAN`} (${ms()} ms)`);
process.exit(deshtime === 0 ? 0 : 1);
