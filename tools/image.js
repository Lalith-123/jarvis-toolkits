import {
  el,
  p,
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
} from "../ui";
export async function image(f) {
  if (/\.heic$/i.test(f.name)) {
    let { heicTo } = await import("heic-to");
    f = await heicTo({ blob: f, type: "image/jpeg", quality: 0.98 });
  }
  let b = await createImageBitmap(f);
  if (b.width * b.height > 42000000) {
    b.close();
    throw Error("Image too large. Use a photo under 42 megapixels.");
  }
  return b;
}
export default function ({ features }, i) {
  let a = files("image/*,.heic"),
    preview = box(),
    row = box("fields");
  field(
    "format",
    "Export format",
    i === 11 || i === 13
      ? "jpeg"
      : i === 12
        ? "png"
        : i === 14
          ? "avif"
          : "webp",
    ["webp", "jpeg", "png", "avif"],
    row,
  );
  field("w", "Width px (blank for auto)", i === 15 ? 512 : "", "number", row);
  field("h", "Height px (blank for auto)", "", "number", row);
  field("kb", "Target KB (optional)", i === 1 ? 200 : "", "number", row);
  field("quality", "Quality %", 88, "number", row);
  let preset = field(
    "preset",
    "Preset",
    "Custom",
    ["Custom", "Square 1080", "Story 1080 × 1920", "HD 1280 × 720", "Icon 512"],
    row,
  );
  preset.onchange = () => {
    let [w, h] = [
      ["", ""],
      [1080, 1080],
      [1080, 1920],
      [1280, 720],
      [512, 512],
    ][preset.selectedIndex];
    el("w").value = w;
    el("h").value = h;
  };
  let detail = node("details", { open: i >= 3 && i <= 10 });
  node("summary", { textContent: "Crop, rotate, filters & watermark" }, detail);
  let g = box("fields", detail);
  for (let [id, l, d] of [
    ["x", "Crop left px", 0],
    ["y", "Crop top px", 0],
    ["cw", "Crop width px", ""],
    ["ch", "Crop height px", ""],
    ["rotate", "Rotate °", 0],
    ["brightness", "Brightness %", 100],
    ["contrast", "Contrast %", 100],
    ["saturate", "Saturation %", 100],
    ["blur", "Blur px", 0],
    ["opacity", "Opacity %", 100],
    ["hue-rotate", "Hue °", 0],
    ["grayscale", "Grayscale %", 0],
    ["sepia", "Sepia %", 0],
    ["invert", "Invert %", 0],
  ])
    field(id, l, d, "number", g);
  field("flip", "Mirror", "None", ["None", "Horizontal", "Vertical"], g);
  field("mark", "Watermark text", "", "text", g);
  field("bg", "Remove solid color (#rrggbb)", "", "text", g);
  line(
    "Export strips original metadata. Set one dimension to keep proportions. Target size uses quality reduction for JPEG or WebP. Solid color removal works best on flat backgrounds.",
  );
  a.onchange = safe(async () => {
    let [f] = selected(),
      b = await image(f);
    preview.replaceChildren();
    let c = canvas(240, Math.round((240 * b.height) / b.width), preview);
    c.getContext("2d").drawImage(b, 0, 0, c.width, c.height);
    line(
      b.width +
        " × " +
        b.height +
        " · " +
        (f.size / 1024).toFixed(1) +
        " KB · " +
        f.type,
      preview,
    );
    b.close();
  });
  let result = box();
  run("Process images", async () => {
    let d = downloads();
    result.replaceChildren();
    let results = {};
    for (let f of selected()) {
      let b = await image(f),
        sw = n("cw") || b.width - n("x"),
        sh = n("ch") || b.height - n("y"),
        w = n("w") || (n("h") ? (n("h") * sw) / sh : sw),
        h = n("h") || (w * sh) / sw,
        rot = (n("rotate") * Math.PI) / 180,
        cos = Math.abs(Math.cos(rot)),
        sin = Math.abs(Math.sin(rot)),
        c = canvas(
          Math.round(w * cos + h * sin),
          Math.round(h * cos + w * sin),
          document.createElement("div"),
        ),
        ctx = c.getContext("2d"),
        format = v("format");
      if (format === "jpeg") {
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, c.width, c.height);
      }
      ctx.save();
      ctx.translate(c.width / 2, c.height / 2);
      ctx.rotate(rot);
      ctx.scale(
        v("flip") === "Horizontal" ? -1 : 1,
        v("flip") === "Vertical" ? -1 : 1,
      );
      ctx.filter = [
        "brightness",
        "contrast",
        "saturate",
        "blur",
        "opacity",
        "hue-rotate",
        "grayscale",
        "sepia",
        "invert",
      ]
        .map(
          (k) =>
            k +
            "(" +
            n(k) +
            (k === "blur" ? "px" : k === "hue-rotate" ? "deg" : "%") +
            ")",
        )
        .join(" ");
      ctx.drawImage(b, n("x"), n("y"), sw, sh, -w / 2, -h / 2, w, h);
      b.close();
      ctx.restore();
      if (/^#[\da-f]{6}$/i.test(v("bg"))) {
        let img = ctx.getImageData(0, 0, c.width, c.height),
          rgb = v("bg")
            .slice(1)
            .match(/../g)
            .map((x) => parseInt(x, 16));
        for (let j = 0; j < img.data.length; j += 4)
          if (rgb.every((x, k) => Math.abs(img.data[j + k] - x) < 24))
            img.data[j + 3] = 0;
        ctx.putImageData(img, 0, 0);
      }
      if (v("mark")) {
        ctx.fillStyle = "white";
        ctx.shadowBlur = 7;
        ctx.shadowColor = "black";
        ctx.font = "bold " + Math.round(c.width / 22) + "px sans-serif";
        ctx.fillText(v("mark"), c.width * 0.05, c.height * 0.9, c.width * 0.9);
      }
      let q = Math.min(1, Math.max(0.01, n("quality") / 100)),
        target = n("kb") * 1024,
        data;
      if (format === "avif") {
        let { default: encode } = await import("@jsquash/avif/encode.js");
        data = new Blob(
          [
            await encode(ctx.getImageData(0, 0, c.width, c.height), {
              quality: q * 100,
            }),
          ],
          { type: "image/avif" },
        );
      } else {
        data = await blob(c, "image/" + format, q);
        if (target > 0 && data.size > target && format !== "png") {
          let lo = 0.01,
            hi = q;
          for (let j = 0; j < 9; j++) {
            q = (lo + hi) / 2;
            let z = await blob(c, "image/" + format, q);
            if (z.size <= target) {
              lo = q;
              data = z;
            } else {
              hi = q;
              if (z.size < data.size) data = z;
            }
          }
        }
      }
      let name =
        Object.keys(results).length +
        1 +
        "-" +
        f.name.replace(/\.[^.]+$/, "") +
        "." +
        (format === "jpeg" ? "jpg" : format);
      results[name] = data;
      let anchor = save(data, name, d);
      if (!result.children.length)
        node(
          "img",
          { src: anchor.href, width: 290, alt: "Processed preview" },
          result,
        );
      line(
        name +
          " · " +
          c.width +
          " × " +
          c.height +
          " · " +
          (data.size / 1024).toFixed(1) +
          " KB" +
          (target > 0 && data.size > target
            ? " — above target, reduce width."
            : ""),
        result,
      );
      c.width = 1;
    }
    if (Object.keys(results).length > 1) {
      let { default: Zip } = await import("jszip"),
        z = new Zip();
      Object.entries(results).forEach(([k, b]) => z.file(k, b));
      save(await z.generateAsync({ type: "blob" }), "images.zip", d);
    }
  });
  window.handle = (s) => {
    let k = s.match(/(\d+)\s*kb/),
      w = s.match(/(\d+)\s*(px|pixels)/);
    if (k) el("kb").value = k[1];
    if (w) el("w").value = w[1];
    let fmt = s.match(/webp|jpe?g|png|avif/);
    if (fmt) el("format").value = fmt[0] === "jpg" ? "jpeg" : fmt[0];
    if (a.files.length && (k || w || fmt) && !s.startsWith("open "))
      document.querySelector("#panel .primary").click();
    return !!(w || k || fmt);
  };
}
