/**
 * Rejestr źródeł. Każdy zakres, każda zasada i każda lekcja wskazuje na wpis z tej listy
 * albo (zakresy wgrane przez użytkownika) podaje własne źródło w pliku z danymi.
 * Nie dopisuj tu publikacji, której treści nie sprawdzono.
 */
export type SourceType = "book" | "solver" | "math" | "user" | "article";

export interface Source {
  author: string;
  title: string;
  /** Rozdział, slajd lub część. Tylko gdy na pewno znamy miejsce. */
  chapter?: string;
  page?: string;
  url?: string;
  type: SourceType;
}

export interface RegisteredSource extends Source {
  /** Czego dotyczy źródło, własnymi słowami. */
  covers: string;
  /** Ograniczenia, o których czytelnik powinien wiedzieć. */
  note?: string;
}

export const SOURCE_TYPE_LABEL: Record<SourceType, string> = {
  book: "Książka", solver: "Solver", math: "Obliczenie", user: "Dane użytkownika", article: "Artykuł lub wykład",
};

const registry = {
  math: {
    author: "Obliczenie w aplikacji",
    title: "Kombinatoryka i rachunek prawdopodobieństwa",
    type: "math",
    covers: "Liczba kombinacji, outy, szanse trafienia, pot odds, EV calla i SPR. Każdy wynik da się sprawdzić kalkulatorem.",
  },
  equity: {
    author: "Obliczenie w aplikacji",
    title: "Equity rąk: symulacja Monte Carlo i pełne przeliczenie układów",
    type: "math",
    covers: "Szanse wygranej ręki z ręką, zakresem lub kilkoma rywalami.",
    note: "Equity przed flopem pochodzi z symulacji, więc ma błąd rzędu dziesiątych części punktu procentowego.",
  },
  nash: {
    author: "Obliczenie w aplikacji",
    title: "Równowaga Nasha w grze all-in albo fold (scripts/generate-nash.mts)",
    type: "math",
    covers: "Zakresy all-in i call all-in od 5 do 15 BB, bez ante.",
    note: "Model zakłada równe stacki, brak rake'u i tylko dwa zagrania: all-in albo fold.",
  },
  mit: {
    author: "MIT OpenCourseWare, kurs 15.S50 (2015)",
    title: "Poker Theory and Analytics: Pre-flop Analysis",
    chapter: "slajdy 31, 35 i 101–113",
    url: "https://ocw.mit.edu/courses/15-s50-poker-theory-and-analytics-january-iap-2015/8826933a49d89d788b584cdd41f69182_MIT15_S50IAP15_L4_PreFlop.pdf",
    type: "article",
    covers: "Gra all-in albo fold przy krótkim stacku i uproszczone zakresy o zadanej szerokości.",
    note: "Wykład dotyczy turniejów.",
  },
  little: {
    author: "Jonathan Little",
    title: "Wątek o grze z różnych pozycji (5.09.2023)",
    url: "https://threadreaderapp.com/thread/1699116379897786525.html",
    type: "article",
    covers: "Częstość podbijania według pozycji i wpływ głębokości stacka na jej wartość.",
  },
  angioni: {
    author: "Giovanni Angioni, PokerNews",
    title: "Poker Positions Explained: the Importance of Position in Poker",
    url: "https://www.pokernews.com/strategy/10-hold-em-tips-08-25417.htm",
    type: "article",
    covers: "Ile rąk grać z wczesnych, środkowych i późnych pozycji. Korzyść z działania na końcu.",
  },
  wilsonPosition: {
    author: "Avery Wilson, PokerNews",
    title: "Understanding the Value of Position in Poker",
    url: "https://www.pokernews.com/strategy/understanding-the-value-of-position-in-poker-27122.htm",
    type: "article",
    covers: "Pozycja a wartość ręki startowej.",
  },
  wilsonSmallBlind: {
    author: "Avery Wilson, PokerNews",
    title: "How to Play -- or Not to Play -- from the Small Blind",
    url: "https://www.pokernews.com/strategy/how-to-play-or-not-to-play-from-the-small-blind-26478.htm",
    type: "article",
    covers: "Gra z małej ciemnej.",
  },
  wilsonSpr: {
    author: "Avery Wilson, PokerNews",
    title: "Building Big Pots with Big Hands: Stack-to-Pot Ratio",
    url: "https://www.pokernews.com/strategy/building-big-pots-with-big-hands-stack-to-pot-ratio-24847.htm",
    type: "article",
    covers: "Planowanie zakładów według SPR.",
  },
  squeeze: {
    author: "PokerNews",
    title: "10 More Hold'em Tips: Making the Squeeze Play",
    url: "https://www.pokernews.com/strategy/10-more-hold-em-tips-making-the-squeeze-play-25501.htm",
    type: "article",
    covers: "Squeeze jako blef po podbiciu i callu.",
  },
  walkerSpr: {
    author: "Greg Walker, ThePokerBank",
    title: "Stack to Pot Ratio (SPR)",
    url: "https://www.thepokerbank.com/strategy/concepts/spr/",
    type: "article",
    covers: "Definicja SPR i ręce pasujące do niskiego, średniego i wysokiego SPR.",
    note: "Autor nazywa swoje progi bardzo przybliżonymi i odsyła do książki Eda Millera „Professional No-Limit Hold'em: Volume I”.",
  },
  walkerRule: {
    author: "Greg Walker, ThePokerBank",
    title: "The Rule of 4 and 2",
    url: "https://www.thepokerbank.com/strategy/mathematics/pot-odds/4-2/",
    type: "article",
    covers: "Szybkie liczenie szansy trafienia outów.",
    note: "Autor odsyła do książki Phila Gordona „Little Green Book”.",
  },
  walkerImplied: {
    author: "Greg Walker, ThePokerBank",
    title: "Implied Odds",
    url: "https://www.thepokerbank.com/strategy/mathematics/implied-odds/",
    type: "article",
    covers: "Kiedy przyszłe zakłady uzasadniają call, a kiedy nie.",
  },
  walkerReverse: {
    author: "Greg Walker, ThePokerBank",
    title: "Reverse Implied Odds",
    url: "https://www.thepokerbank.com/strategy/mathematics/reverse-implied-odds/",
    type: "article",
    covers: "Drawy, po których trafieniu nadal można dużo przegrać.",
  },
  millerMultiway: {
    author: "Ed Miller, Card Player (1.06.2013)",
    title: "Bullying Multiway Pots",
    url: "https://cardplayer.com/poker-news/15664-poker-strategy-with-ed-miller-bullying-multiway-pots",
    type: "article",
    covers: "Blefowanie w pulach wieloosobowych.",
    note: "Przykłady pochodzą z gier na żywo 2/5 dolarów w Las Vegas.",
  },
  millerFlop: {
    author: "Ed Miller, Card Player (13.10.2011)",
    title: "Four Tips for Playing the Flop",
    url: "https://www.cardplayer.com/?p=1035275",
    type: "article",
    covers: "Wielkość zakładu na flopie zależnie od tekstury boardu.",
  },
  millerTexture: {
    author: "Ed Miller, Card Player (31.10.2016)",
    title: "A Look At Board Texture",
    url: "https://www.cardplayer.com/?p=1037873",
    type: "article",
    covers: "Różnica między boardem rozłączonym a połączonym przy c-becie.",
  },
  young: {
    author: "Reid Young, Card Player (6.05.2014)",
    title: "How To Exploit A Weak Player On A Disconnected Board Texture",
    url: "https://www.cardplayer.com/?p=1036962",
    type: "article",
    covers: "Podział boardów na suche i mokre.",
  },
  headGames: {
    author: "Craig Tapscott, Card Player (26.08.2015); wypowiedzi: D. Chicotsky, R. Clinkscales, J. Tehan",
    title: "Head Games: How Do Different Board Textures on the Flop Change the Way You Continue in a Hand",
    url: "https://www.cardplayer.com/cardplayer-poker-magazines/66310-world-series-of-poker-november-nine-set-28-18/articles/22529-head-games-how-do-different-board-textures-on-the-flop-change-the-way-you-continue-in-a-hand",
    type: "article",
    covers: "Jak często rywale pasują na suchych i mokrych flopach.",
  },
} satisfies Record<string, RegisteredSource>;

export type SourceId = keyof typeof registry;
export const SOURCES: Record<SourceId, RegisteredSource> = registry;

/** „Autor, »Tytuł«, rozdział, s. X” */
export const citation = ({ author, title, chapter, page }: Source): string =>
  [author, `„${title}”`, chapter, page && `s. ${page}`].filter(Boolean).join(", ");
