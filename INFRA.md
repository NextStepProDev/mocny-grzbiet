# Mocny Grzbiet — infrastruktura

> Wydzielone z `CLAUDE.md`. Serwer produkcyjny, JVM, kopie zapasowe, CI/CD, zmienne środowiskowe.
> Porty dev zostały w `CLAUDE.md` (sekcja „Local Dev Workflow").

## Infrastruktura

### Serwer produkcyjny
> Liczby i pomiary w tej sekcji (limity pamięci, soak, czasy startu) pochodzą z produkcji **Fire
> Academy** — małej maszyny, na której ten kod dotąd działał. Serwer Mocnego Grzbietu (od 09.12.2026) to
> Oracle Ampere A1 z 6 GB RAM — `mem_limit` i heap zostały jak w Fire; podniesienie to osobna decyzja.

- **Architektura: arm64 (Oracle Ampere A1).** Obrazy budują się wyłącznie jako `linux/arm64` na natywnym runnerze `ubuntu-24.04-arm` (darmowy dla publicznego repo). Na maszynie amd64 (np. Oracle E2.1.Micro) nie wystartują — wtedy w `ci-*.yml` zmienić `platforms` i `runs-on` z powrotem.
- **Swap 2 GB — krytyczny przy ograniczonej pamięci (bez tego OOM).** Uruchamia go `deploy.yml` przy każdym Deployu (`sudo -n bash setup-swap.sh`; brak sudo bez hasła = ostrzeżenie, deploy idzie dalej). Ręcznie: `sudo bash setup-swap.sh`. Skrypt w `mocny-grzbiet-hub/`, idempotentny: 2 GB `/swapfile`, swappiness 10, utrwalone w fstab + sysctl)
- **Zapora originu (od 07.12.2026): porty 80/443 odpowiadają tylko Cloudflare.** Bez niej każdy, kto zna adres serwera, omija reguły Cloudflare, a podany w żądaniu dowolny `CF-Connecting-IP` obchodził limit logowania (backend czyta ten nagłówek pierwszy). Dwie warstwy, jedna lista adresów — linie `set_real_ip_from` w `mocny-grzbiet-frontend/nginx.conf`:
  1. **nginx** wierzy `CF-Connecting-IP` tylko od adresów Cloudflare (`real_ip_header`) i każdy blok proxy **nadpisuje** `X-Forwarded-For` i `CF-Connecting-IP` sprawdzonym `$remote_addr`. Pilnuje `nginxForwardedHeaders.test.ts`.
  2. **Zapora** `mocny-grzbiet-hub/origin-firewall.sh`: własny łańcuch `MG-ORIGIN` wpięty w `DOCKER-USER`, dopasowanie `--ctstate DNAT` (Docker publikuje porty przez NAT, więc `INPUT`/ufw tego ruchu nie widzi; bez `DNAT` reguła łapałaby też wyjścia aplikacji — SMTP Gmaila, HaveIBeenPwned). Deploy wgrywa ją przy każdym wdrożeniu (`setup-origin-firewall.sh`: lista IPv4 wycięta z `nginx.conf` do `/etc/mg-origin-firewall/cloudflare-v4.txt`, usługa systemd `mg-origin-firewall` przywraca reguły po restarcie). Lista krótsza niż 10 zakresów = nic nie zmienia (strona zamknięta dla Cloudflare leży dla wszystkich); błąd to ostrzeżenie w logu deployu, nie czerwony deploy. Ruch z samego serwera (health check deployu) i SSH nie są objęte. Wyłączenie awaryjne: `sudo /usr/local/sbin/mg-origin-firewall.sh --remove`.
  3. Porty wystawione **tylko na IPv4** — `"0.0.0.0:80:80"` i `"0.0.0.0:443:443"` w `docker-compose.prod.yml`. Przy samym `"80:80"` Docker otwiera je też na IPv6 przez userland proxy, poza zaporą (i nginx widziałby adres proxy).

  Sprawdzone 07.12.2026 na Dockerze w Linuksie (docker-in-docker): obcy adres dostaje timeout, adres z listy 200, wyjście HTTPS z kontenera i ruch z hosta działają, ponowne uruchomienie nie dubluje reguł, zepsuta lista zostawia stare reguły.
  ⚠️ **Nowy zakres Cloudflare** (<https://www.cloudflare.com/ips>) dopisać do `nginx.conf` — brak zakresu = błąd 522 dla odwiedzających obsługiwanych z tej lokalizacji.
  **Oracle:** w liście bezpieczeństwa VCN (Security List) otworzyć ingress TCP 80 i 443 (najlepiej też tylko z zakresów Cloudflare) i 22. Obraz Ubuntu Oracle ma własne reguły iptables (`/etc/iptables/rules.v4`) — ruch do Dockera idzie przez `FORWARD`, a Docker wpina swoje łańcuchy na jego początku, więc ich nie trzeba ruszać.

  Sprawdzenie po wdrożeniu, z innej maszyny: `curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://<IP serwera>/` daje `000`, a strona przez domenę działa.
> ⚠️ **Obraz backendu ma domyślny profil `prod`, nie `docker`.** Wcześniej `Dockerfile` ustawiał `SPRING_PROFILES_ACTIVE=docker` — profil, którego **żaden `application-docker.yml` nigdy nie definiował**. Na produkcji ratował to compose (`${SPRING_PROFILES_ACTIVE:-prod}`), ale każde uruchomienie obrazu bez compose (debug na serwerze, nowe środowisko) startowało po cichu **bez ustawień produkcyjnych**: pula 8 zamiast 5, brak `max-connections` broniącego pamięci, gadatliwe logi i CORS na `http://localhost:*`. Nic nie ostrzegało. Domyślna wartość ma być tą samą odpowiedzią co compose, nie pułapką.

- **JVM tuning backendu (mem_limit 384m).** ENTRYPOINT w `mocny-grzbiet-backend/Dockerfile`: `-XX:MaxRAMPercentage=55.0` (~211 MB heap; + non-heap ~120 MB mieści się w 384 MB z zapasem — przy 75% było ~288 MB heap → ~408 MB > limit = ryzyko OOM-kill i wypychania bezczynnego heapu do swapu), `-XX:MaxMetaspaceSize=128m`, `-XX:+ExitOnOutOfMemoryError`, `-XX:TieredStopAtLevel=1` (C1-only JIT — skraca start na 2 vCPU; wdrożone 2026-06-20, start 103→64 s). Kontener chodzi jako **non-root** (`USER app`). **Bez wymuszonego `-XX:+UseG1GC`** — poniżej 2 GB RAM JVM ergonomicznie wybiera lekszy SerialGC (mniej pamięci natywnej niż G1 na ciasnym boxie). `$JAVA_OPTS` zachowany jako passthrough; w `docker-compose.prod.yml` `JAVA_OPTS=""` (po upgradzie RAM można tam wstawić `-XX:+UseG1GC`).
- **Soak zapisów 2026-10-25 (Fire): wycieku nie ma, ale proces pod obciążeniem nie mieści się w 384 MB.** 3 h na klonie produkcji Fire, ~4 operacje/s po ścieżkach zapisu (trening: dodanie/edycja/usunięcie, zdjęcie w wątku, ukończenie z RPE, waga, zapis na wydarzenie i anulowanie, plan trenera, odczyty — część z tych ścieżek tu wycięto), 119 071 żądań, p95 48 ms, zero ERROR. Sterta przypięta blisko produkcji (`-Xmx200m` wobec ~211 MB z 55% × 384m, SerialGC): podłoga po pełnym GC **51,6–58,2 MB bez trendu**, metaspace 110,5→110,7 MB, klasy płasko. Cały proces stał na **~440 MB RSS (anon)** przez ostatnie 1,5 h, czyli stabilnie — tylko że ponad `mem_limit`. Pozycja „non-heap ~120 MB” wyżej jest zaniżona: sam metaspace to ~111 MB, a do tego code cache, stosy wątków i bufory natywne dekodowania zdjęć. Test szedł z limitem 2 GB, więc to pomiar bez presji. Na produkcji nadmiar idzie do swapu (compose nie ustawia `memswap_limit`, więc Docker pozwala na 2× `mem_limit`), a nie kończy się zabiciem — przy realnym, dużo mniejszym ruchu. **Po migracji na większą maszynę dać backendowi ≥ 512m.**
  > ⚠️ **Do 06.12.2026 obraz był tylko amd64** i na Macu z Apple Silicon chodził pod Rosettą, która pod obciążeniem dokładała ~150 MB pamięci natywnej co 5 minut (bloki po 128 MB poza stertą) — kontener ginął z OOM (przy 384m po 32 min, przy 768m po 4,5 min), co wyglądało jak wyciek aplikacji, a nim nie było. Pomiary pamięci sprzed tej daty, robione na Macu przez `docker run` obrazu, są tym skażone. Teraz obraz jest arm64 (jak serwer i Mac), więc Rosetta odpada. Przy podniesionym limicie dopisać `-XX:+UseSerialGC`: przy 2 GB i ≥2 CPU JVM sam wybiera G1, inaczej niż produkcja.
- **Mail health poza liveness probe.** `management.health.mail.enabled=false` w `application.yml` (domyślnie, niezależnie od env). Wolny SMTP (~10 s) przekraczał 5 s timeout docker healthchecka `/actuator/health` → fałszywe „unhealthy" → zbędny restart. Maile nie są liveness-critical. (W compose env `MANAGEMENT_HEALTH_MAIL_ENABLED=false` zostaje jako redundantny, jawny override.)

### Kopie zapasowe

`mocny-grzbiet-hub/mocny-grzbiet-backup.sh` — `/etc/cron.d/mocny-grzbiet-backup` 03:00, zrzut całej bazy + wolumen uploadów,
wysyłka na `mg-crypt:` (**remote typu `crypt`**, więc rclone szyfruje przed wysłaniem — to jest
to, co obiecuje sekcja 7 polityki prywatności). Lokalnie 7 dni, na Dysku 40 (tyle obiecuje polityka).
Dysk (15 GB) to **konto Google kopii abcwspinania** (prywatne — Gmail i Zdjęcia biorą z tej samej puli),
ale `mg-crypt` ma własny folder (`mocny-grzbiet-kopie`) i własne hasła szyfrowania. Zgoda Google (połączenie `gdrive`) jest
**wspólna z abcwspinania** — skopiowana, bo logowanie rclone padało na limicie Google (RESTORE.md, 0.1).
Zmierzone 14.12.2026, przed dołączeniem: wolne 13,9 GB; najgorszy przypadek tutaj (archiwum zdjęć co noc) to ok. 1,5 GB.
**Instalacja:** `setup-backups.sh` (jak w abcwspinania) uruchamiany przez każdy Deploy — rclone, skrypt,
rotacja logu, wpis crona, katalogi. Ręcznie, raz na serwer: `rclone.conf` i `HEALTHCHECK_URL`
(RESTORE.md, sekcja 0).
Archiwum uploadów powstaje **tylko gdy pliki się zmieniły** (odcisk: ścieżka, rozmiar, data
modyfikacji), najrzadziej co 30 dni — każde jest pełne, a odtworzenie bierze najnowsze archiwum
nie późniejsze niż zrzut (szczegóły w RESTORE.md).
**Odtwarzanie: [`mocny-grzbiet-hub/RESTORE.md`](mocny-grzbiet-hub/RESTORE.md).** Skrypt jedzie na
serwer przez `deploy.yml`, tą samą drogą co `nginx.conf` — wcześniej istniał **wyłącznie** na
maszynie produkcyjnej, czyli był jedynym plikiem w systemie kopii bez własnej kopii.

> ⚠️ **`rclone copy`, NIGDY `sync`.** `sync` doprowadza cel do identyczności ze źródłem, **łącznie
z kasowaniem** — a skrypt przycina lokalnie do 7 dni, więc następnego dnia `sync` usuwał te same
pliki na Dysku. Efekt był podwójny: realne archiwum to było 7 dni (błąd zauważony po tygodniu =
nie ma z czego wracać), a cokolwiek zniszczyłoby `/backups` na serwerze propagowało się do chmury
w ciągu doby — czyli kopia off-site chroniła przed wszystkim oprócz katastrofy, dla której powstała.
Zdalną historię przycina osobna, dużo wolniejsza linijka (`rclone delete --min-age 40d`).

> ⚠️ **Zrzut dostaje właściwą nazwę dopiero po sprawdzeniu markera `PostgreSQL database dump
complete`.** Powłoka tworzy plik, zanim `pg_dump` cokolwiek odda, więc przerwany zrzut zostawia coś,
co wygląda dokładnie jak kopia. **Sam test gzipa tego nie łapie** — obcięty zrzut zwykle jest
poprawnym plikiem gzip (sprawdzone: `gunzip -t` przechodzi), po prostu SQL w środku urywa się w
połowie. Praca idzie do `.part`, marker jest jedynym tanim dowodem, że baza doszła do końca. Archiwum
plików analogicznie: `tar tzf` czyta je z powrotem, zanim dostanie prawdziwą nazwę.

> ⚠️ **Cisza jest awarią, więc pilnujemy ciszy.** `set -e` kończy skrypt bez słowa, a poczta crona
do roota na maszynie w chmurze nie dociera nigdzie — kopie potrafią przestać powstawać w marcu i
zostać zauważone w sierpniu. Skrypt pinguje zewnętrzny monitor po **udanym** przebiegu i na `/fail`
przy błędzie; brak sygnału zapala alarm po ich stronie. To wykrywa też przypadki, których żaden mail
o błędzie nie zgłosi: wyłączonego crona, wyłączoną maszynę, skasowany skrypt. URL to sekret —
`/etc/mocny-grzbiet-backup.env` na serwerze (chmod 600), **nigdy w repo**; brak pliku = ping po cichu
pomijany, więc skrypt działa i bez niego.

### CI/CD (GitHub Actions)

> ⚠️ **Obrazy PAKUJĄ artefakt, który przeszedł testy — nie budują własnego.** Wcześniej oba
> `Dockerfile`'e kompilowały aplikację od nowa (`RUN ./gradlew bootJar -x test`, `COPY . .` +
> `npm run build`), mimo że sąsiedni job w tym samym przebiegu dopiero co to zrobił. To nie była
> kwestia czasu, tylko tego, że **testowana i wdrażana była inna kompilacja**, na innej maszynie
> (front dodatkowo na innym Node: suite na 24, obraz na `FROM node:26-alpine`), a tej drugiej nic
> nigdy nie uruchomiło. Teraz `app.jar` i `dist/` powstają w jobie testowym i jadą do joba `docker`
> jako artefakt workflow (`upload-artifact` / `download-artifact`, `if-no-files-found: error`),
> a `Dockerfile`'e mają wyłącznie warstwę runtime. **Dockerfile, który kompiluje, to regres.**
>
> **Ręczny build obrazu na laptopie wymaga wcześniejszego zbudowania artefaktu** (compose dev nie
> buduje obrazów, więc jedyną zautomatyzowaną ścieżką jest CI):
> ```bash
> cd mocny-grzbiet-backend && ./gradlew clean bootJar && cp build/libs/*.jar app.jar && docker build -t mocny-grzbiet-backend .
> cd mocny-grzbiet-frontend && nvm use && npm ci && npm run build && docker build -t mocny-grzbiet-frontend .
> ```
> `clean` nie jest ozdobnikiem: `build/libs` trzyma po jarze na każdą kiedykolwiek zbudowaną wersję,
> a `assemble` dokłada `-plain.jar` **bez `Main-Class`**, który sortuje się *przed* właściwym — czyli
> `cp build/libs/*.jar` bez `clean` potrafi wybrać jar budujący poprawny obraz, który umiera na
> starcie. W CI pilnuje tego asercja `-eq 1`.
> Przed zbudowaniem obrazu job `docker` sprawdza jeszcze dwie rzeczy, bo to ostatni moment, w którym
> są tanie: że artefakt w ogóle dojechał w oczekiwanym układzie (`app.jar` / `dist/index.html`, nie
> `dist/dist`) i że **jar deklaruje w środku tę wersję, którą właśnie tagujemy** — ta druga asercja
> łapie od drugiej strony dokładnie tę usterkę, którą naprawia `inputs.property` w `build.gradle`.
> Oba `.dockerignore` są **deny-by-default** (`*` + wyjątek na to, co obraz kopiuje) — lista wykluczeń
> wymaga dopisywania każdego nowego katalogu, lista jednego wpuszczonego nie ma jak się zestarzeć.

> ⚠️ **Wersja frontu: `mocny-grzbiet-frontend/.nvmrc` jest jedynym źródłem prawdy** (dziś `26`),
> czytany przez `setup-node` (`node-version-file`). Po przeniesieniu builda do CI obraz nie zawiera
> już Node'a, więc nie ma drugiego miejsca, które mogłoby się rozjechać. Zmiana wersji = zmierzyć
> suite, nie założyć: przy vitest 5 / jsdom 30 node 26 przechodzi cały zestaw (w bliźniaczym repo na
> vitest 4 ta sama wersja wywalała 32 testy przez globalny `localStorage`).

- `ci-backend.yml` / `ci-frontend.yml`: testy przy push/PR na main + **skan CVE obrazu (Trivy, `ignore-unfixed`)**. Uwaga na dwa progi, bo to nie jest jeden krok: **raport SARIF bierze HIGH i CRITICAL i nigdy nie wywala builda** (`exit-code: 0`, ląduje w zakładce Security) — wyłącznie z `limit-severities-for-sarif: true`: bez tej flagi `trivy-action` przy SARIF ignoruje `severity` i raportuje każdy poziom (do 13.12.2026 tak było, w Security wisiały LOW i MEDIUM Postgresa), a **bramka bierze wyłącznie CRITICAL i wywala** (`exit-code: 1`). Czyli HIGH jest widoczne, ale nie blokuje — świadomie, żeby build nie czerwienił się od podatności, na które nie ma jeszcze łatki w obrazie bazowym. Tylko na merge'u do `main`, nie blokuje `deploy.yml`; znalezisko = czerwony build proszący o bump obrazu bazowego. Nie wracać do `exit-code: 0` w bramce (skan, który nic nie blokuje, to skan, którego nikt nie czyta) — jeśli szumi, zawężać `severity`. Ten sam kształt raport+bramka powtarza się w cotygodniowych skanach obrazu i obrazu Postgresa
- Nazwa obrazu ma **jedno** źródło: krok `Read version and image owner` wypluwa `owner`
  (`github.repository_owner` zmałolitrowany — GHCR wymaga małych liter, a organizacja nazywa się
  `NextStepProDev`), z którego korzystają i `metadata-action`, i wszystkie `image-ref` Trivy'ego.
  Wcześniej stał tam wpisany na sztywno literał w 8 miejscach — dwie pisownie jednej nazwy, zgodne
  wyłącznie przez przypadek, do pierwszej zmiany nazwy organizacji albo forka
- Oba workflow mają **własny plik na liście `paths`** — bez tego PR ruszający wyłącznie CI nie
  odpalał CI i wjeżdżał na main nieprzetestowany, a dziś przez te pliki przechodzi artefakt wdrożeniowy
- ⚠️ Każdy `upload-sarif` ma `always() && hashFiles('…') != ''`, nie samo `always()`. Gołe `always()`
  obejmuje też przypadek, w którym skan **w ogóle nie ruszył**, bo padł wcześniejszy krok joba —
  wtedy upload kończy się „Path does not exist" i **ten** błąd trafia do adnotacji przebiegu,
  przykrywając prawdziwą przyczynę. Zdarzyło się w bliźniaczym projekcie: build obrazu padł na
  zerwanym połączeniu z `auth.docker.io`, a jedyny widoczny komunikat mówił o brakującym SARIF-ie.
  Strażnik nazywa **plik tego joba** (skan Postgresa ma własny). `upload-artifact` tej wady nie ma —
  przy braku plików domyślnie tylko ostrzega
- `deploy.yml`: ręczny trigger → SSH → `docker compose pull && up -d` → health backendu → smoke test i test SEO pod `vars.SITE_URL`, odpalane **na serwerze** (`curl --resolve` na 127.0.0.1) — Bot Fight Mode w Cloudflare odpowiada 403 na `curl` z runnera GitHuba, więc test z zewnątrz robiłby czerwony Deploy zdrowej wersji
- **Zmiana `nginx.conf` nie zawsze wchodzi przez `nginx -s reload`** (23.12.2026): niektórych zmian (np. innego klucza strefy `limit_req`) nginx nie przyjmuje w locie i po cichu zostaje przy starych zasadach. Deploy szuka więc nowego procesu roboczego, a gdy go nie ma, restartuje kontener z nginx.
- **Obce nazwy hosta zamyka nginx na 443** (22.12.2026, jak w enjoytheride, abcwspinania i anovastudio): blok `default_server` w `mocny-grzbiet-frontend/nginx.conf` odpowiada 444 każdemu, kto pyta o inną nazwę niż nasza (skaner na gołym IP, cudza domena wskazana na nas) — wcześniej blok strony miał `_` i serwował całą stronę każdemu. **Port 80 celowo zostaje z `_`**: healthcheck frontendu w `docker-compose.prod.yml` pyta `http://127.0.0.1/`, a tam i tak jest tylko przekierowanie na naszą domenę. **Zakresy Cloudflare porównuje co poniedziałek** `.github/workflows/cloudflare-ips.yml`: czerwony przebieg = `set_real_ip_from` w `nginx.conf` rozjechał się z listą Cloudflare — poprawić, podbić `VERSION`, Deploy.
  (poprawki przeniesione z Fire Academy, PR #156, 31.10.2026 — przed pierwszym wdrożeniem):
  - **Przed** `pull` kasuje stare obrazy aplikacji. Fire uzbierało ich 22 GB, bo każdy deploy zostawiał swój obraz na dysku. Przed, a nie po: pull przerwany pełnym dyskiem kończy deploy na czerwono, zanim jakiekolwiek późniejsze sprzątanie ruszy (tak padło anovastudio przy 99%).
  - Zostaje to, czego używa kontener, plus **dwa najnowsze obrazy na repozytorium** (bieżący i poprzedni, do szybkiego powrotu). Z nowym pullem to najwyżej trzy na dysku.
  - Liczone po ID, nie po tagu, bo `main` i `0.2.0` mogą być tym samym obrazem.
  - **Sortowane jawnie po dacie utworzenia**: magazyn containerd nie obiecuje kolejności.
  - Wiersze `<none>` wypadają **przed** liczeniem, inaczej obraz bez tagu zająłby miejsce wersji do powrotu.
  - Sprzątanie dotyczy tylko `mocny-grzbiet-backend` i `mocny-grzbiet-frontend`; `postgres` i `alpine` (backup) są poza zasięgiem. Sprzątanie nigdy nie wywala deployu.
  - Odwrotnie `pull` i `up -d`: mają `|| exit 1`. Skrypt SSH nie ma `set -e` (`appleboy/ssh-action` v1.2.5 nie ma `script_stop`), więc krok zwraca wynik **ostatniej** komendy. Nieudany pull zostawiłby stare kontenery, a deploy świeciłby na zielono.
  - Z tego samego powodu „Verify deployment health” najpierw sprawdza, że oba kontenery chodzą na **wdrażanym tagu**. Stary backend też jest `healthy`.
- **Dependabot — gdy aktualizacja nie może przejść** (ustalone 08.11.2026, po cofnięciu obejść z PR #39):
  - **Major zablokowany przez cudzy peer** (np. TypeScript 7 przy `typescript-eslint` z peerem `<6.1.0`): PR
    zamykamy zwykłym „Close”, **bez** `ignore` w `dependabot.yml` i bez komentarza `@dependabot ignore`. Zamknięcie
    pomija tylko tę jedną wersję, więc następne wydanie przyjdzie nowym PR-em — czerwonym, dopóki blokada trwa,
    zielonym, gdy zniknie. Ten PR jest przypomnieniem; `ignore` w konfiguracji milczy na zawsze.
  - **Alert w zależności tylko deweloperskiej, którego nie da się podbić** (np. `minimatch` pod ESLintem, GHSA-g3hv-75wg-m249,
    medium): alert odrzucamy („Risk is tolerable”) z uzasadnieniem, a **nie** wymuszamy wersji przez `overrides`.
    `overrides` ponad zakres zadeklarowany przez paczkę to połączenie, którego jej autorzy nie testowali, i wyjątek,
    który ktoś musi pamiętać zdjąć. Poprawka przyjdzie sama zwykłym PR-em, gdy paczka-rodzic ją przyjmie.
    Nie dotyczy `high`/`critical` ani niczego, co trafia na produkcję — to naprawiamy od razu.

### Zmienne środowiskowe (`.env`)
`POSTGRES_DB/USER/PASSWORD`, `MAIL_HOST/PORT/USERNAME/PASSWORD`, `JWT_SECRET`, `GHCR_OWNER`, `VERSION`, `ADMIN_EMAIL`, `CORS_ORIGINS`, `APP_BASE_URL`, `SITE_URL`
GitHub: sekrety `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, `DEPLOY_PATH`, `DEPLOY_HOST_FINGERPRINT` (Deploy; odcisk klucza serwera z `ssh-keygen -lf /etc/ssh/ssh_host_ecdsa_key.pub` na maszynie — bez niego akcja ufa każdemu, kto odpowie pod adresem. **ECDSA, nie ed25519**: klient SSH akcji (Go) prosi najpierw o klucz ECDSA i to jego odcisk porównuje; odcisk ed25519 wywalił pierwszy deploy z `host key fingerprint mismatch`, 09.12.2026) i `JWT_SECRET` (testy w CI); zmienna repozytorium `SITE_URL` (smoke test po wdrożeniu).
Opcjonalne: `ADMIN_HIDDEN_EMAILS` (CSV — konta techniczne/deweloperskie z adminem do testów, **ukryte na liście użytkowników** w panelu, filtr w SQL `AdminEmailConfig.isHiddenEmail`); profil `oauth2`: `OAUTH2_GOOGLE_CLIENT_ID/SECRET`

---
