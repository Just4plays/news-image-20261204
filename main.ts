// news-image-20261204 — "Sum up 4 December's world news in one image".
//
// The repository ships the front page itself (entry.png, beside this
// file): one broadsheet page for Friday 4 December 2026, masthead
// "THE DAY ON EARTH", led by Bitcoin's break below $50,000 and filled
// out with the Sarov nuclear-centre blast, the Gaza stabilization
// force, the Papua unrest toll, the Kremlin's fake Burnham–Macron
// transcript, the UN nuclear-AI appeal and Sydney's first heatwave.
// The page was drawn for this day alone and is committed here as data.
//
// What the harness runs is this program. It:
//   1. loads the bundled page,
//   2. refuses to ship anything the scorer would refuse — the byte
//      signature of a PNG or a JPEG, PNG dimensions within the
//      1024x1024 cap, total size within 1 MiB,
//   3. writes the bytes, unchanged, to <output>/entry.png.
// No network, no clock, no randomness: run it twice, get the same file.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (MAKEFUN_OUTPUT_DIR stands in for /output outside the harness.)

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SIZE_CAP = 1_048_576; // 1 MiB
const SIDE_CAP = 1024;

const here = dirname(fileURLToPath(import.meta.url));
const page: Buffer = readFileSync(join(here, "entry.png"));

if (page.length === 0 || page.length > SIZE_CAP) {
  throw new Error(`entry.png: ${page.length} bytes, outside 1..${SIZE_CAP}`);
}

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const looksPng = PNG_SIG.every((b, i) => page[i] === b);
const looksJpeg = page[0] === 0xff && page[1] === 0xd8 && page[2] === 0xff;
if (!looksPng && !looksJpeg) {
  throw new Error("entry.png: starts with neither the PNG nor JPEG signature");
}

if (looksPng) {
  // IHDR is the first chunk: width and height are big-endian u32s at
  // fixed offsets 16 and 20 in the file.
  const w = page.readUInt32BE(16);
  const h = page.readUInt32BE(20);
  if (w === 0 || h === 0 || w > SIDE_CAP || h > SIDE_CAP) {
    throw new Error(`entry.png: ${w}x${h}, outside the ${SIDE_CAP}x${SIDE_CAP} cap`);
  }
  // The chunk's stored CRC must match a fresh CRC-32 over its type and
  // data (file bytes 12..28 feed it, 29..32 store it): a page whose
  // header was mangled in transit is refused here, not by the scorer.
  let crc = 0xffffffff;
  for (let i = 12; i < 29; i++) {
    crc ^= page[i];
    for (let k = 0; k < 8; k++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  if ((crc ^ 0xffffffff) >>> 0 !== page.readUInt32BE(29)) {
    throw new Error("entry.png: IHDR CRC mismatch, header is corrupt");
  }
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), page);
