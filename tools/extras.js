import {
  p,
  el,
  v,
  n,
  box,
  node,
  line,
  button,
  field,
  run,
  show,
  tabs,
  read,
  write,
  random,
  save,
  downloads,
  canvas,
  safe,
  shuffle,
  fmt,
  files,
  selected,
  blob,
  url,
  output,
  copy,
  error,
} from "../ui";
const lines = (s) =>
  s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
const money = (x) => x.toFixed(2);
const escape = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export default function ({ id, features }, i) {
  if (["budget", "shopping", "recipes", "event", "decision"].includes(id)) {
    let row = box("fields"),
      args = {
        budget: ["Monthly income", "Monthly savings goal", "Assets", "Debts"],
        shopping: ["Budget", "Sales tax %"],
        recipes: ["Original servings", "New servings"],
        event: ["Seats per table", "Cost per guest"],
        decision: ["Cost weight", "Quality weight", "Time weight"],
      }[id];
    args.forEach((x, j) =>
      field(
        "a" + j,
        x,
        {
          budget: [4000, 500, 10000, 2000],
          shopping: [100, 0],
          recipes: [2, 5],
          event: [4, 20],
          decision: [3, 4, 1],
        }[id][j],
        "number",
        row,
      ),
    );
    let [hint, sample] = {
      budget: [
        "Expense, monthly cost",
        "Rent, 1250\nGroceries, 320\nSubscriptions, 20",
      ],
      shopping: [
        "Product, quantity, price, discount %",
        "Apples, 3, 2, 10\nMilk, 2, 3, 0",
      ],
      recipes: [
        "Ingredient and unit, amount",
        "Flour (g), 200\nMilk (ml), 350\nEggs, 2",
      ],
      event: ["One guest per line", "Alex\nSam\nRobin\nJo\nAli"],
      decision: [
        "Option, cost score, quality score, time score. Higher is better.",
        "Choice A, 4, 3, 2\nChoice B, 3, 4, 4",
      ],
    }[id];
    let a = field("items", hint, sample, "area");
    function calc() {
      let rows = lines(a.value),
        [x, y, z, w] = args.map((_, k) => n("a" + k)),
        total = 0;
      if (id === "event") {
        if (x < 1 || x > 1000) throw Error("Use 1–1000 seats.");
        let r = shuffle(rows);
        return show(
          "Guests " +
            r.length +
            " · Cost " +
            money(r.length * y) +
            "\n" +
            Array.from(
              { length: Math.ceil(r.length / x) },
              (_, k) =>
                "Table " +
                (k + 1) +
                " · " +
                r.slice(k * x, (k + 1) * x).join(", "),
            ).join("\n"),
        );
      }
      let result = rows.map((s) => {
        let [name, ...nums] = s.split(","),
          [a, b, c = 0] = nums.map(Number),
          val =
            id === "recipes"
              ? (a * y) / x
              : id === "budget"
                ? a
                : id === "shopping"
                  ? a * b * (1 - c / 100)
                  : (a * x + b * y + c * z) / (x + y + z);
        if (!Number.isFinite(val))
          throw Error("Check quantities and separators for " + name);
        total += val;
        return { name, val };
      });
      if (id === "decision") result.sort((a, b) => b.val - a.val);
      show(
        result.map((r) => r.name + " · " + money(r.val)).join("\n") +
          (id === "budget"
            ? "\n\nExpenses " +
              money(total) +
              "\nRemaining " +
              money(x - total) +
              "\nAfter goal " +
              money(x - total - y) +
              "\nNet worth " +
              money(z - w)
            : id === "shopping"
              ? "\nTotal with tax " +
                money(total * (1 + y / 100)) +
                "\nRemaining " +
                money(x - total * (1 + y / 100))
              : ""),
      );
    }
    run(id === "event" ? "Arrange tables" : "Calculate", calc);
    calc();
    copy(el("out"));
    return;
  }
  if (id === "productivity" || id === "tracker") {
    let a = field("task", id === "tracker" ? "Habit or activity" : "Task"),
      list = read(id) || [],
      grid = box("fields"),
      track = id === "tracker";
    function render() {
      grid.replaceChildren();
      let cols = track
        ? [grid]
        : features.slice(1).map((x) => {
            let b = box("", grid);
            node("h3", { textContent: x }, b);
            return b;
          });
      list.forEach((x, k) => {
        let b = box("", cols[x.stage]);
        line(x.name, b);
        let r = box("row", b);
        if (track) {
          for (let j = 6; j >= 0; j--) {
            let d = new Date();
            d.setDate(d.getDate() - j);
            let s = d.toDateString();
            let btn = button(
              d.getDate(),
              () => {
                x.days[s] = !x.days[s];
                render();
              },
              r,
              x.days[s] ? "on" : "",
            );
            btn.title = s;
          }
        } else {
          if (x.stage)
            button(
              "←",
              () => {
                x.stage--;
                render();
              },
              r,
            );
          if (x.stage < 2)
            button(
              "→",
              () => {
                x.stage++;
                render();
              },
              r,
            );
        }
        button(
          "Remove",
          () => {
            list.splice(k, 1);
            render();
          },
          r,
        );
      });
      write(id, list);
    }
    let b = run("Add", () => {
      if (!a.value.trim()) return;
      list.push({ name: a.value, stage: 0, days: {} });
      a.value = "";
      render();
    });
    a.onkeydown = (e) => {
      if (e.key === "Enter") b.click();
    };
    p.insertBefore(b, grid);
    line(
      track
        ? "Select dates to mark completion over the last seven days. Saved locally."
        : "Use arrows to move tasks. Saved locally.",
    );
    render();
    return;
  }
  if (id === "schedule") {
    let g = box("fields"),
      sheet = box("sheet");
    let data = read(id) || {};
    function update() {
      sheet.textContent = Object.entries(data)
        .map(([d, s]) => d + "\n" + s)
        .join("\n\n");
      write(id, data);
    }
    for (let d of [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ])
      field(d, d, data[d] || "", "area", g).oninput = (e) => {
        data[d] = e.target.value;
        update();
      };
    update();
    run("Print week", () => print());
    return;
  }
  if (id === "tournament") {
    let a = field(
        "teams",
        "One entrant per line",
        "Alex\nTaylor\nLee\nSam",
        "area",
      ),
      grid = box("fields");
    function round(arr) {
      let g = box("", grid),
        winners = [];
      if (arr.length === 1)
        return node("h3", { textContent: "Winner · " + arr[0] }, g);
      for (let j = 0; j < arr.length; j += 2) {
        let r = box("row", g);
        arr.slice(j, j + 2).forEach((name) =>
          button(
            name,
            () => {
              winners.push(name);
              r.replaceChildren();
              line("✓ " + name, r);
              if (winners.length === Math.ceil(arr.length / 2)) round(winners);
            },
            r,
          ),
        );
      }
    }
    let b = run("Shuffle & start", () => {
      grid.replaceChildren();
      round(shuffle(lines(a.value)));
    });
    p.insertBefore(b, grid);
    line(
      "Select a winner from each pairing. Single entries advance when clicked.",
    );
    b.click();
    return;
  }
  if (
    [
      "citations",
      "seo",
      "schema",
      "markup",
      "social",
      "symbols",
      "references",
      "sizes",
    ].includes(id)
  ) {
    let draft = "";
    tabs(
      features,
      (m, j) => {
        if (id === "symbols") {
          let s = field("symbols", "Selected symbols", "", "area"),
            g = box();
          for (let x of [
            ...[
              "😀😃🙂🫶🎯✨🎲💜🐼🌍💡🔥⭐🎉🍇🏆🚀🥇👏✅",
              "±×÷∞≈≠≤≥∑√∫∆π°²³¼½¾",
              "←→↑↓↔↕↗↘↙↖➜➤⇄⇒",
              "₹$€£¥₩฿₿₽₺",
              "αβγδεζηθικλμνξοπρστυφχψω",
              "\u200b",
            ][j],
          ])
            button(j === 5 ? "Zero-width space" : x, () => (s.value += x), g);
          copy(s);
          return;
        }
        if (id === "sizes") {
          line(
            "Approximate adult women’s label equivalents. Sizing varies by manufacturer.",
          );
          let a = field(
            "size",
            "US size",
            "",
            j === 1
              ? ["0", "2", "4", "6", "8", "10", "12", "14", "16"]
              : ["5", "6", "7", "8", "9", "10", "11"],
          );
          a.onchange = () =>
            show(
              j === 1
                ? "UK " + (+a.value + 4) + " · EU " + (+a.value + 32)
                : "UK " +
                    (+a.value - 2) +
                    " · EU " +
                    [35, 36, 37.5, 38.5, 40, 41, 42][a.selectedIndex],
            );
          a.onchange();
          return;
        }
        if (id === "references") {
          if (j === 2) {
            field("key", "Press a key here").onkeydown = (e) =>
              show(e.code + " · " + e.key + " · " + e.keyCode);
            return;
          }
          let a = field("query", "Search");
          let items = [
            "200 OK|201 Created|204 No Content|301 Moved Permanently|302 Found|304 Not Modified|400 Bad Request|401 Unauthorized|403 Forbidden|404 Not Found|405 Method Not Allowed|409 Conflict|413 Content Too Large|418 I’m a teapot|422 Unprocessable Content|429 Too Many Requests|500 Internal Server Error|502 Bad Gateway|503 Service Unavailable|504 Gateway Timeout",
            "png image/png|jpg image/jpeg|svg image/svg+xml|webp image/webp|mp4 video/mp4|mp3 audio/mpeg|json application/json|html text/html|csv text/csv|pdf application/pdf|zip application/zip|txt text/plain|js text/javascript",
            "",
            "& &amp;|< &lt;|> &gt;|© &copy;|® &reg;|€ &euro;|• &bull;|— &mdash;",
          ][j].split("|");
          a.oninput = () =>
            show(
              items
                .filter((s) => s.toLowerCase().includes(a.value.toLowerCase()))
                .join("\n"),
            );
          a.oninput();
          return;
        }
        if (id === "citations") {
          let g = box("fields");
          ["Surname", "First name", "Year", "Book title", "Publisher"].forEach(
            (l, k) => field("a" + k, l, "", "text", g),
          );
          run("Format citation", () => {
            let [s, f, y, t, p] = Array.from({ length: 5 }, (_, l) =>
              v("a" + l),
            );
            show(
              [
                s + ", " + f[0] + ". (" + y + "). " + t + ". " + p + ".",
                s + ", " + f + ". " + t + ". " + p + ", " + y + ".",
                s + ", " + f + ". " + t + ". " + p + ", " + y + ".",
              ][j],
            );
          });
          copy(output());
          return;
        }
        if (id === "seo") {
          let title = field("title", "Page title", "Jarvis Toolkits"),
            url = field("url", "Page URL", "https://example.com"),
            desc = field(
              "desc",
              "Description",
              "Free tools for daily tasks.",
              "area",
            );
          let card = box("sheet");
          card.style.minHeight = "auto";
          function update() {
            card.replaceChildren();
            line(url.value, card);
            node(
              "h3",
              { textContent: title.value, style: "color:#2148af" },
              card,
            );
            line(desc.value, card);
            show(
              "Title " +
                title.value.length +
                " · Description " +
                desc.value.length +
                "\n<title>" +
                escape(title.value) +
                '</title>\n<meta name="description" content="' +
                escape(desc.value) +
                '">\n' +
                ["title", "url", "description"]
                  .map(
                    (k, j) =>
                      '<meta property="og:' +
                      k +
                      '" content="' +
                      escape([title, url, desc][j].value) +
                      '">',
                  )
                  .join("\n"),
            );
          }
          title.oninput = url.oninput = desc.oninput = update;
          update();
          copy(el("out"));
          return;
        }
        let a = field(
          "source",
          id === "schema"
            ? "Sample JSON object"
            : id === "markup"
              ? "Comma separated rows or field labels"
              : "Post or chapter list",
          draft || (id === "schema" ? '{"name":"Alice","count":3}' : ""),
          "area",
        );
        function update() {
          draft = a.value;
          let s = a.value;
          if (id === "social") {
            let tags = [...new Set(s.match(/#[\w]+/g) || [])];
            return show(
              (j === 2
                ? tags.join(" ")
                : j === 3
                  ? lines(s)
                      .map((x, k) => String(k).padStart(2, "0") + ":00 " + x)
                      .join("\n")
                  : s) +
                "\n\n" +
                [...s].length +
                " characters · " +
                tags.length +
                " unique hashtags · " +
                (280 - [...s].length) +
                " remaining at 280",
            );
          }
          if (id === "markup") {
            let a = lines(escape(s));
            return show(
              j === 0
                ? "<table>\n" +
                    a
                      .map(
                        (r) =>
                          "<tr>" +
                          r
                            .split(",")
                            .map((x) => "<td>" + x + "</td>")
                            .join("") +
                          "</tr>",
                      )
                      .join("\n") +
                    "\n</table>"
                : j === 1
                  ? "<form>\n" +
                    a
                      .map(
                        (x, i) =>
                          "<label>" +
                          x +
                          '<input name="field' +
                          i +
                          '"></label>',
                      )
                      .join("\n") +
                    "\n</form>"
                  : "<address>" + a.join("<br>") + "</address>",
            );
          }
          let data = JSON.parse(s),
            items = Object.entries(data).map(([k, v]) => [
              k.replace(/\W/g, "_"),
              v === null ? "null" : Array.isArray(v) ? "array" : typeof v,
            ]);
          let types = {
            number: ["number", "float", "REAL", "double"],
            string: ["string", "str", "TEXT", "String"],
            boolean: ["boolean", "bool", "BOOLEAN", "boolean"],
          };
          show(
            j === 4
              ? JSON.stringify(
                  {
                    type: "object",
                    properties: Object.fromEntries(
                      items.map(([k, t]) => [k, { type: t }]),
                    ),
                  },
                  null,
                  2,
                )
              : [
                  "interface RecordData {\n",
                  "class RecordData:\n",
                  "CREATE TABLE records (\n",
                  "class RecordData {\n",
                ][j] +
                  items
                    .map(([k, t]) => {
                      let name = (types[t] || [
                        "unknown",
                        "object",
                        "TEXT",
                        "Object",
                      ])[j];
                      return (
                        "  " +
                        (j === 3
                          ? name + " " + k + ";"
                          : k +
                            (j === 2 ? " " : ": ") +
                            name +
                            (j === 0 ? ";" : ""))
                      );
                    })
                    .join(j === 2 ? ",\n" : "\n") +
                  ["\n}", "", "\n);", "\n}"][j],
          );
        }
        a.oninput = safe(update);
        safe(update)();
        copy(el("out") || output());
      },
      i,
    );
    return;
  }
  if (id === "reading") {
    let a = field("entry", "Reading passage", "", "area"),
      start;
    run("Start reading", () => {
      start = performance.now();
      show("Reading…");
    });
    button("Finished", () => {
      if (start)
        show(
          Math.round(
            (a.value.trim().split(/\s+/).length * 60000) /
              (performance.now() - start),
          ) + " words per minute",
        );
    });
    return;
  }
  if (id === "filetools") {
    let m = field("mode", "Action", features[i], features),
      f = files(),
      a = field("key", "Passphrase (10+ characters)", "", "password");
    line(
      "AES-GCM with a fresh salt and IV. Keep your passphrase safe. Lost passwords cannot be recovered.",
    );
    run("Process", async () => {
      let d = downloads(),
        fs = selected(35),
        b = new Uint8Array(await fs[0].arrayBuffer());
      if (m.selectedIndex === 2) {
        if (!fs[1]) throw Error("Select two files.");
        let y = new Uint8Array(await fs[1].arrayBuffer());
        return show(
          y.length === b.length && b.every((x, i) => y[i] === x)
            ? "Identical"
            : "Different",
        );
      }
      let { crypt } = await import("./text"),
        encrypt = m.selectedIndex === 0;
      save(
        await crypt(b, a.value, encrypt),
        encrypt
          ? fs[0].name + ".jarvis"
          : fs[0].name.replace(/\.jarvis$/, "") + ".restored",
        d,
      );
    });
    return;
  }
  if (id === "reader") {
    let f = files(".txt,.pdf,.md", false),
      r = box();
    f.onchange = safe(async () => {
      let file = selected(25)[0];
      r.replaceChildren();
      if (file.type === "application/pdf") {
        let frame = node("iframe", { title: "PDF", src: url(file) }, r);
        frame.style.height = "65vh";
      } else {
        let a = field("query", "Find", "", "text", r),
          s = field("text", "Text", await file.text(), "area", r);
        s.style.height = "55vh";
        button(
          "Next",
          () => {
            let i = s.value.indexOf(a.value, s.selectionEnd);
            s.focus();
            s.setSelectionRange(
              Math.max(i, 0),
              Math.max(i + a.value.length, 0),
            );
            if (i < 0) show("End reached");
          },
          r,
        );
      }
    });
    return;
  }
  if (id === "scan") {
    let f = files("image/*", false);
    f.setAttribute("capture", "environment");
    field(
      "threshold",
      "Black and white threshold (0 = grayscale)",
      135,
      "number",
    );
    run("Scan", async () => {
      let b = await createImageBitmap(selected(25)[0]),
        scale = Math.min(1, 1800 / b.width),
        c = el("scan") || canvas(b.width * scale, b.height * scale);
      c.id = "scan";
      c.width = b.width * scale;
      c.height = b.height * scale;
      let g = c.getContext("2d");
      g.drawImage(b, 0, 0, c.width, c.height);
      b.close();
      let im = g.getImageData(0, 0, c.width, c.height),
        x = im.data;
      for (let i = 0; i < x.length; i += 4) {
        let a = x[i] * 0.3 + x[i + 1] * 0.59 + x[i + 2] * 0.11;
        x[i] =
          x[i + 1] =
          x[i + 2] =
            n("threshold") ? (a > n("threshold") ? 255 : 0) : a;
      }
      g.putImageData(im, 0, 0);
      let d = downloads(),
        data = await blob(c, "image/jpeg");
      save(data, "scan.jpg", d);
      let { PDFDocument } = await import("pdf-lib"),
        doc = await PDFDocument.create(),
        img = await doc.embedJpg(await data.arrayBuffer());
      doc.addPage([c.width, c.height]).drawImage(img);
      save(await doc.save(), "scan.pdf", d);
    });
    return;
  }
  if (id === "svg") {
    let a = field(
      "svg",
      "SVG markup",
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><path d="M30 260L200 20L370 260Z" fill="#6543ef"/></svg>',
      "area",
    );
    let img = node("img", { alt: "Vector preview" });
    a.oninput = () =>
      (img.src =
        "data:image/svg+xml;charset=utf-8," + encodeURIComponent(a.value));
    a.oninput();
    for (let x of ["png", "jpeg"])
      button("Export " + x, async () => {
        await img.decode();
        let c = canvas(
          img.naturalWidth,
          img.naturalHeight,
          document.createElement("div"),
        );
        c.getContext("2d").drawImage(img, 0, 0);
        save(await blob(c, "image/" + x), "art." + x, downloads());
      });
    return;
  }
  if (id === "pattern" || id === "pixels") {
    let mode = field("mode", "Pattern", features[i], features),
      color = field("color", "Ink", "#6543ef", "color"),
      c = canvas(640, 640),
      g = c.getContext("2d");
    function paint() {
      g.fillStyle = "#f5f2ff";
      g.fillRect(0, 0, 640, 640);
      g.fillStyle = g.strokeStyle = color.value;
      g.lineWidth = 4;
      if (id === "pixels") return;
      for (let y = 0; y < 640; y += 32)
        for (let x = 0; x < 640; x += 32) {
          let j = mode.selectedIndex;
          g.beginPath();
          if (j === 0) {
            g.arc(x + 16, y + 16, 8, 0, 7);
            g.fill();
          }
          if (j === 1) {
            g.moveTo(x, y + 16);
            g.bezierCurveTo(x + 8, y, x + 24, y + 32, x + 32, y + 16);
            g.stroke();
          }
          if (j === 2) g.strokeRect(x, y, 32, 32);
          if (j === 3) g.fillRect(x, y, 12, 32);
          if (j === 4) {
            g.globalAlpha = Math.random();
            g.fillRect(x, y, 32, 32);
            g.globalAlpha = 1;
          }
        }
    }
    paint();
    if (id === "pattern") mode.onchange = color.oninput = paint;
    else {
      c.onpointerdown = c.onpointermove = (e) => {
        if (!e.buttons) return;
        let r = c.getBoundingClientRect(),
          x = Math.floor(((e.clientX - r.left) * 32) / r.width) * 20,
          y = Math.floor(((e.clientY - r.top) * 32) / r.height) * 20;
        g.fillStyle = color.value;
        g.fillRect(x, y, 20, 20);
        if (mode.selectedIndex) g.fillRect(620 - x, y, 20, 20);
        if (mode.selectedIndex === 2) {
          g.fillRect(x, 620 - y, 20, 20);
          g.fillRect(620 - x, 620 - y, 20, 20);
        }
      };
      button("Clear", paint);
    }
    run("Export PNG", async () =>
      save(await blob(c), "pattern.png", downloads()).click(),
    );
    return;
  }
  if (id === "drawgame") {
    let g = box("keys");
    g.style.gridTemplateColumns = "repeat(5,1fr)";
    function reset() {
      g.replaceChildren();
      let a = shuffle(Array.from({ length: 75 }, (_, i) => i + 1));
      for (let i = 0; i < 25; i++)
        button(
          i === 12 ? "★" : a[i],
          (e) => e.currentTarget.classList.toggle("on"),
          g,
        );
    }
    reset();
    button("New card", reset);
    button("Draw number", () => show(1 + random(75)));
    button("Print", () => {
      g.classList.add("sheet");
      print();
      g.classList.remove("sheet");
    });
    return;
  }
  if (id === "puzzles")
    tabs(
      features,
      (m, j) => {
        if (j === 0) {
          let s =
              "530070000600195000098000060800060003400803001700020006060000280000419005000080079",
            g = box("keys");
          g.style.gridTemplateColumns = "repeat(9,1fr)";
          g.style.gap = "3px";
          let cells = [...s].map((x, k) => {
            let a = node(
              "input",
              { maxLength: 1, value: x === "0" ? "" : x, readOnly: x !== "0" },
              g,
            );
            a.style.cssText =
              "text-align:center;padding:8px 0;border-radius:4px;" +
              (x !== "0" ? "background:var(--soft);" : "") +
              (k % 3 === 2 ? "border-right:2px solid #8978bd;" : "") +
              (Math.floor(k / 9) % 3 === 2
                ? "border-bottom:2px solid #8978bd"
                : "");
            a.setAttribute("aria-label", "Cell " + (k + 1));
            return a;
          });
          run("Check", () => {
            let a = cells.map((x) => x.value),
              ok = (arr) =>
                new Set(arr).size === 9 && arr.every((x) => /^[1-9]$/.test(x));
            for (let i = 0; i < 9; i++)
              if (
                !ok(a.slice(9 * i, 9 * i + 9)) ||
                !ok(a.filter((_, k) => k % 9 === i)) ||
                !ok(
                  a.filter(
                    (_, k) =>
                      Math.floor(k / 27) * 3 + Math.floor((k % 9) / 3) === i,
                  ),
                )
              )
                return show("Keep going. Check each row, column and box.");
            show("Solved!");
          });
          return;
        }
        if (j === 1) {
          let g = box("keys"),
            a = [1, 2, 3, 4, 5, 6, 7, 8, 0];
          g.style.gridTemplateColumns = "repeat(3,1fr)";
          function move(k) {
            let z = a.indexOf(0);
            if (
              Math.abs((k % 3) - (z % 3)) +
                Math.abs(Math.floor(k / 3) - Math.floor(z / 3)) ===
              1
            )
              [a[k], a[z]] = [0, a[k]];
          }
          for (let i = 0; i < 300; i++) move(random(9));
          function draw() {
            g.replaceChildren();
            a.forEach((x, k) =>
              button(
                x || " ",
                () => {
                  move(k);
                  draw();
                  if (a.join("") === "123456780") show("Solved!");
                },
                g,
              ),
            );
          }
          draw();
          return;
        }
        let answer =
            j === 2
              ? ["garden", "orange", "river", "cloud", "planet"][random(5)]
              : String(100000 + random(900000)),
          d = box("big");
        d.textContent = j === 2 ? shuffle([...answer]).join("") : answer;
        if (j === 3) setTimeout(() => (d.textContent = "?"), 2000);
        field("guess", "Answer");
        run("Check", () =>
          show(v("guess").toLowerCase() === answer ? "Correct!" : "Try again"),
        );
        button("Next", () => el("modes").children[j].click());
      },
      i,
    );
}
