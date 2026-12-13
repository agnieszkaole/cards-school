/**
 * Importer własnych zakresów: CSV albo JSON → data/ranges/<nazwa>.json.
 * npm run ranges:import -- plik.csv --autor "…" --tytul "…" --typ solver [--rozdzial …] [--strona …]
 *   [--id …] [--ante 0] [--turniej] [--zweryfikowany] [--nadpisz]
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, extname } from "node:path";
import { parseArgs } from "node:util";
import { parseRangeCsv, validateRangeFile, type RangeFile } from "../lib/rangeData";
import type { SourceType } from "../lib/sources";

function stop(...messages: string[]): never {
  messages.forEach((message) => console.error(message));
  process.exit(1);
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    autor: { type: "string" }, tytul: { type: "string" }, typ: { type: "string", default: "user" },
    rozdzial: { type: "string" }, strona: { type: "string" }, url: { type: "string" },
    id: { type: "string" }, ante: { type: "string", default: "0" }, turniej: { type: "boolean", default: false },
    zweryfikowany: { type: "boolean", default: false }, nadpisz: { type: "boolean", default: false },
  },
});
const [path] = positionals;
if (!path) stop('Użycie: npm run ranges:import -- plik.csv --autor "Autor" --tytul "Tytuł" --typ solver');
if (!existsSync(path)) stop(`Nie ma pliku ${path}.`);

const text = readFileSync(path, "utf8");
const name = basename(path, extname(path));
const slug = (value: string) =>
  value.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/gi, "l").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

let file: RangeFile;
if (extname(path).toLowerCase() === ".json") {
  try {
    file = JSON.parse(text.replace(/^﻿/, ""));
  } catch (error) {
    stop(`To nie jest poprawny JSON: ${(error as Error).message}`);
  }
} else {
  if (!values.autor || !values.tytul) stop("Podaj źródło: --autor i --tytul są wymagane.");
  const { spots, errors } = parseRangeCsv(text);
  if (errors.length) stop("Nie zaimportowano pliku:", ...errors.slice(0, 20).map((error) => `  - ${error}`));
  file = {
    id: slug(values.id ?? name),
    title: values.tytul,
    verified: values.zweryfikowany,
    source: {
      type: values.typ as SourceType, author: values.autor, title: values.tytul,
      ...(values.rozdzial && { chapter: values.rozdzial }),
      ...(values.strona && { page: values.strona }),
      ...(values.url && { url: values.url }),
    },
    format: { game: values.turniej ? "tournament" : "cash", ante: Number(values.ante.replace(",", ".")) },
    spots,
  };
}

const errors = validateRangeFile(file);
if (errors.length) stop("Nie zaimportowano pliku:", ...errors.slice(0, 20).map((error) => `  - ${error}`));

const target = `data/ranges/${slug(file.id)}.json`;
if (existsSync(target) && !values.nadpisz) stop(`Plik ${target} już istnieje. Dodaj --nadpisz albo wybierz inne --id.`);
writeFileSync(target, `${JSON.stringify(file, null, 2)}\n`);
console.log(`Zapisano ${target} (sytuacje: ${file.spots.length}).`);
if (!file.verified) console.log("Zakresy będą oznaczone „Przybliżenie – niezweryfikowane”. Po sprawdzeniu ustaw verified: true.");
