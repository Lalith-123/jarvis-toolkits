import {
  el,
  box,
  line,
  v,
  n,
  node,
  button,
  run,
  field,
  show,
  output,
  fmt,
  tabs,
  shuffle,
  files,
  selected,
  save,
  downloads,
  copy,
  error,
  safe,
} from "../ui";
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
async function diff(a, b) {
  let d = await import("diff");
  return (
    d
      .diffWords(a, b, { timeout: 500 })
      ?.map((x) =>
        x.added
          ? "[+ " + x.value + "]"
          : x.removed
            ? "[- " + x.value + "]"
            : x.value,
      )
      .join("") || "Comparison too large."
  );
}
let enc = new TextEncoder(),
  dec = new TextDecoder();
function b64(a) {
  let s = "";
  for (let i = 0; i < a.length; i += 8192)
    s += String.fromCharCode(...a.subarray(i, i + 8192));
  return btoa(s);
}
function bytes(s) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
export async function crypt(text, key, en) {
  if (key.length < 10)
    throw Error("Use a passphrase of at least 10 characters.");
  let binary = text instanceof Uint8Array,
    data = binary ? text : en ? enc.encode(text) : bytes(text),
    salt = en ? crypto.getRandomValues(new Uint8Array(16)) : data.slice(0, 16),
    iv = en ? crypto.getRandomValues(new Uint8Array(12)) : data.slice(16, 28);
  let base = await crypto.subtle.importKey(
    "raw",
    enc.encode(key),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  let k = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  if (!en) {
    let plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      k,
      data.slice(28),
    );
    return binary ? plain : dec.decode(plain);
  }
  let cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, data);
  let sealed = new Uint8Array(await new Blob([salt, iv, cipher]).arrayBuffer());
  return binary ? sealed : b64(sealed);
}
function secure(chars, k) {
  let a = new Uint32Array(k),
    s = "";
  while (s.length < k) {
    crypto.getRandomValues(a);
    for (let x of a)
      if (x < 4294967296 - (4294967296 % chars.length) && s.length < k)
        s += chars[x % chars.length];
  }
  return s;
}
export default function ({ id, features }, i) {
  let txt = "",
    other = "",
    undo = [],
    redo = [];
  if (id === "text") {
    let a = field("input", "Your text", "", "area");
    a.placeholder = "Type or paste something here…";
    let stats = output(),
      row = box();
    function analyze() {
      let s = a.value,
        x = s.match(/[\p{L}\p{N}’'-]+/gu) || [],
        w = x.length;
      stats.textContent =
        w +
        " words   ·   " +
        [...s].length +
        " characters   ·   " +
        s.replace(/\s/g, "").length +
        " without spaces   ·   " +
        (s ? s.split("\n").length : 0) +
        " lines\n" +
        s.split(/[.!?]+/).filter((x) => x.trim()).length +
        " sentences   ·   " +
        s.split(/\n\s*\n/).filter((x) => x.trim()).length +
        " paragraphs   ·   " +
        (s.match(/[aeiou]/gi) || []).length +
        " vowels\nRead " +
        Math.ceil((w / 200) * 60) +
        "s   ·   Speak " +
        Math.ceil((w / 140) * 60) +
        "s";
    }
    a.oninput = analyze;
    analyze();
    button(
      "Undo",
      () => {
        if (undo.length) {
          redo.push(a.value);
          a.value = undo.pop();
          analyze();
        }
      },
      row,
    );
    button(
      "Redo",
      () => {
        if (redo.length) {
          undo.push(a.value);
          a.value = redo.pop();
          analyze();
        }
      },
      row,
    );
    button("Copy", () => navigator.clipboard.writeText(a.value), row);
    button(
      "Download",
      () => save(a.value, "text.txt", downloads()).click(),
      row,
    );
    let m = field(
        "mode",
        "Action",
        features[Math.max(3, i)],
        features.slice(3),
      ),
      opts = box("fields");
    function options() {
      opts.replaceChildren();
      let k = features.indexOf(m.value);
      if ([29, 30, 31].includes(k)) {
        field("x", ["Prefix", "Find", "Split on"][k - 29], "", "text", opts);
        field(
          "y",
          ["Suffix", "Replace with", "Join with"][k - 29],
          "",
          "text",
          opts,
        );
      }
      if ([37, 39].includes(k)) field("x", "Other text", "", "area", opts);
    }
    m.onchange = options;
    options();
    let result = line("");
    let apply = run("Apply", async () => {
      let s = a.value,
        x = v("x"),
        y = v("y"),
        w = s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [],
        cap = (t) => t.charAt(0).toUpperCase() + t.slice(1),
        lines = s.split("\n"),
        k = features.indexOf(m.value),
        tidy = (s) => s.toLowerCase().replace(/\W/g, ""),
        codes =
          ".- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- .--. ... - ..- ...- .-- -..- -.-- --..".split(
            " ",
          );
      codes =
        ".- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --..".split(
          " ",
        );
      let ops = [
        () => s.toUpperCase(),
        () => s.toLowerCase(),
        () => w.map(cap).join(" "),
        () =>
          s.toLowerCase().replace(/(^|[.!?]\s+)[a-z]/g, (x) => x.toUpperCase()),
        () => w.map((x, i) => (i ? cap(x) : x)).join(""),
        () => w.map(cap).join(""),
        () => w.join("_"),
        () => w.join("-"),
        () => w.join("_").toUpperCase(),
        () =>
          [...s]
            .map((x, i) => (i % 2 ? x.toLowerCase() : x.toUpperCase()))
            .join(""),
        () =>
          [...s]
            .map((x) =>
              x === x.toUpperCase() ? x.toLowerCase() : x.toUpperCase(),
            )
            .join(""),
        () => s.replace(/\s/g, ""),
        () => s.trim().replace(/[ \t]+/g, " "),
        () => lines.filter((x) => x.trim()).join("\n"),
        () => lines.join(" "),
        () => [...new Set(lines)].join("\n"),
        () => s.replace(/\p{P}/gu, ""),
        () => s.replace(/\d/g, ""),
        () => s.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, ""),
        () => s.normalize("NFD").replace(/\p{M}/gu, ""),
        () =>
          lines
            .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
            .join("\n"),
        () => shuffle(lines).join("\n"),
        () => [...s].reverse().join(""),
        () => s.split(/\s+/).reverse().join(" "),
        () => lines.reverse().join("\n"),
        () => lines.map((x, i) => i + 1 + ". " + x).join("\n"),
        () => lines.map((t) => x + t + y).join("\n"),
        () => s.replaceAll(x, y),
        () => s.split(x).join(y),
        () => (s.match(/[\w.+-]+@[\w.-]+\.\w+/g) || []).join("\n"),
        () => (s.match(/https?:\/\/\S+/g) || []).join("\n"),
        () => (s.match(/-?\d+(\.\d+)?/g) || []).join("\n"),
        () => (s.match(/#[\p{L}\d_]+/gu) || []).join("\n"),
        () =>
          Object.entries(
            w.reduce(
              (o, k) => ((o[k] = (o[k] || 0) + 1), o),
              Object.create(null),
            ),
          )
            .sort((a, b) => b[1] - a[1])
            .map((x) => x.join(" · "))
            .join("\n"),
        () => diff(s, x),
        () =>
          tidy(s) === [...tidy(s)].reverse().join("")
            ? "Palindrome"
            : "Not a palindrome",
        () =>
          [...tidy(s)].sort().join("") === [...tidy(x)].sort().join("")
            ? "Anagram"
            : "Not an anagram",
        () => [...s].map((c) => c + "̶").join(""),
        () =>
          s.replace(/[A-Za-z]/g, (c) =>
            String.fromCodePoint(
              c.charCodeAt(0) + (c < "a" ? 119808 - 65 : 119834 - 97),
            ),
          ),
        () =>
          [...s.toUpperCase()]
            .map((x) => codes[x.charCodeAt(0) - 65] || "/")
            .join(" "),
        () =>
          "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. ".repeat(
            3,
          ),
      ];
      let z = await ops[k - 3]();
      result.textContent = "";
      if (k >= 36 && k <= 39) {
        result.style.whiteSpace = "pre-wrap";
        result.textContent = z;
        return;
      }
      undo.push(s);
      undo = undo.slice(-25);
      redo = [];
      a.value = z;
      analyze();
    });
    window.handle = (s) => {
      if (/how many words|word count/.test(s)) {
        window.speechSynthesis?.speak(
          new SpeechSynthesisUtterance(stats.textContent.split("·")[0]),
        );
        return true;
      }
      let k = features.findIndex((f) => s.includes(f.toLowerCase()));
      if (k < 3) return false;
      m.value = features[k];
      options();
      if (!opts.children.length) apply.click();
      return true;
    };
    return;
  }
  if (id === "speech") {
    let a = field("input", "Text", "", "area"),
      voices = field("voices", "English voice", "", ["Default"]);
    if (!window.speechSynthesis) {
      line("Speech synthesis is unavailable in this browser.");
      return;
    }
    function populate() {
      voices.length = 1;
      speechSynthesis
        .getVoices()
        .filter((x) => x.lang.startsWith("en"))
        .forEach((x) => voices.add(new Option(x.name)));
    }
    speechSynthesis.onvoiceschanged = populate;
    populate();
    field("rate", "Speed (0.5–2)", 1, "number");
    field("pitch", "Pitch (0–2)", 1, "number");
    let r = box();
    run(
      "Read aloud",
      () => {
        speechSynthesis.cancel();
        let u = new SpeechSynthesisUtterance(a.value);
        u.lang = "en-US";
        u.voice =
          speechSynthesis.getVoices().find((x) => x.name === voices.value) ||
          null;
        u.rate = n("rate");
        u.pitch = n("pitch");
        speechSynthesis.speak(u);
      },
      r,
    );
    button("Stop", () => speechSynthesis.cancel(), r);
    button("Dictate", () => window.listen((s) => (a.value += s + " ")), r);
    copy(a);
    return;
  }
  if (id === "data") {
    let types = features.slice(0, 5),
      r = box("fields");
    field("from", "Input format", types[i] || "CSV", types, r);
    field("to", "Output", i > 4 ? features[i] : "JSON", features, r);
    let file = files(".csv,.tsv,.json,.yaml,.xlsx", false),
      a = field(
        "input",
        "Table or structured data",
        "name,score\nSam,7\nRae,9",
        "area",
      );
    field("filter", "Filter text (optional)");
    run("Convert", async () => {
      let from = v("from"),
        to = v("to"),
        s =
          file.files.length && from !== "Excel"
            ? await selected(10)[0].text()
            : a.value;
      let { default: csv } = await import("papaparse"),
        yaml = await import("yaml"),
        data;
      if (from === "Excel") {
        let X = await import("xlsx"),
          w = X.read(await selected(10)[0].arrayBuffer());
        data = X.utils.sheet_to_json(w.Sheets[w.SheetNames[0]]);
      } else
        data =
          from === "JSON"
            ? JSON.parse(s)
            : from === "YAML"
              ? yaml.parse(s)
              : csv.parse(s, {
                  header: true,
                  skipEmptyLines: true,
                  delimiter: from === "CSV" ? "," : "\t",
                }).data;
      if (!Array.isArray(data)) data = [data];
      let keys = Object.keys(data[0] || {}),
        rows = [keys, ...data.map((r) => keys.map((k) => r[k]))];
      let res;
      downloads();
      if (to === "Excel") {
        let X = await import("xlsx"),
          w = X.utils.book_new();
        X.utils.book_append_sheet(w, X.utils.json_to_sheet(data), "Data");
        save(X.write(w, { type: "array", bookType: "xlsx" }), "data.xlsx");
        return show("Workbook ready");
      }
      if (to === "Sort")
        data.sort((a, b) =>
          String(a[keys[0]]).localeCompare(String(b[keys[0]]), undefined, {
            numeric: true,
          }),
        );
      if (to === "Filter")
        data = data.filter((x) => JSON.stringify(x).includes(v("filter")));
      if (to === "Remove duplicates")
        data = [...new Set(data.map((x) => JSON.stringify(x)))].map((s) =>
          JSON.parse(s),
        );
      if (to === "Transpose") data = keys.map((_, j) => rows.map((r) => r[j]));
      res =
        to === "JSON"
          ? JSON.stringify(data, null, 2)
          : to === "YAML"
            ? yaml.stringify(data)
            : to === "Markdown"
              ? rows
                  .map(
                    (r, i) =>
                      "| " +
                      r.join(" | ") +
                      " |" +
                      (!i
                        ? "\n| " + r.map(() => "---").join(" | ") + " |"
                        : ""),
                  )
                  .join("\n")
              : to === "HTML"
                ? "<table>" +
                  rows
                    .map(
                      (r) =>
                        "<tr>" +
                        r.map((x) => "<td>" + esc(x) + "</td>").join("") +
                        "</tr>",
                    )
                    .join("") +
                  "</table>"
                : to === "XML"
                  ? "<rows>" +
                    data
                      .map(
                        (r) =>
                          "<row>" +
                          keys
                            .map(
                              (k) =>
                                '<field name="' +
                                esc(k) +
                                '">' +
                                esc(r[k]) +
                                "</field>",
                            )
                            .join("") +
                          "</row>",
                      )
                      .join("") +
                    "</rows>"
                  : to === "SQL"
                    ? rows
                        .slice(1)
                        .map(
                          (r) =>
                            "INSERT INTO data VALUES (" +
                            r
                              .map(
                                (x) =>
                                  "'" + String(x).replaceAll("'", "''") + "'",
                              )
                              .join(", ") +
                            ");",
                        )
                        .join("\n")
                    : csv.unparse(data, {
                        delimiter: to === "TSV" ? "\t" : ",",
                        escapeFormulae: true,
                      });
      show(res);
      save(
        res,
        "data." +
          ({
            JSON: "json",
            YAML: "yaml",
            Markdown: "md",
            TSV: "tsv",
            HTML: "html",
            SQL: "sql",
            XML: "xml",
          }[to] || "csv"),
      );
    });
    copy(output());
    return;
  }
  tabs(
    features,
    (m, j) => {
      let sec = id === "security",
        code = id === "code",
        sub = id === "subtitles";
      if (sec && j < 4) {
        field(
          "length",
          j === 2 ? "Random groups" : "Length",
          j === 2 ? 6 : 20,
          "number",
        );
        let b = run("Generate", () => {
          let k = Math.min(256, Math.max(1, n("length")));
          show(
            j === 2
              ? Array.from({ length: k }, () =>
                  secure("abcdefghijkmnpqrstuvwxyz", 5),
                ).join("-")
              : secure(
                  j === 1
                    ? "0123456789"
                    : "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789" +
                        (j ? "" : "!@#$%&*?"),
                  k,
                ),
          );
        });
        copy(output());
        b.click();
        return;
      }
      if (sec && j < 7) files("", false);
      let a = field("input", sub ? "Paste subtitles" : "Input", txt, "area");
      a.oninput = () => (txt = a.value);
      if (sec && [7, 8].includes(j))
        field("pass", "Passphrase", "", "password");
      if (code && j === 8)
        field("other", "Compare with", other, "area").oninput = (e) =>
          (other = e.target.value);
      if (code && j === 9) field("pattern", "Pattern", "\\w+");
      if (sub) field("shift", "Shift seconds", 0, "number");
      if (id === "encoding" && j < 7)
        field("direction", "Direction", "Encode", ["Encode", "Decode"]);
      if (id === "encoding" && m === "UTM") {
        field("source", "Source", "newsletter");
        field("medium", "Medium", "email");
        field("campaign", "Campaign", "launch");
      }
      run("Run " + m, async () => {
        let s = a.value,
          r = "",
          d = v("direction") === "Decode";
        if (sec) {
          if (j < 7) {
            let buf = el("files").files.length
              ? await selected()[0].arrayBuffer()
              : enc.encode(s);
            r = [...new Uint8Array(await crypto.subtle.digest(m, buf))]
              .map((x) => x.toString(16).padStart(2, "0"))
              .join("");
          } else if (j < 9) r = await crypt(s, v("pass"), j === 7);
          else r = s.replace(/\S+@\S+|\+?[\d ()-]{8,}/g, "[hidden]");
        } else if (sub) {
          r = s
            .replace(/^WEBVTT\s*/, "")
            .replace(/^\d+\s*$/gm, "")
            .trim()
            .replace(/(\d\d):(\d\d):(\d\d)[,.](\d{3})/g, (_, h, m, s, l) =>
              new Date(
                Math.max(
                  0,
                  ((+h * 60 + +m) * 60 + +s + n("shift")) * 1000 + +l,
                ),
              )
                .toISOString()
                .slice(11, 23)
                .replace(".", j ? "," : ","),
            );
          r = r
            .split(/\n\s*\n/)
            .map((x, i) =>
              j === 2
                ? x.replace(/^.*-->.*$/gm, "").trim()
                : j === 1
                  ? x.replace(/(\d\d),(\d{3})/g, "$1.$2")
                  : i + 1 + "\n" + x,
            )
            .join("\n\n");
          if (j === 1) r = "WEBVTT\n\n" + r;
        } else if (code) {
          if (j === 0 || j === 7)
            r = JSON.stringify(JSON.parse(s), null, j ? 0 : 2);
          else if (j === 8) r = await diff(s, other);
          else if (j === 9) {
            let w = new Worker(new URL("../regex.js", import.meta.url));
            r = await new Promise((ok, no) => {
              let tm = setTimeout(() => {
                w.terminate();
                no(Error("Pattern timed out."));
              }, 1000);
              w.onmessage = (e) => {
                clearTimeout(tm);
                ok(e.data);
                w.terminate();
              };
              w.postMessage([s, v("pattern")]);
            });
          } else if (j === 10) {
            let { marked } = await import("marked");
            r = marked.parse(s);
            let f = el("preview") || node("iframe", { id: "preview" });
            f.setAttribute("sandbox", "");
            f.srcdoc =
              '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'">' +
              r;
          } else {
            let pre = await import("prettier/standalone"),
              plugins = await Promise.all([
                import("prettier/plugins/html"),
                import("prettier/plugins/postcss"),
                import("prettier/plugins/babel"),
                import("prettier/plugins/typescript"),
                import("prettier/plugins/estree"),
                import("prettier/plugins/yaml"),
                import("prettier/plugins/markdown"),
              ]);
            r = await pre.format(s, {
              parser: [
                "",
                "html",
                "css",
                "babel",
                "typescript",
                "yaml",
                "markdown",
              ][j],
              plugins,
            });
          }
        } else {
          if (j === 0) r = d ? dec.decode(bytes(s)) : b64(enc.encode(s));
          if (j === 1) r = d ? decodeURIComponent(s) : encodeURIComponent(s);
          if (j === 2)
            r = d
              ? s
                  .replaceAll("&lt;", "<")
                  .replaceAll("&gt;", ">")
                  .replaceAll("&quot;", '"')
                  .replaceAll("&amp;", "&")
              : esc(s);
          if (j >= 3 && j <= 5) {
            let base = j === 5 ? 2 : 16;
            r = d
              ? String.fromCodePoint(
                  ...s.split(/\s+/).map((x) => parseInt(x, base)),
                )
              : [...s]
                  .map((c) =>
                    c
                      .codePointAt(0)
                      .toString(base)
                      .padStart(j === 3 ? 4 : j === 5 ? 8 : 2, "0"),
                  )
                  .join(" ");
          }
          if (j === 6) r = d ? JSON.parse(s) : JSON.stringify(s);
          if (j === 7)
            r = s.toLowerCase().replace(/\W+/g, "-").replace(/^-|-$/g, "");
          if (j >= 8 && j <= 10) {
            let u = new URL(s);
            if (j === 9)
              for (let k of [...u.searchParams.keys()])
                if (/^(utm_|fbclid|gclid)/.test(k)) u.searchParams.delete(k);
            if (j === 10)
              for (let k of ["source", "medium", "campaign"])
                u.searchParams.set("utm_" + k, v(k));
            r =
              j === 8
                ? JSON.stringify(
                    {
                      host: u.host,
                      path: u.pathname,
                      params: [...u.searchParams],
                    },
                    null,
                    2,
                  )
                : u.href;
          }
          if (j >= 11)
            r = [
              () => "https://wa.me/" + s.replace(/\D/g, ""),
              () => "mailto:" + encodeURIComponent(s),
              () => Math.floor((s ? Date.parse(s) : Date.now()) / 1000),
              () => new Date(s ? +s * 1000 : Date.now()).toISOString(),
              () => crypto.randomUUID(),
              () =>
                JSON.stringify(
                  Array.from({ length: 5 }, (_, id) => ({
                    id,
                    name: "User " + id,
                  })),
                  null,
                  2,
                ),
              () => '<meta name="description" content="' + esc(s) + '">',
              () => "User-agent: *\nAllow: /\nSitemap: " + s,
              () =>
                '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
                s
                  .split("\n")
                  .map((x) => "<url><loc>" + esc(x) + "</loc></url>")
                  .join("") +
                "</urlset>",
              () => {
                let [h, m] = s.split(":").map(Number);
                if (!(h >= 0 && h < 24 && m >= 0 && m < 60))
                  throw Error("Enter HH:MM for a daily job.");
                return m + " " + h + " * * *";
              },
            ][j - 11]();
        }
        show(String(r));
        if (!sec)
          save(
            r,
            "result." + (sub && j < 2 ? m.toLowerCase() : "txt"),
            downloads(),
          );
      });
      copy(output());
    },
    i,
  );
}
