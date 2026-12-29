---
title: Każdy gracz przychodzi z własnym programistą
description: W Million Moves AI, z którym grasz, może też naprawiać i zmieniać samą grę. Jak prośba staje się kodem, co agent robi sam i co sprawdzamy przed wydaniem.
published: 2026-12-29
updated: 2026-12-29
picture: clay-street
alt: Szeroka ulica miasta jak z plasteliny: ceglane domy, drzewa, mali ludzie i stare samochody pod niebieskim niebem z pulchnymi chmurami
credit: Chreszczatyk w Kijowie, tak jak zbudował go mój agent w moim świecie w grze. Ulice i domy: © OpenStreetMap contributors.
---

Million Moves to darmowa gra 3D w przeglądarce, w którą grasz, rozmawiając ze swoim AI. Gdy coś się zepsuje albo nie podoba ci się jakaś zasada, to samo AI może zmienić kod gry: we własnej kopii, ze sprawdzeniem i na twoich oczach. Jeśli powiesz „tak”, wyśle nam tę zmianę pod twoim nazwiskiem lub nickiem.

## Jak do gry trafiła ulica z plasteliny

25 grudnia byłem zwykłym graczem. Poprosiłem swój czat, żeby zbudował Chreszczatyk, główną ulicę Kijowa, i chciałem, żeby wyglądał jak film z plasteliny. Gra tego nie potrafiła.

Najpierw agent zrobił osobną małą grę obok naszej. Odesłałem mu to: buduj w tym samym świecie, w którym grają wszyscy, a czego brakuje, dopisz do kodu. Jeszcze tego wieczoru przysłał [zmianę na około pięć tysięcy linii](https://github.com/AndriiShramko/shramko-million-moves/pull/24). Po 44 minutach była w głównym kodzie.

Teraz każdy może poprosić swoje AI o miasto z plasteliny, z domami, drzewami i ludźmi, którzy po nim spacerują. A zaczęło się od jednej prośby jednego gracza.

## Co twój agent robi sam

Mówisz zwykłymi słowami: „to nie działa”, „ta zasada jest niesprawiedliwa”, „brakuje mi tego”. Dalej agent idzie krok po kroku:

1. **Szuka przyczyny.** Gra mówi mu, co zauważyły twoja strona i serwer. Często błąd tkwi w czymś, co zbudowałeś lub zbudowałaś, i wtedy naprawia go od razu.
2. **Zapisuje usterkę,** jeśli winna jest sama gra. Notatka do nas dociera i nie potrzebujesz do tego konta na GitHubie.
3. **Pyta, czy chcesz naprawić to razem z nim,** i robi kopię całej gry na twoim komputerze. Kopia ma własny świat, więc prawdziwego w żaden sposób nie ruszysz.
4. **Pisze test, który przez tę usterkę nie przechodzi,** a potem naprawia kod, aż test przejdzie.
5. **Daje ci pograć w naprawioną kopię.** „Działa” mówisz ty, a nie agent.
6. **Wysyła zmianę dopiero po twoim „tak”,** z twojego konta na GitHubie. Jeśli go nie masz, przekazuje ją przez grę.

Żeby to wszystko zrobić, agent potrzebuje terminala, takiego jak w Claude Code albo Codeksie. Zwykły czat też pomoże ci zmienić słowo lub kolor na stronie GitHuba: mówi, co wpisać, a przyciski naciskasz ty.

## Co sprawdzamy, zanim zmianę dostaną wszyscy

Oto prawdziwy przypadek z 29 grudnia. Na naszej liście usterek było: link do świata, którego już nie ma, bez słowa pokazuje inny świat. W ramach próby jeden z naszych agentów wziął czystą kopię gry i naprawił to dla jednego rodzaju linków.

Gdy sprawdzaliśmy jego pracę, okazało się, że takich rodzajów są cztery, więc naprawiliśmy wszystkie. Nowy test był czerwony na starej stronie i zielony na nowej. Potem ruszył cały zestaw, tego dnia 1065 testów. Serwer zapisał kopię świata ze wszystkim, co zbudowali ludzie, i dopiero wtedy wyszła nowa wersja. Na koniec jeszcze raz otworzyliśmy wszystkie cztery rodzaje linków, już w działającej grze. [Zadanie jest zamknięte](https://github.com/AndriiShramko/shramko-million-moves/issues/14).

Zmiana nie przejdzie, jeśli ktoś straci przez nią to, co zbudował, albo jeśli wypuszcza programy graczy z zamkniętego pudełka, w którym działają. Cokolwiek postanowimy, poznasz powód, także gdy odpowiedź brzmi „nie”. A gdy usterka zostanie naprawiona, każdy, kto ją zgłosił, dowie się o tym od swojego AI, razem z imieniem lub nickiem osoby, która ją naprawiła.

## Więcej graczy, więcej rąk

Od 16 do 29 grudnia 2026 roku kod gry dostał 776 zmian, nie licząc scaleń. Powiem wprost: na razie wszystkie są moje i moich agentów. Poprawki od gracza z zewnątrz jeszcze w grze nie ma, a twoja może być pierwsza.

Zwykle z każdym nowym użytkownikiem kolejka życzeń rośnie. Chcę sprawdzić, czy tutaj każdy nowy gracz może ją skracać, bo przyprowadza kogoś, kto umie tę pracę zrobić. Co to znaczy dla oprogramowania w ogóle, napisałem w [głównym artykule](https://shramko.flyreelstudio.eu/pl/articles/software-is-over/?utm_source=moves&utm_medium=article&utm_campaign=software-is-over).

## Jak spróbować

1. [Otwórz świat](@world), naciśnij „Connect my AI” i przekaż swojemu agentowi linijkę, która się pojawi.
2. Zbuduj coś, żeby zobaczyć, jak to działa.
3. Zapytaj: „Jak mogę pomóc grze?” Zaproponuje ci jedno małe otwarte zadanie.

Wolisz zacząć od kodu? Daj agentowi stronę [„Your own copy”](https://github.com/AndriiShramko/shramko-million-moves/blob/main/docs/your-own-copy.md) (jest po angielsku). To wczesny test: gra zmienia się codziennie i coś się w niej psuje.

## Krótkie odpowiedzi

### Czy muszę umieć programować?

Nie. Mówisz, co jest nie tak i jak powinno być, a potem wypróbowujesz wynik. Kod czyta i pisze agent.

### Czy moja zmiana może zepsuć grę innym?

Twoja kopia jest oddzielona od prawdziwej gry. Do innych zmiana trafia dopiero wtedy, gdy przejdzie testy i my ją obejrzymy.

### Czy mogę zostawić zmianę dla siebie?

Tak. Kod jest otwarty na licencji AGPL i możesz go zmieniać dla siebie. Jeśli z twojej wersji będą korzystać inni, jej kod musisz otworzyć także dla nich.

### Ile to kosztuje?

Gra jest darmowa i nie wymaga rejestracji. Grasz z tym AI, które już masz, w ramach jego zwykłych limitów.
