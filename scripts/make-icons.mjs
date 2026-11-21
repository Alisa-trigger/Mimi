// Generates PNG app icons from an SVG (placeholder mascot). Run: node scripts/make-icons.mjs
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const svg = (pad) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#e1ece3"/>
  <g transform="translate(${pad} ${pad}) scale(${(512 - pad * 2) / 96})">
    <ellipse cx="48" cy="56" rx="34" ry="28" fill="#fffdf8"/>
    <circle cx="30" cy="48" r="16" fill="#fffdf8"/>
    <circle cx="66" cy="46" r="18" fill="#fffdf8"/>
    <path d="M36 52q4 4 8 0M54 52q4 4 8 0" stroke="#2f332e" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <path d="M46 60l4 3 4-3z" fill="#b98a4a"/>
    <ellipse cx="34" cy="60" rx="4" ry="2.5" fill="#f3e6cf"/>
    <ellipse cx="66" cy="60" rx="4" ry="2.5" fill="#f3e6cf"/>
  </g>
</svg>`;

mkdirSync("public/icons", { recursive: true });
const out = async (name, size, pad) =>
  sharp(Buffer.from(svg(pad))).resize(size, size).png().toFile(`public/icons/${name}`);
await out("icon-192.png", 192, 40);
await out("icon-512.png", 512, 40);
await out("icon-maskable-512.png", 512, 90); // extra safe-zone padding
await out("icon-1024.png", 1024, 80); // for Meta/app-store listings
console.log("icons written");
