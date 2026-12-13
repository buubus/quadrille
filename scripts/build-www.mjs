// Builds www/, the folder Capacitor packs into the Android app.
// The game stays in index.html at the repository root, so the website on
// GitHub Pages is unchanged. For the app we copy it and add app/app.js
// (purchase and ads) just before the game's own script, so the game finds
// window.QuadrilleApp when it starts.
import { mkdirSync, copyFileSync, readFileSync, writeFileSync, rmSync } from "node:fs";

const MARKER = "<script>\n(function(){";

rmSync("www", { recursive: true, force: true });
mkdirSync("www");

const html = readFileSync("index.html", "utf8");
if (html.split(MARKER).length !== 2) {
  throw new Error("index.html: game script start not found exactly once");
}
writeFileSync("www/index.html", html.replace(MARKER, '<script src="app.js"></script>\n' + MARKER));
copyFileSync("app/app.js", "www/app.js");
console.log("www/ ready (game + app.js)");
