# Mocny Grzbiet (mocny-grzbiet)

Strona i aplikacja trenera personalnego **Kacpra Dąbrowskiego**, marka **„Mocny Grzbiet”** (od 07.11.2026,
odpowiedzi klienta; wcześniej robocze „KD Training”). Od 08.11.2026 marka jest też w nazwach technicznych:
repo `mocny-grzbiet`, pakiet `pl.mocnygrzbiet`, katalogi `mocny-grzbiet-*`, kontenery `mg-*`, wolumeny `mg_*`. Produkt: wizytówka + strefa podopiecznego
(plan 1:1, wiadomości, zdjęcia, filmy, cele) + panel trenera. Java/Spring Boot backend + React
frontend, Tailwind 4, czerń i biel. Wyłącznie język polski. Najpierw telefon (brief klienta).

**Pochodzenie:** fork **Fire Academy** (`Przemo/fire-academy`, commit `17142a0`, 26.10.2026) —
z czystą historią gita, bez funkcji klubu (wydarzenia, obozy, szkolenia, kadra, zapisy, treningi
grupowe z rozliczeniami, waga). Szczegóły i lista do zrobienia: sekcja „Fork z Fire Academy” niżej.
Komentarze w kodzie i w dokumentach mówiące „sibling app” / „bliźniaczy projekt” albo podające
pomiary z produkcji odnoszą się do Fire Academy i NSP — to wiedza odziedziczona, nie zmierzona tutaj.

**Domena:** `mocnygrzbiet.pl` — kupiona przez Kacpra 08.11.2026 (SEOHOST, na osobę prywatną; DNS jeszcze tam,
Cloudflare później); wpisana w nginx, `.env.example`, `robots.txt`, `prerender.mjs`, `AppConfig`. Deploy czyta domenę ze zmiennej repozytorium `SITE_URL`.
**Firma / administrator danych:** Kacper Dąbrowski - Trener Personalny, ul. Jana Matejki 15, 47-220 Kędzierzyn-Koźle,
NIP 7492112807 (08.11.2026). **Kontakt:** `mocny.grzbiet@gmail.com`, 730-348-440 — to też konto admina (`ADMIN_EMAIL`).
Na froncie jedno źródło: `BUSINESS`, `CONTACT_EMAIL`, `CONTACT_PHONE` w `mocny-grzbiet-frontend/src/config/site.ts`
(tłumaczenia dostają adres przez `{{email}}` — literał w `locales/` wywala `site.test.ts`); backend ma osobną kopię
w `AdminUserDataExportService.readme()`.
**Treści od Kacpra wchodzą dosłownie** (Mateusz, 08.11.2026) — to jego tekst i jego odpowiedzialność, nie redagujemy.
**Wersja:** odczytywana z pliku `VERSION` via `@version@` placeholder w `application.yml`

---
## Mapa dokumentacji

Ten plik trzyma to, co potrzebne **zanim** zajrzysz w kod. Reszta leży obok — otwieraj, gdy zmiana
dotyka danego obszaru:

| Plik | Kiedy otworzyć |
|------|----------------|
| [`API.md`](API.md) | dokładasz lub zmieniasz endpoint, upload pliku, maila, OG/SEO |
| [`MIGRATIONS.md`](MIGRATIONS.md) | piszesz migrację albo szukasz, skąd wzięła się kolumna |
| [`DECISIONS-SECURITY.md`](DECISIONS-SECURITY.md) | auth, JWT, OAuth, rate limiting, obsługa 401/429 na froncie |
| [`DECISIONS-TRAINING.md`](DECISIONS-TRAINING.md) | kalendarz 1:1, cele, filmy, zdjęcia, zgody RODO art. 9, prywatne notatki |
| [`INFRA.md`](INFRA.md) | deploy, Docker, JVM, kopie zapasowe, CI/CD, zmienne środowiskowe |
| `docs/manual.md` | manual aplikacji (lokalny, `docs/` jest w `.gitignore`) |

---

## Niezmienniki — przeczytaj, zanim ruszysz kod

Reguły, które da się złamać **bez błędu i bez ostrzeżenia**. Każda ma za sobą test albo incydent.
Jeśli zmiana dotyka któregoś punktu — otwórz wskazany plik **przed** pisaniem kodu.

**Upload, pliki, obrazy → [`API.md`](API.md)**
- Nowy folder pod `uploads/` jest **domyślnie prywatny** — publiczny dopiero po wpisie na białą listę `PUBLIC_FOLDERS` w `FileController`. `trainingphotos/` (dane zdrowotne) celowo tam nie wchodzi.
- Nowy format obrazu to **trzy miejsca**: `StorePolicy`, sygnatura w `ImageFormat.sniff`, wzorzec w `StoragePaths.FILENAME`. Pominięcie trzeciego → plik da się zapisać, ale nie odczytać ani skasować.
- Sufit 24 mln pikseli i `CONCURRENT_DECODES = 1` są **policzone** pod `mem_limit: 384m`. Zmieniasz jedno — przelicz drugie.

**Rate limiting i sesje → [`DECISIONS-SECURITY.md`](DECISIONS-SECURITY.md)**
- Każdy endpoint z `MultipartFile` musi trafić do kubełka `upload` w `RateLimitFilter.RULES` — `RateLimitCoverageTest` wywala build, gdy któryś ucieknie.
- Nowy kontroler = własna reguła w `RULES` albo świadomy wpis w allowliście `INTENTIONALLY_GENERIC`.
- **Sesję kończy wyłącznie 401/403 od serwera.** 429, timeout ani błąd sieci — nigdy. Nierozpoznany błąd znaczy „nie wiem", a nie „wyloguj".
- Hasło sprawdzane **przed** zgłoszeniem blokady konta (anty-enumeracja). Nie odwracać kolejności. Dotyczy obu blokad: czasowej po nieudanych logowaniach i trenerskiej (`blocked_at`).
- **Koniec wszystkich sesji osoby idzie wyłącznie przez `SessionRevoker`** (V10, `users.session_version`): podbija wersję, którą niesie każdy access token, kasuje refresh tokeny i czyści cache filtra JWT — otwarte karty padają na **następnym** żądaniu, nie po 15 minutach. Samo `deleteByUserIdAndTokenType(…, REFRESH_TOKEN)` to stary błąd (do 30.11.2026 „wyloguj wszędzie” zostawiało drugie okno żywe). Pilnuje `SessionRevocationIntegrationTest`.
- **Zablokowane konto (`blocked_at`) nie ma żadnej drogi do środka**: logowanie, odświeżenie sesji, Google, link do resetu hasła (nie jest wysyłany, a otwarte linki giną przy blokadzie) i filtr JWT (sesja pada na następnym żądaniu). Nowa ścieżka wejścia = sprawdzenie `isBlocked()`. Po roku (`User.BLOCKED_ACCOUNT_RETENTION`) konto usuwa się samo.
- **Konto powstaje wyłącznie z zaproszenia** (`invitations`, V2). Każda nowa ścieżka zakładania konta (dziś: link z maila, Google) musi zużyć zaproszenie na ten adres — inaczej staje się obejściem. Pierwszy admin dostaje zaproszenie przy starcie produkcji (`AdminInvitationBootstrap`).
- **Imię i nazwisko z Google nie przechodzą reguł rejestracji** (01.12.2026): `OAuth2UserService.cleanName` zdejmuje znaki sterujące i przycina do kolumny 100, a za krótkie (< 3, np. „Ed”) i puste `getMissingProfileFields` traktuje jak brakujące — `/uzupelnij-profil` pokazuje je wypełnione do poprawki. Wcześniej zapis profilu odsyłał imię, którego formularz nie pokazywał, i każdy zapis kończył się 400. Zmiana minimum = `UpdateUserRequest`, `RegisterRequest` i `NAME_MIN_LENGTH` naraz.
- Google OAuth jest **wyłączone** flagą `GOOGLE_LOGIN_ENABLED` i **niewidoczne**: przy `false` ani strona logowania i rejestracji, ani polityka prywatności nie wspominają o Google (13.11.2026, decyzja Mateusza — Kacper: „hasło i mail na początek wystarczy”). Kod zostaje uśpiony. Kolejność włączania: klucze → profil `oauth2` → flaga; ta sama flaga przywraca przycisk i trzy fragmenty polityki, więc tego dnia zmienia się też data polityki.

**Maile → [`API.md`](API.md)**
- Wysyłka do wielu odbiorców to **jedno zadanie** na `mailCampaignExecutor`, nigdy jedno zadanie na osobę.
- Szkielet HTML maila istnieje **tylko** w `BrandedMailSender` — nie dopisuj lokalnego szablonu „bo ten jeden mail jest inny".
- Nagłówki `List-Unsubscribe` lecą **wyłącznie** na wysyłce masowej, nigdy na transakcyjnej.
- Każdy mail to `multipart/alternative`: część tekstową wylicza z HTML-a `MailPlainText` w `MailDispatcher`. Nie pisz osobnej wersji tekstowej — dwie kopie treści się rozjadą.

**SEO i nginx → [`API.md`](API.md)**
- Gdy wrócą podstrony z podglądem dla botów (przepisanie na `/og/` po user-agencie w `nginx.conf`), lista botów **nigdy** nie zawiera wyszukiwarek — pętla przekierowań = „Redirect error" w Search Console. Dziś podgląd ma tylko strona główna; `seo-smoke.sh` i tak sprawdza, że Googlebot nie dostaje meta-refresh.
- **`CF-Connecting-IP` i `X-Forwarded-For` do backendu zawsze `$remote_addr`** (07.12.2026), nigdy nagłówek klienta — `RateLimitFilter` czyta `CF-Connecting-IP` pierwszy, a nginx przepuszcza nienazwane nagłówki bez zmian. nginx wierzy nagłówkowi tylko od adresów z `set_real_ip_from`; ta sama lista karmi zaporę originu (`mocny-grzbiet-hub/origin-firewall.sh`), więc nowy zakres Cloudflare dopisuje się w jednym miejscu. Pilnuje `nginxForwardedHeaders.test.ts`.
- Dokładasz zewnętrzny zasób → dopisz host do CSP w `nginx.conf` **i** do sekcji 4 w `seo-smoke.sh`. Dev server Vite nie wysyła CSP, więc lokalnie nic nie pęknie.
- Zasób ładowany z cudzego serwera (osadzenie, miniatura, widget) **widzi adres IP odwiedzającego** — dopisz go też do sekcji 7 polityki prywatności i podbij `LAST_UPDATED`. Do 19.11.2026 polityka milczała o miniaturach YouTube. Cloudflare jest w sekcji 7 i w akapicie o przekazywaniu poza EOG od 19.11.2026 — z wyprzedzeniem, bo strona ruszy już za nim; gdyby jednak startowała bez Cloudflare, wpis trzeba zdjąć.

**Kalendarz 1:1 → [`DECISIONS-TRAINING.md`](DECISIONS-TRAINING.md)**
- **Admin nigdy nie jest podopiecznym** (01.12.2026: trener włączył kalendarz 1:1 sam sobie). Serwer odmawia obu dróg — flagi `is_athlete` dla admina i awansu podopiecznego na admina (409); zdjęcie flagi zostaje dozwolone każdemu. Pilnuje `AdminAthleteFlagIntegrationTest`.
- Zadanie i trening to **dwa wiersze** (`kind`), nigdy jedno pole na wspólnym wierszu.
- Trening wspólny to **wiersz na osobę** z jednym `group_id`; partner widzi wyłącznie imię. Nowa akcja trenera na treningu musi zdecydować, czy idzie na całą sesję (`partnersOf`), czy na jeden wiersz.
- Wpis trenera jest dla podopiecznego **tylko do odczytu**; klucz to `created_by_admin`, nigdy `last_modified_by_admin`.
- Wklejenie trafia do `targetAthleteId` — kalendarza otwartego na ekranie, nie do właściciela źródła.
- `attachments`: `null` = nie ruszaj · `[]` = wyczyść · lista = zamień. Zapis podopiecznego to pole **ignoruje**, nie odrzuca.
- Liczniki nieprzeczytanych mają **kilka źródeł** (treningi, komentarze, usunięcia, cele — lista w `TrainingUnreadService`) i dwie krawędzie (`updated_at` + `seen_through`); predykat żyje w sześciu miejscach i zmienia się we wszystkich naraz.
- Nowa ścieżka, którą trener zapisuje trening, woła `TrainingChangeRecorder` (`added` / `changed` / `cancelled`) — inaczej podopieczny nie dostanie maila o zmianie, a nic nie krzyknie.
- Klasa ze `@Scheduled` **nie może** deklarować `@Transactional` na innej metodzie — samowywołanie omija proxy i adnotacja milczy. Pilnuje `SchedulerTransactionArchTest`.
- Poszerzenie zakresu danych zdrowotnych = **nowa zgoda** (wyzerowanie `training_consent_at`), nie dopisek do listy.
- **Plan otwiera zgoda art. 9 i oświadczenie o zdrowiu (V12), nigdy zgoda na nagrania** — ta jest dobrowolna (wizerunek, art. 81 pr. aut.), więc nie może niczego blokować; niezaznaczona na ekranie wejścia nie cofa wcześniejszej, cofa ją tylko przełącznik w ustawieniach. Filmów z YouTube aplikacja nie usuwa: polityka (sekcja 5, `id="nagrania"`) obiecuje, że robi to trener. Pilnuje `TrainingConsentIntegrationTest`.
- Godzina treningu (`LocalTime`) w encji ma `@JdbcType(LocalTimeJdbcType.class)`. Bez tego `hibernate.jdbc.time_zone: UTC` zapisuje 18:00 jako 17:00 i cofa to przy odczycie — ekran się zgadza, a każdy odczyt SQL-em (eksport RODO, kolejka maili) jest o godzinę za wcześnie (znalezione w testach ręcznych 20.11.2026). Pilnuje `LocalTimeColumnArchTest`. ⚠️ **Sama adnotacja na polu NIE wystarcza:** naprawia kolumnę, ale parametr porównywany z nią w zapytaniu (`t.startTime <= :hour`) zostaje na starym wiązaniu i rozjeżdża się o godzinę (znalezione 30.11.2026 w climbing). Dlatego `domain/training/package-info.java` ma `@JdbcTypeRegistration(LocalTimeJdbcType, Types.TIME)` — działa na całą jednostkę persystencji, kolumny i parametry. Fire Academy miała tę samą konfigurację i pola `LocalTime` bez adnotacji (`Event`, `PersonalTraining`, `TrainingDeletion`, `TrainingSlot`; sprawdzone w kodzie 20.11.2026) — przeniesione 29.11.2026 (FA 0.5.38, migracja V43 przesunęła tam zapisane godziny).

**Prywatne notatki właściciela → [`DECISIONS-TRAINING.md`](DECISIONS-TRAINING.md)**
- Notatka **nigdy** nie jedzie w istniejącym DTO — także jako sam `hasNote`. Typ jest nieosiągalny poza `domain/adminnote` i `api/admin/note`; pilnują tego dwa testy z przeciwnych stron.
- Kasowanie notatki **omija** bramkę `is_athlete` (odczyt i zapis nie omijają). Zdjęcie flagi nie może uwięzić cudzych danych bez ścieżki usunięcia.
- Kopia treningu (`duplicate`, `paste`-COPY) **nie zabiera** notatki — inaczej niż załączniki.
- Notatka jest przypięta wyłącznie do treningu (V1: `training_id NOT NULL`). Notatki „o zajęciach grupowych”, o slotach i terminach z Fire zostały wycięte razem z tymi funkcjami.
- Eksport RODO (`GET /api/admin/users/{id}/export`) **zabiera** notatki o osobie, wszystkich autorów — wyłącznie przez `exportForAthlete`. Nowa tabela z FK do `users` = wpis do eksportu albo do wykluczeń (`UserDataExportCoverageTest`).

**Front → [`DECISIONS-TRAINING.md`](DECISIONS-TRAINING.md)**
- `fetchApi` ponawia **tylko** `GET`/`HEAD`. Ponowiony zapis tworzy drugi wpis.
- `staleTime: 0` jest błędem (lawina żądań przy powrocie na kartę) — jest `SHORT_STALE_MS` z `utils/queryFreshness.ts`.
- Surowy `<input type="date">` poza `components/ui/DateInput` wywala build.
- Surowy `<input type="time">` też wywala build (`__architecture__/timeInput.test.ts`) — godzina tylko przez `components/ui/TimeScrollPicker` (z climbing, 29.11.2026). Na komputerze natywne pole to goły tekst bez listy do kliknięcia (Safari nie ma żadnego pickera). Koniec treningu jest zawsze ustawiony (domyślnie start + 1 h, idzie za startem, najpóźniej 23:55); stare wpisy bez końca dostają go przy edycji.
- **Pole formularza na telefonie ma 16 px** (03.12.2026; dokładnie, więc pole z większą czcionką by się zmniejszyło) — Safari na iPhonie przy mniejszej czcionce powiększa stronę po dotknięciu pola i nie oddala jej (komentarz w kalendarzu ucinał część ekranu). Pilnuje tego jedna reguła w `index.css` (`@media (pointer: coarse)`, poza warstwą, więc przebija `text-sm`/`text-xs`) i `e2e/ios-input-zoom.spec.ts`. Nie `maximum-scale=1` w viewport — blokuje powiększanie palcami (axe).
- Każda strona w `pages/` renderuje `<Seo title=… path=…>` — bez tego karta przeglądarki zostaje z tytułem poprzedniej strony (logowanie i panel nazywały się jak strona główna). Pilnuje `__architecture__/pageTitle.test.ts`; w testach jednostkowych stron `Seo` jest mockowane (brak `HelmetProvider`).
- **Kliknięcie jest jedno na całą aplikację** (13.12.2026): `utils/pressFeedback` (montowany raz w `App` przez `<PressFeedback />`) łapie każde wciśnięcie `button`, `a[href]`, `[role=button]`, `summary` — element zapada się o ~6 px i odbija sprężyście (Web Animations na właściwości `scale`, nie przejścia CSS, bo te kłóciłyby się z `transition-colors` elementów). Pomija wyłączone, linki w tekście (inline), `data-no-press` i „ogranicz ruch”; na dotyku czeka 70 ms, żeby przewijanie nie zapadało wierszy. **Bez wibracji** (decyzja Mateusza). Klasa `active:scale-*` na elemencie wywala build (`__architecture__/pressFeedback.test.ts`) — element, który ma stać, dostaje `data-no-press`.
- Kluczowe ekrany przechodzą **axe** (WCAG 2.1 AA, telefon i komputer) — `e2e/a11y.spec.ts`. Nowy ekran dopisz do listy; fałszywe sesje i odpowiedzi API są w `e2e/support/session.ts`. Przycisk z samą ikoną zawsze dostaje `aria-label`, link w tekście jest podkreślony (nie tylko jaśniejszy).

**Obrazy i CI → [`INFRA.md`](INFRA.md)**
- Obraz **pakuje** artefakt, który przeszedł testy (`app.jar` / `dist/` jadą z joba testowego artefaktem workflow). **`Dockerfile`, który kompiluje aplikację, to regres** — testowana i wdrażana byłaby inna kompilacja. Ręczny `docker build` wymaga wcześniej `./gradlew clean bootJar && cp build/libs/*.jar app.jar` (front: `npm run build`).
- **Obrazy są wyłącznie `linux/arm64`** (06.12.2026) — serwer to Oracle Ampere A1. Joby `docker` i skany Trivy chodzą na `ubuntu-24.04-arm` z `TRIVY_PLATFORM=linux/arm64`. Powrót na `ubuntu-latest` bez `platforms` daje obraz amd64, który na serwerze pada z `exec format error` dopiero po deployu.
- `COPY app.jar` stoi **nad** blokiem `addgroup … && chown -R app:app /app` — to ten `chown` czyni jara własnością usera kontenera. Przestawienie zostawia go rootowego i nic nie krzyczy.
- Podmiana `@version@` w `application.yml` wymaga `inputs.property('appVersion', …)` w `processResources`. Bez tego po samym bumpie `VERSION` zadanie zostaje UP-TO-DATE: jar dostaje nową nazwę, ale w środku niesie **poprzedni** numer (odtworzone: `…-0.5.23.jar` z `version: '0.5.22'`), a `app.version` karmi Swagger i log startowy.
- Wersja Node'a dla frontu żyje **tylko** w `mocny-grzbiet-frontend/.nvmrc`. Obraz nie zawiera już Node'a — nie dokładać drugiego miejsca.

**Proces**
- **Migracje SQL są niezmienne** — nawet poprawka komentarza w zaaplikowanym pliku zmienia checksum Flyway i wywala deploy. Wyjątek dla `V1` (poprawki do pierwszego deployu) **wygasł 09.12.2026** — V1–V12 są na produkcji. Każda zmiana schematu to nowa migracja.
- Nowy pakiet w backendzie = własny `package-info.java` z `@NullMarked`. Adnotacja **nie schodzi do podpakietów** (mówi to javadoc JSpecify), więc bez tego pliku każde `@Nullable` w pakiecie niesie pół umowy: sąsiedzi mają nullowość *nieokreśloną*, a nie „niepustą". Pilnuje `NullMarkedPackagesTest` — druga asercja łapie literówkę w nazwie pakietu, którą `compileJava` przepuszcza bez słowa. Uwaga na skutek uboczny: repozytorium w oznaczonym pakiecie dostaje `MethodInvocationValidator`, więc `null` w argumencie rzuca `IllegalArgumentException` zamiast zwrócić pustkę.
- Produkt po polsku, kod (komentarze, logi, commity, PR) po angielsku.
- **`toLowerCase`/`toUpperCase` zawsze z `Locale.ROOT`** — przy tureckim locale JVM `"ADMIN"` daje kropkowe `ı` i porównanie adresu, rozszerzenia albo typu pliku po cichu mówi „nie”. Pilnuje `CaseLocaleArchTest`.
- **Log nie zawiera pełnego adresu e-mail** — id użytkownika albo `MailDispatcher.maskAddress` („j***@gmail.com”). Log rotuje się rozmiarem, nie datą, więc przeżywa usunięcie konta (RODO art. 17). Pilnuje `LogPersonalDataArchTest` (wyjątek: `DevDataSeeder`).
- PR ruszający backend albo front zawsze z bumpem `VERSION` — bez tego tag obrazu w GHCR jest nadpisywany. `feat:` → minor, reszta → patch. Szczegóły: „Gałęzie, PR-y, commity”.
- Kopie zapasowe: `rclone copy`, **nigdy** `sync` → [`INFRA.md`](INFRA.md).
- **Akcje GitHub przypięte do SHA** (`uses: owner/action@<sha> # vX.Y.Z`; Dependabot podbija oba) — tag można przestawić na cudzy kod, a `appleboy/ssh-action` dostaje klucz do serwera. Token domyślnie tylko do odczytu (`packages`/`security-events` wyłącznie w jobach, które ich używają); wersja z formularza Deploy idzie przez `env:` i musi wyglądać jak tag obrazu. Kontenery w `docker-compose.prod.yml` mają `no-new-privileges`. Nowa akcja — od razu z SHA.

---

## Stack

Dokładne wersje: `mocny-grzbiet-backend/build.gradle` i `mocny-grzbiet-frontend/package.json` — nie
powielać ich tutaj, Dependabot rusza je co tydzień.

- **Backend:** Java 25 · Spring Boot 4.2 · Spring Security 7 + JWT (jjwt) · Spring Data JPA ·
  **PostgreSQL 18** · Flyway · Spring Mail · Actuator · JSpecify (`@NullMarked`) · springdoc-openapi ·
  Testcontainers + JUnit 5 · Caffeine (wyłącznie programowo: limity, cache filtra JWT — bez Spring Cache).
- **Frontend:** React 19 · TypeScript 6 · Vite 8 · Tailwind 4 · TanStack Query 5 · React Router 7 ·
  i18next (tylko PL) · date-fns · lucide-react · Vitest 5 + Playwright (E2E). Node z `.nvmrc` (26).
- **Infrastruktura:** Docker Compose + nginx (w obrazie frontu), obrazy z GHCR, kopie `rclone` (crypt)
  na Google Drive, monitor kopii healthchecks.io. Serwer: Oracle Cloud Ampere A1 (1 OCPU, 6 GB RAM, 50 GB), Frankfurt, konto Kacpra — od 09.12.2026.

### Struktura repozytorium
```
mocny-grzbiet-backend/
mocny-grzbiet-frontend/     # nginx.conf + scripts/prerender.mjs
mocny-grzbiet-hub/          # Docker Compose (dev/prod), .env, setup-swap.sh, seo-smoke.sh, backup, RESTORE.md
docs/                     # ⚠️ w .gitignore — notatki lokalne
.github/workflows/        # CI/CD
CLAUDE.md · API.md · MIGRATIONS.md · DECISIONS-SECURITY.md · DECISIONS-TRAINING.md · INFRA.md · VERSION
```

---

## Baza danych — Flyway

**Obecny stan: V12 (V1 schemat startowy, V2 zaproszenia, V3 materiały, V4 serie treningów, V5 dni wolne trenera, V6 blokada konta, V7 kolejka maili o zmianach w planie, V8 treningi wspólne, V9 wersja regulaminu, V10 wersja sesji, V11 moment zapisu osiągnięcia celu, V12 oświadczenie o zdrowiu i zgoda na nagrania; na produkcji od 09.12.2026). Kolejna migracja: V13.**

`V1__initial_schema.sql` to sklejka V1–V42 z Fire Academy bez tabel wyciętych funkcji — jak powstała
i jak sprawdzono, że jest identyczna → [`MIGRATIONS.md`](MIGRATIONS.md).

---

## API — mapa prefiksów

Pełna lista endpointów wraz z pułapkami → [`API.md`](API.md).

| Prefiks | Dostęp | Co tam jest |
|---------|--------|-------------|
| `/api/auth` | brak | rejestracja (tylko z zaproszenia), odczyt zaproszenia, logowanie, reset hasła, refresh |
| `/api/user` | zalogowany | profil, zgody (w tym art. 9), avatar, wylogowanie wszędzie, usunięcie konta |
| `/api/user/my-training` | podopieczny (`is_athlete` + zgoda art. 9) | kalendarz 1:1, cele, materiały z pytaniami, statystyki, komentarze, zdjęcia |
| `/api/admin` | ROLE_ADMIN | zaproszenia, użytkownicy (lista, profil, role, blokada, eksport RODO, usunięcie), podopieczni, plan 1:1, dni wolne, cele, materiały, biblioteka filmów, szablony, notatki |
| `/api/public` | brak | wypis z marketingu |
| `/api/files` | brak | streaming plików z białej listy folderów (dziś tylko `avatars`) |
| `/og/` · `/sitemap.xml` | brak | Open Graph strony głównej, mapa strony (`/`, `/polityka-prywatnosci`, `/regulamin`) |
| `/api/dev` | profil `dev` | logowanie na skróty, lista userów |

---

## Frontend Routes

| Ścieżka | Komponent | Opis |
|---------|-----------|------|
| `/` | HomePage | Wizytówka (brief, pkt 2): hero na cały ekran, O mnie, Czym się zajmuję, Z pracy, Umów trening (mail, telefon, adres). „O mnie” to tekst Kacpra dosłownie (poza „pacjent” → „podopieczny”, na jego prośbę z 08.11.2026), usługi zbudowane z niego; zdjęcia klienta w `public/images/` |
| `/logowanie` · `/rejestracja` | LoginPage · RegisterPage | `/login`, `/register`, `/admin/login`, `/admin/register` → redirect tutaj; po zalogowaniu powrót na zapamiętaną ścieżkę. Rejestracja **tylko z linku w zaproszeniu** (`?token=`): bez niego sama informacja, adres konta z zaproszenia (pole tylko do odczytu) |
| `/uzupelnij-profil` | ProfileCompletionPage | domknięcie konta po Google (brakujące pola + polityka prywatności + regulamin) |
| `/moje-konto` | MyAccountPage | profil + karta „Ustawienia konta” (wejście do `/settings`: hasło, zgody, wylogowanie wszędzie, usunięcie konta) + kafelek planu treningowego (tylko `isAthlete`: licznik nowości i najbliższy trening — „dziś”, „jutro” albo dzień tygodnia z datą; zadania się nie liczą) |
| `/moje-konto/plan-treningowy` | MyTrainingCalendarPage | strefa podopiecznego: zgoda art. 9 → cele, kalendarz, wiadomości, statystyki |
| `/settings` | SettingsPage | avatar, dane, hasło, zgoda marketingowa, usunięcie konta |
| `/polityka-prywatnosci` | PrivacyPolicyPage | polityka prywatności z danymi administratora |
| `/regulamin` | TermsPage | regulamin — §8 to „Regulamin współpracy” Kacpra słowo w słowo; akceptacja obowiązkowa przy rejestracji i na `/uzupelnij-profil` (`terms_accepted_at` + `terms_version`); po zmianie wersji wszyscy poza trenerem akceptują ją ponownie |
| `/wypisz-sie` | MarketingUnsubscribePage | rezygnacja z marketingu z linku w mailu |
| `/admin/podopieczni` | AdminPage | panel trenera: lista podopiecznych z wyszukiwarką (imię, nazwisko, e-mail; bez polskich znaków, filtrowana w przeglądarce — `utils/personSearch`) (klik → kalendarz 1:1, cele, statystyki), pod nią kafelki narzędzi z jednym faktem na kafelku (liczba filmów, szablonów, kont, najbliższy dzień wolny). Każde wejście na adres zaczyna od listy — `AdminSection` ma `key={location.key}`, więc „← Panel trenera” i „Panel admina” w nawigacji zamykają otwarty kalendarz |
| `/admin/filmy` · `/admin/szablony` · `/admin/dni-wolne` · `/admin/uzytkownicy` | AdminPage | narzędzia „raz na jakiś czas”, każde na własnej stronie z „← Panel trenera”: biblioteka filmów (szukanie po nazwie, po 30 z „Pokaż więcej”), szablony, dni wolne, użytkownicy (zaproszenia, profil, włączenie planu 1:1, eksport RODO, usunięcie planu/konta, mailing) |
| `/reset-password` · `/forgot-password` · `/oauth-callback` | — | przepływy konta (osobnego potwierdzania maila nie ma: konto z zaproszenia albo z Google jest od razu zweryfikowane) |

Nawigacja: Strona główna · (Moje konto — zalogowany) · (Panel admina — admin) · (Zaloguj się — gość).
Marka (`Brand.tsx`): okrągłe logo klienta (`public/logo.svg`) + napis „Mocny Grzbiet” — napis w logo jest
nieczytelny w rozmiarze nawigacji. `logo.svg` to obrys (`potrace`) wyrenderowanego PDF-u klienta, biały, bo strona jest
zawsze ciemna; konwersja `pdftocairo -svg` dawała 300 KB ścieżek i 70 masek. Ikony aplikacji i `og-default.png` mają
pełne logo na grafitowym tle, a favicona monogram „MG” w Antonie jako krzywe: logo w 32 px zlewa się w plamę,
a przeglądarka nie ładuje czcionek do favicony. Maile: nagłówek ma okrągłe logo obok napisu „Mocny Grzbiet” (od 01.12.2026). Logo jedzie **w samym mailu** jako
część inline (`cid:mg-logo`, `src/main/resources/mail/logo.png`, 96 px biały na przezroczystym, wyrenderowany z `logo.svg`),
bo obrazki z sieci programy pocztowe blokują, a `localhost` z dev jest dla skrzynki nieosiągalny; dołącza je
`MailDispatcher`, gdy HTML go używa. Brak pliku w paczce = **żaden** mail nie wychodzi (pilnuje `MailDispatcherTest`).
Napis prosi o Antona, a programy pocztowe bez czcionek webowych dostają Impact albo Arial Black. Zdjęcia do repo (publiczne) idą przeskalowane i **bez
metadanych EXIF/GPS**; `src/config/site.test.ts` pilnuje, że pliki z `HOME_PHOTOS` istnieją i mają opisy.

---

## Język

**Rozróżnienie: język produktu vs język kodu.**

- **Produkt (UI, treści dla użytkownika) — tylko polski.** Backend: `messages.properties` (pl), frontend: `locales/pl/`. Default `preferredLanguage` w bazie i kodzie: `"pl"`. Stringi widoczne dla usera, maile, komunikaty błędów, OG/SEO — po polsku.
- **Kod (komentarze, logi, commity) — angielski.** Komentarze (`//`, `/* */`, Javadoc/JSDoc) i stringi logów (`log.info/warn/error`, `console.*`) piszemy po angielsku (konwencja przyjęta 2026-06-22). Commity/PR też po angielsku.
  - **NIE tłumaczymy na angielski:** `messages.properties`, `locales/*.json`, stringi UI, komunikaty wyjątków pokazywane userowi, treści OG/SEO, dane seedowane (`DevDataSeeder`), wartości asercji w testach sprawdzające polski tekst.
  - **Migracje `db/migration/*.sql` są niezmienne** (zaaplikowane na prodzie → zmiana komentarza = inny checksum Flyway = błąd deployu). Komentarze w istniejących migracjach zostają jak były; nowe piszemy po angielsku.
- **Polska typografia — automatycznie, nie ręcznie** (od 12.12.2026). Żadne jednoliterowe słowo (a, i, o, u, w, z) nie zostaje na końcu linii: własny JSX runtime (`src/jsx/`, `jsxImportSource: '@typography/jsx'` w `vite.config.ts` — alias na ten katalog — i w `tsconfig.app.json`) przepuszcza każdy tekst-dziecko elementów i komponentów przez `fixOrphans()` (`src/utils/typography.ts`; twarda spacja jako escape `\u00A0`, nigdy dosłowny znak). Tłumaczenia przechodzą dodatkowo przez postprocessor i18next (`src/i18n.ts`) — to on obejmuje `<Trans>` i atrybuty z `t()`. `src/i18nTypography.test.ts` przechodzi po wszystkich polskich kluczach. **Test szukający tekstu z jednoliterowym słowem:** `fixOrphans('…')` albo `\s` w regexie (`/zdjęcia i\snagrania/`) — dosłowna spacja już nie pasuje. Playwright normalizuje białe znaki, więc e2e tego nie potrzebuje. Bez justowania tekstu.

---

## Local Dev Workflow

**Porty dev:** PostgreSQL `5436` · backend `8083` · frontend (Vite) `5175` · MailHog SMTP `1027`, web UI `8027`

```bash
# 1. Baza danych + MailHog
cd mocny-grzbiet-hub && docker compose -f docker-compose.dev.yml up -d

# 2. Backend (IntelliJ: Run MocnyGrzbietApplication z profilem dev)
#    lub z terminala:
cd mocny-grzbiet-backend && ./gradlew bootRun

# 3. Frontend
cd mocny-grzbiet-frontend && npm run dev
```

Backend wymaga działającego PostgreSQL (port 5436). MailHog (web UI: localhost:8027) przechwytuje emaile wysyłane przez auth flow (zaproszenia, reset hasła) — profil `dev` kieruje SMTP na `localhost:1027` bez logowania i TLS (do 01.11.2026 tego nie robił i maile szły na domyślny `smtp.gmail.com`; pilnuje `DevProfileMailConfigTest`).
Prawdziwe maile z lokalnej maszyny (np. żeby obejrzeć je w Gmailu): profil **`gmail` dołożony do `dev`**
(`SPRING_PROFILES_ACTIVE=dev,gmail` w `mocny-grzbiet-backend/.env` + `MAIL_USERNAME`/`MAIL_PASSWORD` = Gmail i hasło
aplikacji; `application-gmail.yml`, pilnuje `GmailProfileMailConfigTest`). `./gradlew bootRun` czyta `.env` do zmiennych
środowiskowych; **bez `.env` z `ADMIN_EMAIL` seeder nie zakłada żadnego admina.**

Profil `dev` przy każdym starcie **czyści bazę i odtwarza ją z migracji** (`FlywayConfig`), a
`DevDataSeeder` stawia gotową sytuację testową, hasło `dev` dla wszystkich. Adresy powstają z pierwszego
`ADMIN_EMAIL` przez plus-adresowanie (`ty@gmail.com` → `ty+ania@gmail.com`), więc z profilem `gmail` każdy mail
do konta testowego trafia do jednej skrzynki; bez `ADMIN_EMAIL` — `ania@dev.pl` itd. i bez admina i planu.
Konta: trener (admin), **ania** (podopieczna ze zgodą i planem: seria, trening w parze z Kasią, wykonany z RPE
i komentarzami, przegapiony, zadanie, cel, materiał z pytaniem), **kasia** (podopieczna bez zgody art. 9),
**ola**, **lena**, **beata** (podopieczne z pustym planem), **piotr** (bez telefonu → bramka profilu),
**marek** (zablokowany 3 dni temu). Do tego 3 filmy, szablon i dzień wolny. Seeder pisze **przez repozytoria,
nie serwisy** — inaczej każdy restart zakolejkowałby maile o zmianach w planie. Wyłączenie resetu:
`app.dev.reset-on-start=false`. **Sam trener** (`app.dev.seed-demo-data=false`, w `.env`
`APP_DEV_SEED_DEMO_DATA=false`): seeder zakłada tylko konto admina — tak wygląda świeży serwer u Kacpra, a instrukcja
testów każe testerowi samemu zaprosić Anię, Kasię i Olę na te same plus-adresy, które zajęłyby konta seedera.

Porty wybrane tak, żeby nie kolidowały z innymi projektami w `Projects/` (Fire: 5433/8081/5174,
abcwspinania: 5435/3000). Ten sam port Vite co gdzie indziej = Playwright testowałby cudzą aplikację
(`e2e/app-identity.setup.ts` to wyłapuje).

---

## Testy

```bash
./gradlew test                                    # Wszystkie testy
./gradlew test --tests "JwtServiceTest"           # Konkretna klasa
```

**Naming:** `shouldDoSomethingWhenCondition()`, struktura Given/When/Then

**Bramka frontu — `frontend/src/__architecture__/dateInput.test.ts`.** Surowy `<input type="date">`
poza `components/ui/DateInput` wywala build. Safari na macOS **nie zamyka** swojego popovera po
kliknięciu dnia: wartość jest już zapisana, więc klik czyta się jako „nic się nie stało", a data
„pojawia się" dopiero po kliknięciu obok. `DateInput` robi `blur` i **zaraz oddaje fokus** temu
samemu polu — bez tego powrotu reszta przeglądarek (które popover zamykają same) płaciłaby za fix
fokusem na `body`: Enter przestaje zapisywać, a Tab startuje od góry strony. Powrót fokusu popovera
**nie** otwiera, bo natywny picker otwiera się na klik, nie na fokus. Jedno i drugie **nie** dzieje
się przy pisaniu z klawiatury (zdarzenie leci po każdym znaku, więc fokus uciekałby po dniu, przed
miesiącem) ani na dotyku (kółko na iOS wysyła zdarzenie przy każdym przekręceniu i zamyka się
własnym „Done"). Bramka czyta źródła przez `import.meta.glob`, nie `node:fs`, bo ten pakiet nie ma
`@types/node`; osobny test pilnuje, że glob **cokolwiek** widzi — pusty glob przechodziłby zawsze.

---

## Gałęzie, PR-y, commity

Ustalone 26.10.2026 (Mateusz): zasady pracy jak w pozostałych projektach w `Projects/`. Jedyny commit
poza tym trybem to startowy (fork z Fire) — PR potrzebuje gałęzi bazowej, a puste repo jej nie ma.
`main` nie ma ochrony w ustawieniach GitHuba (jak Fire i abcwspinania) — pilnuje tego ta zasada.

- **Każda zmiana na nowej gałęzi, zakładanej przed pierwszą edycją**, od aktualnego `origin/main`
  (nie od innej niescalonej gałęzi — push opublikowałby całą jej historię). Nazwy jak typy commitów:
  `feat/`, `fix/`, `docs/`, `chore/`, `refactor/`, `style/`. **Nigdy nie pracujemy na `main`.**
- **Na `main` tylko przez PR, scalany squashem.** Repo dopuszcza wyłącznie „Squash and merge”
  (inaczej niż Fire i abcwspinania, które dopuszczają też rebase, a Fire i merge commit). Po
  scaleniu gałąź **kasujemy z GitHuba** (ustalone 01.11.2026). GitHub nie robi tego sam
  (`delete_branch_on_merge: false`), więc na początku pracy `git fetch --prune` i przegląd gałęzi
  zdalnych: gałąź, której PR jest scalony (`gh pr list --state merged --head <gałąź>`), idzie do
  skasowania. Opisy
  commitów gałęzi trafiają do treści commita na `main`, więc mają być kompletne. Po scaleniu
  kolejna poprawka idzie na nową gałąź od `origin/main` — stara po squashu daje pozorne konflikty.
- **Commit, push i PR robi Mateusz.** Claude podaje w czacie — **dopiero po audycie** — gotowe
  teksty po angielsku: nazwa gałęzi, commit (temat, pusta linia, opis), tytuł PR, opis PR. Bez
  stopek o autorstwie, bez plików pomocniczych i bez poleceń `git commit` do wklejenia.
- **`VERSION`:** podbijany w PR-ze, który rusza `mocny-grzbiet-backend/**`, `mocny-grzbiet-frontend/**`
  albo workflow CI — oba workflowy CI mają go w filtrze `paths` i oba etykietują nim obraz. Bez
  podbicia nowy obraz dostaje tag, który już wskazuje poprzedni build, i wersja przestaje cokolwiek
  identyfikować. Bump uruchamia też CI drugiej strony, więc obie przechodzą testy. PR
  z samą dokumentacją (`CLAUDE.md`, `*.md`, `.gitignore`) — bez podbicia: CI się nie uruchamia
  i nie ma czego etykietować. PR-y Dependabota — bez podbicia.
- **Przed oddaniem:** te same bramki co CI (backend `./gradlew test`; front `npm run lint`,
  `npx tsc -b`, `npm test`, `npm run test:e2e`, `npm run build`) plus `npm audit` — CI blokuje
  dopiero `critical`, a `high` też naprawiamy, zanim trafi do `main`.
  Do tego audyt całego diffu przez `git diff HEAD` (nowe pliki po `git add -N`). Poprawka bez testu,
  który bez niej jest czerwony, nie jest zrobiona.
- **Migracje** numerowane od `main` w chwili scalenia — przed pracą `git merge origin/main`,
  a przy dwóch równoległych gałęziach z migracją: scalić jedną, drugą przenumerować.
- **Zobowiązania wobec klienta nie są w repo** (repo jest publiczne) — to prywatne notatki
  Mateusza, poza gitem. Tutaj są decyzje techniczne i ich powody.

---

## Fork z Fire Academy

Ustalone 26.10.2026 (Mateusz): nowy projekt na bazie Fire Academy, żeby **nie robić drugi raz**
tego, co tam już przeszło audyty — automatyzacje, Dependabot, baza, kopie zapasowe, poprawki
bezpieczeństwa. Fire jest źródłem, nie zależnością: historie gita są rozłączne.

### Co przeszło bez zmian (poza nazwami)
- CI (`ci-backend.yml`, `ci-frontend.yml`: testy, obraz z artefaktu, Trivy, SHA-pinned akcje,
  tokeny tylko do odczytu), `deploy.yml`, `dependency-submission.yml`, `dependabot.yml`.
- Konta i bezpieczeństwo: JWT + refresh, blokada po nieudanych logowaniach, `RateLimitFilter`
  (+ test pokrycia), HaveIBeenPwned, polityka haseł, OAuth Google za flagą, CSP w nginx.
- Kalendarz 1:1, komentarze, zdjęcia (30 dni, prywatne), biblioteka filmów YouTube, szablony, cele,
  statystyki z RPE, notatki trenera, zgoda art. 9, eksport RODO (ZIP), usuwanie planu / konta.
- Hub: compose prod z `no-new-privileges`, limity pamięci i logów, swap, backup (`rclone copy`,
  crypt, marker końca zrzutu, healthchecks), `RESTORE.md`, `seo-smoke.sh`.

### Co wycięto (i dlaczego nie ma tego w V1)
Wydarzenia/obozy/szkolenia, typy wydarzeń, kadra, zapisy na wydarzenia, cykliczne treningi
grupowe z płatnościami, zwrotami, dniami wolnymi i odwołanymi zajęciami, nakładka zajęć grupowych
na kalendarz 1:1, waga z trendem i cele wagowe, Spring Cache (cache'ował tylko katalog), publiczne
API katalogu, maile zapisów, strona główna z intro i zdjęciami Fire, logo i grafiki Fire.
Decyzja Mateusza: wyciąć od razu, a stały grafik Kacpra zaprojektować od nowa po odpowiedziach klienta.

### Czym się różni od Fire
- Nazwy: pakiet `pl.mocnygrzbiet`, katalogi `mocny-grzbiet-*`, kontenery `mg-*-prod`, wolumeny `mg_*`,
  pliki backupu `mocny-grzbiet-backup*`, remote kopii `mg-crypt:` (nie `gdrive-crypt:` — inny folder
  i inne hasła szyfrowania niż Fire, nawet gdyby oba projekty stały na jednym serwerze).
- Porty dev (wyżej), paleta czarno-biała (`index.css`, skala `primary-*`), szablon maili czarno-biały.
- `V1` zamiast 42 migracji; notatki trenera tylko przy treningu; cele bez rodzaju (bez celów wagowych).
- Smoke test w Deploy czyta domenę ze zmiennej `SITE_URL`, nie z literału.

### Pierwsze wdrożenie (09.12.2026, wersja 0.32.0)
1. Domena kupiona (`mocnygrzbiet.pl`); DNS w Cloudflare (A `@` + CNAME `www`, oba przez proxy).
2. Dane administratora i kontakt — wpisane (08.11.2026).
3. Treść wizytówki: tekst, zdjęcia, logo, ikony i kontakt są. Brakuje skanów certyfikatów (Kacper przyśle).
4. Regulamin (brief klienta, pkt 6): mechanika gotowa (checkbox przy rejestracji i na `/uzupelnij-profil`,
   `users.terms_accepted_at` + `terms_version` (V9: zmiana treści = nowe `TermsOfService.CURRENT_VERSION` **i** `LAST_UPDATED` w `TermsPage.tsx` → wszyscy poza trenerem akceptują ponownie; zgodność obu dat pilnuje `TermsOfServiceVersionTest`), eksport RODO, `/regulamin` w mapie strony i prerenderze). Treść **gotowa** (wersja `2026-12-03`):
   część o stronie napisana zgodnie z kodem (12.11.2026: konto z zaproszenia, 16 lat, zgoda art. 9, zdjęcia 30 dni,
   trening wspólny, powiadomienia, blokada i usunięcie po roku), §8 to cały „Regulamin współpracy” Kacpra
   (mail z 03.12.2026, zastąpił jego wcześniejsze punkty) słowo w słowo, z jego numeracją 1–11: przeciwwskazania, odpowiedzialność,
   płatności i odwołania 24 h (SMS/telefon, nie przez aplikację), higiena, sprzęt, niepełnoletni, zdjęcia. **Słów nie
   zmieniamy ani nie dopisujemy** — to jego tekst i jego odpowiedzialność; poprawiamy tylko ortografię,
   interpunkcję i wielkie litery (Mateusz, 03.12.2026).
5. Serwer: osobna maszyna Oracle A1 (Ubuntu 24.04, Docker z repo Dockera), katalog `/opt/mocny-grzbiet`,
   użytkownik `ubuntu` (sudo bez hasła — potrzebne deployowi). Porty 80/443 w Security List VCN, zapora
   originu wpuszcza na nie tylko Cloudflare. `mem_limit` zostaje 384m jak w Fire; przy 6 GB RAM jest
   miejsce na ≥ 512m (INFRA.md, pomiar soak) — osobna decyzja.
6. GitHub: sekrety `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY` (osobny klucz tylko do deployu),
   `DEPLOY_PATH`, `DEPLOY_HOST_FINGERPRINT` (odcisk klucza **ECDSA**) i zmienna `SITE_URL` — ustawione.
7. Kopie — **działają od 14.12.2026**: skrypt, cron i rclone instaluje Deploy (`setup-backups.sh`); ręcznie
   zrobione `rclone.conf` z remote'em `mg-crypt` (Dysk kopii abcwspinania, własny folder `mocny-grzbiet-kopie`,
   zgoda Google wspólna z abcwspinania) i `HEALTHCHECK_URL`; pierwsza kopia odtworzona na próbę
   (`mocny-grzbiet-hub/RESTORE.md`, sekcja 0).
8. SMTP: **tymczasowo** nadawcą jest prywatny Gmail Kacpra (`MAIL_USERNAME` + hasło aplikacji w `.env`
   na serwerze); docelowo `mocny.grzbiet@gmail.com` — zmiana dwóch linii w `.env` i
   `up -d --force-recreate backend`. `ADMIN_EMAIL=mocny.grzbiet@gmail.com`.
9. **Otwarte:** HSTS w Cloudflare — dopiero gdy strona działa po HTTPS.

### Poprawki z Fire w przyszłości
Historia jest rozłączna, więc nic nie przyjdzie samo. Po audycie albo incydencie w Fire sprawdzić
`git -C ../Przemo/fire-academy log` od commita `17142a0` i przenieść ręcznie to, co dotyczy
wspólnych części (lista „Co przeszło” wyżej). Odwrotnie tak samo — poprawka tutaj w części wspólnej
to kandydat do Fire.
