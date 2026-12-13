/**
 * Treść lekcji. Każdy akapit, lista i pytanie mają pole `src` ze źródłami z lib/sources.ts.
 * Nie dopisuj tu zasad bez źródła. Liczby z zakresów pobieramy z danych, a nie wpisujemy ręcznie.
 */
import { num, pct } from "./format";
import { equityVsRange } from "./preflopEquity";
import { ALL_HANDS } from "./cards";
import { getRange, type Position } from "./ranges";
import type { SourceId } from "./sources";

export type WidgetName = "position" | "stack" | "multiway" | "potOdds" | "spr" | "texture";

export type Block = { h: string } | { p: string; src: SourceId[] } | { ul: string[]; src: SourceId[] };

export interface QuizQuestion {
  question: string;
  options: string[];
  /** Indeks poprawnej odpowiedzi. */
  answer: number;
  explanation: string;
  src: SourceId[];
}

export interface Lesson {
  slug: string;
  title: string;
  lead: string;
  /** Główne źródło lekcji. Pełną listę zwraca lessonSources(). */
  source: SourceId;
  verified: boolean;
  body: Block[];
  widget: WidgetName;
  quiz: QuizQuestion[];
}

const openRange = (position: Position, stack: number, players = 9) => {
  const range = getRange({ players, position, stack, situation: { type: "open" } });
  if (!range) throw new Error(`Lekcja potrzebuje zakresu ${position} ${stack} BB.`);
  return range;
};
const callRange = (stack: number) => {
  const range = getRange({ players: 2, position: "BB", stack, situation: { type: "vsAllin", raiser: "SB" } });
  if (!range) throw new Error(`Lekcja potrzebuje obrony BB przy ${stack} BB.`);
  return range;
};
const share = (position: Position, stack: number, players?: number) =>
  pct(openRange(position, stack, players).playedPercent, 0);
const vsRandom = (hand: string) => pct((equityVsRange(hand, ALL_HANDS) ?? 0) * 100, 0);

export const LESSONS: Lesson[] = [
  {
    slug: "pozycja",
    title: "Dlaczego pozycja jest tak ważna",
    lead: "Ta sama ręka bywa foldem z UTG i all-inem z buttona.",
    source: "angioni",
    verified: true,
    widget: "position",
    body: [
      { p: "Pozycja mówi, kiedy podejmujesz decyzję względem innych. Giovanni Angioni opisuje prostą prawidłowość: najlepsi gracze rozgrywają najwięcej rąk z późnych pozycji, mniej ze środkowych, a najmniej z wczesnych. Z wczesnej pozycji działasz, nic nie wiedząc o zamiarach rywali.", src: ["angioni"] },
      { p: "Kto po flopie mówi ostatni, zwykle ma też większy wpływ na to, jak duża będzie pula.", src: ["angioni"] },
      { h: "Pozycja a siła ręki" },
      { p: "Avery Wilson idzie dalej: lepiej jest grać w pozycji niż bez niej, i to z każdą ręką, a w No-Limit Hold'em pozycja często waży więcej niż same karty. Jako przykład podaje K-10 w różnych kolorach. Bez pozycji ta ręka sprawia znacznie więcej kłopotów niż w pozycji.", src: ["wilsonPosition"] },
      { p: "Jonathan Little radzi podbijać tym częściej, im późniejszą masz pozycję. Zwraca uwagę na częsty błąd: wielu graczy gra za luźno z wczesnych miejsc i za ciasno z późnych. Dodaje też, że przewaga pozycji rośnie razem z głębokością stacków.", src: ["little"] },
      { h: "Co mówią liczby" },
      { p: `Najłatwiej zobaczyć to w grze all-in albo fold, którą da się dokładnie policzyć. Przy dziewięciu graczach i stacku 10 BB równowaga Nasha każe z UTG grać all-in z ok. ${share("UTG", 10)} rąk, z CO z ok. ${share("CO", 10)}, z buttona z ok. ${share("BTN", 10)}, a z małej ciemnej z ok. ${share("SB", 10)}. Karty są te same, zmienia się tylko liczba osób, które mogą Cię sprawdzić.`, src: ["nash"] },
      { p: "Skąd ta różnica? Para dam lub lepsza trafia się w 18 z 1326 kombinacji, czyli w ok. 1,4% rozdań. Przy ośmiu graczach za Tobą szansa, że ktoś ją ma, rośnie do ok. 10%. Przy dwóch to niecałe 3%.", src: ["math"] },
      { h: "Mała ciemna" },
      { p: "Z małej ciemnej Wilson zaleca ostrożność i selekcję rąk. Gdy ktoś podbił, woli przebicie niż samo sprawdzenie, bo call daje dużej ciemnej bardzo dobrą cenę na wejście do puli. Zaznacza jednak, że część graczy woli tam sprawdzać z rękami grywalnymi, ale nie najmocniejszymi.", src: ["wilsonSmallBlind"] },
      { p: "Zakresy z małej ciemnej w tej aplikacji dotyczą innej sytuacji: wszyscy spasowali, masz krótki stack i grasz all-in albo fold. Przeciw jednej osobie ten zakres jest szeroki.", src: ["nash"] },
    ],
    quiz: [
      { question: "Z których pozycji według Angioniego dobrzy gracze grają najwięcej rąk?", options: ["Z wczesnych", "Ze środkowych", "Z późnych"], answer: 2, explanation: "Najwięcej z późnych, mniej ze środkowych, najmniej z wczesnych.", src: ["angioni"] },
      { question: "Jak głębokość stacków wpływa na przewagę pozycji według Jonathana Little'a?", options: ["Im głębsze stacki, tym większa przewaga", "Im głębsze stacki, tym mniejsza przewaga", "Nie ma znaczenia"], answer: 0, explanation: "Głębsze stacki powiększają przewagę gracza w pozycji.", src: ["little"] },
      { question: "Co Wilson zwykle woli z małej ciemnej, gdy ktoś podbił?", options: ["Call", "Przebicie", "Nie widzi różnicy"], answer: 1, explanation: "Call daje dużej ciemnej zachęcającą cenę, dlatego lepsze jest przebicie.", src: ["wilsonSmallBlind"] },
      { question: "Dlaczego przy 10 BB z UTG grasz all-in węziej niż z buttona?", options: ["Bo UTG wpłaca większą ciemną", "Bo więcej graczy może jeszcze mieć mocną rękę", "Bo UTG ma mniejszy stack"], answer: 1, explanation: "Za UTG jest ośmiu graczy, a za buttonem tylko dwóch.", src: ["nash", "math"] },
    ],
  },
  {
    slug: "stack",
    title: "Krótki stack: all-in albo fold",
    lead: "Im mniej big blindów, tym szerzej grasz all-in.",
    source: "nash",
    verified: true,
    widget: "stack",
    body: [
      { p: "Wielkość stacka podajemy w big blindach. Tysiąc żetonów przy ciemnych 5/10 to 100 BB, a przy ciemnych 50/100 już tylko 10 BB. Liczy się stack efektywny, czyli mniejszy z dwóch stacków w rozdaniu, bo więcej i tak nie możesz wygrać ani przegrać.", src: ["math"] },
      { h: "Kiedy zaczyna się push/fold" },
      { p: "Wykład MIT używa współczynnika M, czyli stacka podzielonego przez koszt jednego okrążenia (ciemne i ante). Poniżej M równego 10 traktuje grę jako zasadniczo all-in albo fold. Bez ante okrążenie kosztuje 1,5 BB, więc M = 10 odpowiada 15 BB. Wykład dotyczy turniejów, ale sam rachunek jest taki sam w grze cash.", src: ["mit", "math"] },
      { h: "Dlaczego all-in, a nie małe podbicie" },
      { p: "All-in wygrywa na dwa sposoby: wszyscy pasują i zgarniasz ciemne albo ktoś sprawdza i rozstrzygają karty. Wykład podkreśla pierwszą część, czyli maksymalne wykorzystanie szansy na fold rywali.", src: ["mit"] },
      { h: "Co wychodzi z obliczeń" },
      { ul: [
        `Krótszy stack oznacza szerszy zakres. Z buttona przy dziewięciu graczach gramy all-in z ok. ${share("BTN", 5)} rąk przy 5 BB, ${share("BTN", 10)} przy 10 BB i ${share("BTN", 15)} przy 15 BB.`,
        `Sprawdzamy węziej, niż gramy all-in. Heads-up przy 10 BB mała ciemna pcha ok. ${share("SB", 10, 2)} rąk, a duża sprawdza ok. ${pct(callRange(10).playedPercent, 0)}. Sprawdzający nie może już wygrać foldem rywala.`,
        `Nie decyduje samo equity przeciw losowej ręce. Q3o ma go ${vsRandom("Q3o")}, a 76s tylko ${vsRandom("76s")}. Mimo to heads-up przy 10 BB z małej ciemnej pchamy 76s, a Q3o pasujemy. Gdy rywal sprawdza, ma zwykle wysokie karty, a 76s radzi sobie z nimi lepiej.`,
      ], src: ["nash", "equity"] },
      { h: "Założenia, o których trzeba pamiętać" },
      { p: "Te zakresy zakładają równe stacki, brak ante i rake'u oraz to, że wszyscy przed Tobą spasowali. Zakładają też, że rywale odpowiadają optymalnie. Gdy rywal sprawdza za rzadko albo za często, najlepszy zakres będzie inny.", src: ["nash"] },
      { h: "A głębsze stacki?" },
      { p: "Tu aplikacja celowo nie podaje zakresów. Gry z podbiciami i licytacją po flopie nie da się policzyć tak prosto, a gotowych tabel ze sprawdzonym źródłem jeszcze tu nie ma. Jedna zasada ma źródło: Jonathan Little wskazuje, że im głębsze stacki, tym więcej daje pozycja.", src: ["little"] },
    ],
    quiz: [
      { question: "Masz 80 BB, a jedyny rywal w rozdaniu 12 BB. Jaki jest stack efektywny?", options: ["80 BB", "46 BB", "12 BB"], answer: 2, explanation: "Nie możesz wygrać ani przegrać więcej niż mniejszy z dwóch stacków.", src: ["math"] },
      { question: "Grasz bez ante i masz 15 BB. Ile wynosi M?", options: ["10", "15", "22,5"], answer: 0, explanation: "15 ÷ 1,5 = 10. Okrążenie kosztuje małą i dużą ciemną, razem 1,5 BB.", src: ["mit", "math"] },
      { question: "Skracasz stack z 15 do 5 BB. Co dzieje się z zakresem all-in z buttona?", options: ["Zwęża się", "Poszerza się", "Nie zmienia się"], answer: 1, explanation: "Ciemne stanowią większą część stacka, więc warto o nie walczyć częściej.", src: ["nash"] },
      { question: "Dlaczego call all-in jest węższy niż sam all-in?", options: ["Bo sprawdzający nie może wygrać foldem rywala", "Bo sprawdzający ma mniej żetonów", "Bo tak mówią zasady gry"], answer: 0, explanation: "Pchający wygrywa też wtedy, gdy wszyscy pasują. Sprawdzającemu zostaje tylko equity.", src: ["nash", "mit"] },
    ],
  },
  {
    slug: "pule-wieloosobowe",
    title: "Gra w pulach wieloosobowych",
    lead: "Każdy kolejny rywal zabiera Ci część equity.",
    source: "millerMultiway",
    verified: true,
    widget: "multiway",
    body: [
      { p: "Para asów wygrywa z jedną losową ręką w ok. 85% przypadków. Przeciw czterem losowym rękom to już ok. 56%. Asy nadal są najlepszą ręką startową, ale im więcej osób w puli, tym częściej ktoś je wyprzedzi.", src: ["equity"] },
      { h: "Blef w kilka osób: rachunek" },
      { p: "Blef udaje się tylko wtedy, gdy spasują wszyscy. Jeśli każdy z trzech rywali pasuje niezależnie w 60% przypadków, wszyscy razem spasują w 0,6 × 0,6 × 0,6, czyli w ok. 22%. Zakład za pół puli potrzebuje 33% foldów, żeby wyszedł na zero bez żadnego equity.", src: ["math"] },
      { h: "Co na to Ed Miller" },
      { p: "Popularna rada brzmi: w kilka osób nie blefuj. Miller uważa ją za niepełną. Jego zdaniem wiele takich pul i tak kończy się przed pokazaniem kart, więc blef powinien być częścią strategii. Stawia jednak wyraźną granicę: na połączonych boardach w pulach wieloosobowych gra tylko z naprawdę mocną ręką. Opisuje gry na żywo 2/5 dolarów, więc nie przenoś tych wniosków bezkrytycznie gdzie indziej.", src: ["millerMultiway"] },
      { p: "W innym tekście pokazuje to na dwóch flopach. Na rozłączonym Q-7-2 c-bet może mieć sens nawet przeciw dwóm lub trzem rywalom. Na połączonym Q-9-6 rzadko wygrasz od razu.", src: ["millerTexture"] },
      { p: "Te dwie rzeczy się nie wykluczają. Rachunek mówi, jak często rywale muszą pasować, a Miller, na jakich boardach faktycznie pasują.", src: ["math", "millerMultiway"] },
      { h: "Squeeze" },
      { p: "Squeeze to duże przebicie po tym, jak ktoś podbił, a ktoś inny sprawdził. PokerNews opisuje go na przykładzie blefu i podkreśla, że przebicie musi być duże.", src: ["squeeze"] },
      { h: "Uważaj na słabsze drawy" },
      { p: "Greg Walker ostrzega przed dobieraniem do niskiego koloru i do dolnego końca strita. Możesz trafić i mimo to przegrać z lepszym układem. Przy dobrej cenie taki call bywa w porządku, przy złej lepiej spasować.", src: ["walkerReverse"] },
      { p: "Wykład MIT dodaje ostrożną regułę na krótki stack: sprawdzając all-in, dolicz do wymaganych 50% equity po 5 punktów procentowych za każdego gracza, który jeszcze nie podjął decyzji.", src: ["mit"] },
    ],
    quiz: [
      { question: "Każdy z dwóch rywali pasuje niezależnie w 50% przypadków. Jak często spasują obaj?", options: ["50%", "25%", "100%"], answer: 1, explanation: "0,5 × 0,5 = 0,25.", src: ["math"] },
      { question: "Co Ed Miller sądzi o zasadzie „w kilka osób nigdy nie blefuj”?", options: ["W pełni się zgadza", "Uważa ją za niepełną", "Nie wypowiada się"], answer: 1, explanation: "Według niego blef bywa potrzebny, ale nie na połączonych boardach.", src: ["millerMultiway"] },
      { question: "Na którym flopie według Millera łatwiej o udany c-bet przeciw kilku rywalom?", options: ["Q-7-2", "Q-9-6"], answer: 0, explanation: "Q-7-2 jest rozłączony. Na Q-9-6 według Millera rzadko wygrywa się od razu.", src: ["millerTexture"] },
      { question: "Dlaczego niski draw do koloru jest ryzykowny?", options: ["Ma mniej outów", "Po trafieniu możesz przegrać z wyższym kolorem", "Nie można nim sprawdzać"], answer: 1, explanation: "To odwrócone implied odds: trafiasz, a i tak płacisz lepszemu układowi.", src: ["walkerReverse"] },
    ],
  },
  {
    slug: "pot-odds",
    title: "Pot odds i implied odds",
    lead: "Prosty rachunek, który mówi, czy call się opłaca.",
    source: "math",
    verified: true,
    widget: "potOdds",
    body: [
      { p: "Pot odds to cena, jaką dostajesz na sprawdzenie. Porównujesz kwotę, którą musisz dołożyć, z pulą, o którą walczysz. Gdy Twoja szansa na wygraną jest wyższa niż ta cena i nie będzie dalszych zakładów, call zarabia w długim okresie, nawet jeśli to konkretne rozdanie przegrasz.", src: ["math"] },
      { h: "Wzór" },
      { p: "Wymagane equity = stawka do sprawdzenia ÷ (pula z zakładem rywala + Twoja stawka). W puli leży 100, rywal stawia 50. Walczysz o 150, a dokładasz 50. Dzielisz 50 przez 200 i dostajesz 25%.", src: ["math"] },
      { ul: [
        "Zakład za jedną trzecią puli wymaga 20% equity.",
        "Zakład za połowę puli wymaga 25%.",
        "Zakład za dwie trzecie puli wymaga ok. 29%.",
        "Zakład za całą pulę wymaga ok. 33%.",
      ], src: ["math"] },
      { h: "Outy" },
      { p: "Outy to karty, które dają Ci układ, na jaki czekasz. Draw do koloru ma ich 9, draw do strita z dwóch stron 8, a gutshot 4. Na flopie nie znasz 47 kart, więc draw do koloru trafia na turnie w 9 ÷ 47, czyli w ok. 19% przypadków, a do rivera w ok. 35%.", src: ["math"] },
      { h: "Zasada 2 i 4" },
      { p: "Przy stole wystarczy przybliżenie: outy razy 2 to szansa na jednej karcie, outy razy 4 to szansa od flopa do rivera. Greg Walker zwraca uwagę na częsty błąd. Mnożyć przez 4 wolno na flopie tylko wtedy, gdy na pewno zobaczysz obie karty bez dopłacania, czyli gdy rywal jest all-in.", src: ["walkerRule"] },
      { h: "Implied odds" },
      { p: "Implied odds uwzględniają pieniądze, które możesz wygrać po trafieniu. Gdy spodziewasz się ich dużo, call bywa dobry mimo zbyt słabych pot odds. Im trudniej rozpoznać Twój układ, tym lepsze implied odds. Gdy rywal nie zapłaci już nic więcej albo jest all-in, implied odds nie istnieją i zostają same pot odds.", src: ["walkerImplied"] },
      { h: "Odwrócone implied odds" },
      { p: "Walker opisuje też sytuację przeciwną: dobierasz, trafiasz i nadal przegrywasz z lepszym układem. Jako przykłady podaje słabe drawy do koloru i dolny koniec strita. Przy bardzo dobrej cenie można z nimi sprawdzać, ale gdy cena jest zła, lepszy jest fold.", src: ["walkerReverse"] },
    ],
    quiz: [
      { question: "W puli jest 60, rywal stawia 30. Jakiego equity potrzebujesz?", options: ["25%", "33%", "50%"], answer: 0, explanation: "30 ÷ (90 + 30) = 25%.", src: ["math"] },
      { question: "Ile outów ma zwykły draw do koloru?", options: ["8", "9", "13"], answer: 1, explanation: "W talii jest 13 kart koloru, a 4 z nich już widzisz.", src: ["math"] },
      { question: "Masz 8 outów na flopie i liczysz tylko turn. Jaka jest szansa trafienia?", options: ["8%", "17%", "32%"], answer: 1, explanation: "8 ÷ 47 = 17%. Skrót 8 × 2 daje 16%.", src: ["math", "walkerRule"] },
      { question: "Kiedy nie ma żadnych implied odds?", options: ["Gdy rywal jest all-in", "Gdy masz draw do koloru", "Gdy jesteś na flopie"], answer: 0, explanation: "Rywal nie ma już czym dopłacić, więc liczą się same pot odds.", src: ["walkerImplied"] },
      { question: "Kiedy wolno mnożyć outy przez 4?", options: ["Zawsze na flopie", "Na flopie, gdy zobaczysz turn i river bez dopłacania", "Na turnie"], answer: 1, explanation: "Inaczej na turnie czeka Cię kolejny zakład i płacisz za każdą kartę osobno.", src: ["walkerRule"] },
    ],
  },
  {
    slug: "spr",
    title: "SPR i planowanie rozdania",
    lead: "Jedna liczba na flopie mówi, ile zakładów dzieli Cię od all-inu.",
    source: "walkerSpr",
    verified: true,
    widget: "spr",
    body: [
      { p: "SPR to stosunek stacka do puli (z angielskiego stack-to-pot ratio). Dzielisz stack efektywny przez pulę na flopie. Gdy w puli jest 10 BB, a za Tobą zostało 60 BB, SPR wynosi 6.", src: ["walkerSpr"] },
      { h: "Trzy strefy" },
      { p: "Greg Walker dzieli SPR na trzy przedziały i przypisuje im ręce, z którymi dobrze się wtedy gra o duże pule. Sam nazywa te progi bardzo przybliżonymi i powołuje się na książkę Eda Millera „Professional No-Limit Hold'em”.", src: ["walkerSpr"] },
      { ul: [
        "Niski SPR (0–6): overpary, top para, dwie niższe pary.",
        "Średni SPR (7–16): dwie najwyższe pary, sety, mocne drawy, kolory i strity.",
        "Wysoki SPR (17 i więcej): sety, mocne drawy, wysokie kolory i wysokie strity.",
      ], src: ["walkerSpr"] },
      { h: "Skąd bierze się SPR" },
      { p: "Na SPR wpływa to, co dzieje się przed flopem. Przykład przy 100 BB: podbijasz do 2,5 BB i sprawdza tylko duża ciemna. W puli jest 5,5 BB, a za Tobą 97,5 BB, więc SPR to ok. 18. Gdyby doszło do przebicia do 10 BB i calla, w puli byłoby 20–21,5 BB przy stacku 90 BB, czyli SPR ok. 4.", src: ["math"] },
      { h: "Ile zakładów do all-inu" },
      { p: "Zakład za całą pulę i call powiększają ją trzykrotnie. Przy puli 1 stawiasz 1, potem 3, potem 9, razem 13. Dlatego SPR 13 oznacza dokładnie trzy zakłady wielkości puli, a SPR 4 dwa. Avery Wilson używa tego ciągu 13, 4, 1 do planowania rozdania: już na flopie wiesz, ile ulic zakładów zmieści się w stacku.", src: ["wilsonSpr", "math"] },
      { p: "Wilson ostrzega też przed rozdmuchiwaniem puli z top parą, gdy stacki są głębokie.", src: ["wilsonSpr"] },
      { h: "Niski SPR to nie automatyczny call" },
      { p: "Gdy rywal gra all-in, nadal licz pot odds. Przy SPR równym 1 all-in rywala jest zakładem za całą pulę, więc potrzebujesz ok. 33% equity. Przy SPR 4 all-in to czterokrotność puli i potrzebujesz już ok. 44%.", src: ["math"] },
    ],
    quiz: [
      { question: "Pula ma 20 BB, stack efektywny 50 BB. Jaki jest SPR?", options: ["0,4", "2,5", "30"], answer: 1, explanation: "50 ÷ 20 = 2,5.", src: ["walkerSpr", "math"] },
      { question: "Do której strefy Walker przypisuje top parę i overparę?", options: ["Niski SPR", "Średni SPR", "Wysoki SPR"], answer: 0, explanation: "To ręce na SPR od 0 do 6.", src: ["walkerSpr"] },
      { question: "Ile zakładów wielkości puli mieści się w SPR 13?", options: ["Dwa", "Trzy", "Trzynaście"], answer: 1, explanation: "1 + 3 + 9 = 13.", src: ["wilsonSpr", "math"] },
      { question: "SPR wynosi 1, a rywal gra all-in. Ile equity potrzebujesz?", options: ["Ok. 33%", "50%", "Ok. 20%"], answer: 0, explanation: "To zakład za całą pulę: 1 ÷ 3.", src: ["math"] },
    ],
  },
  {
    slug: "tekstury",
    title: "Tekstury boardu",
    lead: "Flop K-7-2 i flop 9-8-7 to dwie różne sytuacje.",
    source: "millerFlop",
    verified: true,
    widget: "texture",
    body: [
      { p: "Tekstura opisuje, jak wspólne karty łączą się ze sobą. Reid Young dzieli boardy na suche i mokre, czyli inaczej rozłączone i połączone. Suchy jest na przykład K♠ 7♦ 2♣: trzy kolory i rangi, które nie tworzą strita. Mokry jest 9♥ 8♥ 7♠: możliwe są gotowe strity oraz drawy do strita i koloru.", src: ["young", "math"] },
      { h: "Jak często rywal pasuje" },
      { p: "W rozmowie w Card Player Joe Tehan mówi, że c-bet na bardzo suchym boardzie dostaje dużo więcej foldów niż na boardzie pełnym drawów. Rex Clinkscales dodaje, że rywale wyjątkowo uparcie sprawdzają, gdy możliwe są jednocześnie drawy do strita i koloru.", src: ["headGames"] },
      { p: "David Chicotsky zwraca jednak uwagę, że lepsi gracze potrafią uparcie sprawdzać zarówno na bardzo mokrych, jak i na bardzo suchych flopach. Nie licz więc na automatyczny fold.", src: ["headGames"] },
      { h: "Ile postawić" },
      { p: "Ed Miller uzależnia wielkość zakładu od boardu, a nie od siły swojej ręki. Na flopach połączonych stawia blisko całej puli, a na suchych bliżej połowy. Mniejsze zakłady stosuje też na boardach sparowanych.", src: ["millerFlop"] },
      { p: "To styl jednego autora, a nie jedyna odpowiedź. Clinkscales w tej samej rozmowie w Card Player mówi, że woli mieszać bardzo małe i bardzo duże c-bety, zamiast zawsze stawiać pół puli.", src: ["headGames"] },
      { h: "Jak często trafiają się różne flopy" },
      { ul: [
        "Dwa kolory: ok. 55% flopów.",
        "Trzy różne kolory: ok. 40%.",
        "Jeden kolor: ok. 5%.",
        "Para na boardzie: ok. 17%.",
      ], src: ["math"] },
      { h: "Board sparowany w liczbach" },
      { p: "Na flopie Q-Q-5 w talii zostały dwie damy. Losowa ręka ma wśród swoich kart damę w ok. 8% przypadków. Miller zauważa przy tym, że wielu graczy wie, jak trudno tu trafić, i dlatego sprawdza częściej.", src: ["math", "millerFlop"] },
    ],
    quiz: [
      { question: "Który flop jest najbardziej suchy?", options: ["J♥ T♥ 8♠", "K♠ 7♦ 2♣", "6♣ 5♣ 4♦"], answer: 1, explanation: "Trzy różne kolory i rangi, które nie łączą się w strity.", src: ["young", "math"] },
      { question: "Od czego Ed Miller uzależnia wielkość zakładu na flopie?", options: ["Od siły swojej ręki", "Od tekstury boardu", "Od liczby wygranych rozdań"], answer: 1, explanation: "Blisko puli na połączonych flopach, bliżej połowy puli na suchych.", src: ["millerFlop"] },
      { question: "Gdzie c-bet dostaje według Joe Tehana więcej foldów?", options: ["Na bardzo suchym boardzie", "Na boardzie pełnym drawów"], answer: 0, explanation: "Tehan porównuje bardzo suche boardy z takimi, na których jest dużo drawów.", src: ["headGames"] },
      { question: "Jak często flop ma trzy karty w jednym kolorze?", options: ["Ok. 5%", "Ok. 17%", "Ok. 25%"], answer: 0, explanation: "4 × 286 ÷ 22 100 = 5,2%.", src: ["math"] },
    ],
  },
];

export const lessonBySlug = (slug: string): Lesson | undefined =>
  LESSONS.find((lesson) => lesson.slug === slug);

/** Wszystkie źródła użyte w lekcji, bez powtórzeń. */
export const lessonSources = (lesson: Lesson): SourceId[] => [
  ...new Set([
    lesson.source,
    ...lesson.body.flatMap((block) => ("h" in block ? [] : block.src)),
    ...lesson.quiz.flatMap(({ src }) => src),
  ]),
];

export type LessonProgress = Record<string, { score: number; total: number }>;
export const PROGRESS_KEY = "holdem:lekcje:v2";
export const NO_PROGRESS: LessonProgress = {};

/** SPR według stref Grega Walkera (zaokrąglony do całości). */
export function sprZone(spr: number): string {
  const rounded = Math.round(spr);
  const zone = rounded <= 6 ? "Niski SPR (0–6): overpary, top para, dwie niższe pary."
    : rounded <= 16 ? "Średni SPR (7–16): dwie najwyższe pary, sety, mocne drawy, kolory i strity."
    : "Wysoki SPR (17+): sety, mocne drawy, wysokie kolory i wysokie strity.";
  return `SPR ${num(spr)}. ${zone}`;
}
