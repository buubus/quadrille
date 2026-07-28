#!/usr/bin/env node
/**
 * validate-puzzles.mjs — porte de qualité du contenu.
 *
 *   node scripts/validate-puzzles.mjs assets/puzzles.json
 *
 * Sort en code 1 si une grille est défectueuse. À câbler en CI et en
 * pre-commit : une grille ambiguë est le pire défaut possible dans un jeu
 * de mots, et l'œil humain ne les attrape pas de façon fiable.
 */

import { readFileSync } from "node:fs";

const MAX_WORD_LEN = 14;          // au-delà, la tuile déborde
const TIERS = [1, 2, 3, 4, 5];

/** Retire les diacritiques : ÉPINE -> EPINE, pour comparer les sous-chaînes. */
const fold = (s) =>
  s.normalize("NFD").replace(/\p{Mn}/gu, "").toUpperCase();

/** "Mots cachant un ROI" -> "ROI" ; null si ce n'est pas un groupe à mot caché. */
function hiddenTarget(name) {
  // Alternation longest-first ("une" avant "un"), et cible en CAPITALES
  // uniquement : sans cela, "cachant une MAIN" matche "un" puis capture "e".
  const m = name.match(/cachant\s+(?:une|un|de\s+l'|le|la)\s*([A-ZÀ-Ÿ]{2,})/);
  return m ? fold(m[1]) : null;
}

function checkPuzzle(p, i) {
  const errs = [];
  const where = `grille #${i + 1}`;

  if (!TIERS.includes(p.level)) errs.push(`${where}: niveau invalide (${p.level})`);
  if (!Array.isArray(p.groups) || p.groups.length !== 4)
    return [`${where}: doit contenir exactement 4 groupes`];

  const flat = [];
  for (const g of p.groups) {
    if (!g.name || typeof g.name !== "string") errs.push(`${where}: groupe sans nom`);
    if (!Array.isArray(g.words) || g.words.length !== 4)
      errs.push(`${where}: « ${g.name} » doit contenir 4 mots`);
    for (const w of g.words || []) {
      flat.push(w);
      if (w.length > MAX_WORD_LEN)
        errs.push(`${where}: « ${w} » dépasse ${MAX_WORD_LEN} caractères`);
      if (w !== w.trim()) errs.push(`${where}: « ${w} » a des espaces superflus`);
    }
  }

  const dupes = flat.filter((w, n) => flat.indexOf(w) !== n);
  if (dupes.length) errs.push(`${where}: mot en double — ${[...new Set(dupes)].join(", ")}`);

  // Le contrôle qui compte : une cible doit être présente dans ses 4 mots
  // ET absente des 12 autres, sinon la grille est ambiguë.
  for (const g of p.groups) {
    const t = hiddenTarget(g.name);
    if (!t) continue;
    const missing = (g.words || []).filter((w) => !fold(w).includes(t));
    if (missing.length)
      errs.push(`${where}: « ${g.name} » — ${missing.join(", ")} ne contien(nen)t pas ${t}`);
    const others = p.groups.filter((x) => x !== g).flatMap((x) => x.words || []);
    const leaks = others.filter((w) => fold(w).includes(t));
    if (leaks.length)
      errs.push(`${where}: ${t} fuit dans un autre groupe — ${leaks.join(", ")}`);
  }

  return errs;
}

const path = process.argv[2] ?? "assets/puzzles.json";
const data = JSON.parse(readFileSync(path, "utf8"));
const puzzles = data.puzzles ?? data;

const all = puzzles.flatMap(checkPuzzle);

// Grilles rigoureusement identiques (même jeu de 16 mots)
const seen = new Map();
puzzles.forEach((p, i) => {
  const sig = p.groups.flatMap((g) => g.words).sort().join("|");
  if (seen.has(sig)) all.push(`grille #${i + 1}: identique à la grille #${seen.get(sig) + 1}`);
  else seen.set(sig, i);
});

const byTier = puzzles.reduce((a, p) => ((a[p.level] = (a[p.level] || 0) + 1), a), {});

console.log(`${puzzles.length} grilles contrôlées`);
console.log(
  "par niveau :",
  TIERS.map((t) => `N${t}=${byTier[t] || 0}`).join("  ")
);

if (all.length) {
  console.error(`\n${all.length} DÉFAUT(S) :`);
  for (const e of all) console.error("  " + e);
  process.exit(1);
}
console.log("aucun défaut.");
