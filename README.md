# Szkoła Hold'em

Aplikacja do nauki strategii No-Limit Texas Hold'em. Uczy decyzji zależnych od pozycji, liczby
graczy, stacka i siły kart. Działa w całości w przeglądarce: bez backendu, bez zewnętrznych API,
także offline.

> Aplikacja edukacyjna. Nie używaj podczas gry online (RTA).

Każda zasada i każdy zakres ma źródło: obliczenie albo publikację. Pełna lista jest w aplikacji pod
adresem `/zrodla`.

## Uruchomienie

Wymagany Node.js 22 lub nowszy.

```bash
npm install
npm run dev        # http://localhost:3000
```

| Polecenie | Co robi |
| --- | --- |
| `npm run build` i `npm start` | wersja produkcyjna (tylko ona ma tryb offline) |
| `npm test` | testy Vitest |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript (strict) |
| `npm run ranges:import -- plik.csv …` | dodaje własne zakresy (opis niżej) |
| `npm run nash:generate` | liczy od nowa zakresy all-in do 15 BB (kilkanaście minut, wszystkie rdzenie) |
| `npm run icons:generate` | generuje ikony PWA |

## Wdrożenie na Vercel

1. Wypchnij projekt do repozytorium Git (GitHub, GitLab lub Bitbucket).
2. Na [vercel.com/new](https://vercel.com/new) zaimportuj repozytorium.
3. Zostaw domyślne ustawienia Next.js i kliknij **Deploy**. Zmienne środowiskowe nie są potrzebne.

Bez repozytorium wystarczy `npx vercel`, a potem `npx vercel --prod`.

## Zakresy preflop

Zakresy leżą w plikach [`data/ranges/*.json`](data/ranges). Aplikacja pokazuje tylko te sytuacje,
które są w plikach, i niczego nie dopowiada. Po podmianie lub dodaniu pliku uruchom ponownie
`npm run dev` albo `npm run build`. Kodu nie trzeba zmieniać, a błędny plik zatrzyma uruchomienie
z opisem problemu.

Na start jest jeden plik, `nash-push-fold.json`: all-in albo fold przy 5, 8, 10, 12 i 15 BB.
Policzył go `scripts/generate-nash.mts`, a założenia są opisane w pliku i w aplikacji.

### Import z CSV

```bash
npm run ranges:import -- moje.csv --autor "Autor lub solver" --tytul "Tytuł" --typ solver
```

```csv
players,position,stack,situation,raiser,callers,action,hands,frequency,raise_to
9,UTG,100,open,,,raise,"(zakres z Twojego źródła)",100,2.5
9,BB,100,vsRaise,CO,0,call,"(zakres z Twojego źródła)",100,2.5
```

| Kolumna | Znaczenie |
| --- | --- |
| `players` | liczba graczy przy stole, 2–9 |
| `position`, `raiser` | UTG, UTG+1, UTG+2, LJ, HJ, CO, BTN, SB, BB |
| `stack` | stack efektywny w BB |
| `situation` | `open` (nikt nie wszedł), `vsRaise` (ktoś podbił), `vsAllin` (ktoś gra all-in) |
| `callers` | ilu graczy sprawdziło przed Tobą; puste = 0 |
| `action` | `raise`, `call`, `allin` albo `fold`; ręce niewymienione to fold |
| `hands` | jedna ręka lub zapis zakresu: `TT+, A2s+, 76s-54s` (z przecinkami w cudzysłowie) |
| `frequency` | opcjonalnie: jak często, w procentach; puste = 100 |
| `raise_to` | opcjonalnie: do ilu BB jest podbicie |

Przy strategii mieszanej podaj kilka wierszy z różną częstością. Aplikacja zachowa najczęstszą
akcję. Działa też CSV z polskiego Excela (średnik i przecinek dziesiętny).

Opcje importera:

- `--typ`: `book`, `solver`, `math`, `user` (domyślnie) albo `article`,
- `--rozdzial`, `--strona`, `--url`: dokładniejsze miejsce w źródle,
- `--id`: nazwa pliku wynikowego,
- `--ante 0.125`, `--turniej`: format gry,
- `--zweryfikowany`: bez tej opcji zakres ma widoczny znacznik „Przybliżenie – niezweryfikowane”,
- `--nadpisz`: zastępuje istniejący plik.

### Format JSON

Importer przyjmuje też gotowy plik JSON. Możesz go również wrzucić ręcznie do `data/ranges`.

```json
{
  "id": "moj-solver",
  "title": "Nazwa widoczna w aplikacji",
  "source": { "author": "…", "title": "…", "chapter": "…", "page": "…", "type": "solver" },
  "verified": false,
  "format": { "game": "cash", "ante": 0 },
  "spots": [
    {
      "players": 9, "position": "BTN", "stack": 100,
      "situation": { "type": "vsRaise", "raiser": "CO", "callers": 0 },
      "actions": { "raise": "…", "call": "…" },
      "raiseTo": 2.5
    }
  ]
}
```

`chapter`, `page`, `raiseTo` i `ev` (169 wartości w BB, po jednej na rękę) są opcjonalne. Gdy dwa pliki
opisują tę samą sytuację, pierwszeństwo mają kolejno typy: `user`, `solver`, `book`, `article`, `math`.

Wgrywaj tylko materiały, do których masz prawo. Przed publikacją aplikacji sprawdź, czy licencja
Twojego solvera lub książki pozwala udostępniać te tabele.

## Gdzie co zmienić

- źródła: `lib/sources.ts`,
- lekcje i quizy: `lib/lessons.ts` (każdy akapit wymaga pola `src`),
- zadania trenera postflop: `lib/postflop.ts`,
- kolory i animacje: `app/globals.css`.

## Struktura

```
app/          trasy: /, /lekcje, /zakresy, /trener, /postflop, /equity, /zrodla
components/   interfejs
data/ranges/  zakresy preflop (JSON)
lib/          logika bez Reacta: karty, ewaluator, equity, zakresy, trenerzy
scripts/      generowanie danych i ikon
tests/        testy Vitest
public/sw.js  tryb offline
```

## Ograniczenia

- Brak zakresów powyżej 15 BB, dopóki nie wgrasz własnych.
- Zakresy all-in zakładają równe stacki, brak ante i rake'u oraz najwyżej trzy osoby w puli.
- Każda ręka ma jedną akcję (bez strategii mieszanych).
- Trener postflop liczy outy, pot odds i call przeciw podanemu zakresowi. Nie ocenia zakładów ani blefów.
- Wyniki i postęp są zapisane w `localStorage`, więc nie przenoszą się między urządzeniami.
