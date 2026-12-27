import {
  el,
  p,
  box,
  field,
  files,
  save,
  line,
  button,
  blob,
  canvas,
  node,
  safe,
  error,
} from "../ui";
const extraInputs =
  "jxl jp2 j2k jng psb tga qoi cur dds hdr exr wbmp pbm pgm ppm pnm pam pfm phm pgx fits farbfeld ase aseprite cin dpx dcx miff mng pcx pict ras sgi sun vicar viff xbm xpm".split(
    " ",
  );
async function decodeExtra(file, ext) {
  const data = await file.arrayBuffer();
  const worker = new Worker(new URL("./image-formats.js", import.meta.url), {
    type: "module",
  });
  let timer;
  try {
    const png = await new Promise((resolve, reject) => {
      const fail = () =>
        reject(Error("Unable to decode this " + ext.toUpperCase() + " image."));
      timer = setTimeout(fail, 30000);
      worker.onerror = fail;
      worker.onmessage = ({ data }) =>
        data.bytes ? resolve(data.bytes) : fail();
      worker.postMessage({ input: ext, png: data }, [data]);
    });
    return await createImageBitmap(new Blob([png], { type: "image/png" }));
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
}
export async function image(f) {
  if (
    /\.(tiff?|psd|raw|cr2|cr3|nef|arw|dng|raf|rw2|orf|pef|srw|nrw|rwl|3fr|erf|x3f)$/i.test(
      f.name,
    )
  ) {
    const bytes = await f.arrayBuffer();
    const guard = (w, h) => {
      if (!w || !h || w * h > 42000000)
        throw Error("Image dimensions unsupported or over 42 megapixels.");
    };
    if (/\.psd$/i.test(f.name)) {
      const view = new DataView(bytes);
      guard(view.getUint32(18), view.getUint32(14));
      const { readPsd } = await import("ag-psd");
      return createImageBitmap(
        readPsd(bytes, { skipLayerImageData: true, skipThumbnail: true })
          .canvas,
      );
    }
    if (/\.tiff?$/i.test(f.name)) {
      const { default: UTIF } = await import("utif");
      const [page] = UTIF.decode(bytes);
      guard(page.t256[0], page.t257[0]);
      UTIF.decodeImage(bytes, page);
      return createImageBitmap(
        new ImageData(
          new Uint8ClampedArray(UTIF.toRGBA8(page)),
          page.width,
          page.height,
        ),
      );
    }
    const { default: Raw } = await import("libraw-wasm");
    const raw = new Raw();
    try {
      await raw.open(new Uint8Array(bytes), {
        outputBps: 8,
        useCameraWb: true,
      });
      const { width, height, data, colors } = await raw.imageData();
      if (colors !== 3) throw Error("Unsupported RAW color channels.");
      guard(width, height);
      const rgba = new Uint8ClampedArray(width * height * 4);
      for (let j = 0, k = 0; j < rgba.length; j += 4) {
        rgba[j] = data[k++];
        rgba[j + 1] = data[k++];
        rgba[j + 2] = data[k++];
        rgba[j + 3] = 255;
      }
      return await createImageBitmap(new ImageData(rgba, width, height));
    } finally {
      raw.dispose();
    }
  }
  if (/\.svg$/i.test(f.name)) {
    const img = new Image(),
      url = URL.createObjectURL(f);
    try {
      img.src = url;
      await img.decode();
      if (img.naturalWidth * img.naturalHeight > 42000000)
        throw Error("SVG too large.");
      return await createImageBitmap(img);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  let b;
  try {
    b = await createImageBitmap(f);
  } catch (original) {
    const head = new TextDecoder("latin1").decode(
      await f.slice(0, 64).arrayBuffer(),
    );
    const ext = f.name.split(".").pop().toLowerCase();
    if (
      /^(heic|heif|hif|heics|heifs)$/.test(ext) ||
      /^image\/hei[cf]/i.test(f.type) ||
      (head.slice(4, 8) === "ftyp" &&
        !/avif|avis/.test(head) &&
        /hei[cfxs]|hev[cxms]|mif1|msf1/.test(head))
    ) {
      try {
        const { heicTo } = await import("heic-to");
        b = await heicTo({ blob: f, type: "bitmap" });
      } catch {
        throw Error(
          "HEIC/HEIF decoding failed. This file may be damaged or use an unsupported codec.",
        );
      }
    } else if (extraInputs.includes(ext)) {
      b = await decodeExtra(f, ext);
    } else throw original;
  }
  if (b.width * b.height > 50000000) {
    b.close();
    throw Error("Image too large. Use a photo up to 50 megapixels.");
  }
  return b;
}

const filters = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  blur: 0,
  opacity: 100,
  "hue-rotate": 0,
  grayscale: 0,
  sepia: 0,
  invert: 0,
};
const defaults = () => ({
  ...filters,
  ratio: "Free",
  percent: 100,
  align: "Bottom right",
  markAlpha: 85,
  font: 7,
  fontFamily: "sans-serif",
  topText: "",
  bottomText: "",
  frame: 0,
  ink: "#ffffff",
  masks: [],
  tolerance: 24,
  logo: null,
  rotate: 0,
  flip: "None",
  mark: "",
  bg: "",
  crop: [0, 0, 1, 1],
  w: "",
  h: "",
  preset: "Custom",
  quality: 100,
  format: "webp",
  kb: "",
});
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const size = (n) =>
  n < 1024
    ? n + " B"
    : n >= 1048576
      ? (n / 1048576).toFixed(2) + " MB"
      : (n / 1024).toFixed(1) + " KB";
function render(b, s, preview = false) {
  const [x, y, x2, y2] = s.crop;
  const sw = (x2 - x) * b.width,
    sh = (y2 - y) * b.height;
  let w = +s.w || (+s.h ? (s.h * sw) / sh : (sw * s.percent) / 100),
    h = +s.h || (w * sh) / sw;
  if (!Number.isFinite(w * h) || w <= 0 || h <= 0)
    throw Error("Choose positive dimensions.");
  const rot = (s.rotate * Math.PI) / 180,
    cos = Math.abs(Math.cos(rot)),
    sin = Math.abs(Math.sin(rot));
  const scale = preview ? Math.min(1, 1050 / Math.max(w, h)) : 1;
  w *= scale;
  h *= scale;
  const c = canvas(
      Math.max(1, Math.round(w * cos + h * sin)),
      Math.max(1, Math.round(h * cos + w * sin)),
      document.createElement("div"),
      50000000,
    ),
    ctx = c.getContext("2d");
  if (s.format === "jpeg") {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.save();
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate(rot);
  ctx.scale(s.flip === "Horizontal" ? -1 : 1, s.flip === "Vertical" ? -1 : 1);
  ctx.filter =
    Object.keys(filters)
      .filter((k) => s[k] !== filters[k])
      .map(
        (k) =>
          k +
          "(" +
          (k === "blur" ? s[k] * scale : s[k]) +
          (k === "blur" ? "px" : k === "hue-rotate" ? "deg" : "%") +
          ")",
      )
      .join(" ") || "none";
  ctx.drawImage(b, x * b.width, y * b.height, sw, sh, -w / 2, -h / 2, w, h);
  ctx.restore();
  if (/^#[\da-f]{6}$/i.test(s.bg)) {
    let img = ctx.getImageData(0, 0, c.width, c.height),
      rgb = s.bg
        .slice(1)
        .match(/../g)
        .map((x) => parseInt(x, 16));
    for (let j = 0; j < img.data.length; j += 4)
      if (rgb.every((x, k) => Math.abs(img.data[j + k] - x) <= s.tolerance))
        img.data[j + 3] = 0;
    ctx.putImageData(img, 0, 0);
    if (s.format === "jpeg") {
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.globalCompositeOperation = "source-over";
    }
  }

  for (const [x, y, w, h] of s.masks) {
    const tiny = canvas(7, 7, document.createElement("div"));
    tiny
      .getContext("2d")
      .drawImage(
        c,
        x * c.width,
        y * c.height,
        w * c.width,
        h * c.height,
        0,
        0,
        7,
        7,
      );
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(tiny, x * c.width, y * c.height, w * c.width, h * c.height);
  }
  if (s.frame) {
    ctx.lineWidth = (Math.min(c.width, c.height) * s.frame) / 100;
    ctx.strokeStyle = s.ink;
    ctx.strokeRect(0, 0, c.width, c.height);
  }
  ctx.save();
  const font = Math.max(
    1,
    Math.round((Math.min(c.width, c.height) * s.font) / 100),
  );
  ctx.font = "bold " + font + "px " + s.fontFamily;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = s.ink;
  ctx.strokeStyle = "#111";
  ctx.lineWidth = Math.max(1, font / 14);
  ctx.lineJoin = "round";
  for (const [label, y] of [
    [s.topText, 0.12],
    [s.bottomText, 0.88],
  ]) {
    if (!label) continue;
    ctx.strokeText(label, c.width * 0.5, c.height * y, c.width * 0.92);
    ctx.fillText(label, c.width * 0.5, c.height * y, c.width * 0.92);
  }
  ctx.globalAlpha = s.markAlpha / 100;
  ctx.shadowColor = "#0008";
  ctx.shadowBlur = font * 0.14;
  const right = s.align.includes("right"),
    center = s.align === "Center";
  const mx = c.width * (center ? 0.5 : right ? 0.95 : 0.05),
    my = c.height * (center ? 0.5 : s.align.includes("Top") ? 0.11 : 0.89);
  ctx.textAlign = center ? "center" : right ? "right" : "left";
  if (s.logo) {
    let lw = Math.min(
        (c.width * s.font) / 35,
        (c.height * 0.32 * s.logo.width) / s.logo.height,
      ),
      lh = (lw * s.logo.height) / s.logo.width;
    ctx.drawImage(
      s.logo,
      mx - (center ? lw / 2 : right ? lw : 0),
      clamp(my - lh / 2, 0, c.height - lh),
      lw,
      lh,
    );
  }
  if (s.mark) ctx.fillText(s.mark, mx, my, c.width * 0.9);
  ctx.restore();
  return c;
}

function codec(c, format, quality) {
  return new Promise((resolve, reject) => {
    const pixels = c.getContext("2d").getImageData(0, 0, c.width, c.height);
    const worker = new Worker(new URL("./image-encoder.js", import.meta.url), {
      type: "module",
    });
    const finish = ({ bytes, error }) => {
      clearTimeout(timer);
      worker.terminate();
      if (error) reject(Error(error));
      else resolve(new Blob([bytes], { type: "image/" + format }));
    };
    const timer = setTimeout(
      () =>
        finish({ error: "Encoding took too long. Try smaller dimensions." }),
      90000,
    );
    worker.onerror = (e) =>
      finish({ error: e.message || "Image encoder unavailable." });
    worker.onmessage = (e) => finish(e.data);
    worker.postMessage({ pixels, format, quality }, [pixels.data.buffer]);
  });
}
async function lossless(c, file) {
  // Keep multi-frame or editable sources intact instead of silently flattening them.
  if (!/\.(?:png|jpe?g|bmp|webp)$/i.test(file.name)) return file;
  if (/\.(webp|png)$/i.test(file.name)) {
    const header = new TextDecoder("latin1").decode(
      await file.slice(0, 65536).arrayBuffer(),
    );
    if (header.includes("ANIM") || header.includes("acTL")) return file;
  }
  const result = await codec(c, "webp", 1);
  if (result.size >= file.size) return file;
  const decoded = await createImageBitmap(result);
  try {
    if (decoded.width !== c.width || decoded.height !== c.height) return file;
    const test = canvas(
      c.width,
      Math.min(128, c.height),
      document.createElement("div"),
    );
    const ctx = test.getContext("2d", { willReadFrequently: true });
    for (let top = 0; top < c.height; top += 128) {
      const h = Math.min(128, c.height - top);
      ctx.clearRect(0, 0, c.width, h);
      ctx.drawImage(decoded, 0, top, c.width, h, 0, 0, c.width, h);
      const a = new Uint32Array(
          c.getContext("2d").getImageData(0, top, c.width, h).data.buffer,
        ),
        b = new Uint32Array(ctx.getImageData(0, 0, c.width, h).data.buffer);
      for (let j = 0; j < a.length; j++) if (a[j] !== b[j]) return file;
    }
    return result;
  } finally {
    decoded.close();
  }
}
const groups = {
  "Common images": "webp jpeg png avif gif bmp tiff svg ico pdf",
  "Photo & design": "jxl jp2 j2k jng pjpeg psd psb tga qoi cur dds hdr exr",
  "Print & publishing": "eps eps2 eps3 ps ps2 ps3 pdfa ptif tiff64",
  "PNG & bitmap variants": "png8 png24 png32 png48 png64 bmp2 bmp3 gif87 wbmp",
  "Portable & scientific": "pbm pgm ppm pnm pam pfm phm pgx fits mat farbfeld",
  "Other image formats":
    "aai art ase aseprite avs cin dpx dxt1 dxt5 dcx miff mng mtv otb palm pcx picon pict ras sgi sixel sun vicar viff xbm xpm xv svgz",
};
const standard = ["jpeg", "webp", "avif", "png"];
const viewable = [...standard, "gif", "bmp", "svg", "ico"];
const formatLabels = {
  jpeg: "JPEG / JPG",
  tiff: "TIFF / TIF",
  svg: "SVG · embedded image",
  psd: "PSD · flattened",
  pdf: "PDF · single page",
  jxl: "JPEG XL",
  jp2: "JPEG 2000",
  gif: "GIF · still",
  pjpeg: "Progressive JPEG",
  ico: "ICO · up to 256 px",
};
const types = {
  pdf: "application/pdf",
  pdfa: "application/pdf",
  eps: "application/postscript",
  ps: "application/postscript",
  svg: "image/svg+xml",
  ico: "image/x-icon",
  psd: "image/vnd.adobe.photoshop",
  pjpeg: "image/jpeg",
};
const proofs = new WeakMap();
let encoder,
  expiry,
  encoding = Promise.resolve();
function extraFormat(...args) {
  const next = encoding.then(() => encodeExtra(...args));
  encoding = next.catch(() => {});
  return next;
}
async function encodeExtra(c, format, quality) {
  const png = await (await blob(c)).arrayBuffer();
  clearTimeout(expiry);
  encoder ??= new Worker(new URL("./image-formats.js", import.meta.url), {
    type: "module",
  });
  return new Promise((resolve, reject) => {
    const release = () => {
      encoder?.terminate();
      encoder = null;
    };
    const timeout = setTimeout(() => {
      release();
      reject(Error("Encoding timed out."));
    }, 90000);
    encoder.onerror = (e) => {
      clearTimeout(timeout);
      release();
      reject(Error(e.message || "Format encoder failed to load."));
    };
    encoder.onmessage = ({ data }) => {
      clearTimeout(timeout);
      expiry = setTimeout(release, 30000);
      if (data.error) reject(Error(data.error));
      else {
        const output = new Blob([data.bytes], {
          type: types[format] || "image/" + format,
        });
        if (data.proof)
          proofs.set(output, new Blob([data.proof], { type: "image/png" }));
        resolve(output);
      }
    };
    encoder.postMessage(
      { png, format, quality, preview: !viewable.includes(format) },
      [png],
    );
  });
}

async function encodeImage(c, s) {
  if (!standard.includes(s.format)) return extraFormat(c, s.format, s.quality);
  const ctx = c.getContext("2d"),
    format = s.format;
  let q = clamp(s.quality / 100, 0.01, 1),
    target = s.kb * 1024,
    data;
  if (format === "avif" || (format === "png" && s.compression)) {
    data = await codec(c, format, q);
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

  if (data.type !== "image/" + format)
    throw Error("Format not supported by this browser.");
  return data;
}
export default function ({ features }, i) {
  let serial = 0;
  const modes = ["Convert", "Compress", "Edit"],
    items = [],
    shared = [defaults(), { ...defaults(), compression: "Auto", quality: 86 }],
    draft = defaults();

  let mode =
      i === 1
        ? 1
        : [2, 19, 20, 21, 3, 4, 5, 6, 7, 9, 10, 16, 17, 18].includes(i)
          ? 2
          : 0,
    active = null,
    source = null,
    busy = false,
    revision = 0,
    frame = 0,
    cropping = false,
    operation = "",
    maskStart = null;
  if ([11, 14].includes(i)) shared[0].format = "jpeg";
  if (i === 12) shared[0].format = "png";
  if (i === 15) shared[0].format = "avif";
  if (i === 16) draft.w = 512;
  const settings = () =>
    mode === 2
      ? active?.edit || draft
      : mode === 0 && active
        ? active.convert
        : shared[mode];
  const tabs = el("modes");
  tabs.className = "studioTabs";
  p.className = "studio";
  const buttons = modes.map((name, j) => button(name, () => switchTo(j), tabs));
  const uploader = files(
      "image/*,.heic,.heif,.heics,.heifs,.hif,.avif,.jfif,.svg,.tiff,.tif,.psd,.raw,.dng,.arw,.nef,.cr2,.cr3,.raf,.rw2,.orf,.pef,.srw,.nrw,.rwl,.3fr,.erf,.x3f,." +
        extraInputs.join(",."),
      true,
    ),
    drop = uploader.parentElement;
  drop.className = "studioDrop";
  const issues = box("imIssues");
  drop.after(issues);
  issues.setAttribute("role", "alert");
  drop.firstChild.textContent = "";
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [attr, val] of Object.entries({
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 1.9,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  }))
    icon.setAttribute(attr, val);
  icon.innerHTML =
    '<path d="M12 16V3m-5 5 5-5 5 5M4 15v4q0 2 2 2h12q2 0 2-2v-4"/>';
  drop.prepend(icon);
  const paths = [
    "M3 7h17m-5-5 5 5-5 5M21 17H4m5 5-5-5 5-5",
    "M3 3l7 7M4 10h6V4m11 17-7-7m0 6v-6h6",
    "M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4",
  ];
  buttons.forEach((b, j) => {
    const svg = icon.cloneNode(false);
    svg.innerHTML = '<path d="' + paths[j] + '"/>';
    svg.setAttribute("aria-hidden", "true");
    b.prepend(svg);
  });
  const invitation = node("div", { className: "imInvite" }, drop);
  node("strong", { textContent: "Drop images here" }, invitation);
  node("span", { textContent: "or paste from your clipboard" }, invitation);

  const choose = node("strong", { textContent: "Choose images" }, drop);
  node("span", { textContent: "Select multiple files · 75 MB total" }, drop);
  const queue = box("imQueue"),
    summary = box("imSummary", queue),
    count = node("strong", {}, summary);
  button("Remove selected", () => remove(false), summary);
  button("Clear all", () => remove(true), summary);
  const strip = box("imStrip", queue);
  const workspace = box("imWorkspace"),
    viewer = box("imViewer", workspace),
    caption = node("strong", {}, viewer);
  const stage = box("imStage", viewer),
    surface = box("imSurface", stage);
  const preview = canvas(1, 1, surface),
    rect = box("imRect", surface);
  for (const dir of ["nw", "ne", "sw", "se"])
    node("i", { className: dir }, rect).dataset.dir = dir;
  const hint = line("", viewer),
    toolrow = box("row", viewer);
  const cropBtn = button(
    "Crop",
    () => {
      operation = "";
      cropping = !cropping;
      paint();
    },
    toolrow,
  );
  button(
    "Reset crop",
    () => {
      settings().crop = [0, 0, 1, 1];
      settings().ratio = "Free";
      changed();
    },
    toolrow,
  );
  button(
    "Rotate left",
    () => {
      settings().rotate = (+settings().rotate - 90) % 360;
      cropping = false;
      changed();
      apply();
    },
    toolrow,
  );
  button(
    "Rotate right",
    () => {
      settings().rotate = (+settings().rotate + 90) % 360;
      cropping = false;
      changed();
      apply();
    },
    toolrow,
  );
  const options = box("imOptions", workspace),
    fields = {};
  const controls = box("imFields", options);
  function control(id, label, type, parent = controls) {
    const f = (fields[id] = field(id, label, "", type, parent));
    const update = () => {
      const s = settings();
      s[id] = type === "range" ? Number(f.value) : f.value;
      if (["w", "h"].includes(id)) {
        s.percent = 100;
        s.preset = "Custom";
        fields.percent.value = 100;
        fields.preset.value = "Custom";
      }
      if (id === "percent") {
        s.w = s.h = "";
        s.preset = "Custom";
        apply();
      }
      if (id === "preset") {
        [s.w, s.h] = [
          ["", ""],
          [1080, 1080],
          [1080, 1920],
          [1280, 720],
          [512, 512],
        ][f.selectedIndex];
        apply();
      }
      if (id === "format") {
        if (["png", "avif"].includes(s.format)) s.kb = "";
        apply();
      }
      if (mode === 2 && !["w", "h"].includes(id)) {
        cropping = false;
        operation = "";
      }
      if (type === "range")
        f.parentElement.firstChild.textContent = label + " · " + f.value;
      changed(true, id);
    };
    f.oninput = f.onchange = update;
    return f;
  }
  const presets = box("imPresets", options);
  options.prepend(presets);
  const profiles = ["Auto", "Balanced", "Smaller file"];
  const profileButtons = profiles.map((title, index) =>
    button(
      title,
      () => {
        Object.assign(shared[1], {
          compression: title,
          kb: "",
          quality: [100, 86, 65][index],
          w: "",
          h: "",
          format: "webp",
        });
        apply();
        changed();
      },
      presets,
    ),
  );
  const format = control("format", "Export format", []);
  function formatOptions() {
    const kind = mode === 0 ? "all" : "standard";
    if (format.dataset.kind === kind) return;
    format.dataset.kind = kind;
    format.replaceChildren();
    for (const [name, values] of Object.entries(
      mode === 0 ? groups : { Export: standard.join(" ") },
    )) {
      const group = node("optgroup", { label: name }, format);
      node("legend", { textContent: name }, group);
      for (const value of values.split(" "))
        group.append(
          new Option(formatLabels[value] || value.toUpperCase(), value),
        );
    }
  }
  const formatNote = line("", options);
  formatNote.className = "imConfig";
  options.prepend(formatNote);
  const copyConversion = button(
    "Apply settings to all",
    () => {
      if (!active || busy) return;
      shared[0] = { ...active.convert };
      for (const it of items) {
        if (it !== active) {
          it.convert = { ...active.convert };
          discard(it);
        }
      }
      results();
      apply();
      progress.textContent =
        "Settings applied to all " + items.length + " images.";
    },
    options,
    "imCopy",
  );
  function showConversions() {
    formatNote.hidden = mode !== 0 || !active;
    copyConversion.hidden = mode !== 0 || items.length < 2;
    if (mode !== 0 || !active) return;
    formatNote.textContent = "Settings for " + active.file.name;
    for (const it of items)
      it.badge.textContent = it.convert.format.toUpperCase();
  }
  const kb = control("kb", "Target size (KB)", "number");
  kb.min = 1;
  const sliders = {};
  function slider(id, label, max, parent) {
    const f = control(id, label, "range", parent);
    f.min = id === "quality" ? 1 : 0;
    f.max = max;
    sliders[id] = label;
    return f;
  }
  slider("quality", "Quality %", 100, controls);
  const dims = box("imDims", options);
  for (const [id, label] of [
    ["w", "Width (px)"],
    ["h", "Height (px)"],
  ]) {
    const f = control(id, label, "number", dims);
    f.placeholder = "Auto";
    f.min = 1;
  }
  const note = line("", options);

  const editArea = box("imEdit", options);
  const quick = box("imQuick", viewer);
  const rotateBatch = button(
    "Rotate all",
    () => {
      beforeBatch();
      for (const it of items) {
        it.edit.rotate = (+it.edit.rotate + 90) % 360;
        discard(it);
        remember(it);
      }
      cropping = false;
      operation = "";
      apply();
      paint();
      results();
      progress.textContent = "Rotated all images by 90°.";
    },
    quick,
  );
  const undoBatch = button(
    "Undo last batch edit",
    () => {
      for (const it of items)
        if (it.batchUndo) {
          it.edit = it.batchUndo;
          it.batchUndo = null;
          remember(it);
          discard(it);
        }
      cropping = false;
      operation = "";
      apply();
      paint();
      results();
      progress.textContent = "Batch edit undone.";
      undoBatch.hidden = true;
    },
    quick,
  );
  undoBatch.hidden = true;
  function beforeBatch() {
    for (const it of items) it.batchUndo = snapshot(it.edit);
    undoBatch.hidden = false;
  }

  function group(title, parent = editArea) {
    let d = node("details", { className: "imExtras" }, parent);
    node("summary", { textContent: title }, d);

    return d;
  }
  const geometry = group("Resize, upscale & rotate");
  control(
    "preset",
    "Preset",
    ["Custom", "Square 1080", "Story 1080 × 1920", "HD 1280 × 720", "Icon 512"],
    geometry,
  );
  control("flip", "Mirror", ["None", "Horizontal", "Vertical"], geometry);
  control("rotate", "Rotation °", "number", geometry);
  const extras = group("Photo filters");
  for (const k of Object.keys(filters))
    slider(
      k,
      { saturate: "Saturation", "hue-rotate": "Hue" }[k] ||
        k[0].toUpperCase() + k.slice(1),
      k === "blur"
        ? 30
        : k === "hue-rotate"
          ? 360
          : ["brightness", "contrast", "saturate"].includes(k)
            ? 200
            : 100,
      extras,
    );
  const textGroup = group("Text, stickers & memes");
  control("topText", "Top caption", "text", textGroup);
  control("bottomText", "Bottom caption", "text", textGroup);
  control(
    "fontFamily",
    "Font",
    ["sans-serif", "serif", "monospace"],
    textGroup,
  );
  slider("font", "Text & logo size", 24, textGroup).min = 1;
  control("ink", "Text & frame color", "color", textGroup);
  slider("frame", "Frame thickness", 16, textGroup);
  const stickers = box("row", textGroup);
  for (const emoji of ["⭐", "❤️", "😂", "🔥"])
    button(
      emoji,
      () => {
        settings().topText += emoji;
        apply();
        changed();
      },
      stickers,
    );
  const watermark = group("Watermark");
  control("mark", "Watermark text", "text", watermark);
  const logo = field("logoFile", "Logo image", "", "file", watermark);
  logo.accept = "image/*";
  logo.onchange = safe(async () => {
    const state = settings(),
      file = logo.files[0];
    if (!file) return;
    const im = await image(file);
    try {
      const ratio = Math.min(1, 800 / Math.max(im.width, im.height));
      state.logo = await createImageBitmap(im, {
        resizeWidth: Math.max(1, Math.round(im.width * ratio)),
        resizeHeight: Math.max(1, Math.round(im.height * ratio)),
      });
    } finally {
      im.close();
    }
    logo.value = "";
    if (state === settings()) changed();
  });
  button(
    "Remove logo",
    () => {
      settings().logo = null;
      changed();
    },
    watermark,
  );
  control(
    "align",
    "Position",
    ["Bottom right", "Bottom left", "Center", "Top right", "Top left"],
    watermark,
  );
  slider("markAlpha", "Opacity %", 100, watermark);
  const privacy = group("Remove background & blur faces");
  line(
    "Pick the background color on the preview to remove matching pixels. Works best on flat colors. Use PNG or WebP for transparency.",
    privacy,
  );
  control("bg", "Remove color (#rrggbb)", "text", privacy);
  slider("tolerance", "Color tolerance", 120, privacy);
  const editBtns = box("row", privacy);
  function interact(action) {
    if (!active) return;
    cropping = false;
    operation = operation === action ? "" : action;
    paint();
  }
  button("Pick color", () => interact("pick"), editBtns);
  button("Blur face", () => interact("mask"), editBtns);
  button(
    "Undo blur",
    () => {
      settings().masks.pop();
      changed();
    },
    editBtns,
  );
  button(
    "Clear color",
    () => {
      settings().bg = "";
      apply();
      changed();
    },
    editBtns,
  );
  const copyEdits = button(
    "Apply edits to all",
    () => {
      beforeBatch();
      for (const item of items)
        if (item !== active) {
          item.edit = {
            ...active.edit,
            crop: [...active.edit.crop],
            masks: active.edit.masks.map((a) => [...a]),
          };
          remember(item);
          discard(item);
        }
      results();
      progress.textContent = "Edits copied to " + items.length + " images.";
    },
    editArea,
  );
  const scaleInput = control("percent", "Scale (%)", "number", dims);
  scaleInput.min = 1;
  scaleInput.max = 800;
  const scales = box("row", dims);
  for (const pc of [50, 100, 200, 400])
    button(
      pc / 100 + "×",
      () => {
        Object.assign(settings(), {
          percent: pc,
          w: "",
          h: "",
          preset: "Custom",
        });
        apply();
        changed();
      },
      scales,
    );
  const convertArea = box("imEdit", options);
  const animation = group("Animated GIF", convertArea);
  const delay = field(
    "frameDelay",
    "Frame duration (ms)",
    400,
    "number",
    animation,
  );
  line("Each image becomes one frame in upload order.", animation);
  button(
    "Create GIF",
    () =>
      lock(async () => {
        if (!items.length) throw Error("Add at least one image.");
        const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
        const gif = GIFEncoder();
        let c;
        for (const [idx, it] of items.entries()) {
          progress.textContent =
            "Encoding frame " + (idx + 1) + " of " + items.length;
          const im = await image(it.file);
          try {
            if (!c) {
              const ratio = Math.min(1, 1200 / Math.max(im.width, im.height));
              const width = +settings().w || Math.round(im.width * ratio),
                height =
                  +settings().h || Math.round((im.height * width) / im.width);
              if (width * height * items.length > 60000000)
                throw Error(
                  "GIF too large. Use smaller dimensions or fewer frames.",
                );
              c = canvas(width, height, document.createElement("div"));
            }
            const ctx = c.getContext("2d"),
              r = Math.min(c.width / im.width, c.height / im.height);
            ctx.fillStyle = "white";
            ctx.fillRect(0, 0, c.width, c.height);
            ctx.drawImage(
              im,
              (c.width - im.width * r) / 2,
              (c.height - im.height * r) / 2,
              im.width * r,
              im.height * r,
            );
            const rgba = ctx.getImageData(0, 0, c.width, c.height).data,
              palette = quantize(rgba, 256);
            gif.writeFrame(applyPalette(rgba, palette), c.width, c.height, {
              palette,
              delay: clamp(+delay.value, 40, 30000),
            });
          } finally {
            im.close();
          }
        }
        gif.finish();
        special(
          new Blob([gif.bytes()], { type: "image/gif" }),
          "animation.gif",
        );
      }),
    animation,
  );
  const html = group("HTML to image", convertArea);
  line(
    "Paste HTML with inline styles, or import a public page that permits cross-origin access. Scripts and external assets are excluded.",
    html,
  );
  const pageUrl = field("pageUrl", "Public HTTPS URL", "", "url", html);
  const markup = field("markup", "HTML source", "", "area", html);
  const htmlWidth = field("htmlWidth", "Page width", 960, "number", html),
    htmlHeight = field("htmlHeight", "Page height", 540, "number", html);
  button(
    "Import HTML",
    async () => {
      const url = new URL(pageUrl.value);
      if (url.protocol !== "https:") throw Error("Use an HTTPS address.");
      const response = await fetch(url, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(10000),
      }).catch(() => null);
      if (!response?.ok)
        throw Error(
          "This page cannot be imported directly. Paste its HTML instead.",
        );
      const raw = await response.text();
      if (raw.length > 500000) throw Error("Page too large.");
      markup.value = raw;
    },
    html,
  );
  button(
    "Render HTML",
    async () => {
      if (!markup.value.trim() || markup.value.length > 500000)
        throw Error("Enter HTML under 500,000 characters.");
      const { default: purify } = await import("dompurify");
      const clean = purify.sanitize(markup.value, {
        ALLOWED_TAGS: [
          "div",
          "span",
          "section",
          "header",
          "footer",
          "p",
          "h1",
          "h2",
          "h3",
          "h4",
          "b",
          "em",
          "i",
          "strong",
          "br",
          "table",
          "tr",
          "th",
          "td",
          "ul",
          "li",
          "ol",
          "hr",
          "pre",
          "code",
          "article",
          "main",
        ],
        ALLOWED_ATTR: ["style"],
        RETURN_DOM_FRAGMENT: true,
      });
      const root = document.createElement("div");
      root.style.cssText =
        "background:white;color:black;font:18px Arial;padding:16px;min-height:100%;box-sizing:border-box";
      root.append(clean);
      for (const e of root.querySelectorAll("[style]"))
        if (/url\s*\(|@import/i.test(e.getAttribute("style")))
          e.removeAttribute("style");
      const c = canvas(
        +htmlWidth.value,
        +htmlHeight.value,
        document.createElement("div"),
      );
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        c.width +
        '" height="' +
        c.height +
        '"><foreignObject width="100%" height="100%">' +
        new XMLSerializer().serializeToString(root) +
        "</foreignObject></svg>";
      const im = new Image();
      im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      await im.decode();
      c.getContext("2d").drawImage(im, 0, 0);
      special(await encodeImage(c, settings()), "page." + settings().format);
    },
    html,
  );
  function special(data, name) {
    results();
    const a = save(data, name, out);
    a.className = "specialDownload";
    if (viewable.includes(settings().format) || name.endsWith(".gif"))
      node("img", { src: a.href, alt: "Export preview" }, out);
    progress.textContent = "Ready to download";
  }

  // Store lightweight edit parameters, never full-size canvas snapshots.
  const snapshot = (s) => ({
    ...s,
    masks: s.masks.map((r) => r.slice()),
    crop: s.crop.slice(),
  });
  const undoRow = box("imToolbar", viewer);
  viewer.insertBefore(undoRow, stage);
  undoRow.append(caption);
  const undo = button("Undo", () => restore("undo", "redo"), undoRow);
  const redo = button("Redo", () => restore("redo", "undo"), undoRow);
  const compareBtn = button("Compare", () => compare(active), undoRow);
  function historyState() {
    undo.hidden = redo.hidden = mode !== 2;
    undo.disabled = !active?.undo.length;
    redo.disabled = !active?.redo.length;
    compareBtn.disabled =
      !source || (mode !== 2 && !active?.result && !liveResult);
  }
  function remember(item = active, group = "") {
    if (!item) return;
    if (!group || item.last !== group || Date.now() - item.at > 750) {
      item.undo.push(item.previous);
      if (item.undo.length > 30) item.undo.shift();
    }
    item.last = group;
    item.at = Date.now();
    item.previous = snapshot(item.edit);
    item.redo = [];
    historyState();
  }
  function restore(from, to) {
    if (!active?.[from].length) return;
    active[to].push(snapshot(active.edit));
    active.edit = active[from].pop();
    active.previous = snapshot(active.edit);
    active.last = "";
    cropping = false;
    operation = "";
    changed(false);
    apply();
    historyState();
  }
  async function compare(it) {
    if (!it) return;
    const sourceImage = await image(it.file);
    const modal = node("dialog", { className: "imCompare" }, document.body);
    try {
      const head = box("imToolbar", modal);
      node("strong", { textContent: "Before & after" }, head);
      button("Close", () => modal.close(), head);
      const area = box("imCompareStage", modal);
      const before = render(sourceImage, defaults(), true);
      area.append(before);
      if (liveResult?.it === it) {
        const copy = canvas(preview.width, preview.height, area);
        copy.getContext("2d").drawImage(preview, 0, 0);
      } else if (it.result)
        node(
          "img",
          { src: it.result.preview || it.result.href, alt: "Exported image" },
          area,
        );
      else area.append(render(sourceImage, it.edit, true));
      const slider = field(
        "compareSplit",
        "Original  /  Result",
        50,
        "range",
        modal,
      );
      slider.oninput = () =>
        area.style.setProperty("--split", slider.value + "%");
      slider.oninput();
      line(
        size(it.file.size) +
          (liveResult?.it === it
            ? " → " + size(liveResult.data.size)
            : it.result
              ? " → " + size(it.result.data.size)
              : " · Preview before export"),
        modal,
      );
      modal.onclose = () => modal.remove();
      modal.showModal();
    } catch (e) {
      modal.remove();
      throw e;
    } finally {
      sourceImage.close();
    }
  }
  const ratios = box("imRatios", viewer);
  viewer.insertBefore(ratios, hint);
  for (const name of ["Free", "1:1", "4:3", "3:2", "16:9", "9:16"]) {
    const b = button(
      name,
      () => {
        if (!source) return;
        const s = settings();
        s.ratio = name;
        if (name !== "Free") {
          const r = ratioValue(),
            w = Math.min(1, r),
            h = Math.min(1, 1 / r);
          s.crop = [(1 - w) / 2, (1 - h) / 2, (1 + w) / 2, (1 + h) / 2];
        }
        changed();
      },
      ratios,
    );
  }
  function ratioValue() {
    const [x, y] = settings().ratio.split(":").map(Number);
    return ((x / y) * source.height) / source.width;
  }
  function enforceRatio(c, dir) {
    const r = ratioValue();
    if (!r || dir === "move") return c;
    const w = Math.min(c[2] - c[0], (c[3] - c[1]) * r),
      h = w / r;
    if (dir.includes("w")) c[0] = c[2] - w;
    else c[2] = c[0] + w;
    if (dir.includes("n")) c[1] = c[3] - h;
    else c[3] = c[1] + h;
    return c;
  }
  rect.tabIndex = 0;
  rect.setAttribute(
    "aria-label",
    "Crop frame. Use arrow keys to move and Shift with arrow keys to resize.",
  );
  rect.onkeydown = (e) => {
    if (!e.key.startsWith("Arrow")) return;
    e.preventDefault();
    let [x, y, r, b] = settings().crop;
    const dx =
      e.key === "ArrowLeft" ? -0.01 : e.key === "ArrowRight" ? 0.01 : 0;
    const dy = e.key === "ArrowUp" ? -0.01 : e.key === "ArrowDown" ? 0.01 : 0;
    if (e.shiftKey) {
      settings().crop = enforceRatio(
        [x, y, clamp(r + dx, x + 0.02, 1), clamp(b + dy, y + 0.02, 1)],
        "se",
      );
    } else {
      const mx = clamp(dx, -x, 1 - r),
        my = clamp(dy, -y, 1 - b);
      settings().crop = [x + mx, y + my, r + mx, b + my];
    }
    changed(true, "arrow");
  };

  const actions = box("imActions", options);
  const one = button("", () => process(false), actions, "primary"),
    all = button("", () => process(true), actions);
  const reset = button(
    "Reset edits",
    () => {
      active.edit = defaults();
      cropping = true;
      apply();
      changed();
    },
    actions,
  );
  const progress = line(""),
    out = box("imResults");
  progress.setAttribute("role", "status");
  out.id = "downloads";
  function apply() {
    formatOptions();
    showConversions();
    const s = settings();
    for (const [id, f] of Object.entries(fields)) {
      f.value = s[id];
      if (sliders[id])
        f.parentElement.firstChild.textContent = sliders[id] + " · " + s[id];
    }
    const automatic = s.compression === "Auto";
    presets.hidden = mode !== 1;
    for (const [j, b] of profileButtons.entries()) {
      b.setAttribute("aria-pressed", String(s.compression === profiles[j]));
      b.dataset.tip = [
        "Keep original pixels",
        "Start at 86% quality",
        "Start at 65% quality",
      ][j];
    }
    controls.hidden = dims.hidden = automatic;
    kb.parentElement.hidden = mode !== 1 || ["png", "avif"].includes(s.format);
    kb.placeholder = "Optional";
    historyState();

    fields.quality.parentElement.hidden =
      mode !== 1 &&
      !["jpeg", "webp", "avif", "jxl", "jp2", "j2k", "pjpeg"].includes(
        s.format,
      );
    editArea.hidden = mode !== 2;
    convertArea.hidden = mode !== 0;
    copyEdits.hidden = items.length < 2;
    scales.hidden = mode !== 2;
    scaleInput.parentElement.hidden = mode !== 2;
    note.textContent = automatic
      ? "Lossless · Keeps original dimensions and checks decoded pixels. Get a smaller WebP or keep the original. Choose Balanced or Smaller file to adjust quality and target size."
      : mode === 1
        ? s.format === "avif"
          ? "AVIF runs locally and can take longer. Lower quality saves space."
          : s.format === "png"
            ? "PNG reduces the color palette. Lower quality uses fewer colors."
            : "Lower quality saves space but may soften details. The optional KB target applies to each image."
        : mode === 2
          ? "Edits are saved separately for each image."
          : "Leave dimensions on Auto to keep the original size.";
  }
  function refresh() {
    queue.hidden = viewer.hidden = !items.length;
    workspace.classList.toggle("loaded", !!active);
    drop.classList.toggle("small", !!active);
    choose.textContent = active ? "Add more images" : "Choose images";
    count.textContent =
      items.length + " image" + (items.length === 1 ? "" : "s");
    strip.replaceChildren();
    for (const [index, item] of items.entries()) {
      const b = button("", () => select(item), strip);
      b.setAttribute("aria-pressed", String(active === item));
      b.setAttribute("aria-label", "Select " + item.file.name);
      b.dataset.tip = item.file.name;
      b.append(item.thumb);
      if (mode === 0) item.badge = node("span", { className: "imBadge" }, b);
      node("small", { textContent: String(index + 1) }, b);
    }
    const action = mode === 2 ? "Export" : modes[mode];
    one.textContent = action + (items.length > 1 ? " selected" : " image");
    all.textContent = action + " all (" + items.length + ")";
    actions.classList.toggle("convertActions", mode === 0);
    if (mode === 0) {
      controls.before(actions);
      one.textContent = "Convert";
      one.dataset.tip = "Convert the selected image";
      all.dataset.tip = "Convert each image using its own settings";
    } else {
      options.append(actions);
      delete one.dataset.tip;
      delete all.dataset.tip;
    }
    actions.hidden = !active;
    one.disabled = !active;
    all.hidden = items.length < 2;
    reset.hidden = mode !== 2 || !active;
    quick.hidden = items.length < 2 || mode !== 2;
    toolrow.hidden = mode !== 2;
    buttons.forEach((b, j) => {
      b.classList.toggle("on", j === mode);
      b.setAttribute("aria-pressed", String(j === mode));
    });
    apply();
  }
  function discard(item) {
    if (item.result?.preview) URL.revokeObjectURL(item.result.preview);
    if (item.result) URL.revokeObjectURL(item.result.href);
    item.result = null;
  }
  function results() {
    out
      .querySelectorAll(".specialDownload")
      .forEach((a) => URL.revokeObjectURL(a.href));
    out.replaceChildren();
    const done = items.filter((it) => it.result);
    if (done.length > 1)
      button(
        "Download ZIP (" + done.length + ")",
        async () => {
          const { default: Zip } = await import("jszip"),
            zip = new Zip();
          for (const { result } of done)
            if (result) zip.file(result.name, result.data);
          const link = save(
            await zip.generateAsync({ type: "blob" }),
            "images.zip",
            out,
          );
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        },
        out,
      );
    for (const item of done) {
      const r = item.result,
        entry = box("imResult", out);
      const inspect = button("", () => compare(item), entry, "imInspect");
      inspect.setAttribute("aria-label", "Compare " + r.name);
      inspect.dataset.tip = "Compare original and result";
      node("img", { src: r.preview || r.href, alt: "Output preview" }, inspect);
      const info = box("imInfo", entry);
      node("strong", { textContent: r.name }, info);
      line(
        size(item.file.size) +
          " → " +
          size(r.data.size) +
          (r.data.size < item.file.size
            ? " · " +
              (100 - (r.data.size * 100) / item.file.size).toFixed(1) +
              "% smaller"
            : "") +
          " · " +
          r.w +
          " × " +
          r.h +
          (r.warning || ""),
        info,
      );
      node(
        "a",
        { href: r.href, download: r.name, textContent: "Download" },
        entry,
      );
    }
  }
  function changed(record = true, group = "") {
    invalidate();
    if (record && active && mode === 2) remember(active, group);
    historyState();
    if (active) discard(active);
    historyState();
    results();
    progress.textContent = "";
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(paint);
  }
  function switchTo(j) {
    if (busy || mode === j) return;
    mode = j;
    operation = "";
    cropping = mode === 2;
    extras.open = false;
    history.replaceState(null, "", "?mode=" + [0, 1, 2][mode]);
    items.forEach(discard);
    results();
    refresh();
    paint();
    progress.textContent = "";
  }
  function position() {
    const [x, y, r, b] = settings().crop;
    Object.assign(rect.style, {
      left: x * 100 + "%",
      top: y * 100 + "%",
      width: (r - x) * 100 + "%",
      height: (b - y) * 100 + "%",
    });
    hint.textContent =
      "Drag to crop or move the frame · " +
      Math.round((r - x) * source.width) +
      " × " +
      Math.round((b - y) * source.height) +
      " px";
  }
  let liveTimer,
    liveVersion = 0,
    liveResult = null,
    liveRunning = false;
  const liveStatus = node(
    "div",
    { className: "imLive", role: "status", hidden: true },
    viewer,
  );
  viewer.insertBefore(liveStatus, stage);
  function invalidate() {
    clearTimeout(liveTimer);
    liveVersion++;
    liveResult = null;
    liveStatus.hidden = true;
  }
  async function updateLive(version) {
    if (version !== liveVersion || !active || !source) return;
    if (liveRunning) {
      liveTimer = setTimeout(() => updateLive(version), 100);
      return;
    }
    liveRunning = true;
    const it = active,
      s = snapshot(settings());
    let full, decoded;
    try {
      full = render(source, s);
      const data =
        s.compression === "Auto"
          ? await lossless(full, it.file).catch(() => it.file)
          : await encodeImage(full, s);
      if (version !== liveVersion) return;
      const retained = data === it.file,
        proof = proofs.get(data);
      let exact = retained;
      if (!retained && (proof || viewable.includes(s.format))) {
        try {
          decoded = await createImageBitmap(proof || data);
          exact = true;
        } catch {}
      }
      if (version !== liveVersion) return;
      const result = decoded || full,
        scale = Math.min(1, 1400 / Math.max(result.width, result.height));
      preview.width = Math.max(1, Math.round(result.width * scale));
      preview.height = Math.max(1, Math.round(result.height * scale));
      preview
        .getContext("2d")
        .drawImage(result, 0, 0, preview.width, preview.height);
      surface.style.width =
        "min(100%, " +
        Math.round((370 * preview.width) / preview.height) +
        "px)";
      liveResult = { it, data, exact };
      liveStatus.textContent =
        (retained
          ? "Original retained"
          : s.format.toUpperCase() +
            (exact ? " preview" : " · layout preview")) +
        " · " +
        size(data.size);
      liveStatus.dataset.ready = "true";
      hint.textContent =
        "Original " +
        size(it.file.size) +
        " · Output " +
        (["ico", "cur"].includes(s.format) ? result.width : full.width) +
        " × " +
        (["ico", "cur"].includes(s.format) ? result.height : full.height) +
        " px" +
        (s.kb && data.size > s.kb * 1024 ? " · Above target" : "");
      historyState();
    } catch (e) {
      if (version === liveVersion)
        liveStatus.textContent = "Preview unavailable. " + e.message;
    } finally {
      decoded?.close();
      if (full) full.width = 1;
      liveRunning = false;
    }
  }
  function paint() {
    invalidate();
    if (!active || !source) return;
    historyState();
    const crop = mode === 2 && cropping;
    surface.style.cursor = operation ? "crosshair" : "";
    ratios.hidden = !crop;
    for (const b of ratios.children)
      b.setAttribute(
        "aria-pressed",
        String(b.textContent === settings().ratio),
      );
    rect.hidden = !crop;
    cropBtn.textContent = crop ? "Apply crop" : "Crop";
    surface.classList.toggle("cropping", crop);
    try {
      const c = render(source, crop ? defaults() : settings(), true);
      preview.width = c.width;
      preview.height = c.height;
      preview.getContext("2d").drawImage(c, 0, 0);
      const ratio = c.width / c.height;
      surface.style.width = "min(100%, " + Math.round(370 * ratio) + "px)";
      if (!crop && !operation) {
        liveStatus.hidden = false;
        liveStatus.dataset.ready = "false";
        liveStatus.textContent = "Updating preview…";
        const version = liveVersion;
        liveTimer = setTimeout(() => updateLive(version), 250);
      }
      if (crop) position();
      else if (operation)
        hint.textContent =
          operation === "pick"
            ? "Tap the background to remove its color."
            : "Drag a box over a face or private area.";
      else
        hint.textContent =
          source.width +
          " × " +
          source.height +
          " px · " +
          size(active.file.size);
    } catch (e) {
      hint.textContent = e.message;
    }
  }
  let drag;
  const coords = (e) => {
    let r = surface.getBoundingClientRect();
    return [
      clamp((e.clientX - r.left) / r.width, 0, 1),
      clamp((e.clientY - r.top) / r.height, 0, 1),
    ];
  };
  surface.onpointerdown = (e) => {
    if (!source || !e.isPrimary) return;
    if (operation === "pick") {
      const [x, y] = coords(e);
      settings().bg =
        "#" +
        [
          ...preview
            .getContext("2d")
            .getImageData(
              Math.floor(x * (preview.width - 1)),
              Math.floor(y * (preview.height - 1)),
              1,
              1,
            ).data,
        ]
          .slice(0, 3)
          .map((n) => n.toString(16).padStart(2, "0"))
          .join("");
      if (settings().format === "jpeg") settings().format = "png";
      operation = "";
      apply();
      changed();
      return;
    }
    if (operation === "mask") {
      maskStart = coords(e);
      e.preventDefault();
      surface.setPointerCapture(e.pointerId);
      return;
    }
    if (!cropping) return;
    e.preventDefault();
    const [x, y] = coords(e),
      crop = settings().crop.slice();
    let dir = e.target.dataset.dir || "";
    if (!dir && e.target === rect && crop.join() !== "0,0,1,1") dir = "move";
    drag = { x, y, crop, dir };
    surface.setPointerCapture(e.pointerId);
  };
  surface.onpointermove = (e) => {
    if (maskStart && operation === "mask") {
      const [x, y] = coords(e),
        [a, b] = maskStart;
      rect.hidden = false;
      Object.assign(rect.style, {
        left: Math.min(x, a) * 100 + "%",
        top: Math.min(y, b) * 100 + "%",
        width: Math.abs(x - a) * 100 + "%",
        height: Math.abs(y - b) * 100 + "%",
      });
      return;
    }
    if (!drag || !e.isPrimary) return;
    const [x, y] = coords(e),
      {
        x: a,
        y: b,
        crop: [l, t, r, d],
        dir,
      } = drag;
    let c;
    if (dir === "move") {
      const dx = clamp(x - a, -l, 1 - r),
        dy = clamp(y - b, -t, 1 - d);
      c = [l + dx, t + dy, r + dx, d + dy];
    } else if (dir) {
      c = [
        dir.includes("w") ? Math.min(r - 0.02, x) : l,
        dir.includes("n") ? Math.min(d - 0.02, y) : t,
        dir.includes("e") ? Math.max(l + 0.02, x) : r,
        dir.includes("s") ? Math.max(t + 0.02, y) : d,
      ];
    } else c = [Math.min(a, x), Math.min(b, y), Math.max(a, x), Math.max(b, y)];
    c = enforceRatio(c, dir);
    if (c[2] - c[0] < 0.019 || c[3] - c[1] < 0.019) return;
    drag.moved = true;
    active.edit.crop = c;
    position();
    if (active.result) {
      discard(active);
      results();
      progress.textContent = "";
    }
  };
  surface.onpointerup = (e) => {
    if (!maskStart || operation !== "mask") return;
    const [x, y] = coords(e),
      [a, b] = maskStart;
    if (Math.abs(x - a) > 0.01 && Math.abs(y - b) > 0.01)
      settings().masks.push([
        Math.min(x, a),
        Math.min(y, b),
        Math.abs(x - a),
        Math.abs(y - b),
      ]);
    operation = "";
    maskStart = null;
    changed();
  };
  surface.onlostpointercapture = () => {
    if (drag?.moved) remember();
    drag = null;
    maskStart = null;
  };
  async function select(item) {
    if (!item) return;
    invalidate();
    const id = ++revision;
    source?.close();
    source = null;
    active = item;
    drag = null;
    operation = "";
    preview.width = 1;
    rect.hidden = true;
    cropping = mode === 2;
    caption.textContent = item.file.name;
    hint.textContent = "Loading preview…";
    refresh();
    const thumb = strip.children[items.indexOf(item)];
    strip.scrollLeft =
      thumb.offsetLeft -
      strip.offsetLeft -
      strip.clientWidth / 2 +
      thumb.offsetWidth / 2;
    const b = await image(item.file);
    if (revision !== id) {
      b.close();
      return;
    }
    source = b;
    paint();
    historyState();
  }
  async function remove(all) {
    if (busy) return;
    const index = items.indexOf(active);
    for (const item of items.splice(all ? 0 : index, all ? items.length : 1))
      discard(item);
    invalidate();
    revision++;
    source?.close();
    source = active = null;
    progress.textContent = "";
    refresh();
    results();
    if (items.length) await select(items[Math.min(index, items.length - 1)]);
  }
  async function lock(fn) {
    if (busy) return;
    busy = true;
    tabs.inert = true;
    workspace.inert = true;
    queue.inert = true;
    uploader.disabled = true;
    try {
      await fn();
    } finally {
      busy = false;
      tabs.inert = workspace.inert = queue.inert = false;
      uploader.disabled = false;
    }
  }
  uploader.onchange = safe(async () => {
    issues.textContent = "";
    const batch = Array.from(uploader.files);
    uploader.value = "";
    if (
      [...batch, ...items.map((it) => it.file)].reduce(
        (s, f) => s + f.size,
        0,
      ) >
      75 * 1048576
    )
      throw Error("File size too high. Choose up to 75 MB total.");
    await lock(async () => {
      const start = items.length,
        errors = [];
      for (const [index, file] of batch.entries()) {
        progress.textContent = "Loading " + (index + 1) + " of " + batch.length;
        let b;
        try {
          b = await image(file);
          const thumb = canvas(96, 72, document.createElement("div")),
            scale = Math.min(96 / b.width, 72 / b.height);
          thumb
            .getContext("2d")
            .drawImage(
              b,
              (96 - b.width * scale) / 2,
              (72 - b.height * scale) / 2,
              b.width * scale,
              b.height * scale,
            );
          items.push({
            file,
            serial: ++serial,
            thumb,
            convert: { ...shared[0] },
            edit: snapshot(draft),
            undo: [],
            redo: [],
            previous: snapshot(draft),
          });
        } catch (e) {
          errors.push(file.name + " could not be opened. " + e.message);
        } finally {
          b?.close();
        }
      }
      if (items.length > start) await select(items[start]);
      progress.textContent = "";
      issues.textContent = errors.join(" ");
    });
  });
  let cancelRequested = false;
  const cancel = button(
    "Stop after this image",
    () => {
      cancelRequested = true;
      cancel.disabled = true;
    },
    p,
  );
  cancel.hidden = true;
  async function process(batch) {
    if (!active || busy) return;
    await lock(async () => {
      cancelRequested = false;
      cancel.disabled = false;
      cancel.hidden = !batch;
      const jobs = batch ? items : [active],
        errors = [];
      for (const [j, item] of jobs.entries()) {
        if (cancelRequested) break;
        const s =
          mode === 2 ? item.edit : mode === 0 ? item.convert : settings();
        progress.textContent =
          "Processing " + (j + 1) + " of " + jobs.length + "…";
        let b, c;
        try {
          discard(item);
          if (s.percent <= 0 || s.percent > 800)
            throw Error("Use a scale from 1 to 800%.");
          if (s.kb !== "" && +s.kb <= 0)
            throw Error("Enter a positive target size.");
          b = await image(item.file);
          c = render(b, s);
          b.close();
          b = null;
          let data =
            liveResult?.it === item
              ? liveResult.data
              : s.compression === "Auto"
                ? await lossless(c, item.file).catch(() => item.file)
                : await encodeImage(c, s);
          const name =
            item.serial +
            "-" +
            (data === item.file
              ? item.file.name
              : item.file.name.replace(/\.[^.]+$/, "") +
                "." +
                (s.format === "jpeg" ? "jpg" : s.format));
          const warning =
            data === item.file
              ? " · Original retained, including metadata"
              : data.size > s.kb * 1024 && s.kb
                ? " · Above target. Reduce width."
                : mode === 1 && data.size >= item.file.size
                  ? " · Original is smaller or equal."
                  : "";
          item.result = {
            name,
            data,
            href: URL.createObjectURL(data),
            preview:
              viewable.includes(s.format) && data !== item.file
                ? null
                : URL.createObjectURL(proofs.get(data) || (await blob(c))),
            w: c.width,
            h: c.height,
            warning,
          };
        } catch (e) {
          errors.push(item.file.name + ": " + e.message);
        } finally {
          b?.close();
          if (c) c.width = 1;
        }
      }
      cancel.hidden = true;
      const processed = jobs.filter((item) => item.result);
      const originalBytes = processed.reduce(
          (sum, it) => sum + it.file.size,
          0,
        ),
        outputBytes = processed.reduce(
          (sum, it) => sum + it.result.data.size,
          0,
        );
      const savings =
        originalBytes > outputBytes
          ? " · Saved " + size(originalBytes - outputBytes)
          : "";
      historyState();
      progress.textContent = cancelRequested
        ? "Stopped. Completed downloads are available below."
        : errors.length
          ? errors.join(" ")
          : processed.length + " ready to download" + savings;
      results();
    });
  }
  cropping = mode === 2;
  refresh();
  const focusGroup = {
    18: geometry,
    4: geometry,
    5: geometry,
    6: extras,
    7: watermark,
    9: privacy,
    16: geometry,
    17: geometry,
    19: geometry,
    20: textGroup,
    21: privacy,
    22: animation,
    23: html,
  }[i];
  if (focusGroup) focusGroup.open = true;
  if (i === 19) {
    draft.percent = 200;
    apply();
  }
  window.handle = (s) => {
    if (busy) return true;
    const choice = s.match(/^(?:select|choose|edit) (?:image|photo) (\d+)$/);
    if (choice) {
      const it = items[Number(choice[1]) - 1];
      if (it) {
        if (s.startsWith("edit")) switchTo(2);
        safe(select)(it);
      } else error("Choose an image in the list.");
      return true;
    }
    if (/^(?:auto|balanced|smaller file|lossless)$/.test(s)) {
      switchTo(1);
      profileButtons[
        s === "balanced" ? 1 : s === "smaller file" ? 2 : 0
      ].click();
      return true;
    }
    if (s === "apply crop" && cropping) {
      cropBtn.click();
      return true;
    }
    const kb = s.match(/(\d+)\s*kb/),
      w = s.match(/(\d+)\s*(px|pixels)/),
      fmt = s.match(/webp|jpe?g|png|avif/);
    if (
      !kb &&
      !w &&
      !fmt &&
      !/\b(edit|crop|convert|compress|resize|process images)\b/.test(s)
    )
      return false;
    if (kb || s.includes("compress")) switchTo(1);
    else if (/edit|crop|resize/.test(s)) switchTo(2);
    else if (s.includes("convert")) switchTo(0);
    if (kb || w || fmt) {
      if (mode === 1 && settings().compression === "Auto") {
        settings().compression = "Balanced";
        settings().quality = 86;
      }
    }
    if (kb) settings().kb = kb[1];
    if (w) settings().w = w[1];
    if (fmt) {
      settings().format = fmt[0] === "jpg" ? "jpeg" : fmt[0];
    }
    apply();
    paint();
    if (
      active &&
      (kb || w || fmt || /process images| all| selected/.test(s)) &&
      !s.startsWith("open ")
    )
      safe(process)(!s.includes("selected"));
    return true;
  };
}
