# Audyt treści strategicznych

> **Stan po zmianach (13.12.2026).** Ten audyt opisuje wersję sprzed przebudowy. Zgodnie z decyzjami
> (cash 9-max bez ante, tylko treść ze źródłem lub obliczeniem) usunięto z aplikacji pozycje ⚠️ i ❌:
> zakresy powyżej 15 BB, obronę, squeeze, rankingi rąk i heurystyki postflop. Zakresy all-in do 15 BB
> policzono od nowa, a lekcje napisano na podstawie źródeł z `lib/sources.ts`.

Stan na 13.12.2026. Audyt opisuje kod bez żadnych zmian. Czeka na Twoje decyzje (lista na końcu).

## Najważniejsze wnioski

1. **Większość strategii nie ma źródła.** Liczby i reguły ustaliłem z ogólnej wiedzy albo przejąłem z Twojego pierwszego opisu. Nie korzystałem przy nich z żadnej książki ani solvera.
2. **Matematyka jest poprawna:** układy, equity, pot odds, outy, SPR i rachunki w lekcjach.
3. **All-iny SB kontra BB mają dobrą szerokość, ale zły skład rąk.** Policzyłem równowagę Nasha. Przy 10 BB aplikacja pasuje 76s, 65s i 54s, choć Nash gra nimi all-in, a gra Q3o i J7o, które Nash pasuje. Trener uczy więc tu błędnych decyzji.
4. **Progi SPR są sprzeczne ze znalezionym źródłem:** aplikacja ma 3 i 7, źródło 6 i 16.
5. **W heads-up jest błąd pozycji.** Aplikacja zakłada, że BB gra po flopie w pozycji przeciw SB. Przy dwóch graczach jest odwrotnie, bo SB jest wtedy buttonem.

## Jak czytać statusy

| Status | Znaczenie |
|---|---|
| ✅ ZWERYFIKOWANE | Przeczytałem źródło i potwierdza tę treść. Symbol źródła w nawiasie kwadratowym. |
| 🧮 MATEMATYKA | Wynika ze wzoru, symulacji albo obliczonego Nasha. |
| ⚠️ PRZYBLIŻENIE | Brak potwierdzenia. Może być rozsądne, ale nie mam dowodu. |
| ❌ DO USUNIĘCIA | Sprzeczne z obliczeniami albo nie do uzasadnienia w obecnej postaci. |

**Nie mam dostępu do książek z Twojej listy.** Żadnego elementu nie oznaczyłem jako ✅ na podstawie książki, której nie mogłem otworzyć. Nie podaję też rozdziałów ani stron.

### Źródła, które przeczytałem

| Symbol | Źródło | Co potwierdza |
|---|---|---|
| [MIT] | MIT OpenCourseWare, kurs 15.S50 „Poker Theory and Analytics” (2015), [wykład „Pre-flop Analysis”](https://ocw.mit.edu/courses/15-s50-poker-theory-and-analytics-january-iap-2015/8826933a49d89d788b584cdd41f69182_MIT15_S50IAP15_L4_PreFlop.pdf) | push/fold poniżej M = 10 (slajd 35), reguły all-in i calla (slajdy 101–112). Dotyczy turniejów, bez ICM. |
| [JL] | Jonathan Little, [wątek z 5.09.2023](https://threadreaderapp.com/thread/1699116379897786525.html) | z późniejszej pozycji podbija się częściej; przewaga pozycji rośnie z głębokością stacka. Bez procentów. |
| [PB-SPR] | Greg Walker, ThePokerBank, [„Stack To Pot Ratio”](https://www.thepokerbank.com/strategy/concepts/spr/) | definicja SPR i progi 0–6 / 7–16 / 17+, opisane tam jako bardzo zgrubne |
| [PN-SPR] | Avery Wilson, PokerNews, [„Stack-to-Pot Ratio”](https://www.pokernews.com/strategy/building-big-pots-with-big-hands-stack-to-pot-ratio-24847.htm) | SPR 13 = trzy zakłady wielkości puli; ostrożność z top parą przy głębokich stackach |
| [PB-42] | ThePokerBank, [„Rule of 4 and 2”](https://www.thepokerbank.com/strategy/mathematics/pot-odds/4-2/) | mnożnik 4 tylko przy all-inie na flopie, w pozostałych przypadkach 2 |
| [PN-SQ] | PokerNews, [„Making the Squeeze Play”](https://www.pokernews.com/strategy/10-more-hold-em-tips-making-the-squeeze-play-25501.htm) | czym jest squeeze i że wymaga dużego przebicia |

[PB-SPR] przypisuje SPR książce „Professional No-Limit Hold'em: Volume I” (Flynn, Mehta, Miller), a [PB-42] przypisuje zasadę 4 i 2 książce Phila Gordona „Little Green Book”. Samych książek nie widziałem.

## A. Silnik i matematyka

| ID | Plik:linia | Treść | Status | Wzór / dowód |
|---|---|---|---|---|
| A1 | lib/evaluator.ts (całość) | ranking układów | 🧮 | Zasady gry. Zgodność z niezależnym algorytmem na 5000 losowych par rąk (tests/evaluator.test.ts). |
| A2 | lib/equity.ts (symulacja) | equity graczy | 🧮 | Monte Carlo: (wygrane + udziały w remisach) ÷ liczba rozdań |
| A3 | lib/equity.ts:179 | wymagane equity | 🧮 | stawka ÷ (pula z zakładem rywala + stawka) |
| A4 | lib/equity.ts:183 | EV calla | 🧮 | equity × (pula + stawka) − stawka; bez dalszej licytacji |
| A5 | components/EquityCalculator.tsx:332 | dokładność wyniku | 🧮 | 1,96 × √(0,25 ÷ n); dla 50 000 rozdań ±0,44 pkt proc. |
| A6 | lib/data/handEquity.json | equity 169 rąk kontra losowa ręka | 🧮 | 1 mln rozdań na rękę, błąd do ok. 0,1 pkt proc. |
| A7 | lib/postflop.ts:207–214 | szansa trafienia | 🧮 | flop: outy ÷ 47; turn: outy ÷ 46; do rivera: 1 − (1 − o/47)(1 − o/46) |
| A8 | lib/postflop.ts:239 | SPR | ✅ [PB-SPR] | stack efektywny ÷ pula na flopie |
| A9 | lib/postflop.ts:480 | pot odds w trenerze | 🧮 | stawka ÷ (pula + 2 × stawka) |
| A10 | components/LessonWidgets.tsx:101 | ile dograć po trafieniu | 🧮 | x = (1 − p) × zakład ÷ p − pula − zakład. Pomija trafienie na riverze i przegrane mimo trafienia. |
| A11 | components/LessonWidgets.tsx:136–142 | liczba zakładów do all-inu | 🧮 | po sprawdzonym zakładzie 2/3 puli pula rośnie 1 + 2 × 2/3 = 2,33 raza |

## B. Zakresy preflop (lib/ranges.ts)

| ID | Linia | Treść | Status | Uzasadnienie |
|---|---|---|---|---|
| B1 | 55 | push/fold do 15 BB | ✅ [MIT] slajd 35 | Źródło: M < 10. Bez ante M = stack ÷ 1,5 BB, więc M = 10 to 15 BB. Równe 15 BB leży na granicy, a z ante próg byłby inny. |
| B2 | 56 | tryb 16–25 BB (re-shove) | ⚠️ | Próg z Twojego opisu, bez publikacji. |
| B3 | 60, 63–67, 69 | otwarcia 9 / 15 / 19 / 27 / 43 / 40 / 80% | ⚠️ | Z Twojego opisu. [JL] potwierdza tylko kierunek. Nie podano, czy to cash czy turniej, ani ante i rake'u. |
| B4 | 61, 62 | otwarcia 10,5% i 12,5% | ⚠️ | Dopisałem, żeby wypełnić luki między Twoimi liczbami. |
| B5 | 59–68 | ten sam zakres przy tej samej liczbie graczy za nami | ⚠️ | Moje założenie (np. LJ 9-max = UTG 6-max). |
| B6 | 72–77 | mnożniki 0,82 / 0,92 / 0,97 / 1 | ⚠️ | Dobrałem sam. |
| B7 | 88 | all-in SB: 73 / 58 / 47% | 🧮 | Nash: **70,6 / 57,8 / 45,5%**. Można podmienić na obliczone. |
| B8 | 81–87 | all-in przy 2–8 graczach za nami | ⚠️ | Komentarz w linii 79 nazywa je „Nash”, a **nigdy ich nie obliczono**. Przykład rozbieżności: 5% z UTG przy 15 BB, a [MIT] slajd 108 uznaje pchanie top 10% za opłacalne z każdej pozycji do M = 10. |
| B9 | 189, 303 | dobór rąk do all-inu według equity kontra losowa ręka | ❌ | Przeczy Nashowi (załącznik 1). Sprawdzają mocne ręce, a nie losowe. |
| B10 | 93 | call BB kontra all-in: 0,85 / 0,63 / 0,58 | 🧮 | Tylko SB kontra BB: aplikacja 62,3 / 36,8 / 27,3%, Nash **62,0 / 37,3 / 28,4%**. Przeciw innym pozycjom ⚠️. |
| B11 | 95–101 | mnożniki calla 0,72 / 0,93 / 0,6 i minimum 1,4% | ⚠️ | Dobrałem sam. [MIT] slajd 110 podaje inne, celowo ostrożne reguły, np. z SB 50% zakresu rywala. |
| B12 | 112–115 | obrona: 3-bet i call (16 współczynników) | ⚠️ | Dobrałem sam. |
| B13 | 118 | BB kontra SB: +6 pkt proc., „bo BB ma pozycję” | ⚠️ | Pozycja się zgadza przy 3 i więcej graczach. Wartość 6 dobrałem sam. |
| B14 | 332 | ta sama premia w heads-up | ❌ | W heads-up SB jest buttonem i to SB ma pozycję po flopie. |
| B15 | 119, 135 | limit obrony 75%, minimalny call 1,5% | ⚠️ | Dobrałem sam. |
| B16 | 122–133 | mnożniki calla według stacka | ⚠️ | Dobrałem sam. |
| B17 | 137 | re-shove = 0,9 × zakres 3-betu | ⚠️ | Dobrałem sam. |
| B18 | 140 | ręce pierwsze w obronie all-in | ⚠️ | Ręczna korekta błędu z B9. Zniknie po przejściu na Nasha. |
| B19 | 143 | pule wieloosobowe: 0,85 i 1,05 na callera | ⚠️ | Dobrałem sam. |
| B20 | 146–150 | 25% / 10% blefów i lista rąk do 3-bet blefów | ⚠️ | Dobrałem sam. |
| B21 | 154 | wielkość otwarcia 2 / 2,3 / 2,5 / 3 BB | ⚠️ | Dobrałem sam. W heads-up dodatkowo traktuje SB jak gracza bez pozycji. |
| B22 | 160–173 | ranking grywalności 169 rąk | ⚠️ | Ułożyłem ręcznie. Decyduje o każdej ręce w otwarciach i obronie. |
| B23 | 176–178 | korekty rankingu na pule wieloosobowe | ⚠️ | Dobrałem sam. |

## C. Trener preflop (lib/preflopTrainer.ts i komponenty)

| ID | Plik:linia | Treść | Status | Uzasadnienie |
|---|---|---|---|---|
| C1 | lib/preflopTrainer.ts:120, 122 | dużo graczy za Tobą = wąsko, mało = szeroko | ✅ [JL] | Potwierdzony kierunek, bez liczb. |
| C2 | :118 | SB po flopie gra bez pozycji | 🧮 | Wynika z kolejności licytacji (3+ graczy). |
| C3 | :131, 137 | BB broni szerzej, bo ma lepszą cenę | 🧮 | Otwarcie 2,5 BB: BB potrzebuje 1,5 ÷ 5,5 = 27%, BTN 2,5 ÷ 6,5 = 38%. To dowodzi ceny, nie konkretnej szerokości. |
| C4 | :133 | z SB lepiej 3-bet albo fold | ⚠️ | Z Twojego opisu. |
| C5 | :134 | pozycja poprawia opłacalność calla | ✅ [JL] | Kierunek. |
| C6 | :143 | przy kilku graczach w all-inie zakres się zwęża | ⚠️ | [MIT] wspiera ostrożność, ale nie mój współczynnik 0,6. |
| C7 | :144 | w puli wieloosobowej zyskują pary i suited | ⚠️ | Z Twojego opisu. |
| C8 | :151 | push/fold i „liczy się equity przy all-inie” | ❌ | Push/fold jest potwierdzony (B1), ale zdanie pomija fold equity, które [MIT] nazywa najważniejszym czynnikiem. |
| C9 | :153, 155, 156 | zdania o krótkim, średnim i głębokim stacku | ⚠️ | Ogólne zasady bez źródła. |
| C10 | :158–159 | „top X% rąk” | ⚠️ | Procent zależy od rankingów B9, B22 i B23. |
| C11 | :161–162 | „3-bet jako półblef, ręka blokuje mocne układy” | ❌ | Etykieta wynika z progu 1,6, który wymyśliłem, a nie z analizy ręki. Blokery mają tylko niektóre z tych rąk (np. 86s nie). |
| C12 | components/PreflopTrainer.tsx (ocena) | jedna poprawna akcja | ⚠️ | Ocena „Nie tym razem” opiera się na zakresach oznaczonych ⚠️ i ❌. |
| C13 | components/RangeExplorer.tsx:16–18 | opisy trybów | ⚠️ | Jak B1 i B2; pierwszy opis jest zgodny z [MIT]. |
| C14 | app/page.tsx:42–45 | KJo: z UTG fold, z buttona raise | ⚠️ | Wynika z B3 i B22. |

## D. Trener postflop (lib/postflop.ts)

Cały moduł jest oznaczony w aplikacji jako heurystyka. Mimo to ocenia odpowiedzi jako dobre lub złe, więc każda reguła potrzebuje źródła.

| ID | Linia | Treść | Status | Uzasadnienie |
|---|---|---|---|---|
| D1 | 28–52 | fakty o boardzie: kolory, para, możliwe strity | 🧮 | Liczenie kart. |
| D2 | 37–40 | punktacja suchy / średni / mokry | ⚠️ | Pojęcia są powszechne, punktacja jest moja. |
| D3 | 89, 198–202 | progi siły ręki 94% i 82% | ⚠️ | Dobrałem sam. |
| D4 | 189–197 | siła ręki względem losowych rąk | ⚠️ | Rachunek poprawny, ale to zła miara przeciw rywalowi, który stawia. |
| D5 | 265–280 | losowane pule, stacki i zakłady | ⚠️ | Parametry ćwiczeń, nie strategia. Nie odtwarzają prawdziwych rozdań. |
| D6 | 322–327 | SPR do 3 i top para: bet 66% | ⚠️ | [PB-SPR] zalicza top parę do rąk na niski SPR, ale jako niski podaje 0–6. Wielkość zakładu bez źródła. |
| D7 | 328–351 | mocna ręka: 33% na suchym, 66% na mokrym i w puli wieloosobowej, 33% na monotonicznym | ⚠️ | W sieci częsta zasada, ale co do boardów monotonicznych strony sobie przeczą (decyzja 5). |
| D8 | 352–357 | combo draw: bet 66% | ⚠️ | Brak źródła. |
| D9 | 358–374 | średnia ręka: check lub bet 33% | ⚠️ | Brak źródła. |
| D10 | 375–391 | półblefy flush draw i OESD | ⚠️ | Pojęcie znane, konkretne wielkości bez źródła. |
| D11 | 392–397 | c-bet 33% na boardzie z królem lub asem | ⚠️ | Brak źródła. |
| D12 | 398–403 | słaba ręka: check | ⚠️ | Brak źródła. |
| D13 | 416–430 | raise lub call mocną ręką | ⚠️ | Brak źródła. |
| D14 | 433 | przy SPR do 1,5 liczymy obie karty | ❌ | Sprzeczne z [PB-42]: obie karty liczy się tylko przy all-inie. Zawyża equity drawów. |
| D15 | 435 | implied odds: +8 i +4 pkt proc. od SPR 4 | ❌ | Liczby zmyślone przeze mnie. Można zastąpić wzorem z A10. |
| D16 | 434, 436 | każdy out wygrywa | ⚠️ | Zawyża wartość drawów, np. do niskiego koloru. |
| D17 | 438–443 | combo draw: raise przeciw każdemu zakładowi | ⚠️ | Brak źródła. |
| D18 | 444–457 | średnia ręka: limity 50 / 75 / 100% puli | ⚠️ | Dobrałem sam. Nie wynikają z pot odds. |
| D19 | 458–467 | draw: call, gdy equity przekracza cenę | 🧮 | Zasada poprawna, ale wynik psują D14 i D15. |
| D20 | 468–470 | lekki call przeciw małemu zakładowi | ⚠️ | Progi dobrałem sam. |
| D21 | 506–507, 512–513 | opisy pozycji i liczby rywali | ⚠️ | Mniejsza skuteczność blefu przeciw kilku osobom to 🧮 (iloczyn szans na fold). Reszta bez źródła. |
| D22 | 518–520 | opisy SPR: do 3, do 7, powyżej | ❌ | Progi sprzeczne z [PB-SPR] i z lekcją E5 (tam średni zaczyna się od 4). |

## E. Lekcje i quizy (lib/lessons.ts)

### E1. Pozycja

| ID | Linia | Treść | Status | Uzasadnienie |
|---|---|---|---|---|
| E1a | 30, 48 | kto działa później, ma więcej informacji; button ostatni po flopie | 🧮 | Wynika z zasad. |
| E1b | 32, 47 | UTG węziej niż BTN | ✅ [JL] | Kierunek. Liczby 9% i 43% jak B3: ⚠️. Szansa na QQ+ u jednej z 8 osób to ok. 10%. |
| E1c | 33 | button częściej wygrywa bez pokazania kart | ⚠️ | Brak danych. |
| E1d | 33 | „mała ciemna po flopie zawsze mówi pierwsza” | ❌ | Nieprawda w heads-up. |
| E1e | 36–38 | jakie ręce z jakich pozycji | ⚠️ | Z rankingu B22. |
| E1f | 39, 50 | SB: 3-bet albo fold | ⚠️ | Jak C4. |
| E1g | 40, 49 | BB ma lepszą cenę | 🧮 | Jak C3. |
| E1h | 43 | przykład KJo | ⚠️ | Brak obliczeń, można je dodać. |

### E2. Stack

| ID | Linia | Treść | Status | Uzasadnienie |
|---|---|---|---|---|
| E2a | 59, 74 | stack w BB, stack efektywny | 🧮 | Wynika z zasad. |
| E2b | 61, 75 | małe pary i łączniki zyskują przy głębokim stacku | ⚠️ | Szansa na seta lub lepiej na flopie (11,8%) nie zależy od stacka 🧮. Reszta bez źródła. |
| E2c | 63, 76 | 16–40 BB: mniejsze otwarcia, re-shove | ⚠️ | Jak B2. |
| E2d | 65 | push/fold do 15 BB | ✅ [MIT] slajd 35 | Podobne uzasadnienie: po podbiciu cena calla jest zbyt dobra, by spasować. |
| E2e | 67 | krótszy stack = szerszy all-in | 🧮 | Nash SB: 70,6% → 57,8% → 45,5% dla 5 / 10 / 15 BB |
| E2f | 69 | sprawdza się ciaśniej, niż pcha | 🧮 | Nash: 62,0 / 37,3 / 28,4% dla 5 / 10 / 15 BB. Uwaga: przy bardzo krótkich stackach [MIT] slajd 112 podaje odwrotnie. |
| E2g | 68, 71 | „A5o zyskuje, 76s traci”; suited ustępują asom i królom | ❌ | Nash SB przy 10 BB gra all-in obiema rękami. Lekcja opisuje błąd B9. |
| E2h | 71 | „decyduje o większości decyzji w końcowej fazie” | ❌ | Twierdzenie bez żadnych danych. |
| E2i | 77 | quiz: A5o lepsze niż 76s na all-in z BTN | ⚠️ | Equity kontra losowa ręka 57,6% i 45,4% 🧮, ale to nie dowód. Trzeba policzyć dla BTN. |

### E3. Pule wieloosobowe

| ID | Linia | Treść | Status | Uzasadnienie |
|---|---|---|---|---|
| E3a | 86 | AA: 85% i ok. 56% przeciw czterem | 🧮 | Symulacja: 85,2% i 55,8% |
| E3b | 86 (koniec) | „często wystarczy para” | ⚠️ | Do policzenia albo do usunięcia. |
| E3c | 88, 90, 103 | zyskują pary i asy suited, tracą KTo i QJo | ⚠️ | Da się częściowo sprawdzić symulacją. |
| E3d | 93, 104 | iloczyn szans na fold | 🧮 | 0,6³ = 21,6%; 0,5² = 25% |
| E3e | 94–96, 105 | zasady gry po flopie | ⚠️ | Brak źródła. |
| E3f | 99 | definicja squeeze, wymaga dużego przebicia | ✅ [PN-SQ] | |
| E3g | 99 | squeeze „głównie dla wartości” | ❌ | [PN-SQ] przedstawia squeeze jako blef. Nie mam źródła na moją wersję. |
| E3h | 99, 106 | wielkość: 3× + jedno podbicie za callera | ⚠️ | Źródła się różnią (decyzja 6). |
| E3i | 100 | cena calla poprawia się z każdym callerem | 🧮 | W puli jest więcej przy tej samej stawce. |

### E4. Pot odds

| ID | Linia | Treść | Status | Uzasadnienie |
|---|---|---|---|---|
| E4a | 115–122, 133 | wzór i wartości 20 / 25 / 29 / 33% | 🧮 | z ÷ (1 + 2z), gdzie z to zakład jako część puli |
| E4b | 125, 134, 135 | outy 9 / 8 / 4, szanse trafienia | 🧮 | 9 outów: 19,1% i 35,0%; 8 outów: 17,0% i 31,5% |
| E4c | 125, 137 | kiedy mnożyć przez 4 | ✅ [PB-42] | |
| E4d | 127, 136 | implied odds | ⚠️ | Rachunek 25 − 19 = 6 to 🧮. Warunki z głębokością stacka i ukrytym drawem bez źródła. Możliwe źródło: Sklansky, „The Theory of Poker” (do sprawdzenia). |
| E4e | 129 | odwrócone implied odds | ⚠️ | Jak wyżej. |

### E5. SPR

| ID | Linia | Treść | Status | Uzasadnienie |
|---|---|---|---|---|
| E5a | 146, 163 | definicja i obliczenie | ✅ [PB-SPR] | |
| E5b | 149–151 | strefy: do 3, 4–7, powyżej 7 | ❌ | [PB-SPR]: 0–6, 7–16, 17+. Dodatkowo w lekcji brakuje wartości między 3 a 4. |
| E5c | 154 | SPR ok. 18 / 4 / poniżej 2 | 🧮 | 97,5 ÷ 5,5 = 17,7; ok. 90 ÷ 20 = 4,5; ok. 76 ÷ 48 = 1,6. Wielkości podbić są założeniem. |
| E5d | 155, 165 | małe pary i łączniki wolą wysoki SPR | ✅ [PB-SPR] | Częściowo: źródło wymienia sety i mocne drawy przy wysokim SPR. |
| E5e | 157 | 3× i 2,3×; SPR 4 = 2 zakłady, SPR 13 = 3 | 🧮 | 1 + 3 = 4; 1 + 3 + 9 = 13, zgodnie z [PN-SPR] |
| E5f | 159 | „najczęstsze błędy” | ❌ | Nie mam danych o częstości błędów. Ostrożność z jedną parą przy głębokim stacku potwierdza [PN-SPR]. |
| E5g | 164 | SPR 2 i top para: gra o stack | ✅ [PB-SPR] | Top para jest na liście rąk na niski SPR. |
| E5h | 166 | 3-bet i call obniża SPR | 🧮 | Większa pula, mniejszy stack. |

### E6. Tekstury

| ID | Linia | Treść | Status | Uzasadnienie |
|---|---|---|---|---|
| E6a | 175, 183, 194 | czym jest tekstura, możliwy kolor, suchy board | 🧮 | Opis kart. |
| E6b | 177 | suchy board: mały zakład, częsty blef | ⚠️ | Jak D7. |
| E6c | 177 | „kto prowadzi na flopie, zwykle prowadzi na riverze” | ⚠️ | Da się policzyć. |
| E6d | 179, 195 | mokry board: od 2/3 puli | ⚠️ | Jak D7. |
| E6e | 181, 196 | na QQ5 trójka jest rzadka | 🧮 | Losowa ręka ma damę w 8,1% przypadków. Skuteczność małych blefów ⚠️. |
| E6f | 183 | mniejsze zakłady na monotonicznych | ⚠️ | Strony sobie przeczą (decyzja 5). |
| E6g | 185, 197 | komu pasuje A-K-5 i 7-6-5 | ⚠️ | Da się policzyć, gdy będą potwierdzone zakresy. |

## F. Inne miejsca

| ID | Plik:linia | Treść | Status | Uzasadnienie |
|---|---|---|---|---|
| F1 | README.md:75 | zakresy all-in to „przybliżenie tabel Nasha” | ❌ | Prawda tylko dla szerokości SB i BB (B7, B10). |
| F2 | tests/strategy.test.ts:24–26 | testy pilnują procentów z B3 | ⚠️ | Utrwalają liczby bez źródła. |
| F3 | components/EquityCalculator.tsx:39, 92 | przykładowe zakresy rywala | ⚠️ | Wartości startowe, ale użytkownik może uznać je za zalecane. |
| F4 | app/postflop/page.tsx:13–14 | „To heurystyki, a nie wyniki solvera” | 🧮 | Prawdziwy opis aplikacji, zostaje. |

## Załącznik 1. Obliczony Nash: SB kontra BB

**Metoda:** tylko all-in albo fold, bez ante, rake'u i ICM; stack liczony razem z ciemną. Equity wszystkich par ze 169 rąk z symulacji (8000 rozdań na parę), z uwzględnieniem blokerów. Równowaga z 4000 kroków metody fictitious play.

EV all-inu = P(fold) × 1 + P(call) × (2 × S × equity − S); SB pcha, gdy EV > −0,5. BB sprawdza, gdy 2 × S × equity − S > −1.

| Stack | SB all-in: Nash | SB: aplikacja | BB call: Nash | BB: aplikacja |
|---|---|---|---|---|
| 5 BB | 70,6% | 72,9% | 62,0% | 62,3% |
| 10 BB | 57,8% | 58,1% | 37,3% | 36,8% |
| 15 BB | 45,5% | 46,8% | 28,4% | 27,3% |

Różnice w składzie all-inu SB:

| Stack | Nash gra, aplikacja pasuje | Aplikacja gra, Nash pasuje |
|---|---|---|
| 5 BB | 74s 64s 54s 53s 43s 76o | 93s 96o T5o T4o J3o J2o |
| 10 BB | T5s T4s 95s 86s 85s 76s 75s 74s 65s 64s 54s 53s 97o 87o 76o | J2s J7o J6o T7o Q6o Q5o Q4o Q3o |
| 15 BB | 22 T6s 97s 96s 87s 86s 85s 76s 75s 65s 64s 54s T8o 98o | Q4s Q3s Q8o Q7o Q6o J8o K5o K4o K3o |

**Ograniczenie:** ręce tuż przy granicy mogą się zmienić przy dokładniejszym liczeniu. Wynik zgadza się z regułą [MIT] (ok. 50% przy M = 10), ale nie porównałem go jeszcze z opublikowaną tabelą ręka po ręce.

## Decyzje, których potrzebuję

1. **Format gry.** Cash czy turniej? Z ante czy bez? 6-max czy 9-max jako podstawa? [MIT] i większość tabel push/fold dotyczą turniejów, a Twoje otwarcia wyglądają na cash.
2. **Otwarcia i obrona powyżej 15 BB (B2–B6, B12–B23).** Czy masz eksport z solvera lub tabele z własnej licencji? Skąd pochodzą procenty z pierwszego opisu (9, 15, 19, 27, 43, 40, 80)? Bez pliku zostaną z etykietą „Przybliżenie – niezweryfikowane”.
3. **All-iny do 15 BB.** Czy zastąpić SB kontra BB obliczonym Nashem? Czy policzyć też stoły 3–9-osobowe? To większe obliczenie i wymaga uproszczenia, np. pominięcia sytuacji, w których sprawdza więcej niż jedna osoba.
4. **Progi SPR.** Źródła podają różne wartości:
   - aplikacja: do 3 / 4–7 / powyżej 7 (bez źródła),
   - [PB-SPR]: 0–6 / 7–16 / 17+.

   Którą wersję przyjąć? Jeśli masz „Professional No-Limit Hold'em”, najlepiej sprawdzić w książce.
5. **Zakłady na boardach monotonicznych.** W wynikach wyszukiwania, których nie czytałem w całości, jedne strony zalecają mały zakład, inne głównie check. Czy masz Acevedo lub Jandę, żeby to rozstrzygnąć?
6. **Wielkość squeeze'u.** Wyniki wyszukiwania (też niezweryfikowane) podają 4–5× w pozycji i 5–6× bez pozycji albo 3× i do 4×, zwykle plus jedno podbicie za callera. Którą wersję przyjąć?
7. **Trener postflop.** Prawie wszystkie reguły są ⚠️. Możliwości:
   - a) zostawić z etykietą i nie oceniać odpowiedzi jako złych,
   - b) ograniczyć do tego, co da się policzyć: outy, pot odds, equity przeciw podanemu zakresowi,
   - c) wyłączyć do czasu, aż dostarczysz źródła.

   Polecam b.
8. **Dopuszczalne źródła.** Czy akceptujesz [MIT], [JL], ThePokerBank i PokerNews? Dwóch ostatnich typów (portale) nie ma na Twojej liście. Jeśli nie, ich ✅ zmienię na ⚠️.
9. **Elementy ❌.** Czy usunąć je wszystkie, a tam, gdzie się da, zastąpić obliczeniami?
10. **Książki.** Które z listy masz? Dla każdej wystarczy, że podasz mi własne streszczenie potrzebnego fragmentu i numer strony.
