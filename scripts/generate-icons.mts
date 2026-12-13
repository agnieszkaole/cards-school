/** Generuje ikony aplikacji z jednego rysunku SVG. Uruchom: npm run icons:generate */
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const SPADE =
  "M256 96c-12 52-124 112-124 196 0 46 34 76 72 76 16 0 30-6 40-16-4 34-18 56-40 68h104c-22-12-36-34-40-68 10 10 24 16 40 16 38 0 72-30 72-76 0-84-112-144-124-196z";

const icon = (radius: number, scale: number) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${radius}" fill="#3a2418"/>
  <rect x="28" y="28" width="456" height="456" rx="${Math.max(0, radius - 20)}" fill="#14513b"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -258)"><path d="${SPADE}" fill="#e2b04a"/></g>
</svg>`.trim();

mkdirSync("public/icons", { recursive: true });
const standard = icon(96, 1);
const full = icon(0, 0.8);
writeFileSync("app/icon.svg", standard + "\n");

await Promise.all([
  sharp(Buffer.from(standard)).resize(192).png().toFile("public/icons/icon-192.png"),
  sharp(Buffer.from(standard)).resize(512).png().toFile("public/icons/icon-512.png"),
  sharp(Buffer.from(full)).resize(512).png().toFile("public/icons/icon-maskable-512.png"),
  sharp(Buffer.from(full)).resize(180).png().toFile("app/apple-icon.png"),
]);
