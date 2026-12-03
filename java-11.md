# RideShare — Java 11: Njoftimet dhe angazhimi

Plotëso fushat e modelit me vëzhgimet e tua. Përdor vetëm të dhëna fiktive në raport.

## Çfarë shtova ndaj javës 10
Kur shoferi pronar pranon një kërkesë, serveri krijon tani një njoftim personal për udhëtarin e asaj kërkese në tabelën e re `njoftimet` (`id`, `marresi_id`, `kerkesa_id`, `lloji`, `created_at`, `read_at`). Njoftimi ruhet në të njëjtën deklaratë SQL me pranimin dhe uljen e vendit, pra në një transaksion të vetëm. Ripranimi nuk krijon kopje: kërkesa ndryshon vetëm nga `ne_pritje`, dhe `UNIQUE (kerkesa_id, lloji)` është mbrojtja e dytë. Udhëtari sheh numrin e të palexuarave te shiriti 🔔 në krye të çdo faqeje, një toast për çdo ID të re dhe historinë te `/njoftimet`. “Hap kërkesën” çon te `/kerkesat/[id]`, ku serveri kontrollon lejen dhe pastaj e shënon njoftimin si të lexuar.

Ripërdora leximin periodik të javës 10. E nxora nga `SinkronizimiUdhetimit` në hook-un `useLeximiPeriodik`, që e përdorin tani edhe gjendja e udhëtimit, edhe njoftimet: lexim çdo 5 s, rilexim menjëherë kur kthehet rrjeti dhe ruajtje e pamjes së fundit kur leximi dështon. Ripërdora gjithashtu `pranoKerkesen`, sesionin e NextAuth dhe tabelat `kerkesat`/`udhetimet`.

## Përgatitja
Rasti 1 dhe 2: udhëtimi fiktiv ID 2 (Ferizaj → AAB, 10:05) me 2 vende, kërkesa K-6. Rasti 3: udhëtimi fiktiv ID 4 (Ferizaj → AAB, 12:30) me 2 vende, kërkesa K-7. Para provës fshiva kërkesat e vjetra të udhëtimeve 2 dhe 4 dhe i ktheva vendet në 2. Shofer pronar ishte llogaria ime, udhëtare profili i provës “Arta (provë)”, vetëm në databazën e laboratorit. Dy sesionet ishin në dy kontekste të ndara shfletuesi, si një dritare normale dhe një private, secili me cookie-n e vet të sesionit. Provat u bënë me shfletues të automatizuar në 375 px, me sesione testimi të krijuara me sekretin lokal të NextAuth, mbi `next build` + `next start`. Asnjë fjalëkalim nuk u nda.

### Prova 1: Rasti 1 · Përgjigjja bëhet njoftim
- Hapat dhe përgjigjja e shoferit: udhëtarja hapi `/udhetimi/2` dhe klikoi “Kërko një vend” (K-6 në pritje; zilja e saj 0). Shoferi te `/udhetimi/2` klikoi “Prano kërkesën” dhe pa “Pranimi u ruajt”; zilja e shoferit mbeti 0.
- Çfarë prisja te udhëtari: pa Refresh, brenda një leximi (≤ 5 s), zilja bëhet 1, del një toast dhe në Neon ka 1 rekord me `read_at` bosh.
- ID-ja e njoftimit, numri i palexuar dhe çfarë pashë realisht: N-1. Udhëtarja pa “🔔 Njoftimet 1” pas 3,3 s pa Refresh, dhe toast-in “[emri i shoferit] e pranoi kërkesën · Kërkesa K-6 · udhëtimi 2 · Hap”. Neon: 1 rekord (`id 1`, marrësi = udhëtarja, `read_at = null`). Ridërgova të njëjtën deklaratë pranimi në server: `pranuar: 0, njoftime: 0`, ende 1 rekord dhe 1 vend. Pas dy leximeve të tjera (11 s) zilja mbeti 1 dhe toast-i ishte shfaqur vetëm një herë për ID 1.
- Cila kërkesë u hap dhe çfarë mbeti pas Refresh: pas Refresh zilja tregoi ende 1 dhe nuk doli asnjë toast, sepse historia ngarkohet pa alarme. Te `/njoftimet` karta “N-1 · I palexuar · Kërkesa K-6 · udhëtimi 2 · Ferizaj → AAB · 10:05” kishte butonin “Hap kërkesën K-6”. Në këtë rast nuk e hapa ende.

### Prova 2: Rasti 2 · Hapja dhe shënimi si i lexuar
- ID-ja e njoftimit dhe cila kërkesë u hap realisht: N-1 hapi `/kerkesat/6?njoftimi=1`, me “KËRKESA K-6 · UDHËTIMI 2 · Kërkesa e Arta (provë) · Ferizaj → AAB · 10:05 · Statusi: U pranua · Vende të lira: 1”.
- Numri i palexuar para/pas konfirmimit nga serveri: menjëherë pas hapjes ishte 1. Pas përgjigjes së serverit u shfaq “Njoftimi N-1 u shënua si i lexuar.” dhe numri u bë 0. Neon: `read_at` i plotësuar.
- Çfarë mbeti në histori pas kthimit te lista dhe Refresh: me “← Kthehu te njoftimet” karta N-1 mbeti në listë si “I lexuar”. Pas Refresh: “1 njoftime · 0 të palexuara”, zilja 0. Kërkesa mbeti `pranuar` dhe vendet 1: leximi nuk ndryshoi as kërkesën, as vendet. Kontroll shtesë: shoferi, si pronar, e hap dot K-6, por kur provoi të shënojë N-1 (njoftimin e udhëtares) mori “Ky njoftim nuk është yti.”
- Nëse provova dështimin e shënimit: çfarë ndodhi dhe si e riprovova: e nisa serverin me `NJOFTIM_GABIM_PROVE=1` dhe hapa N-2 (nga Rasti 3). U shfaq “Leximi nuk u ruajt. Njoftimi mbetet i palexuar.” me butonin “Provo përsëri”; zilja mbeti 1 dhe `read_at` mbeti bosh në Neon. Rinisa serverin pa këtë flamur dhe rihapa njoftimin: “Njoftimi N-2 u shënua si i lexuar.”, zilja 0, `read_at` i plotësuar.

### Prova 3: Rasti 3 · Rilidhja pa njoftime të dyfishta
- ID-ja e kërkesës tjetër, dritarja offline dhe hapat: K-7 te udhëtimi 4. Udhëtarja dërgoi kërkesën online. Pastaj vetëm konteksti i saj u vu offline (si DevTools → Network → Offline), jo rrjeti i kompjuterit. Shoferi online e pranoi; në Neon u krijua menjëherë N-2. U prita 11 s offline.
- Çfarë prisja pas rilidhjes dhe pas dy leximeve të tjera: gjatë offline pamja e fundit, me zilen 0 dhe shënimin e mungesës së lidhjes. Pas rilidhjes: 1 njoftim dhe një toast. Pas dy leximeve të tjera: ende 1, pa toast të dytë.
- Numri i rekordeve, ID-ja e njoftimit dhe alarmet që pashë realisht: gjatë offline zilja tregoi “🔔 Njoftimet 0 · pa lidhje, pamja e fundit”, pa toast. Pas rikthimit të rrjetit zilja u bë 1 pas 0,2 s, sepse ngjarja `online` shkakton lexim të menjëhershëm, dhe toast-i doli një herë për ID 2. Pas 11 s të tjera (dy lexime) zilja ishte 1, lista e toast-eve mbeti `["2"]` dhe në Neon kishte 1 rekord për K-7.

## Prova me një hyrje tjetër
Nuk e kam bërë ende me koleg; do ta demonstroj në klasë. E provova vetëm me një hyrje tjetër: shoferi pronar hap `/kerkesat/6?njoftimi=1`, pra kërkesën e udhëtimit të tij me ID-në e njoftimit të udhëtares. Parashikimi: kërkesa i shfaqet, sepse është pronar, por njoftimi nuk shënohet si i lexuar, sepse marrësi nuk është ai. Vëzhgimi: detajet u shfaqën dhe shënimi dha “Ky njoftim nuk është yti.”, ndërsa `read_at` nuk ndryshoi. Hyrje e dytë: udhëtarja hap `/kerkesat/99999`; mori “Kjo kërkesë nuk u gjet ose nuk të lejohet.” dhe nuk u tentua asnjë shënim. Skedari që e kontrollon: `aplikacioni/src/lib/njoftimet.ts` (`shenoSiLexuar` me `marresi_id`, `lexoKerkesen` me udhëtarin ose pronarin).

## Ku gjendet kodi dhe çfarë mbetet
- Skema: `aplikacioni/schema-java11.sql` (tabela `njoftimet`, `UNIQUE (kerkesa_id, lloji)`), e ekzekutuar në Neon.
- Krijimi: `aplikacioni/src/lib/kerkesat.ts`, `pranoKerkesen` (CTE `n` brenda së njëjtës deklaratë me pranimin dhe vendet).
- Rruga e leximit: `aplikacioni/src/app/api/njoftimet/route.ts` (`GET`, vetëm për përdoruesin e sesionit, `private, no-store`, 401 pa sesion; nuk krijon njoftime).
- Shënimi si i lexuar: `aplikacioni/src/app/njoftimet/actions.ts` → `shenoSiLexuar` te `aplikacioni/src/lib/njoftimet.ts`; në ndërfaqe `aplikacioni/src/components/ShenimiLexuar.tsx` (gabimi + “Provo përsëri”).
- Lista, zilja dhe toast-i: `aplikacioni/src/components/Njoftimet.tsx` (montuar te `layout.tsx`), `aplikacioni/src/components/ListaNjoftimeve.tsx`, `aplikacioni/src/app/njoftimet/page.tsx`; detajet te `aplikacioni/src/app/kerkesat/[id]/page.tsx`.
- Polling-u i përbashkët: `aplikacioni/src/lib/useLeximiPeriodik.ts`.

Kufizime reale:
- ID-të që kanë shfaqur toast mbahen vetëm në kujtesën e faqes. Nëse leximi i parë pas Refresh ndodh pasi ka mbërritur një njoftim i ri, ai trajtohet si histori: shfaqet në listë dhe në numër, por pa toast.
- Njoftimi krijohet vetëm për pranimin, sepse refuzimi nuk ekziston në projekt.
- Polling-u çdo 5 s vazhdon edhe për vizitorët pa hyrje, që marrin 401.
- Lista kthen të shumtën 50 njoftimet e fundit, pa faqosje.

## Zgjerime opsionale
Për bazën nuk kërkohet Web Push ose refuzim i kërkesës. Nëse i realizove, shëno çfarë provove; përndryshe ky seksion mund të mbetet kështu.

## Ndihma nga AI (Artificial Intelligence — inteligjencë artificiale)
AI (Claude) bëri pothuajse gjithë punën: shkroi skemën dhe e ekzekutoi në Neon, ndryshoi `pranoKerkesen`, shkroi rrugën e leximit, shënimin si i lexuar, ziljen, toast-in, listën dhe faqen e kërkesës, e nxori polling-un në një hook të përbashkët dhe shkroi këtë raport. AI ekzekutoi edhe provat me shfletues të automatizuar, me dy sesione testimi dhe profilin e udhëtares së provës, përfshirë dështimin e simuluar të shënimit. Unë zgjodha të punoj kështu për mungesë kohe. Provat nuk i kam përsëritur ende vetë dhe duhet ta përgatis shpjegimin për kolegun dhe për klasën.

## Pas dorëzimit të parë — përditëso më vonë
Ky seksion mund të mbetet kështu në dorëzimin e parë. Pas përgjigjes, shto linkun e Issue-t, commit-in e kontrolluar dhe çfarë duhet korrigjuar. GREEN teknik nuk provon funksionimin. Java 11 është për feedback dhe progres, pa pikë shtesë laboratori.
