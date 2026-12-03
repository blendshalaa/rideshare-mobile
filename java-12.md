# RideShare — Java 12 · Validimi dhe siguria mobile

## Çfarë ndërtova
Forcova pranimin ekzistues të javës 10. Nuk shtova një ruajtje të dytë: butoni dhe rruga e provës thërrasin të njëjtin funksion në server, `pranoNgaSesioni`. Ky funksion kontrollon me radhë:
1. **Hyrja:** ID e kërkesës duhet të jetë numër i plotë pozitiv brenda kufirit të `INTEGER`; përndryshe 400, para çdo leximi në databazë.
2. **Sesioni:** përdoruesi merret nga cookie-ja e NextAuth; pa sesion 401.
3. **Pronari:** merret nga `udhetimet.shofer_id` në databazë. Klienti dërgon vetëm ID-në; fushat si `roli`, `vende` ose `ownerId` në trupin e kërkesës injorohen.
4. **Shkrimi:** `pranoKerkesen` e ndryshon statusin dhe vendet në një deklaratë të vetme SQL, pra në një transaksion.

Deklarata ka katër pjesë:
- e bllokon rreshtin e kërkesës (`FOR UPDATE`) vetëm nëse është `ne_pritje` dhe udhëtimi i përket shoferit;
- e ul vendin vetëm `WHERE vende > 0`;
- e bën statusin `pranuar` vetëm nëse u ul realisht një vend;
- krijon njoftimin e javës 11 vetëm për kërkesën e pranuar.

Kur nuk ndryshon asnjë rresht, kjo nuk trajtohet si sukses. Serveri gjen arsyen dhe kthen 404, 403, 409 ose 200 “ishte pranuar tashmë”; gabimi i databazës kthen 500. Kjo zëvendëson trukun e javës 10 me pjesëtimin me 0. `CHECK (vende >= 0)` mbetet vetëm mbrojtja e fundit.

Fshehja e butonit nuk mjafton, sepse butoni është vetëm ndërfaqe. Kushdo me sesion mund ta thërrasë veprimin në server ose rrugën `POST /api/kerkesat/[id]/prano` drejtpërdrejt, me ID të çfarëdoshme dhe me fusha të shtuara. Edhe dy klikime nga dy pajisje mund të mbërrijnë në të njëjtin moment. Vetëm kontrolli në server dhe kushti atomik në databazë e ndalojnë këtë.

## Përgatitja
- Shofer pronar: llogaria ime, pronare e udhëtimeve fiktive 2 dhe 5.
- Udhëtaret: dy profile prove vetëm në databazën e laboratorit, “Arta (provë)” dhe “Lira (provë)”.
- Shofer tjetër, jo pronar: profili demo “Shoferi tjetër (demo)”.
- Rasti 1 dhe 2: udhëtimi 2 (Ferizaj → AAB, 10:05) me 2 vende fillestare dhe kërkesa K-8 e Artës në pritje. Për Rastin 2 u shtua K-9 e Lirës.
- Rasti 3: udhëtimi i ri 5 (Ferizaj → AAB, 14:00) me 1 vend dhe dy kërkesa në pritje, një nga Arta dhe një nga Lira. Para çdo raundi u krijuan kërkesa të reja: K-10/K-11, K-12/K-13 … K-20/K-21.

Çdo rol kishte sesionin e vet të ndarë (cookie të veçantë), të krijuar me sekretin lokal të NextAuth vetëm për provë. Testi i rivendos vetëm këto të dhëna fiktive. Asnjë kredencial, cookie ose token nuk printohet dhe nuk është në repository.

## Provat që bëra
Provat u ekzekutuan me `node tests/pranimi-java12.mjs` kundër `next build` + `next start` dhe Neon-it real. Butoni u kontrollua veçmas në shfletues të automatizuar, në 375 px.

### Rasti 1 · Pranimi i vlefshëm
- ID e udhëtimit dhe kërkesës, vendet para/pas: udhëtimi 2, K-8; vende para 2, pas 1.
- Veprimi, përgjigjja reale dhe gjendja e ruajtur: shoferi pronar dërgoi `POST /api/kerkesat/8/prano` dhe mori `200 · Pranimi u ruajt. Vendi u konfirmua.` Në Neon: `statusi = pranuar`, `vende = 1`, 1 njoftim.
- Çfarë pa udhëtari pas rileximit: Arta lexoi `/api/udhetimi/2/gjendja` me sesionin e saj dhe pa kërkesën `pranuar` dhe 1 vend.
- Përsëritja me të njëjtën ID dhe numri i vendeve: përsëritja dha `200 · Kërkesa ishte pranuar tashmë; vendet nuk ndryshuan.` Pastaj dërgova dy përsëritje paralele (`Promise.all`): 200 dhe 200, vendet mbetën 1 dhe kishte ende vetëm 1 njoftim për K-8.

### Rasti 2 · Serveri refuzon veprimin e palejuar
- Si e thirre veprimin nga sesioni i udhëtarit në projektin tënd: me sesionin e Lirës thirra drejtpërdrejt `POST /api/kerkesat/9/prano` për kërkesën e saj K-9, me trup të falsifikuar `{ roli: "shofer", vende: 99, ownerId: <ID e shoferit> }`. E provova edhe me sesionin e Artës dhe të shoferit tjetër, jo pronar. Butoni “Prano” nuk shfaqet për ta, por kjo nuk ishte prova: thirrja shkoi direkt te serveri.
- Kodi/mesazhi real, statusi dhe vendet e pandryshuara: të treja thirrjet dhanë `403 · Pranimi kërkon shoferin pronar të udhëtimit.` Një thirrje me `Origin` të huaj dha `403 · Origjinë e palejuar.` Krahasova të gjitha rreshtat e `udhetimet`, `kerkesat` (me `perditesuar`) dhe `njoftimet` para dhe pas 12 provave: identike. K-9 mbeti `ne_pritje` dhe vendet 1; Lira pas rileximit pa `ne_pritje` dhe 1 vend.
- Prova pa sesion dhe me ID të pavlefshme; çfarë ndryshove: pa cookie mora `401 · Hyr si shofer për të pranuar.` Si shofer pronar, ID-të `abc`, `-1`, `0`, `1.5`, `99999999999` dhe `9 OR 1=1` dhanë `400 · ID e kërkesës është e pavlefshme. Asgjë nuk ndryshoi.` ID-ja `999999`, që nuk ekziston, dha `404 · Kërkesa nuk u gjet.` Ndryshimi: më parë `Number("abc")` jepte `NaN`, që përfundonte si gabim i përgjithshëm i databazës; tani `validoIdKerkese` e refuzon para databazës. Më parë 403 dhe 404 ishin bashkë si “Nuk ke leje”; tani dallohen.

### Rasti 3 · Vendi i fundit, vetëm një fitues
- Udhëtim i ri me 1 vend dhe dy ID kërkesash në pritje: udhëtimi 5 me 1 vend. Raundi 1: K-10 (Arta) dhe K-11 (Lira), të dyja `ne_pritje`.
- Si nise dy thirrje pa pritur përfundimin e së parës dhe ku verifikove mbivendosjen: si shofer pronar, me `Promise.all([prano(K-10), prano(K-11)])`. Testi ruan kohën e nisjes dhe të mbarimit të secilës. Mbivendosja konfirmohet kur të dyja nisen para se të mbarojë njëra. Raundi 1: K-10 [7836–8048 ms], K-11 [7837–7904 ms], pra u nisën me 1 ms diferencë.
- Dy përgjigjet reale, kërkesat e pranuara dhe vendet e ruajtura: K-11 `200 · Pranimi u ruajt`, K-10 `409 · Nuk ka vende të lira. Kërkesa mbetet në pritje.` Në Neon vetëm K-11 ishte `pranuar` dhe `vende = 0`. Në çdo raund, përgjigjja 409 zgjati 50–150 ms më shumë: pranimi i dytë priste bllokimin e rreshtit të udhëtimit, pastaj rilexonte `vende = 0`.
- Çfarë panë të dy udhëtarët pas rileximit; prova me rend të kundërt: pas raundit 1, Arta pa `ne_pritje` dhe 0 vende, Lira `pranuar` dhe 0 vende. Raundi 2 me rend të kundërt (Lira, Arta; K-13, K-12) dha K-13 200, K-12 409, vetëm 1 e pranuar dhe 0 vende; Arta pa `ne_pritje`, Lira `pranuar`. E përsërita 6 raunde, duke ndërruar rendin. Fituesi ndryshoi (K-11, K-13, K-14, K-17, K-18, K-21), por në çdo raund kishte saktësisht 1 pranim, 1 refuzim 409 dhe 0 vende. Në fund K-20, me 0 vende, dha 409 dhe vendet mbetën 0. Në shfletues, butoni “Prano kërkesën” te udhëtimi 5 me 0 vende tregoi `409 · Nuk ka vende të lira. Kërkesa mbetet në pritje.`

## Ku gjendet puna
- Repository: https://github.com/blendshalaa/rideshare-mobile
- Kontrollet në server: `aplikacioni/src/lib/pranimi.ts`. `validoIdKerkese` kontrollon hyrjen; `pranoNgaSesioni` lexon sesionin me `getServerSession(authOptions)` dhe kthen kodin dhe mesazhin.
- Pronari dhe shkrimi atomik: `aplikacioni/src/lib/kerkesat.ts`, `pranoKerkesen`. Pronari kontrollohet me `u.shofer_id = <përdoruesi nga sesioni>` brenda të njëjtës deklaratë, pastaj vjen bllokimi i kërkesës, ulja e kushtëzuar e vendit, statusi dhe njoftimi.
- Butoni: `aplikacioni/src/app/udhetimi/[id]/actions.ts`, `pranoKerkesenVeprim`, që thërret `pranoNgaSesioni`.
- Rruga e provës: `aplikacioni/src/app/api/kerkesat/[id]/prano/route.ts` (`POST`, kontroll i `Origin`, e injoron trupin).
- Skema/migrimi: `aplikacioni/schema-java12.sql`. Tabelat nuk ndryshuan; skedari siguron `CHECK (vende >= 0)` dhe shton të dhënat fiktive (Lira, udhëtimi 5 me 1 vend).
- Testi: `aplikacioni/tests/pranimi-java12.mjs`.

Si lidhen statusi dhe vendet: në një deklaratë PostgreSQL, statusi bëhet `pranuar` vetëm për kërkesën që ka bllokuar veten dhe ka ulur realisht një vend. Nëse vendi nuk ulet, statusi nuk ndryshon; nëse deklarata dështon, nuk ruhet asnjëra. Dy pranime për vendin e fundit presin njëri-tjetrin te rreshti i udhëtimit, dhe i dyti sheh 0 vende. Aplikacioni nuk është publikuar në Vercel; provat u bënë lokalisht me Neon.

## Prova me kolegun
Nuk e kam bërë ende me koleg; do ta demonstroj në klasë. Si rend tjetër provova vetë rendin e kundërt dhe 6 raunde të alternuara, si edhe dy përsëritje paralele të së njëjtës ID (K-8). Parashikimi: dy përsëritjet paralele japin të dyja 200 (njëra “u ruajt” ose të dyja “ishte pranuar”), por vendet ulen vetëm një herë. Rezultati: 200, 200 dhe vendet mbetën 1. Funksioni që e shpjegon: `pranoKerkesen`. `FOR UPDATE OF k` dhe kushti `statusi = 'ne_pritje'` bëjnë që pranimi i dytë ta shohë kërkesën si të pranuar dhe të mos ulë vend.

## Kufizimi dhe përmirësimi
- Nuk e provova gabimin e databazës gjatë pranimit, p.sh. Neon jo i arritshëm. Kodi kthen 500 “Pranimi nuk u ruajt”, dhe një deklaratë e vetme nuk lë gjysmë ndryshimi, por këtë nuk e pashë në provë.
- Prova e garës u bë me dy thirrje paralele nga i njëjti kompjuter, jo nga dy telefona realë.
- Sesionet ishin sesione testimi të krijuara me sekretin lokal, jo hyrje reale me GitHub për dy udhëtarët.
- Refuzimi ose anulimi i kërkesës nga shoferi ende nuk ekziston.
- Rruga `POST /api/kerkesat/[id]/prano` mbështetet te `SameSite=Lax` dhe kontrolli i `Origin` kundër CSRF, pa token të veçantë.
- Të dhënat e provës mbetën në databazë: udhëtimet 2 dhe 5 kanë 0 vende pas provave. Testi i rivendos në fillim të çdo ekzekutimi.

## Ndihma nga AI (Artificial Intelligence – inteligjencë artificiale)
AI (Claude) bëri pothuajse gjithë punën:
- rishkroi `pranoKerkesen` me bllokim rreshti dhe ulje të kushtëzuar të vendit;
- shtoi `validoIdKerkese`, `pranoNgaSesioni` dhe rrugën e provës;
- shkroi skemën me të dhënat fiktive dhe testin;
- ekzekutoi provat kundër Neon-it dhe e kontrolloi butonin në shfletues të automatizuar;
- shkroi këtë raport.

Verifikimi është testi `tests/pranimi-java12.mjs`, që lexon gjendjen direkt nga databaza pas çdo thirrjeje; rezultatet e mësipërme janë nga ekzekutimi i tij. Unë zgjodha të punoj kështu për mungesë kohe. Testin nuk e kam ekzekutuar ende vetë dhe duhet ta përgatis shpjegimin e deklaratës SQL për kolegun dhe për klasën.

## Pas dorëzimit të parë
Ky seksion mund të mbetet kështu fillimisht. Më pas shto linkun e Issue-t, commit-in e kontrolluar dhe çfarë përmirësove. Përgjigjja 2/2 kontrollon strukturën e raportit dhe package.json; nuk teston automatikisht sigurinë, databazën apo garën mes shkrimeve dhe nuk është notë.
