// Neon Harbor Kart — entry program (Node 22+, TypeScript as-is).
// Validates the static game, copies a playable tree to the output directory and
// builds dossier.json with the vendored make.fun library (vendor/makefun-game.ts,
// copied unchanged from the kit).
import { cpSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const problems: string[] = [];
const htmlPath = join(root, "game", "index.html");
if (!existsSync(htmlPath)) problems.push("game/index.html is missing");
else {
  const html = readFileSync(htmlPath, "utf8");
  for (const needle of ["Neon Harbor Kart", "LAP", "POSITION", "MINIMAP", "TURBO", "SHIELD", "BANANA"]) {
    if (!html.includes(needle)) problems.push(`game/index.html does not contain "${needle}"`);
  }
  if (/https?:\/\//.test(html)) problems.push("game/index.html references the network; it must play offline");
}
for (const n of [1, 2, 3, 4]) {
  const shot = join(root, "screenshots", `shot${n}.png`);
  if (!existsSync(shot) || statSync(shot).size < 10_000) problems.push(`screenshots/shot${n}.png missing or too small`);
  else if (statSync(shot).size > 262_144) problems.push(`screenshots/shot${n}.png is over the 262144-byte cap`);
  else {
    // A real PNG render at screenshot size, not a placeholder: magic + IHDR size.
    const bytes = readFileSync(shot);
    const isPng = bytes.length > 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    const width = isPng ? bytes.readUInt32BE(16) : 0;
    const height = isPng ? bytes.readUInt32BE(20) : 0;
    if (!isPng || width < 1000 || height < 600)
      problems.push(`screenshots/shot${n}.png is not a full-size PNG render (${width}x${height})`);
  }
}
// The README must carry the three live make.fun badges for this round and repo.
const readmePath = join(root, "README.md");
if (!existsSync(readmePath)) problems.push("README.md is missing");
else {
  const readme = readFileSync(readmePath, "utf8");
  for (const badge of [
    "badge/best-kart-racer-game-20261222-1600.svg",
    "badge/best-kart-racer-game-20261222-1600/tt7777hhy-ui/neon-harbor-kart/rank.svg",
    "badge/best-kart-racer-game-20261222-1600/tt7777hhy-ui/neon-harbor-kart/reward.svg",
  ]) if (!readme.includes(badge)) problems.push(`README.md is missing the ${badge} badge`);
}
// The payout wallet record must be present and shaped like a Solana address.
const ownerPath = join(root, ".makefun", "owner.json");
if (!existsSync(ownerPath)) problems.push(".makefun/owner.json is missing");
else {
  try {
    const owner = JSON.parse(readFileSync(ownerPath, "utf8")) as { wallet?: unknown };
    if (typeof owner.wallet !== "string" || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(owner.wallet))
      problems.push(".makefun/owner.json wallet is not a Solana address");
  } catch { problems.push(".makefun/owner.json is not valid JSON"); }
}
if (problems.length) {
  console.error("Entry check failed:\n- " + problems.join("\n- "));
  process.exit(1);
}

const out = process.env.MAKEFUN_OUTPUT_DIR ?? (existsSync("/output") ? "/output" : join(root, "out"));
mkdirSync(out, { recursive: true });
cpSync(join(root, "game"), join(out, "game"), { recursive: true });
cpSync(join(root, "screenshots"), join(out, "screenshots"), { recursive: true });
writeFileSync(join(out, "dossier.md"), `# Neon Harbor Kart — dossier

A top-down kart racer in a single static file (\`game/index.html\`, offline,
keyboard + mouse buttons). Six karts, three laps around a neon-lit harbor
island at dusk: container yards, cranes, moored boats and glowing edge lights.

## How it plays
- Drive with WASD / arrow keys; Shift drifts (release for a mini-boost),
  Space fires the held item. On-screen buttons mirror every control.
- Five AI rivals follow the racing line with their own pace, rubber-banding,
  item use and mistakes; kart-to-kart contact shoves both drivers.
- Item boxes deal a TURBO boost, a SHIELD bubble or a BANANA to drop behind
  you; neon boost pads, off-track slowdown on sand and grass, lap timing,
  live position, a minimap and a full standings tower are all in the HUD.
- Three laps, a 3-2-1-GO countdown, and a finish screen with your placing,
  total and best-lap times and a one-click restart.

## Shown in the screenshots
- shot1: the starting grid under the countdown, six karts on the harbor straight.
- shot2: mid-race pack racing past the container yard, item boxes ahead.
- shot3: final-lap HUD moment — item in hand, banana on the racing line.
- shot4: the finish screen with placing, times and restart.

## Play
Open \`game/index.html\` in a desktop browser and press Enter or click START.
`);
// The scorer's caps, as in the kit starter's main.ts.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
console.log(`OK: game validated, playable copy + dossier written to ${out}/`);
