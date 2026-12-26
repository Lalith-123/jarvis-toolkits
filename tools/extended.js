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
function clock(s) {
  s = Math.ceil(Math.max(s, 0));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
function beep() {
  let a = new AudioContext(),
    o = a.createOscillator(),
    g = a.createGain();
  o.connect(g);
  g.connect(a.destination);
  g.gain.value = 0.08;
  o.start();
  o.stop(a.currentTime + 0.5);
  o.onended = () => a.close();
}
export default async function ({ id, features }, i) {
  if (id === "science") {
    let { default: elements } = await import("periodic-table/data.json");
    let a = field("formula", "Chemical formula (no parentheses)", "H2O");
    function calc() {
      let parts = a.value.match(/[A-Z][a-z]?\d*/g) || [];
      if (!parts.length || parts.join("") !== a.value)
        throw Error("Use a simple formula such as C6H12O6.");
      let total = 0;
      for (let p of parts) {
        let e = elements.find((e) => e.symbol === p.replace(/\d/g, ""));
        if (!e) throw Error("Unknown element " + p);
        total +=
          parseFloat(e.atomicMass) * Number(p.slice(e.symbol.length) || 1);
      }
      show("Approximate molar mass · " + fmt(total) + " g/mol");
    }
    run("Calculate molar mass", calc);
    calc();
    let filter = field("filter", "Search by element name, symbol or number"),
      detail = line("Select an element below."),
      grid = box("row");
    function update() {
      grid.replaceChildren();
      elements
        .filter((e) =>
          [e.name, e.symbol, String(e.atomicNumber)].some((s) =>
            s.toLowerCase().startsWith(filter.value.toLowerCase()),
          ),
        )
        .forEach((e) => {
          let b = button(
            e.atomicNumber + " " + e.symbol,
            () =>
              (detail.textContent =
                e.name +
                " · " +
                e.atomicMass +
                " u · " +
                e.electronicConfiguration),
            grid,
          );
          b.title = e.name;
        });
    }
    filter.oninput = update;
    update();
    line(
      "Values are approximate. The supplied periodic-table dataset uses representative isotopes for some elements.",
    );
    return;
  }
  if (id === "flashcards") {
    let a = field(
        "cards",
        "Question | answer per line",
        "What is 9 × 8? | 72\nWhat is the capital of Japan? | Tokyo",
        "area",
      ),
      deck = [],
      miss = [],
      current,
      d = box("big"),
      s = line(""),
      row = box();
    function next() {
      current = deck.pop();
      d.textContent = current?.[0] || "Session complete";
      s.textContent =
        deck.length + " remaining · " + miss.length + " to review";
    }
    function start() {
      deck = shuffle(
        a.value
          .split("\n")
          .map((s) => s.split("|").map((x) => x.trim()))
          .filter((x) => x.length === 2),
      );
      miss = [];
      next();
    }
    button(
      "Reveal",
      () => {
        if (current) d.textContent = current[1];
      },
      row,
    );
    button("Got it", next, row);
    button(
      "Missed",
      () => {
        if (current) miss.push(current);
        next();
      },
      row,
    );
    button(
      "Review misses",
      () => {
        deck = miss;
        miss = [];
        next();
      },
      row,
    );
    run("Shuffle & restart", start, row);
    start();
    return;
  }
  if (id === "multi") {
    let row = box("fields");
    field("label", "Label", "Timer", "text", row);
    field("seconds", "Seconds", 60, "number", row);
    let timers = [];
    run("Add timer", () => {
      let remain = n("seconds") * 1000;
      if (!Number.isFinite(remain) || remain <= 0)
        throw Error("Enter a positive duration.");
      let end = Date.now() + remain,
        g = box("row"),
        label = node("strong", { textContent: v("label") }, g),
        d = node("output", {}, g);
      let tick = () => {
        if (!end) return;
        let x = end - Date.now();
        d.textContent = clock(x / 1000);
        if (x <= 0) {
          end = 0;
          d.textContent = "Done";
          beep();
        }
      };
      let b = button(
        "Pause",
        () => {
          if (end) {
            remain = end - Date.now();
            end = 0;
            b.textContent = "Resume";
          } else {
            end = Date.now() + remain;
            b.textContent = "Pause";
          }
        },
        g,
      );
      button(
        "Remove",
        () => {
          timers = timers.filter((x) => x !== tick);
          g.remove();
        },
        g,
      );
      timers.push(tick);
      tick();
    });
    setInterval(() => timers.forEach((t) => t()), 250);
    line("Keep this tab open while timers run.");
    return;
  }
  if (id === "chess-clock") {
    let g = box("fields");
    field("time", "Minutes each", 5, "number", g);
    field("inc", "Increment seconds", 0, "number", g);
    let r = box("fields"),
      active = -1,
      remaining = [],
      last,
      finished = false;
    let players = [0, 1].map((k) =>
      button(
        "",
        () => {
          if (finished || active !== k) return;
          tick();
          if (finished) return;
          remaining[k] += n("inc") * 1000;
          active = 1 - k;
          last = Date.now();
          tick();
        },
        r,
        "big",
      ),
    );
    function tick() {
      if (active >= 0) {
        let now = Date.now();
        remaining[active] -= now - last;
        last = now;
        if (remaining[active] <= 0) {
          show("Player " + (active + 1) + " ran out of time");
          finished = true;
          active = -1;
          beep();
        }
      }
      players.forEach((b, k) => {
        b.classList.toggle("on", active === k);
        b.textContent = clock(remaining[k] / 1000);
      });
    }
    let paused = 0;
    function reset() {
      active = -1;
      paused = 0;
      finished = false;
      remaining = [n("time") * 60000, n("time") * 60000];
      show("Press Start, then tap your clock after each move.");
      tick();
    }
    g.oninput = reset;
    reset();
    let actions = box();
    run(
      "Start / resume",
      () => {
        if (active < 0 && !finished) {
          active = paused;
          last = Date.now();
        }
      },
      actions,
    );
    button(
      "Pause",
      () => {
        if (active >= 0) {
          paused = active;
          active = -1;
        }
      },
      actions,
    );
    button("Reset", reset, actions);
    setInterval(tick, 100);
    return;
  }
  if (id === "reaction") {
    let area = box(),
      score = line("Hit 15 targets as quickly as you can."),
      hits = 0,
      miss = 0,
      start = 0;
    area.style.cssText =
      "position:relative;height:360px;background:var(--soft);border-radius:16px";
    let target = button(
      "◎",
      (e) => {
        e.stopPropagation();
        hits++;
        if (hits >= 15) {
          target.hidden = true;
          score.textContent =
            "Average " +
            Math.round((performance.now() - start) / 15) +
            " ms · Accuracy " +
            Math.round((hits * 100) / (hits + miss)) +
            "%";
          start = 0;
        } else place();
      },
      area,
      "primary",
    );
    target.hidden = true;
    target.style.cssText =
      "position:absolute;border-radius:100%;height:46px;width:46px;justify-content:center";
    function place() {
      target.hidden = false;
      target.style.top = random(310) + "px";
      target.style.left = random(area.clientWidth - 50) + "px";
      score.textContent = hits + " / 15";
    }
    area.onclick = () => {
      if (start) miss++;
    };
    run("Start", () => {
      hits = miss = 0;
      start = performance.now();
      place();
    });
    return;
  }
  if (id === "folders") {
    let f = files();
    f.setAttribute("webkitdirectory", "");
    let detail = output();
    let fs = [];
    f.onchange = () => {
      fs = [...f.files];
      let map = new Map(),
        total = 0;
      for (let x of fs) {
        let key = x.webkitRelativePath.split("/").slice(0, -1).join("/");
        total += x.size;
        map.set(key, (map.get(key) || 0) + x.size);
      }
      show(
        fs.length +
          " files · " +
          (total / 1048576).toFixed(2) +
          " MB\n" +
          [...map.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([k, x]) => k + " · " + (x / 1048576).toFixed(2) + " MB")
            .join("\n"),
      );
    };
    button("Export file list", () =>
      save(
        fs.map((x) => x.webkitRelativePath + "\t" + x.size).join("\n"),
        "files.txt",
        downloads(),
      ).click(),
    );
    run("Check duplicates", async () => {
      let sizes = new Map(),
        hashes = new Map(),
        matches = [],
        skipped = 0;
      fs.forEach((f) => sizes.set(f.size, (sizes.get(f.size) || 0) + 1));
      for (let f of fs) {
        if (sizes.get(f.size) === 1) continue;
        if (f.size > 50e6) {
          skipped++;
          continue;
        }
        let hash = String(
          new Uint8Array(
            await crypto.subtle.digest("SHA-256", await f.arrayBuffer()),
          ),
        );
        if (hashes.has(hash))
          matches.push(f.webkitRelativePath + " = " + hashes.get(hash));
        else hashes.set(hash, f.webkitRelativePath);
      }
      show(
        (matches.join("\n") || "No duplicates found.") +
          "\nSkipped " +
          skipped +
          " files over 50 MB.",
      );
    });
    return;
  }
  if (id === "inspector") {
    let f = files("audio/*,video/*", false),
      a = node("video", { controls: true, playsInline: true }),
      speed = field("speed", "Playback rate", "1", [
        "0.25",
        "0.5",
        "0.75",
        "1",
        "1.25",
        "1.5",
        "2",
      ]);
    speed.onchange = () => (a.playbackRate = +speed.value);
    f.onchange = () => {
      if (a.src) URL.revokeObjectURL(a.src);
      let file = f.files[0];
      a.src = url(file);
      a.onloadedmetadata = () =>
        show(
          file.type +
            " · " +
            (file.size / 1e6).toFixed(2) +
            " MB · " +
            a.duration.toFixed(2) +
            " seconds\n" +
            a.videoWidth +
            " × " +
            a.videoHeight +
            " · Average " +
            Math.round((file.size * 8) / a.duration / 1000) +
            " kbps",
        );
    };
    run("Capture current frame", async () => {
      if (!a.videoWidth) throw Error("Load a video first.");
      let c = canvas(
        a.videoWidth,
        a.videoHeight,
        document.createElement("div"),
      );
      c.getContext("2d").drawImage(a, 0, 0);
      save(await blob(c), "frame.png", downloads());
    });
    return;
  }
  if (id === "compare") {
    let f = files("image/*"),
      slider = field("slider", "Divider", 50, "range"),
      diff = field(
        "diff",
        "View",
        "",
        features.slice(0, 1).concat(["Pixel differences"]),
      ),
      c = canvas(960, 540),
      g = c.getContext("2d"),
      a,
      b;
    function draw() {
      if (!b) return;
      g.globalCompositeOperation = "source-over";
      g.drawImage(a, 0, 0, c.width, c.height);
      g.save();
      if (!diff.selectedIndex) {
        g.beginPath();
        g.rect((c.width * n("slider")) / 100, 0, c.width, c.height);
        g.clip();
      } else g.globalCompositeOperation = "difference";
      g.drawImage(b, 0, 0, c.width, c.height);
      g.restore();
    }
    f.onchange = safe(async () => {
      let fs = selected(30);
      if (fs.length !== 2) throw Error("Select two images.");
      [a, b] = await Promise.all(fs.map((x) => createImageBitmap(x)));
      let k = Math.min(1, 1500 / a.width, 1500 / a.height);
      c.width = a.width * k;
      c.height = a.height * k;
      draw();
    });
    slider.oninput = diff.onchange = draw;
    line(
      "Both previews use the first image’s proportions. Black indicates identical pixels in the difference view.",
    );
    return;
  }
  if (id === "icons") {
    files("image/*", false);
    run("Generate icons", async () => {
      let im = await createImageBitmap(selected(20)[0]),
        size = Math.min(im.width, im.height),
        d = downloads();
      for (let w of [16, 32, 48, 64, 128, 180, 192, 256, 512]) {
        let c = canvas(w, w, document.createElement("div"));
        c.getContext("2d").drawImage(
          im,
          (im.width - size) / 2,
          (im.height - size) / 2,
          size,
          size,
          0,
          0,
          w,
          w,
        );
        let png = await blob(c);
        save(png, "icon-" + w + ".png", d);
        if (w === 32) {
          let header = new Uint8Array([
            0, 0, 1, 0, 1, 0, 32, 32, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 22, 0, 0,
            0,
          ]);
          new DataView(header.buffer).setUint32(14, png.size, true);
          save(
            new Blob([header, png], { type: "image/x-icon" }),
            "favicon.ico",
            d,
          );
        }
      }
      im.close();
    });
    return;
  }
  let file = files(".pdf", false);
  if (id === "pdf-forms") {
    let doc,
      form,
      fields = [],
      grid = box("fields");
    file.onchange = safe(async () => {
      let {
        PDFDocument,
        PDFTextField,
        PDFCheckBox,
        PDFDropdown,
        PDFRadioGroup,
      } = await import("pdf-lib");
      doc = await PDFDocument.load(await selected(35)[0].arrayBuffer());
      form = doc.getForm();
      grid.replaceChildren();
      fields = [];
      for (let x of form.getFields()) {
        if (x.isReadOnly()) continue;
        let name = x.getName(),
          k = "field" + fields.length;
        if (x instanceof PDFTextField) {
          let a = field(k, name, x.getText() || "", "text", grid);
          fields.push(() => x.setText(a.value));
        } else if (x instanceof PDFCheckBox) {
          let a = field(k, name, "", "checkbox", grid);
          a.checked = x.isChecked();
          fields.push(() => (a.checked ? x.check() : x.uncheck()));
        } else if (x instanceof PDFDropdown || x instanceof PDFRadioGroup) {
          let a = field(
            k,
            name,
            [x.getSelected()].flat()[0] || "",
            [""].concat(x.getOptions()),
            grid,
          );
          fields.push(() => (a.value ? x.select(a.value) : x.clear()));
        }
      }
      show(
        fields.length +
          " editable fields found. Scanned pages do not contain interactive fields.",
      );
    });
    let flat = field("flat", "Flatten exported copy", "", "checkbox");
    run("Save PDF", async () => {
      if (!doc) throw Error("Choose a PDF form.");
      fields.forEach((fn) => fn());
      let { PDFDocument } = await import("pdf-lib");
      let copy = await PDFDocument.load(await doc.save());
      if (flat.checked) copy.getForm().flatten();
      save(await copy.save(), "filled.pdf", downloads());
    });
    return;
  }
  let r = box("fields"),
    mode = field(
      "mode",
      "Mark",
      "Draw",
      ["Draw", "Highlight", "Text", "Signature"],
      r,
    ),
    ink = field("ink", "Ink", "#6b43ed", "color", r),
    text = field("label", "Text to place", "Note", "text", r);
  let controls = box(),
    pageNo = 1,
    doc,
    cache = new Map(),
    overlay,
    active = false,
    layer = box(),
    ctx;
  async function render() {
    if (!doc) return;
    let page = await doc.getPage(pageNo),
      base = page.getViewport({ scale: 1 }),
      view = page.getViewport({
        scale: Math.min(2, 1400 / Math.max(base.width, base.height)),
      });
    layer.replaceChildren();
    let c = canvas(view.width, view.height, layer);
    c.style.width = "100%";
    layer.style.position = "relative";
    await page.render({ canvasContext: c.getContext("2d"), viewport: view })
      .promise;
    overlay = cache.get(pageNo) || canvas(c.width, c.height, layer);
    layer.append(overlay);
    overlay.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    ctx = overlay.getContext("2d");
    function point(e) {
      let b = overlay.getBoundingClientRect();
      return [
        ((e.clientX - b.left) * c.width) / b.width,
        ((e.clientY - b.top) * c.height) / b.height,
      ];
    }
    overlay.onpointerdown = (e) => {
      cache.set(pageNo, overlay);
      overlay.setPointerCapture(e.pointerId);
      let [x, y] = point(e);
      ctx.fillStyle = ctx.strokeStyle = ink.value;
      ctx.globalAlpha = 1;
      if (mode.value === "Text") {
        ctx.font = "26px sans-serif";
        ctx.fillText(text.value, x, y);
        return;
      }
      active = true;
      ctx.lineWidth = mode.value === "Highlight" ? 28 : 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, y);
    };
    overlay.onpointermove = (e) => {
      if (!active) return;
      ctx.globalAlpha = mode.value === "Highlight" ? 0.25 : 1;
      let [x, y] = point(e);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y);
    };
    overlay.onpointerup = overlay.onpointercancel = () => (active = false);
    show("Page " + pageNo + " of " + doc.numPages);
  }
  file.onchange = safe(async () => {
    let lib = await import("pdfjs-dist");
    lib.GlobalWorkerOptions.workerSrc = (
      await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
    ).default;
    doc = await lib.getDocument({
      data: await selected(30)[0].arrayBuffer(),
      isEvalSupported: false,
    }).promise;
    pageNo = 1;
    cache.clear();
    await render();
  });
  button(
    "Previous",
    () => {
      if (pageNo > 1) {
        pageNo--;
        return render();
      }
    },
    controls,
  );
  button(
    "Next",
    () => {
      if (pageNo < doc?.numPages) {
        pageNo++;
        return render();
      }
    },
    controls,
  );
  button(
    "Clear marks",
    () => {
      if (overlay) ctx.clearRect(0, 0, overlay.width, overlay.height);
    },
    controls,
  );
  line(
    "Marks are visual overlays. They do not redact underlying text or certify signatures. Use unrotated pages.",
  );
  run("Export PDF", async () => {
    let { PDFDocument } = await import("pdf-lib"),
      pdf = await PDFDocument.load(await selected(30)[0].arrayBuffer());
    for (let [k, c] of cache) {
      let page = pdf.getPage(k - 1);
      if (page.getRotation().angle) throw Error("Use unrotated pages.");
      let im = await pdf.embedPng(await (await blob(c)).arrayBuffer());
      page.drawImage(im, { width: page.getWidth(), height: page.getHeight() });
    }
    save(await pdf.save(), "marked.pdf", downloads());
  });
}
