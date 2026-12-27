export const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)],
  el = (id) => document.getElementById(id),
  v = (id) => el(id)?.value || "",
  n = (id) => +v(id),
  p = $("#panel"),
  t = () => document.body.dataset.id;
export function node(tag, attrs = {}, parent = p) {
  let e = document.createElement(tag);
  Object.assign(e, attrs);
  parent.append(e);
  return e;
}
export function line(txt, parent = p) {
  return node("p", { textContent: txt }, parent);
}
export function box(cls = "row", parent = p) {
  return node("div", { className: cls }, parent);
}
export function field(id, label, value = "", type = "text", parent = p) {
  let l = node("label", { textContent: label }, parent),
    options = Array.isArray(type);
  let a = node(
    options ? "select" : type === "area" ? "textarea" : "input",
    { id },
    l,
  );
  if (options) type.forEach((o) => a.add(new Option(o, o)));
  else if (type !== "area") a.type = type;
  if (type === "number") a.step = "any";
  if (value !== "") a.value = value;
  if (
    parent.closest("#panel") &&
    ((type === "area" &&
      ![
        "security",
        "data",
        "code",
        "encoding",
        "svg",
        "schema",
        "statistics",
        "markup",
        "filetools",
      ].includes(t()) &&
      !["css", "base", "symbols", "nums"].includes(id)) ||
      (type === "text" &&
        [
          "task",
          "title",
          "heading",
          "caption",
          "message",
          "description",
          "subtitle",
          "body",
          "name",
        ].includes(id)))
  ) {
    const wrap = node("div", { className: "dictationField" }, parent);
    wrap.append(l);
    const b = button(
      "Dictate",
      () =>
        window.dispatchEvent(new CustomEvent("jarvis-dictate", { detail: a })),
      wrap,
      "dictateButton",
    );
    const icon = el("voice").querySelector("svg").cloneNode(true);
    icon.setAttribute("aria-hidden", "true");
    b.prepend(icon);
    b.setAttribute("aria-pressed", "false");
    b.setAttribute("aria-controls", id);
    b.dataset.tip = "Start dictation · Say “Hey Jarvis, start dictation”";
    a.dataset.dictate = "";
  }
  return a;
}
export function error(e) {
  const target = $("#error") || $("#toast");
  if (target) target.textContent = e?.message || e || "";
}
export function safe(fn) {
  return async (...args) => {
    error();
    try {
      await fn(...args);
    } catch (e) {
      error(e);
    }
  };
}
export function button(title, fn, parent = p, cls = "") {
  return node(
    "button",
    { textContent: title, onclick: safe(fn), className: cls },
    parent,
  );
}
export function run(title, fn, parent = p) {
  let b = button(
    title,
    async () => {
      b.disabled = true;
      try {
        await fn();
      } finally {
        b.disabled = false;
      }
    },
    parent,
    "primary",
  );
  return b;
}
export function output() {
  return node("output", { id: "out" });
}
export function show(txt) {
  let o = el("out") || output();
  o.textContent = txt;
  o.animate([{ opacity: 0.5 }, { opacity: 1 }], { duration: 180 });
}
export function tabs(options, fn, initial = 0) {
  let m = el("modes");
  if (!options.length) return;
  let select = (i) => {
    m.querySelectorAll("button").forEach((b, j) =>
      b.classList.toggle("on", i === j),
    );
    p.replaceChildren();
    error();
    history.replaceState(null, "", "?mode=" + i);
    fn(options[i], i);
  };
  options.forEach((o, i) => button(o, () => select(i), m));
  select(options[initial] ? initial : 0);
}
export function files(accept = "", multi = true) {
  let a = field("files", "Choose or drop local files", "", "file");
  a.multiple = multi;
  a.accept = accept;
  return a;
}
export function selected(limit = 75) {
  let a = [...el("files").files];
  if (!a.length) throw Error("Choose a file first.");
  if (a.reduce((s, f) => s + f.size, 0) > limit * 1048576)
    throw Error(
      "File size too high. Choose less than " + limit + " MB in total.",
    );
  return a;
}
export function url(blob) {
  return URL.createObjectURL(blob);
}
export function downloads() {
  let d = el("downloads") || box("actions");
  d.id = "downloads";
  d.querySelectorAll("a").forEach((a) => URL.revokeObjectURL(a.href));
  d.replaceChildren();
  return d;
}
export function save(data, name, parent = el("downloads") || downloads()) {
  let a = node(
    "a",
    {
      href: url(data instanceof Blob ? data : new Blob([data])),
      textContent: "↓ " + name,
      download: name,
    },
    parent,
  );
  return a;
}
export function fmt(x) {
  return typeof x === "number"
    ? Number.isFinite(x)
      ? +x.toPrecision(10)
      : "Undefined"
    : x;
}
export function canvas(w = 800, h = 420, parent = p, maxPixels = 20000000) {
  if (w * h > maxPixels || w < 1 || h < 1 || w > 16384 || h > 16384)
    throw Error(
      "Choose a smaller valid canvas (up to " +
        maxPixels / 1000000 +
        " megapixels).",
    );
  return node("canvas", { width: w, height: h }, parent);
}
export function blob(c, type = "image/png", q = 0.9) {
  return new Promise((res, rej) =>
    c.toBlob(
      (b) => (b ? res(b) : rej(Error("Cannot encode this image."))),
      type,
      q,
    ),
  );
}
export function copy(src) {
  button("Copy", async (e) => {
    let b = e.currentTarget;
    await navigator.clipboard.writeText(src.value || src.textContent);
    b.textContent = "Copied";
    setTimeout(() => (b.textContent = "Copy"), 1200);
  });
}
export function random(max) {
  return Math.floor(Math.random() * max);
}
export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    let j = random(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const read = (k) => {
    try {
      return JSON.parse(localStorage.getItem("jarvis:" + k));
    } catch {
      return null;
    }
  },
  write = (k, x) => localStorage.setItem("jarvis:" + k, JSON.stringify(x));
