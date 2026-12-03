import { Link } from 'react-router-dom'
import { Seo } from '../components/seo/Seo'
import { BUSINESS, CONTACT_EMAIL, CONTACT_PHONE } from '../config/site'
import { PageHeader } from '../components/ui/PageHeader'

/**
 * Same date as TermsOfService.CURRENT_VERSION in the backend. A change of the text that matters to
 * anybody moves both: the backend version is what makes everyone accept the terms again, and
 * TermsOfServiceVersionTest fails the build when the two disagree.
 */
const LAST_UPDATED = '3 grudnia 2026'

/** How long a client's own photos stay — TrainingPhotoService.RETENTION in the backend, as the privacy policy says too. */
const PHOTO_RETENTION_DAYS = 30

/**
 * Terms of service. Two authors, on purpose: the part about the website (account, rules of use,
 * data, blocking and deletion) is ours and describes what the code does — when the code changes,
 * this text changes with it. The rules of the cooperation itself (cancellations, contraindications,
 * liability) are the coach's: §8 is his "Regulamin współpracy", word for word, and his to change.
 */
export function TermsPage() {
  return (
    <div>
      <Seo
        title="Regulamin"
        description="Regulamin serwisu Mocny Grzbiet — zasady korzystania z konta i strefy podopiecznego."
        path="/regulamin"
      />
      <div className="mx-auto max-w-3xl px-4 pt-14 sm:pt-20">
        <PageHeader kicker="Informacje prawne" title="Regulamin" description="Zasady korzystania z serwisu Mocny Grzbiet." />
      </div>

      {/* max-w-3xl: a legal text is read line by line, and past ~80 characters the eye loses the next line. */}
      <div className="max-w-3xl mx-auto px-4 py-10 sm:py-14 space-y-6">

        <div className="bg-surface-900 border border-surface-700 rounded-2xl p-6 sm:p-8">
          <p className="text-surface-500 text-sm">
            Ostatnia aktualizacja: {LAST_UPDATED}
          </p>
        </div>

        <Section title="§1. Postanowienia ogólne">
          <Paragraphs items={[
            'Regulamin określa zasady korzystania z serwisu internetowego Mocny Grzbiet (dalej: „Serwis”), w tym rodzaje i zakres usług świadczonych drogą elektroniczną, warunki ich świadczenia, warunki zawierania i rozwiązywania umów oraz tryb postępowania reklamacyjnego.',
            `Usługodawcą jest ${BUSINESS.name}, ${BUSINESS.street}, ${BUSINESS.city}, NIP ${BUSINESS.nip}.`,
          ]} />
          <p className="text-surface-400 text-sm mt-3 leading-relaxed">
            Kontakt z Usługodawcą:{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-white underline decoration-white/30 underline-offset-4 hover:decoration-white transition-colors">
              {CONTACT_EMAIL}
            </a>
            , tel.{' '}
            <a href={CONTACT_PHONE.href} className="text-white underline decoration-white/30 underline-offset-4 hover:decoration-white transition-colors">
              {CONTACT_PHONE.display}
            </a>
          </p>
        </Section>

        <Section title="§2. Definicje">
          <Items items={[
            'Użytkownik — osoba, która założyła Konto w Serwisie.',
            'Konto — zbiór danych i ustawień Użytkownika w Serwisie, dostępny po zalogowaniu.',
            'Zaproszenie — jednorazowy link wysłany przez Trenera na adres e-mail osoby, z którą Trener ustalił współpracę; tylko z Zaproszenia można założyć Konto.',
            'Podopieczny — Użytkownik, któremu Trener udostępnił Strefę podopiecznego.',
            'Strefa podopiecznego — część Serwisu z indywidualnym planem treningowym, wiadomościami, zdjęciami, materiałami wideo i celami.',
            'Trening wspólny — trening, w którym bierze udział kilku Podopiecznych jednocześnie.',
            'Trener — Kacper Dąbrowski, prowadzący treningi i plan Podopiecznego.',
          ]} />
        </Section>

        <Section title="§3. Usługi świadczone w Serwisie">
          <Items items={[
            'Prowadzenie Konta — bezpłatnie, przez czas nieokreślony.',
            'Strefa podopiecznego — udostępniana przez Trenera osobom, z którymi ustalił współpracę. Obejmuje kalendarz treningów, wymianę wiadomości i zdjęć z Trenerem, materiały wideo, cele oraz statystyki wykonanych treningów.',
            'Powiadomienia e-mailem — o nowej wiadomości od Trenera oraz o dodaniu, zmianie lub odwołaniu treningu przez Trenera. Powiadomienia nie zawierają treści wiadomości ani opisów treningów — te są widoczne wyłącznie po zalogowaniu.',
            'Zakres, terminy i wynagrodzenie za treningi personalne ustalane są indywidualnie, poza Serwisem. Serwis jest narzędziem do prowadzenia tej współpracy.',
          ]} />
        </Section>

        <Section title="§4. Wymagania techniczne i dostępność">
          <Items items={[
            'Urządzenie z dostępem do internetu i aktualną przeglądarką internetową z włączoną obsługą JavaScript.',
            'Aktywny adres e-mail — potrzebny do założenia Konta z Zaproszenia, odzyskiwania hasła i otrzymywania powiadomień.',
            'Serwis zapisuje w przeglądarce wyłącznie dane niezbędne do działania, np. do utrzymania sesji po zalogowaniu.',
            'Usługodawca dokłada starań, aby Serwis działał bez przerw, jednak może je wprowadzać na czas prac technicznych, aktualizacji lub usuwania awarii.',
          ]} />
        </Section>

        <Section title="§5. Konto">
          <Items items={[
            'Konto można założyć wyłącznie z Zaproszenia, na adres e-mail, na który zostało wysłane. Założenie Konta wymaga podania prawdziwych danych oraz akceptacji Regulaminu i Polityki prywatności.',
            'Konto może założyć osoba, która ukończyła 16 lat. Osoba młodsza może korzystać ze Strefy podopiecznego wyłącznie za pośrednictwem Konta rodzica lub opiekuna prawnego, który odpowiada za podane w nim dane i wyrażone zgody.',
            'Osobie niepełnoletniej, która ma własne Konto, Trener udostępnia Strefę podopiecznego dopiero po otrzymaniu zgody jej rodzica lub opiekuna prawnego, zgodnie z §8 pkt 9 i 10.',
            'Umowa o prowadzenie Konta zostaje zawarta z chwilą jego założenia.',
            'Użytkownik dba o poufność swojego hasła i nie udostępnia Konta innym osobom.',
          ]} />
        </Section>

        <Section title="§6. Strefa podopiecznego">
          <Items items={[
            'Strefę podopiecznego włącza Trener. Przed pierwszym jej otwarciem Podopieczny wyraża odrębną, dobrowolną zgodę na przetwarzanie danych dotyczących zdrowia (ocena wysiłku, limity kalorii, zdjęcia); u osoby niepełnoletniej zgodę wyraża także jej rodzic lub opiekun prawny (§5). Bez tej zgody plan treningowy pozostaje zamknięty, a reszta Konta działa normalnie.',
            'Treningi i zadania dodane przez Trenera Podopieczny może oznaczać jako wykonane i komentować, ale nie może ich zmieniać ani usuwać. Wpisy dodane samodzielnie Podopieczny może zmieniać i usuwać.',
            `Zdjęcia przesłane przez Podopiecznego usuwane są automatycznie po ${PHOTO_RETENTION_DAYS} dniach. Materiały przekazane przez Trenera (filmy, wskazówki) pozostają dostępne przez cały czas współpracy.`,
            'Przy Treningu wspólnym pozostali uczestnicy widzą imię Podopiecznego. Wykonanie treningu, ocena wysiłku, komentarze i zdjęcia każdej osoby są widoczne wyłącznie dla niej i Trenera.',
          ]} />
        </Section>

        <Section title="§7. Zasady korzystania">
          <Items items={[
            'Zakazane jest dostarczanie treści o charakterze bezprawnym, w tym naruszających dobra osobiste lub prawa autorskie osób trzecich.',
            'Zdjęcia przesyłane w Strefie podopiecznego mogą przedstawiać wyłącznie Użytkownika albo osoby, które się na to zgodziły.',
            'Plan treningowy i materiały udostępnione przez Trenera są przeznaczone wyłącznie do osobistego użytku Podopiecznego i nie mogą być rozpowszechniane.',
            'Plan treningowy w Serwisie nie zastępuje porady lekarskiej. W razie bólu, zawrotów głowy lub innych niepokojących objawów należy przerwać ćwiczenie i skontaktować się z Trenerem, a w razie potrzeby z lekarzem.',
          ]} />
        </Section>

        <Section title="§8. Regulamin współpracy z Trenerem">
          {/* The coach's own "Regulamin współpracy" (his e-mail of 03.12.2026, which replaced his
              earlier points), word for word, with his own numbering. Do not change, add or swap his
              words: it is his text and his responsibility. Only spelling, punctuation and
              capitalisation may be corrected (Mateusz, 03.12.2026); the layout is ours. */}
          <div className="space-y-8">
            <SubSection title="1. Postanowienia ogólne">
              <Lines items={[
                'Regulamin określa zasady korzystania z usług treningów personalnych świadczonych przez Kacpra Dąbrowskiego.',
                'Regulamin skierowany jest zarówno do osób aktualnie korzystających z treningów personalnych, jak i osób zainteresowanych rozpoczęciem współpracy.',
                'Treningi odbywają się w prywatnym gabinecie treningowym, po wcześniejszym ustaleniu terminu z trenerem.',
                'Rozpoczęcie współpracy oraz korzystanie z usług trenera oznacza zapoznanie się z regulaminem i akceptację jego postanowień.',
                'Treningi mają charakter sportowo-rekreacyjny i służą poprawie sprawności fizycznej, kondycji, siły oraz ogólnego samopoczucia. Nie zastępują konsultacji lekarskich, fizjoterapeutycznych ani leczenia.',
                'Plan treningowy oraz dobór ćwiczeń ustalane są indywidualnie, z uwzględnieniem celów, możliwości fizycznych i stanu zdrowia podopiecznego.',
                'Trener zastrzega sobie prawo do odmowy rozpoczęcia lub kontynuowania współpracy w przypadku wystąpienia okoliczności mogących zagrażać zdrowiu lub bezpieczeństwu podopiecznego albo uniemożliwiających prawidłowe prowadzenie treningów.',
                'Wszelkie kwestie dotyczące organizacji treningów, terminów i bieżącej współpracy ustalane są bezpośrednio pomiędzy trenerem a podopiecznym.',
              ]} />
            </SubSection>

            <SubSection title="2. Przeciwwskazania do aktywności fizycznej">
              <Lines items={[
                'Przed rozpoczęciem współpracy podopieczny zobowiązany jest poinformować trenera o swoim stanie zdrowia, przebytych chorobach, urazach oraz innych okolicznościach mogących mieć wpływ na bezpieczeństwo treningu.',
              ]} />
              <h4 className="text-surface-200 text-sm font-semibold mt-5 mb-2">Przeciwwskazania bezwzględne</h4>
              <Lines items={[
                'Do stanów, w których należy zrezygnować z treningu do czasu oceny lekarskiej i uzyskania zgody na powrót do aktywności, należą między innymi:',
              ]} />
              <Bullets items={[
                'Ostry zawał serca.',
                'Niestabilna choroba wieńcowa.',
                'Ostre zapalenie mięśnia sercowego lub osierdzia.',
                'Ostra niewydolność serca.',
                'Niekontrolowane zaburzenia rytmu serca.',
                'Ostra infekcja przebiegająca z gorączką.',
                'Ostra zatorowość płucna.',
                'Ostre stany zapalne i choroby zakaźne.',
                'Ciężkie, niekontrolowane nadciśnienie tętnicze.',
              ]} />
              <h4 className="text-surface-200 text-sm font-semibold mt-5 mb-2">Przeciwwskazania względne</h4>
              <Lines items={[
                'W przypadku poniższych schorzeń i dolegliwości trening może być możliwy, jednak wymaga indywidualnego dostosowania ćwiczeń, intensywności i obciążeń, a w razie potrzeby również konsultacji lekarskiej:',
              ]} />
              <Bullets items={[
                'Nadciśnienie tętnicze.',
                'Cukrzyca.',
                'Astma oskrzelowa.',
                'Otyłość znacznego stopnia.',
                'Choroby układu kostno-stawowego.',
                'Przewlekłe choroby serca.',
                'Wady postawy i przewlekłe bóle kręgosłupa.',
                'Osteoporoza.',
                'Ciąża – w zależności od jej przebiegu.',
                'Okres rekonwalescencji po urazach i operacjach.',
              ]} />
              <Lines className="mt-3" items={[
                'W przypadku występowania przeciwwskazań względnych trener może poprosić o konsultację lekarską lub przedstawienie zaleceń dotyczących bezpiecznej aktywności fizycznej.',
              ]} />
            </SubSection>

            <SubSection title="3. Odpowiedzialność trenera">
              <Lines items={['Trener zobowiązuje się do:']} />
              <Bullets items={[
                'Zapewnienia możliwie bezpiecznych warunków do wykonywania ćwiczeń.',
                'Uwzględniania wieku, kondycji i stanu zdrowia podopiecznego.',
                'Doboru ćwiczeń, intensywności oraz obciążeń do indywidualnych możliwości.',
                'Uwzględniania przekazanych zaleceń lekarskich.',
                'Kontrolowania techniki wykonywanych ćwiczeń.',
                'Obserwowania reakcji organizmu na wysiłek i reagowania na niepokojące objawy.',
                'Stopniowego zwiększania trudności treningowej z uwzględnieniem możliwości podopiecznego.',
              ]} />
            </SubSection>

            <SubSection title="4. Odpowiedzialność podopiecznego">
              <Lines items={['Podopieczny zobowiązuje się do:']} />
              <Bullets items={[
                'Wykonywania ćwiczeń zgodnie z instrukcjami trenera.',
                'Przestrzegania zaleconej liczby powtórzeń, czasu ćwiczeń i wyznaczonych obciążeń.',
                'Nieprzekraczania zaleconej intensywności treningowej.',
                'Przestrzegania zasad bezpieczeństwa obowiązujących w gabinecie.',
                'Punktualnego przychodzenia na umówione treningi.',
                'Informowania trenera o wszelkich zmianach dotyczących stanu zdrowia.',
              ]} />
            </SubSection>

            <SubSection title="5. Informowanie o stanie zdrowia">
              <Lines items={[
                'Przed rozpoczęciem współpracy podopieczny zobowiązany jest do złożenia oświadczenia dotyczącego swojego stanu zdrowia i możliwości uczestniczenia w treningach.',
                'Podopieczny ma obowiązek poinformować trenera o chorobach, dolegliwościach, przebytych urazach oraz przyjmowanych lekach, jeżeli mogą mieć znaczenie dla bezpieczeństwa treningu.',
                'Podopieczny zobowiązany jest zgłaszać ból, zawroty głowy, duszności, osłabienie lub inne niepokojące objawy.',
                'Wszelkie nowe urazy i zmiany w stanie zdrowia należy zgłaszać przed rozpoczęciem kolejnego treningu.',
                'W przypadku wystąpienia niepokojących objawów trener ma prawo przerwać lub odmówić przeprowadzenia treningu.',
              ]} />
            </SubSection>

            <SubSection title="6. Płatności, odwoływanie i przekładanie treningów">
              <Lines items={[
                'Płatność za trening dokonywana jest po zakończeniu każdej jednostki treningowej, gotówką, BLIK-iem na numer trenera, przelewem na konto firmowe.',
                'Każdy trening należy odwołać lub przełożyć z minimum 24-godzinnym wyprzedzeniem.',
                'Odwołanie treningu z krótszym wyprzedzeniem będzie rozpatrywane indywidualnie, z uwzględnieniem przyczyny i okoliczności odwołania.',
                'Odwołanie lub przełożenie treningu odbywa się poprzez wiadomość SMS, rozmowę telefoniczną.',
                'W przypadku spóźnienia podopiecznego trening kończy się o pierwotnie ustalonej godzinie. Spóźnienie nie stanowi podstawy do przedłużenia zajęć.',
              ]} />
            </SubSection>

            <SubSection title="7. Przygotowanie do treningu i zasady higieny">
              <Lines items={[
                'Podopieczny zobowiązany jest do posiadania odpowiedniego stroju sportowego na zmianę, dostosowanego do rodzaju wykonywanych ćwiczeń.',
                'Na terenie gabinetu obowiązuje czyste, zmienione przed treningiem obuwie sportowe, przeznaczone wyłącznie do użytku wewnętrznego.',
                'Każdy podopieczny powinien posiadać własny ręcznik, wykorzystywany podczas treningu.',
                'Podopieczny zobowiązany jest do posiadania wody lub innego napoju umożliwiającego odpowiednie nawodnienie podczas wysiłku.',
                'Należy dbać o higienę osobistą oraz utrzymywać porządek w miejscu wykonywania ćwiczeń.',
              ]} />
            </SubSection>

            <SubSection title="8. Zasady bezpieczeństwa i korzystania ze sprzętu">
              <Lines items={[
                'Podopieczny może korzystać ze sprzętu treningowego pod nadzorem trenera.',
                'Samodzielne korzystanie ze sprzętu poza bezpośrednim nadzorem trenera jest możliwe wyłącznie po uzyskaniu jego uprzedniej zgody.',
                'Podopieczny zobowiązany jest do korzystania ze sprzętu zgodnie z jego przeznaczeniem oraz instrukcjami trenera.',
                'Wszelkie uszkodzenia sprzętu lub nieprawidłowości w jego działaniu należy niezwłocznie zgłaszać trenerowi.',
                'Po zakończeniu ćwiczeń podopieczny zobowiązany jest do odłożenia używanego sprzętu na wyznaczone miejsce.',
                'Podopieczny nie powinien uczestniczyć w treningu pod wpływem alkoholu, środków odurzających ani w przypadku złego samopoczucia, gorączki lub objawów infekcji.',
              ]} />
            </SubSection>

            <SubSection title="9. Osoby niepełnoletnie">
              <Lines items={[
                'Treningi osób niepełnoletnich odbywają się za wiedzą i zgodą rodzica lub opiekuna prawnego.',
                'Rodzic lub opiekun prawny zobowiązany jest do przekazania informacji o stanie zdrowia osoby niepełnoletniej oraz ewentualnych przeciwwskazaniach do aktywności fizycznej.',
                'Trener może poprosić o konsultację lekarską lub zalecenia dotyczące bezpiecznej aktywności fizycznej.',
                'Współpraca z osobą niepełnoletnią odbywa się z uwzględnieniem jej wieku, możliwości fizycznych i stopnia rozwoju.',
              ]} />
            </SubSection>

            <SubSection title="10. Zdjęcia, nagrania i dokumentacja postępów">
              <Lines items={[
                'W trakcie współpracy mogą być wykonywane zdjęcia i nagrania wideo w celu dokumentowania postępów treningowych, analizy techniki ćwiczeń oraz prowadzenia indywidualnego profilu podopiecznego.',
                'Materiały mogą być udostępniane na indywidualnym profilu podopiecznego, służącym do komunikacji i konsultacji z trenerem.',
                'Dostęp do profilu i zgromadzonych materiałów mają wyłącznie trener oraz dany podopieczny, z uwzględnieniem osób upoważnionych, jeśli takie zostaną wskazane.',
                'Wykonywanie i wykorzystywanie zdjęć oraz nagrań wymaga uprzedniej, dobrowolnej zgody podopiecznego, a w przypadku osób niepełnoletnich – odpowiedniej zgody rodzica lub opiekuna prawnego.',
                'Materiały nie są publikowane w mediach społecznościowych ani udostępniane osobom trzecim bez odrębnej zgody.',
              ]} />
            </SubSection>

            <SubSection title="11. Postanowienia końcowe">
              <Lines items={[
                'Rozpoczęcie współpracy oznacza akceptację niniejszego regulaminu.',
                'Trener zastrzega sobie prawo do odmowy przeprowadzenia treningu, jeżeli istnieje uzasadnione podejrzenie, że jego wykonanie mogłoby zagrażać zdrowiu lub bezpieczeństwu podopiecznego.',
                'Regulamin obowiązuje wszystkie osoby korzystające z usług treningowych Kacpra Dąbrowskiego.',
                'Trener zastrzega sobie prawo do wprowadzania zmian w regulaminie, o których podopieczni zostaną poinformowani.',
              ]} />
            </SubSection>
          </div>
        </Section>

        <Section title="§9. Reklamacje">
          <Items items={[
            'Reklamacje dotyczące działania Serwisu można zgłaszać na adres e-mail Usługodawcy, opisując problem i podając adres e-mail przypisany do Konta.',
            'Usługodawca rozpatruje reklamację w terminie 14 dni od jej otrzymania i odpowiada na adres e-mail, z którego ją wysłano.',
          ]} />
        </Section>

        <Section title="§10. Zakończenie współpracy i usunięcie Konta">
          <Items items={[
            'Użytkownik może w każdej chwili usunąć Konto w ustawieniach Serwisu, co jest równoznaczne z rozwiązaniem umowy o prowadzenie Konta. Usunięcie trwale kasuje dane Konta, w tym cały plan treningowy z komentarzami i zdjęciami.',
            'Po zakończeniu współpracy Trener może zablokować Konto. Zablokowane Konto nie pozwala się zalogować, a dane czekają na wypadek powrotu — najdłużej rok od zablokowania, po czym Konto i wszystkie dane usuwane są automatycznie. Wcześniejsze usunięcie następuje na prośbę wysłaną na adres e-mail Usługodawcy.',
            'Trener może też usunąć sam plan treningowy, pozostawiając Konto.',
            'Usługodawca może zablokować lub usunąć Konto, jeżeli Użytkownik rażąco narusza Regulamin, po bezskutecznym wezwaniu do zaprzestania naruszeń.',
          ]} />
        </Section>

        <Section title="§11. Dane osobowe">
          <p className="text-surface-400 leading-relaxed">
            Zasady przetwarzania danych osobowych, w tym prawo do otrzymania kopii swoich danych, opisuje{' '}
            <Link to="/polityka-prywatnosci" className="text-white underline decoration-white/30 underline-offset-4 hover:decoration-white">
              Polityka prywatności
            </Link>.
          </p>
        </Section>

        <Section title="§12. Postanowienia końcowe">
          <Items items={[
            'O zmianie Regulaminu Usługodawca informuje Użytkowników e-mailem co najmniej 14 dni przed jej wejściem w życie. Użytkownik, który nie akceptuje zmian, może usunąć Konto.',
            'Po wejściu zmian w życie Użytkownik akceptuje nową treść Regulaminu przy najbliższym wejściu do Serwisu. Do czasu akceptacji korzystanie z Konta jest wstrzymane, a dane Użytkownika pozostają bez zmian.',
            'W sprawach nieuregulowanych w Regulaminie stosuje się przepisy prawa polskiego.',
            'Postanowienia Regulaminu nie wyłączają ani nie ograniczają uprawnień konsumentów wynikających z bezwzględnie obowiązujących przepisów prawa.',
          ]} />
        </Section>

        <div className="text-center pt-4 pb-8">
          <Link
            to="/"
            className="text-sm text-surface-500 hover:text-primary-400 transition-colors"
          >
            Wróć na stronę główną
          </Link>
        </div>

      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 sm:p-8">
      <h2 className="text-display text-2xl text-white mb-5">{title}</h2>
      {children}
    </div>
  )
}

function SubSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-white font-semibold mb-3">{title}</h3>
      {children}
    </div>
  )
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1.5 list-disc list-outside pl-5 marker:text-surface-500">
      {items.map((item) => (
        <li key={item} className="text-surface-400 text-sm leading-relaxed pl-1">{item}</li>
      ))}
    </ul>
  )
}

function Lines({ items, className = '' }: { items: string[]; className?: string }) {
  return (
    <div className={`space-y-2 mb-3 ${className}`}>
      {items.map((item) => (
        <p key={item} className="text-surface-400 text-sm leading-relaxed">{item}</p>
      ))}
    </div>
  )
}

function Paragraphs({ items }: { items: string[] }) {
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <p key={i} className="text-surface-400 leading-relaxed">{item}</p>
      ))}
    </div>
  )
}

function Items({ items }: { items: string[] }) {
  return (
    <ol className="space-y-2 list-decimal list-outside pl-5 marker:text-surface-500">
      {items.map((item, i) => (
        <li key={i} className="text-surface-400 text-sm leading-relaxed pl-1">{item}</li>
      ))}
    </ol>
  )
}
