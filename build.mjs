import { guides } from "./guides.js";
import fs from "node:fs";
import { build } from "vite";
import { list, categories } from "./catalog.js";
import { disabled, site } from "./settings.js";
const tools = list.filter((t) => !disabled.includes(t.id));
const icon = (n) => {
  try {
    return fs
      .readFileSync("node_modules/lucide-static/icons/" + n + ".svg", "utf8")
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace("<svg", '<svg aria-hidden="true"');
  } catch {
    console.log("missing", n);
    return icon("box");
  }
};
await build({
  worker: { format: "es" },
  base: "./",
  build: {
    outDir: "dist",
    cssCodeSplit: false,
    rollupOptions: {
      input: "main.js",
      output: {
        entryFileNames: "app.js",
        assetFileNames: "assets/[name][extname]",
      },
    },
  },
});
const write = (p, s) => fs.writeFileSync("dist/" + p, s);
fs.copyFileSync("jarvis-en-015.tar.gz", "dist/jarvis-en-015.tar.gz");
fs.copyFileSync("node_modules/vosk-browser/dist/vosk.js", "dist/vosk-008.js");
fs.copyFileSync("voice-license.txt", "dist/voice-license.txt");
const logo =
  '<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><rect width="40" height="40" rx="12" fill="#6844f5"/><path d="M12 12h16v10a8 8 0 1 1-16 0h5a3 3 0 1 0 6 0v-5H12z" fill="white"/><circle cx="14" cy="14.5" r="2.5" fill="#ffe171"/></svg>';
write("logo.svg", logo);
for (let ext of ["js", "wasm"])
  fs.copyFileSync(
    "node_modules/@ffmpeg/core/dist/esm/ffmpeg-core." + ext,
    "dist/ffmpeg-core." + ext,
  );
let artwork = fs
  .readFileSync("hero.svg", "utf8")
  .replace(/ICON:([\w-]+)/g, (_, n) =>
    icon(n)
      .replace('width="24"', 'width="62"')
      .replace('height="24"', 'height="62"'),
  );
write("art.svg", artwork);
const card = (t, b) =>
  `<article data-id="${t.id}" data-cat="${t.category}"><a href="${b}${t.id}/"><div class="tile ${t.color}">${icon(t.icon)}</div><h3>${t.name}</h3><p>${t.desc}</p></a><button aria-label="Favorite ${t.name}" class="star">${icon("star")}</button></article>`;
let counter = 0;
for (let t of [null, ...tools]) {
  let b = t ? "../" : "./",
    path = t ? t.id + "/" : "",
    title =
      (t
        ? t.name +
          " – " +
          (t.id === "image"
            ? ["Convert", "Compress", "Edit"]
            : t.features.slice(0, t.id === "calculator" ? 2 : 3)
          ).join(", ")
        : "Free Online Tools for Everyday Tasks") + " | Jarvis Toolkits",
    desc = t
      ? t.desc + " Free in your browser, with no account required."
      : "Use free calculators, image and PDF editors, text tools, converters and timers in your browser. No signup or file uploads to our servers.";
  if (path) fs.mkdirSync("dist/" + path);
  let related = t
    ? tools
        .filter((v) => v !== t)
        .sort(
          (a, c) => (c.category === t.category) - (a.category === t.category),
        )
        .slice(0, 4)
    : tools;
  write(
    path + "index.html",
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><meta name="description" content="${desc}"><link rel="canonical" href="${site + path}"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:url" content="${site + path}"><link rel="icon" href="${b}logo.svg"><link rel="stylesheet" href="${b}assets/style.css"><script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": t ? "WebApplication" : "WebSite", name: t?.name || "Jarvis Toolkits", url: site + path, description: desc, ...(t ? { applicationCategory: "UtilitiesApplication", operatingSystem: "Any", featureList: t.features, offers: { "@type": "Offer", price: 0, priceCurrency: "USD" } } : {}) })}</script><script type="module" src="${b}app.js"></script></head>
<body data-id="${t?.id || ""}"><header><nav><a class="brand" href="${b}">${logo}Jarvis <span>Toolkits</span></a><div class="navLinks">${t ? `<div id="toolSwitch"><button id="switchTrigger" aria-controls="switchMenu" aria-expanded="false" aria-label="Switch tools" data-tip="Switch tools">${icon("search")}<span>Switch tools</span>${icon("chevron-down")}</button><section id="switchMenu" hidden aria-label="Switch tools"><div class="switchSearch">${icon("search")}<input type="search" id="switchInput" placeholder="Search tools or features…" aria-label="Search tools or features" autocomplete="off"><button id="switchMic" aria-label="Search tools by voice" data-tip="Search tools by voice">${icon("mic")}</button></div><div id="switchStatus" role="status"></div><div id="switchList"></div></section></div>` : ""}<a class="navlink ${t ? "" : "active"}" href="${b}">${icon("layout-grid")} All tools</a><a class="navlink" href="${b}#favorites">${icon("star")} Favorites</a><a class="navlink" href="${b}#recent">${icon("history")} Recent</a></div><button id="theme" aria-label="Toggle theme">${icon("moon")}${icon("sun")}</button><button id="voice" aria-label="Hello Jarvis" data-tip="Voice Assistant">${icon("mic")}<span class="jarvisName">Hello Jarvis</span></button></nav></header>
<div class="pageShell"><main>${
      t
        ? `<section class="intro"><div class="tile ${t.color}">${icon(t.icon)}</div><h1>${t.name}</h1><p>${t.desc}</p><button class="star" aria-label="Favorite ${t.name}">${icon("star")}</button></section><div class="columns"><section id="work"><div id="modes"></div><div id="panel">Loading controls…</div><div role="status" id="error"></div></section></div><details ${guides[t.id] ? "open" : ""}><summary>What can I do in ${t.name}?</summary><p>${guides[t.id] || t.desc}${["calculator", "image"].includes(t.id) ? "" : " Choose a feature below."}</p>${["calculator", "image"].includes(t.id) ? "" : `<div class="links">${t.features.map((f, i) => '<a href="?mode=' + i + '">' + f + "</a>").join("")}</div>`}</details><h2>Related tools</h2>`
        : `
<section class="hero"><img src="art.svg" alt="" fetchpriority="high"><div class="copy"><h1>Everyday tools,<br><em>all in one place.</em></h1><p>Calculate, convert, create and more, right in your browser.</p><div class="search">${icon("search")}<input id="search" type="search" aria-label="Search tools" placeholder="Search or type a command…" autocomplete="off"><button data-tip="Search by voice" aria-label="Search by voice" id="talk">${icon("mic")}</button></div></div></section>
<div class="directory"><section id="tools"><div class="heading"><h2>Explore tools</h2><span id="count">${tools.length} tools</span><button id="view" aria-label="Change view">${icon("list")}${icon("layout-grid")}</button></div><button id="categoryPicker" aria-label="Choose category" aria-expanded="false" aria-controls="categoryGrid">All tools</button><div id="categoryGrid" class="filters">${categories.map((n, i) => '<button data-filter="' + i + '">' + icon(["layout-grid", "calculator", "type", "image", "files", "arrow-right-left", "video", "timer", "dices", "palette", "code-xml", "gamepad-2"][i]) + n + "</button>").join("")}</div></section>`
    }
<div id="grid">${related.map((v) => card(v, b)).join("")}</div><p id="empty" hidden>No matching tools. Try a different term or category.</p>${t ? "" : "</div>"}
<footer>© Jarvis Toolkits <a href="${b}notices.txt">Libraries</a> <button id="voiceSettings">Voice settings</button><button id="privacy">Privacy & storage</button><button id="clear">Clear local data</button></footer><div class="ad adInline"></div></main><div class="ad adRail"></div></div>
<dialog><button id="close" aria-label="Close">${icon("x")}</button><div id="message"></div></dialog><div id="toast" role="status"></div></body></html>`,
  );
  counter++;
}
write(
  "sitemap.xml",
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/1.0">' +
    ["", ...tools.map((t) => t.id + "/")]
      .map((p) => "<url><loc>" + site + p + "</loc></url>")
      .join("") +
    "</urlset>",
);
write(".nojekyll", "");
console.log(counter, "pages");

const deps = JSON.parse(fs.readFileSync("package.json")).dependencies;
let notices =
  "Vosk English speech model 0.15 – see voice-license.txt for license and source.\n" +
  "Third-party software. See package-lock.json in https://github.com/Lalith-123/jarvis-toolkits for exact versions. FFmpeg WebAssembly source and build instructions: https://github.com/ffmpegwasm/ffmpeg.wasm and https://github.com/ffmpegwasm/ffmpeg.wasm-core\n";
for (let name of Object.keys(deps)) {
  let path = "node_modules/" + name + "/",
    pkg = JSON.parse(fs.readFileSync(path + "package.json")),
    file = fs
      .readdirSync(path)
      .find((s) => /^licen[cs]e(\\.(txt|md))?$/i.test(s));
  notices +=
    "\n" +
    name +
    " " +
    pkg.version +
    " " +
    pkg.license +
    " https://www.npmjs.com/package/" +
    name +
    "\n" +
    (file ? fs.readFileSync(path + file, "utf8") : "") +
    "\n";
}
write("notices.txt", notices);
