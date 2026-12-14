# Odtwarzanie z kopii zapasowej

Procedura na dzień, w którym baza produkcyjna przestaje istnieć. **Przećwicz ją, zanim będzie
potrzebna** — kopia, z której nigdy nie odtwarzano, jest hipotezą, nie kopią zapasową. Sekcja
„Ćwiczenie" na końcu opisuje, jak to zrobić bez dotykania produkcji.

Kopie robi `mocny-grzbiet-backup.sh` (`/etc/cron.d/mocny-grzbiet-backup`, 03:00 czasu serwera, czyli UTC). Dwa osobne zbiory:

| co | gdzie lokalnie | ile dni | na Dysku Google |
|---|---|---|---|
| zrzut bazy (co noc) | `/backups/db/RRRR-MM-DD.sql.gz` | 7 | 40 |
| pliki (avatary, zdjęcia, galerie) — **tylko gdy się zmieniły**, najrzadziej co 30 dni | `/backups/files/RRRR-MM-DD.tar.gz` | 7, najnowsze zawsze | 40 |

**Archiwum plików nie powstaje co noc.** Skrypt porównuje listę plików (nazwa, rozmiar, data
modyfikacji) z poprzednią i pakuje je tylko wtedy, gdy coś się zmieniło — albo gdy ostatnie archiwum
ma 30 dni, żeby przycinanie Dysku po 40 dniach nigdy nie zostawiło go bez archiwum. **Każde archiwum
jest pełne**, nie przyrostowe. Do odtworzenia bierzesz **najnowszy zrzut bazy i najnowsze archiwum
plików z tego samego dnia albo wcześniejsze** — brak nowszego archiwum znaczy dokładnie tyle, że
pliki od tamtej pory się nie zmieniły. Stan porównania: `/var/lib/mocny-grzbiet-backup/files-state`;
jego skasowanie wymusza archiwum przy najbliższym przebiegu.

40 dni, bo tyle obiecuje polityka prywatności. Kopie lecą na ten sam Dysk Google (15 GB) co
abcwspinania — we własnym folderze `mocny-grzbiet-kopie`, z własnymi hasłami szyfrowania. To konto
prywatne, więc Gmail i Zdjęcia biorą z tej samej puli. Zmierzone 14.12.2026, zanim ten projekt dołączył:
pliki na Dysku 776 MB (z tego kopie abcwspinania 631 MB), poczta i zdjęcia 331 MB, wolne 13,9 GB.
Najgorszy przypadek tutaj (archiwum zdjęć co noc przez 40 dni) to ok. 1,5 GB. Pełne konto = wysyłka
pada, a monitor (0.2) zgłasza błąd.

Zdalny dysk to `mg-crypt:` — **remote typu `crypt`**, czyli rclone szyfruje pliki przed
wysłaniem i Google nie widzi ich treści ani prawdziwych nazw. Deszyfrowanie dzieje się samo przy
pobieraniu przez rclone; bez konfiguracji rclone z tej maszyny pliki są bezużyteczne. To także
znaczy, że **utrata konfiguracji rclone = utrata dostępu do kopii** — patrz „Czego pilnować".

---

## 0. Jednorazowa konfiguracja (raz na serwer)

Skrypt, harmonogram (03:00) i rotację logu instaluje **workflow Deploy** (`setup-backups.sh`, jak
w abcwspinania). Ręcznie robi się tylko to, co jest sekretem — dlatego nie ma tego w repo.
Polecenia `ssh mocny-grzbiet` zakładają wpis w `~/.ssh/config` na Macu:

```
Host mocny-grzbiet
  HostName <IP serwera>
  User ubuntu
  IdentityFile ~/.ssh/mocny-grzbiet
```

### 0.1 Google Drive + szyfrowanie (`rclone.conf`)

Kopie lądują na Dysku kopii abcwspinania (to samo konto Google) **zaszyfrowane przed
wysłaniem** (remote typu `crypt`). Bez haseł z `rclone.conf` **nie odczyta ich nikt** — także przez
przeglądarkę Drive. Token i hasła ani razu nie pojawiają się na ekranie.

> ⚠️ **Na pierwszym serwerze (14.12.2026) połączenie `gdrive` jest skopiowane z serwera abcwspinania**,
> nie zrobione krokami 1–2: logowanie przez wspólną aplikację rclone kończyło się u Google błędem
> `403 rate_limit_exceeded`. Skutek: **jedna zgoda Google na dwie aplikacje** — cofnięcie dostępu
> rclone w ustawieniach konta Google zatrzymuje kopie obu naraz (healthchecks zgłosi oba). Kopia
> połączenia, bez wyświetlania tokenu:
> ```bash
> ssh abcwspinania 'sudo awk "/^\[/{p=(\$0==\"[gdrive]\")} p" /root/.config/rclone/rclone.conf' \
>   | ssh mocny-grzbiet 'sudo install -d -m 700 /root/.config/rclone \
>       && sudo install -m 600 /dev/null /root/.config/rclone/rclone.conf \
>       && sudo tee /root/.config/rclone/rclone.conf >/dev/null'
> ```
> Własna zgoda dla tego serwera = kroki 1–2, gdy limit minie (albo własny klient OAuth w Google Cloud).

1. **Na Macu** — logowanie do Google (serwer nie ma przeglądarki). Otworzy się przeglądarka:
   wybierz **to samo konto, na którym leżą kopie abcwspinania**, „Zezwól”, poczekaj na „Success”.
   ```bash
   brew install rclone            # jeśli go nie ma
   rclone config create gdrive drive scope=drive.file > /dev/null 2>&1; echo "exit=$?"
   ```
   `scope=drive.file`: rclone widzi tylko pliki utworzone przez rclone, nie cały Drive.

2. **Na Macu** — przeniesienie połączenia na serwer, bez wyświetlania tokenu:
   ```bash
   CONF="$(rclone config file | tail -1)"
   { echo "[gdrive]"; sed -n '/^\[gdrive\]$/,/^$/p' "$CONF" | sed '1d'; } \
     | ssh mocny-grzbiet 'sudo install -d -m 700 /root/.config/rclone \
         && sudo install -m 600 /dev/null /root/.config/rclone/rclone.conf \
         && sudo tee /root/.config/rclone/rclone.conf >/dev/null'
   rclone config delete gdrive     # token nie jest już potrzebny na Macu
   ```
   ⚠️ To NADPISUJE `rclone.conf` na serwerze. Przy wymianie samego tokenu na działającym serwerze
   użyj `sudo rclone config` → edytuj `gdrive`.

3. **Na serwerze** (`ssh mocny-grzbiet`) — zaszyfrowany folder. Hasła (256 bitów każde) powstają na
   serwerze i nie są nigdzie wypisywane:
   ```bash
   sudo rclone config create mg-crypt crypt remote=gdrive:mocny-grzbiet-kopie \
     filename_encryption=standard directory_name_encryption=true \
     password="$(openssl rand -hex 32)" password2="$(openssl rand -hex 32)" \
     --obscure >/dev/null 2>&1; echo "create=$?"
   sudo rclone listremotes --long   # mg-crypt: crypt, gdrive: drive
   ```

4. ⚠️ **Zapisz cały `rclone.conf` w menedżerze haseł — OD RAZU.** Wykonaj to we WŁASNYM terminalu
   (nie w czacie z Claude), skopiuj wynik do notatki „Mocny Grzbiet — rclone.conf (kopie zapasowe)”:
   ```bash
   ssh mocny-grzbiet 'sudo cat /root/.config/rclone/rclone.conf'
   ```
   Bez tego pliku kopie na Drive to szum: przy utracie serwera **nie ma czego odtworzyć**.

5. Sprawdzenie — mała próba zapisu i odczytu przez szyfrowanie:
   ```bash
   echo test | sudo rclone rcat mg-crypt:probe/p.txt && sudo rclone cat mg-crypt:probe/p.txt
   sudo rclone purge mg-crypt:probe
   ```
   ⚠️ `rclone lsl` na tym Drive bywa wolny (minuta i dłużej) — to nie awaria.

### 0.2 Alarm, gdy kopia się nie zrobi (healthchecks.io)

Bez tego nieudana kopia jest **cicha** — dowiadujesz się dopiero, gdy jest potrzebna.

1. healthchecks.io → nowy check „mocny-grzbiet backup”, **Period 1 day, Grace 2 hours**,
   powiadomienie mailem.
2. Na serwerze (adres z checka):
   ```bash
   echo 'HEALTHCHECK_URL="https://hc-ping.com/<uuid>"' | sudo tee /etc/mocny-grzbiet-backup.env >/dev/null
   sudo chmod 600 /etc/mocny-grzbiet-backup.env
   ```
   Plik tworzy pusty `setup-backups.sh` i **nigdy go nie nadpisuje** — wartość przeżywa deploye.

### 0.3 ⚠️ `.env` serwera też do menedżera haseł

Przy utracie serwera potrzebne są **dwie** notatki: `rclone.conf` (klucz do kopii, 0.1) i `.env`
aplikacji — hasło bazy, `JWT_SECRET`, poczta. GitHub nie pozwala odczytać zapisanych sekretów, więc
bez tej notatki trzeba by je wymyślać od nowa. We **własnym terminalu**:
```bash
ssh mocny-grzbiet 'cat /opt/mocny-grzbiet/.env'
```
Notatka „Mocny Grzbiet — .env (serwer)”. Po każdej zmianie `.env` — zaktualizuj ją.

### 0.4 Pierwsza kopia ręcznie

```bash
sudo /usr/local/bin/mocny-grzbiet-backup.sh && sudo tail -15 /var/log/mocny-grzbiet-backup.log
sudo rclone lsl mg-crypt:            # db/ i files/ z dzisiejszą datą
```
W healthchecks.io check powinien zrobić się zielony. Potem **„Ćwiczenie” na końcu tego pliku**.

---

## 1. Skąd wziąć kopię

Jeśli pliki są jeszcze na serwerze, pomiń ten krok. Jeśli nie:

```bash
rclone ls mg-crypt:db | sort -k2 | tail               # zrzuty bazy: co noc
rclone ls mg-crypt:files | sort -k2 | tail            # pliki: tylko dni ze zmianą
rclone copy mg-crypt:db/2026-08-20.sql.gz /tmp/restore/
rclone copy mg-crypt:files/2026-08-12.tar.gz /tmp/restore/   # najnowsze ≤ data zrzutu
```

Daty zrzutu i archiwum plików **nie muszą być równe** — weź **najnowsze** archiwum nie późniejsze
niż zrzut. Ono zawsze pasuje, bo gdyby pliki zmieniły się przed zrzutem, powstałoby nowsze.
Każde wcześniejsze archiwum może nie mieć plików, które baza już zna.

Sprawdź, czy zrzut jest kompletny, **zanim** cokolwiek skasujesz:

```bash
gunzip -c /tmp/restore/2026-08-20.sql.gz | tail -20 | grep "PostgreSQL database dump complete"
```

Brak tej linijki = plik jest ucięty. Weź starszy i nie ruszaj produkcji.

---

## 2. Odtworzenie bazy

> ⚠️ Kasuje bieżącą zawartość bazy. Upewnij się, że odtwarzasz właściwy dzień.

```bash
cd /opt/mocny-grzbiet
docker compose -f docker-compose.prod.yml stop backend      # nikt nie pisze w trakcie

docker compose -f docker-compose.prod.yml exec -T postgres \
  sh -c 'dropdb --force -U mocnygrzbiet mocnygrzbiet && createdb -U mocnygrzbiet mocnygrzbiet'

gunzip -c /tmp/restore/2026-08-20.sql.gz | \
  docker compose -f docker-compose.prod.yml exec -T postgres \
  psql -v ON_ERROR_STOP=1 -U mocnygrzbiet -d mocnygrzbiet

docker compose -f docker-compose.prod.yml start backend
```

Backend zatrzymujemy celowo: Flyway i JPA piszą przy starcie, a odtwarzanie do bazy, w której coś
się zmienia, kończy się konfliktami kluczy w połowie.

Bazę zakładamy od nowa, zamiast wgrywać zrzut na istniejącą: zrzut tworzy tabele od zera, więc na
niepustej bazie każde `CREATE TABLE` kończy się błędem, a `COPY` dokłada wiersze do starych —
psql bez `ON_ERROR_STOP` przechodzi przez to bez zatrzymania i zostawia bazę w stanie mieszanym.
Świeża baza to dokładnie warunki „Ćwiczenia” niżej. Poprawione 09.10.2026.

---

## 3. Odtworzenie plików

```bash
docker run --rm \
  -v mocny-grzbiet_mg_uploads_data_prod:/data \
  -v /tmp/restore:/backup:ro \
  alpine sh -c "rm -rf /data/* && tar xzf /backup/2026-08-20.tar.gz -C /data"
```

**Sprawdź nazwę wolumenu, zanim go użyjesz:** `docker volume ls | grep uploads`.

Prefiks nadaje compose i bierze go z nazwy katalogu, w którym leży plik compose — czyli nazwa wyżej
jest prawdziwa tylko dopóki projekt stoi w katalogu `mocny-grzbiet`. To nie jest kosmetyka: podanie
nieistniejącej nazwy w `docker run -v` **nie jest błędem** — Docker zakłada wtedy nowy, pusty wolumen.
Przy odtwarzaniu oznacza to rozpakowanie kopii w próżnię, a przy robieniu kopii — spakowanie niczego.
Dlatego `mocny-grzbiet-backup.sh` sprawdza istnienie wolumenu (`docker volume inspect`) i przerywa,
zamiast wyprodukować poprawny, pusty i zupełnie bezużyteczny plik.

---

## 4. Sprawdzenie, czy się udało

```bash
docker compose -f docker-compose.prod.yml exec -T postgres \
  psql -U mocnygrzbiet -d mocnygrzbiet -c \
  "SELECT (SELECT count(*) FROM users) AS users,
          (SELECT count(*) FROM personal_trainings) AS treningi,
          (SELECT count(*) FROM training_comments) AS wiadomosci;"

curl -sf https://mocnygrzbiet.pl/actuator/health && echo " backend żyje"
```

Liczby porównaj z tym, czego się spodziewasz. Zero użytkowników po odtworzeniu znaczy, że zrzut był
pusty — wróć do kroku 1 i weź starszy.

---

## Ćwiczenie (zrób to raz, na spokojnie)

Bez dotykania produkcji, na dowolnej maszynie z Dockerem:

```bash
docker run -d --name restore-test -e POSTGRES_PASSWORD=test \
  -e POSTGRES_USER=mocnygrzbiet -e POSTGRES_DB=mocnygrzbiet -p 55432:5432 postgres:18-alpine
sleep 5
gunzip -c 2026-08-20.sql.gz | docker exec -i restore-test psql -U mocnygrzbiet -d mocnygrzbiet
docker exec -i restore-test psql -U mocnygrzbiet -d mocnygrzbiet -c "SELECT count(*) FROM users;"
docker rm -f restore-test
```

Jeśli liczba użytkowników się zgadza — kopie działają i wiecie o tym, zamiast zakładać.

> ⚠️ **Wersja obrazu musi zgadzać się z produkcją** (dziś `18-alpine`). Zrzut z nowszego Postgresa
> wgrany do starszego potrafi paść w połowie albo — gorzej — przejść częściowo, i wtedy ćwiczenie
> daje fałszywe poczucie bezpieczeństwa. Przy każdej zmianie majora bazy popraw tę linijkę razem
> z `docker-compose.prod.yml`.

---

## Czego pilnować

- **Konfiguracja rclone jest równie ważna jak same kopie.** Zaszyfrowane pliki bez niej to szum.
  Trzymaj kopię `~/.config/rclone/rclone.conf` (albo samych haseł remote'u `crypt`) w menedżerze
  haseł, poza tym serwerem. Utrata serwera razem z konfiguracją = utrata wszystkich kopii.
- **Cisza to awaria.** Skrypt pinguje monitor po każdym udanym przebiegu; brak sygnału ma zapalić
  alarm. Jeśli nie skonfigurowano `HEALTHCHECK_URL`, nikt się nie dowie, że kopie przestały powstawać.
- **Sprawdzaj ćwiczeniem, nie logiem.** Log mówi, że plik powstał. Tylko odtworzenie mówi, że da się
  z niego wrócić.
