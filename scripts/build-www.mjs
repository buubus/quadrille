// Copies the web game into www/, the folder Capacitor packs into the Android app.
// The game itself stays in index.html at the repository root, so GitHub Pages keeps working.
import { mkdirSync, copyFileSync, rmSync } from "node:fs";

rmSync("www", { recursive: true, force: true });
mkdirSync("www");
copyFileSync("index.html", "www/index.html");
console.log("www/ ready");
