# SPEC - AIOStreams Mili, imbunatatiri runda 1 (27.11.2026)

Context: Mi Box S 3rd gen (Android 14, 32-bit, 2 GB RAM, Wi-Fi, ecran 1920x1080, pagina asezata la 1280 CSS px).
Masurat pe aplicatia oficiala 0.18.0: dupa alegerea versiunii ~2 s pana cererea linkului ajunge la server;
titlu nou 3,0 s pana la imagine, reluare 6,0 s.

Regula generala: comportament identic in afara de cel descris; schimbari mici, cu comentariu `// mili:` la fiecare
loc modificat (ca rebase-ul pe upstream sa fie usor). Fara refactorizari in jur.

## S1 - ANULAT dupa masurare (27.11)
Masurat in fork (WebView depanabil + logcat, ceasul box-ului ~1 s in urma ProDesk-ului, corectat): alegere versiune ->
`player load` 0,34-0,48 s; restul e retea (index fisier 0,85-1,75 s), comutare 24 Hz ~0,4 s, buffer pana la sunet ~1,5 s.
Cele "~2 s" din masurarea de dimineata erau in mare parte decalajul de ceas. Nu se schimba nimic aici in runda 1.

## S2 - timeout de conectare 4 s (Kotlin)

`packages/android/exoplayer/src/main/kotlin/io/github/viren070/aiostreams/exoplayer/ExoEngine.kt:93-94`
- `http` si `link` (`DefaultHttpDataSource.Factory`) primesc `.setConnectTimeoutMs(CONNECT_TIMEOUT_MS)` cu
  `CONNECT_TIMEOUT_MS = 4_000` (constanta in companion / top-level privat, comentata).
- `link` pastreaza `setReadTimeoutMs(0)`; `http` pastreaza read timeout implicit.
- Nimic altceva. Reincercarile existente din `cache/Stream.kt` (RETRIES=5) raman cum sunt.
- Verificare: compileaza; un test unitar daca exista infrastructura JVM in modul (altfel doar build).

## S3 - dupa redare se reimprospateaza doar ce depinde de pozitie (web)

`packages/web/src/lib/jellyfin/watch-state.ts` + `packages/web/src/app/player/page.tsx:~462 si ~508`
- Functie noua `useRefreshAfterPlayback()` in watch-state.ts:
  - `invalidateQueries({ queryKey: key, predicate: q => POSITION_KINDS.has(String(q.queryKey[3])) })`
    -> refetch imediat pentru interogarile active din: `resume`, `next-up`, `item`, `episodes`, `seasons`,
    `history`, `own-history`, `upcoming`, `own-total`.
  - apoi `invalidateQueries({ queryKey: key, predicate: q => !POSITION_KINDS.has(...) && !NOT_WATCH_STATE.has(...),
    refetchType: 'none' })` -> restul sunt doar marcate vechi (se reincarca la urmatoarea montare/folosire),
    nu toate deodata la intoarcerea pe Home. `playback-info` si `segments` raman neatinse (ca in useRefreshWatchState).
- In player/page.tsx, apelurile `refresh.current()` dupa `reporter.stop()` folosesc noua functie in locul lui
  `useRefreshAll`. `useRefreshAll` ramane pentru celelalte locuri (marcare vazut/nevazut manual etc.).
- `useRefreshWatchState` (push-uri de la server in timpul redarii) NU se schimba in runda asta.
- Dovada (trace 27.11): la Back din player, Home a cerut TOT setul (AIOStreams/Users, UserViews, Users/Me, Resume,
  NextUp, Upcoming, 6x Items, Episodes) de TREI ori in ~1 s (38,0 / 38,1 / 39,05 s), plus 3 cereri anulate.
  Implementatorul identifica sursele celor trei runde (player/page.tsx refresh dupa stop, reporter.ts
  `useRefreshWatchState`, push `UserDataChanged` din features/remote/server-events.ts, eventual remontarea Home)
  si le reduce astfel incat dupa iesirea din player interogarile dependente de pozitie se cer O SINGURA data, iar
  restul doar se marcheaza vechi. Daca o sursa e push-ul de la server (alt dispozitiv poate schimba starea), ea poate
  ramane, dar fara sa dubleze o reimprospatare facuta in aceeasi secunda (de ex. debounce/coalescing ~1 s in
  watch-state.ts, comun pentru cele trei cai). Explica in raport ce a gasit si ce a ales.
- Teste: unitare pentru predicate (ce chei sunt reimprospatate imediat vs doar marcate), cu QueryClient real
  din @tanstack/react-query, daca proiectul are vitest/jest; verifica `pnpm -F @aiostreams/web` scripts.

## S4 - fundaluri mari limitate la 1280 px pe TV (web)

`packages/web/src/lib/artwork/urls.ts`, functia `image()`:
- Cand `currentHost().tv` si `type` este `'Backdrop'` sau `'Thumb'`, latimea ceruta (rezultatul lui
  `deviceWidth`) se limiteaza la `TV_BACKDROP_MAX = 1280`.
- Motiv: pe box pagina e 1280 CSS px, ecranul 1920, deci se cere 1920 px; serverul poate da de la TMDB cel mult
  w1280, peste asta trimite imaginea originala (mare, decodata intreaga pe un CPU slab).
- Nu se schimba nimic pentru Primary/Logo, pentru ne-TV, nici apelurile `{ maxWidth: 1920 }` din hero/item/cover.
- Teste: unitare pentru `image()`/`backdropUrl()` cu host TV mock: maxWidth din URL <= 1280; ne-TV neschimbat.

## Verificare finala (orchestrator)
- `mili-build/build.sh` trece; APK instalat pe Mi Box; aceeasi masurare ca la 27.11 (logcat + loguri dc-addon):
  timp de la ultimul click la cererea `play`, la decoder, la primul cadru; memorie.
