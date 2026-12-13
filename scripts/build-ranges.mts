/**
 * Łączy data/ranges/*.json w jeden plik dla aplikacji. Uruchamia się sam przed dev, build i test,
 * więc wystarczy podmienić plik w data/ranges/. Błędny plik przerywa pracę z opisem problemu.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { validateRangeFile, type RangeFile } from "../lib/rangeData";

const FOLDER = "data/ranges";
let failed = false;
const ids = new Set<string>();

const files = readdirSync(FOLDER).filter((name) => name.endsWith(".json")).sort().flatMap((name): RangeFile[] => {
  let data: RangeFile;
  let errors: string[];
  try {
    data = JSON.parse(readFileSync(`${FOLDER}/${name}`, "utf8"));
    errors = validateRangeFile(data);
    if (ids.has(data.id)) errors.push(`Identyfikator ${data.id} jest już zajęty.`);
    ids.add(data.id);
  } catch (error) {
    errors = [`To nie jest poprawny JSON: ${(error as Error).message}`];
  }
  if (!errors.length) return [data!];
  failed = true;
  console.error(`\n${FOLDER}/${name}:`);
  errors.slice(0, 20).forEach((error) => console.error(`  - ${error}`));
  if (errors.length > 20) console.error(`  … i jeszcze ${errors.length - 20}`);
  return [];
});

if (failed) process.exit(1);
writeFileSync("lib/data/ranges.generated.json", JSON.stringify(files));
console.log(`Zakresy: ${files.map(({ id, spots }) => `${id} (${spots.length})`).join(", ")}`);
