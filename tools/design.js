import {
  p,
  el,
  v,
  n,
  box,
  field,
  files,
  selected,
  save,
  downloads,
  show,
  line,
  run,
  button,
  blob,
  canvas,
  node,
  url,
  safe,
  copy,
} from "../ui";
import { image } from "./image";
function hex(rgb) {
  return (
    "#" + rgb.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("")
  );
}
function rgb(h) {
  return h
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16));
}
function lum(a) {
  let [r, g, b] = a
    .map((x) => x / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export default function ({ id, features }, i) {
  if (id === "color") {
    let row = box("fields"),
      a = field("a", "Foreground", "#6943ed", "color", row),
      b = field("b", "Background", "#ffffff", "color", row),
      h = field("hex", "HEX", a.value, "text", row),
      swatches = box(),
      grad = box("big");
    function paint(colors) {
      swatches.replaceChildren();
      for (let c of colors) {
        let btn = button(
          c,
          () => {
            a.value = c;
            update();
          },
          swatches,
        );
        btn.style.background = c;
        btn.style.color = lum(rgb(c)) > 0.18 ? "black" : "white";
      }
    }
    function update() {
      let x = rgb(a.value),
        y = rgb(b.value),
        l = lum(x),
        t = lum(y),
        ratio = (Math.max(l, t) + 0.05) / (Math.min(l, t) + 0.05),
        [r, g, z] = x.map((x) => x / 255),
        hi = Math.max(r, g, z),
        lo = Math.min(r, g, z),
        light = (hi + lo) / 2,
        d = hi - lo,
        hue =
          d === 0
            ? 0
            : hi === r
              ? (g - z) / d
              : hi === g
                ? (z - r) / d + 2
                : (r - g) / d + 4;
      h.value = a.value;
      grad.style.background =
        "linear-gradient(115deg," + a.value + "," + b.value + ")";
      grad.style.height = "110px";
      paint([
        ...Array.from({ length: 6 }, (_, k) =>
          hex(x.map((x) => x * (1 - k / 6) + (255 * k) / 6)),
        ),
        hex(x.map((x) => 255 - x)),
      ]);
      show(
        "RGB  " +
          x.join(", ") +
          "\nHSL  " +
          Math.round((hue * 60 + 360) % 360) +
          "° " +
          Math.round(d ? (d / (1 - Math.abs(2 * light - 1))) * 100 : 0) +
          "% " +
          Math.round(light * 100) +
          "%\nCMYK  " +
          [r, g, z]
            .map((x) => (hi ? Math.round((100 * (hi - x)) / hi) : 0))
            .join(", ") +
          ", " +
          Math.round(100 * (1 - hi)) +
          "\nContrast  " +
          ratio.toFixed(2) +
          ":1 · " +
          (ratio >= 4.5 ? "Pass" : "Below") +
          " AA normal text\n" +
          grad.style.background,
      );
    }
    a.oninput = b.oninput = update;
    h.oninput = () => {
      if (/^#[0-9a-f]{6}$/i.test(h.value)) {
        a.value = h.value;
        update();
      }
    };
    update();
    if (window.EyeDropper)
      button("Sample screen", async () => {
        a.value = (await new EyeDropper().open()).sRGBHex;
        update();
      });
    let f = files("image/*", false);
    f.onchange = safe(async () => {
      let im = await image(selected(20)[0]),
        c = canvas(96, 96, document.createElement("div")),
        g = c.getContext("2d");
      g.drawImage(im, 0, 0, 96, 96);
      let data = g.getImageData(0, 0, 96, 96).data,
        map = {};
      for (let i = 0; i < data.length; i += 4) {
        let key = hex(
          [...data.slice(i, i + 3)].map((x) => Math.round(x / 51) * 51),
        );
        map[key] = (map[key] || 0) + 1;
      }
      paint(
        Object.keys(map)
          .sort((a, b) => map[b] - map[a])
          .slice(0, 8),
      );
      im.close();
    });
    return;
  }
  let mode = field("mode", "Mode", features[i], features);
  if (id === "css") {
    let code = field("css", "Editable source", "", "area"),
      frame = node("iframe", { title: "Isolated preview" });
    frame.setAttribute("sandbox", "");
    function update() {
      frame.srcdoc =
        "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none';style-src 'unsafe-inline'\">" +
        (mode.selectedIndex > 10
          ? code.value
          : "<style>body{display:grid;place-items:center;height:95%;font:20px system-ui;background:#f1edff}section{background:#7144ed;color:white;padding:32px;border-radius:12px}" +
            code.value +
            "</style><section><span>Jarvis </span><span>Toolkits</span></section>");
    }
    function change() {
      let j = mode.selectedIndex,
        x = [
          "box-shadow:0 12px 28px #5324ed55",
          "background:linear-gradient(100deg,#6944ed,#dc62ad)",
          "border:5px solid #fea",
          "font:italic 36px Georgia;letter-spacing:2px",
          "display:flex;gap:30px",
          "display:grid;gap:16px",
          "animation:float 2s infinite alternate} @keyframes float{to{transform:translateY(-24px)}",
          "transform:rotate(-12deg)",
          "filter:hue-rotate(90deg)",
          "clip-path:polygon(10% 0,100% 0,90% 100%,0 100%)",
          "background:#ffffff60;backdrop-filter:blur(12px);color:#452389;border:1px solid white",
          "<h1>Hello, world!</h1>",
          '<svg viewBox="0 0 100 100" width="240"><circle cx="50" cy="50" r="45" fill="#7954ec"/></svg>',
        ][j];
      code.value = j > 10 ? x : "section{" + x + "}";
      update();
    }
    mode.onchange = change;
    code.oninput = update;
    change();
    copy(code);
    return;
  }
  let row = box("fields"),
    c,
    g;
  function setup(w, h) {
    c = canvas(w, h);
    g = c.getContext("2d");
  }
  if (id === "draw") {
    let color = field("color", "Ink", "#6943ed", "color", row);
    field("size", "Brush px", 6, "number", row);
    let f = files("image/*", false);
    setup(1000, 550);
    c.style.background = "#f4f2fa";
    let active = false,
      undo = [];
    c.onpointerdown = (e) => {
      c.setPointerCapture(e.pointerId);
      active = true;
      undo.push(g.getImageData(0, 0, c.width, c.height));
      if (undo.length > 12) undo.shift();
      g.beginPath();
      draw(e);
    };
    function draw(e) {
      if (!active) return;
      let r = c.getBoundingClientRect();
      g.globalCompositeOperation =
        mode.value === "Eraser" ? "destination-out" : "source-over";
      g.strokeStyle = color.value;
      g.lineWidth = n("size");
      g.lineCap = "round";
      g.lineTo(
        ((e.clientX - r.left) * c.width) / r.width,
        ((e.clientY - r.top) * c.height) / r.height,
      );
      g.stroke();
    }
    c.onpointermove = draw;
    c.onpointerup = c.onpointercancel = () => (active = false);
    f.onchange = safe(async () => {
      let im = await image(selected(20)[0]);
      g.drawImage(im, 0, 0, c.width, c.height);
      im.close();
    });
    button(
      "Undo",
      () => {
        if (undo.length) g.putImageData(undo.pop(), 0, 0);
      },
      row,
    );
    button("Clear", () => g.clearRect(0, 0, c.width, c.height), row);
  } else if (id === "charts") {
    let data = field(
      "data",
      "Label, value per line",
      "North,36\nSouth,24\nEast,18\nWest,22",
      "area",
    );
    setup(920, 520);
    function update() {
      let a = data.value
          .trim()
          .split("\n")
          .map((s) => s.split(","))
          .filter((x) => isFinite(+x[1])),
        max = Math.max(1, ...a.map((x) => +x[1])),
        total = a.reduce((s, x) => s + +x[1], 0),
        w = 780 / a.length,
        angle = -Math.PI / 2,
        j = mode.selectedIndex;
      g.fillStyle = "white";
      g.fillRect(0, 0, 920, 520);
      g.font = "18px sans-serif";
      a.forEach(([k, x], z) => {
        let X = 70 + w * z,
          Y = 438 - (x / max) * 370,
          col = ["#6b44ef", "#19ba9c", "#ffac44", "#e9578d", "#4197ef"][z % 5];
        g.fillStyle = col;
        if (j === 2 || j === 3) {
          let next = angle + (2 * Math.PI * x) / total;
          g.beginPath();
          g.moveTo(300, 260);
          g.arc(300, 260, 210, angle, next);
          g.fill();
          angle = next;
          g.fillText(k + "   " + x, 590, z * 30 + 70);
          if (j === 3) {
            g.beginPath();
            g.arc(300, 260, 100, 0, Math.PI * 2);
            g.fillStyle = "white";
            g.fill();
          }
          return;
        }
        if (!j) g.fillRect(X, Y, w * 0.78, 438 - Y);
        else {
          let x0 = X + w * 0.39;
          if (z && j !== 4) {
            g.beginPath();
            g.moveTo(x0 - w, 438 - (a[z - 1][1] / max) * 370);
            g.lineTo(x0, Y);
            g.strokeStyle = "#6745df";
            g.lineWidth = 4;
            g.stroke();
            if (j === 5) {
              g.lineTo(x0, 438);
              g.lineTo(x0 - w, 438);
              g.fillStyle = "#6745df40";
              g.fill();
            }
          }
          g.beginPath();
          g.arc(x0, Y, 8, 0, 7);
          g.fillStyle = col;
          g.fill();
        }
        g.fillStyle = "#292441";
        g.fillText(k, X, 475, w * 0.9);
        g.fillText(x, X, Y - 15);
      });
    }
    data.oninput = mode.onchange = update;
    update();
  } else if (id === "layout") {
    let f = files("image/*");
    field("cols", "Columns", 2, "number", row);
    field("size", "Cell size px", 360, "number", row);
    field("gap", "Gap px", 10, "number", row);
    run("Build layout", async () => {
      let d = downloads(),
        fs = selected(30),
        cols = Math.max(1, Math.floor(n("cols"))),
        size = n("size"),
        gap = n("gap"),
        j = mode.selectedIndex;
      c?.remove();
      if (j === 3) {
        let im = await image(fs[0]);
        setup(Math.floor(im.width / cols), im.height);
        for (let k = 0; k < Math.min(cols, 30); k++) {
          g.drawImage(im, -k * c.width, 0);
          save(await blob(c), "slice-" + k + ".png", d);
        }
        return;
      }
      if (j === 4) {
        let { GIFEncoder, quantize, applyPalette } = await import("gifenc"),
          gif = GIFEncoder();
        setup(size, size);
        for (let f of fs) {
          let im = await image(f);
          g.drawImage(im, 0, 0, size, size);
          let rgba = g.getImageData(0, 0, size, size).data,
            palette = quantize(rgba, 256);
          gif.writeFrame(applyPalette(rgba, palette), size, size, {
            palette,
            delay: 300,
          });
          im.close();
        }
        gif.finish();
        save(gif.bytes(), "animation.gif", d);
        return;
      }
      let h = j === 2 ? Math.round((size * 45) / 35) : size,
        count = j === 2 ? cols * 3 : fs.length;
      setup(
        (size + gap) * cols + gap,
        Math.ceil(count / cols) * (h + gap) + gap,
      );
      g.fillStyle = "white";
      g.fillRect(0, 0, c.width, c.height);
      for (let k = 0; k < count; k++) {
        let im = await image(fs[k % fs.length]),
          scale = Math.max(size / im.width, h / im.height);
        g.drawImage(
          im,
          (im.width - size / scale) / 2,
          (im.height - h / scale) / 2,
          size / scale,
          h / scale,
          gap + (k % cols) * (size + gap),
          gap + Math.floor(k / cols) * (h + gap),
          size,
          h,
        );
        im.close();
      }
      save(await blob(c), "layout.png", d);
    });
    return;
  } else {
    field("title", "Headline", "Make it yours.", "text", row);
    field("subtitle", "Subtitle", "Jarvis Studio", "text", row);
    field("bg", "Background", "#5734da", "color", row);
    field("ink", "Text", "#ffffff", "color", row);
    let f = files("image/*", false),
      im;
    setup(960, 540);
    function update() {
      let [w, h] = [
        [800, 1100],
        [1600, 500],
        [1280, 720],
        [900, 900],
        [1050, 600],
        [1400, 1000],
        [800, 800],
        [1920, 1080],
        [1080, 1080],
        [512, 512],
      ][mode.selectedIndex];
      c.width = w;
      c.height = h;
      let grad = g.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, v("bg"));
      grad.addColorStop(1, "#182655");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      if (im) {
        let r = Math.max(w / im.width, h / im.height);
        g.drawImage(
          im,
          (w - im.width * r) / 2,
          (h - im.height * r) / 2,
          im.width * r,
          im.height * r,
        );
      }
      g.fillStyle = v("ink");
      g.textAlign = "center";
      g.shadowBlur = 14;
      g.shadowColor = "#0004";
      g.font = "bold " + w * 0.09 + "px sans-serif";
      g.fillText(v("title"), w / 2, h * 0.5, w * 0.89);
      g.font = w * 0.034 + "px sans-serif";
      g.fillText(v("subtitle"), w / 2, h * 0.68, w * 0.86);
    }
    row.oninput = mode.onchange = update;
    f.onchange = safe(async () => {
      im = await image(selected(30)[0]);
      update();
    });
    update();
  }
  run("Export PNG", async () =>
    save(await blob(c), "design.png", downloads()).click(),
  );
}
