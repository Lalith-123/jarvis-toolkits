import { configureAds } from "./ads";
configureAds();
import "./style.css";
import "./interactions.js";
import { list, categories } from "./catalog";
import { disabled } from "./settings";
import { $, all, el, v, read, write, t, p, error, node, button } from "./ui";
let tools = list.filter((x) => !disabled.includes(x.id)),
  current = tools.find((x) => x.id === t()),
  base = current ? "../" : "./",
  favorites = read("favorites") || [],
  recent = read("recent") || [],
  filter = 0;
document.body.classList.toggle("dark", read("dark") === true);
document.addEventListener("dragover", (e) => {
  if (el("files")) e.preventDefault();
});
document.addEventListener("drop", (e) => {
  let f = el("files");
  if (!f) return;
  e.preventDefault();
  let dt = new DataTransfer();
  for (let x of e.dataTransfer.files) {
    dt.items.add(x);
    if (!f.multiple) break;
  }
  f.files = dt.files;
  f.dispatchEvent(new Event("change", { bubbles: true }));
});
document.addEventListener("paste", (e) => {
  let f = el("files");
  if (f && e.clipboardData.files.length) {
    f.files = e.clipboardData.files;
    f.dispatchEvent(new Event("change"));
  }
});

el("theme").onclick = () =>
  write("dark", document.body.classList.toggle("dark"));
let dialog = $("dialog"),
  msg = el("message");
function modal(text) {
  msg.replaceChildren();
  node("p", { textContent: text }, msg);
  dialog.showModal();
}
el("close").onclick = () => dialog.close();
el("privacy").onclick = () =>
  modal(
    "No accounts, analytics, active ads or file uploads to Jarvis. Tools process content in this tab. Favorites, recent tool names, theme and planner entries use local storage on this browser. Use Clear local data to remove them. GitHub Pages handles ordinary hosting requests including IP addresses. Hands-free mode keeps the microphone active in this visible tab, even in standby. Use Mic off to stop. Voice input is optional and may send audio to your browser’s speech provider. Avoid speaking sensitive details. Downloads remain on your device.",
  );
function clearData() {
  Object.keys(localStorage)
    .filter((k) => k.startsWith("jarvis:"))
    .forEach((k) => localStorage.removeItem(k));
  location.reload();
}
el("clear").onclick = () => {
  if (
    confirm(
      "Erase Jarvis preferences, favorites, history and planner entries on this browser?",
    )
  ) {
    clearData();
  }
};
const norm = (s) =>
  s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
function rank(q) {
  q = norm(q).replace(
    /^(please |open |launch |go to |show |start |the )+/g,
    "",
  );
  let aliases = {
    "word count": "word counter",
    calculate: "calculator",
    "toss a coin": "coin toss",
    "flip a coin": "coin toss",
    "roll a die": "dice",
    "roll a dice": "dice",
    "qr code": "qr",
    "unit conversion": "units",
    "scientific calculator": "scientific",
    "fraction calculator": "fraction",
    "geometry calculator": "geometry",
    timer: "timer",
    "bmi calculator": "bmi",
    "gst calculator": "gst",
  };
  q = aliases[q] || q;
  let routes = [
    [
      /^(compress|optimize|shrink).*pdf|pdf (compress|optimi)/,
      "pdf",
      "Compress",
    ],
    [
      /^(compress|optimize|shrink).*image|image (compress|optimi)/,
      "image",
      "Compress",
    ],
    [/^resize image|image resize/, "image", "Resize"],
    [/^merge pdf|pdf merge/, "pdf", "Merge"],
    [/^split pdf|pdf split/, "pdf", "Split"],
    [/^sign pdf|pdf sign/, "pdf", "Sign"],
    [/pdf (markup|edit|highlight)|annotate pdf/, "annotate", "Annotate"],
    [/^(pdf form|fill pdf)/, "pdf-forms", "Fill PDF"],
    [/^(image|jpg|jpeg|png|webp)s? to pdf/, "pdf", "Images to PDF"],
    [/^pdf to (image|jpeg)/, "pdf", "PDF to JPG"],
    [/^(mp4|video) to (mp3|audio)|extract audio/, "video", "Extract audio"],
    [/^video compress|^compress video/, "video", "Compress"],
    [/^audio compress|^compress audio/, "audio", "Compress"],
    [/^zip files|create zip/, "archive", "ZIP"],
    [/^unzip|extract zip/, "archive", "Unzip"],
    [/^(password generator|generate a password)/, "security", "Password"],
    [/^(text to speech|read aloud)/, "speech", "Read aloud"],
    [/^(speech to text|dictation)/, "speech", "Speech to text"],
    [/^(loan calculator|emi calculator)/, "loan", "EMI"],
    [/^(attendance calculator)/, "academic", "Attendance"],
    [/^(percentage calculator)/, "calculator", "Percentage"],
    [/^(sip calculator)/, "investment", "SIP"],
    [/^(age calculator)/, "dates", "Age"],
    [/^(time zone converter)/, "dates", "Time zone"],
    [/^(wheel|spin the wheel)/, "random", "Wheel"],
    [/^qr code (generator|maker)/, "qr", "Text"],
    [/^qr (code )?(scan|reader)/, "qr", "Scan"],
    [/^(case converter|uppercase converter)/, "text", "Uppercase"],
    [/^unit converter/, "units", "Length"],
  ].find(([re]) => re.test(q));
  return tools
    .map((a) => {
      if (routes && routes[1] === a.id)
        return { a, i: a.features.indexOf(routes[2]), score: 12 };
      let words = q.split(" "),
        f = a.features.findIndex((s) => norm(s) === q),
        i = f >= 0 ? f : a.features.findIndex((s) => norm(s).includes(q)),
        name = norm(a.name),
        hay = norm([a.id, a.name, a.desc, ...a.features].join(" ")),
        score = !q
          ? 1
          : name === q || a.id === q
            ? 9
            : f >= 0
              ? 8
              : name.includes(q)
                ? 7
                : i >= 0
                  ? 6
                  : words.every((w) => hay.includes(w))
                    ? 2
                    : 0;
      return { a, i, score };
    })
    .filter((r) => r.score)
    .sort((a, b) => b.score - a.score);
}
let link = (a, i) => base + a.id + "/" + (i > 0 ? "?mode=" + i : "");
let search = el("search");
function favorite(id, add) {
  let tool = tools.find((a) => a.id === id);
  if (!tool) return;
  const updated = add
    ? [id, ...favorites.filter((x) => x !== id)]
    : favorites.filter((x) => x !== id);
  try {
    write("favorites", updated);
  } catch {
    toast("Allow site storage to save favorites.");
    return;
  }
  favorites = updated;
  refresh();
  toast(tool.name + (add ? " added to Favorites" : " removed from Favorites"));
}
window.addEventListener("pageshow", () => {
  favorites = read("favorites") || [];
  refresh();
});
window.addEventListener("storage", (event) => {
  if (event.key === "jarvis:favorites") {
    favorites = read("favorites") || [];
    refresh();
  }
});
function refresh() {
  all(".star").forEach((b) => {
    let id = b.closest("article")?.dataset.id || t();
    b.setAttribute(
      "aria-pressed",
      b.classList.toggle("saved", favorites.includes(id)),
    );
    b.dataset.tip = favorites.includes(id)
      ? "Remove from favorites"
      : "Add to favorites";
    b.onclick = () => favorite(id, !favorites.includes(id));
  });
  if (current) return;
  let group = location.hash.slice(1),
    ids =
      group === "favorites" ? favorites : group === "recent" ? recent : null,
    q = v("search"),
    matches = rank(q).filter(
      ({ a }) =>
        (!filter || a.category === filter) && (!ids || ids.includes(a.id)),
    );
  if (ids && !q)
    matches.sort((x, y) => ids.indexOf(x.a.id) - ids.indexOf(y.a.id));
  all("article").forEach((c) => (c.hidden = true));
  for (let { a, i } of matches) {
    let c = $('article[data-id="' + a.id + '"]');
    c.hidden = false;
    c.querySelector("a").href = link(a, q ? i : 0);
    el("grid").append(c);
  }
  el("count").textContent =
    matches.length + " tool" + (matches.length === 1 ? "" : "s");
  el("empty").hidden = !!matches.length;
  el("empty").textContent =
    group === "favorites" && !favorites.length
      ? "No favorites yet. Say “Add calculator to favorites” or tap a star."
      : "No matching tools. Try another term or category.";
  $("h2").textContent = ids
    ? group === "favorites"
      ? "Favorites"
      : "Recent tools"
    : q
      ? "Search results"
      : "Explore tools";
  all("[data-filter]").forEach((b) => {
    b.classList.toggle("on", +b.dataset.filter === filter);
    b.onclick = () => {
      filter = +b.dataset.filter;
      refresh();
    };
  });
  all(".navlink").forEach((a, i) =>
    a.classList.toggle("active", ids ? a.hash === location.hash : i === 0),
  );
}
refresh();
if (search) {
  search.oninput = () => {
    if (location.hash) history.replaceState(null, "", location.pathname);
    filter = 0;
    refresh();
  };
  search.onkeydown = (e) => {
    if (e.key === "Enter" && search.value) command(search.value);
  };
  el("view").onclick = () => el("grid").classList.toggle("compact");
  $(".filters").addEventListener(
    "wheel",
    (e) => {
      let a = e.currentTarget;
      if (
        (e.deltaY > 0 && a.scrollLeft + a.clientWidth < a.scrollWidth - 1) ||
        (e.deltaY < 0 && a.scrollLeft > 0)
      ) {
        e.preventDefault();
        a.scrollLeft += e.deltaY;
      }
    },
    { passive: false },
  );
  function switchDirectory() {
    filter = 0;
    search.value = "";
    refresh();
    $(".filters").scrollLeft = 0;
    window.scrollTo(0, 0);
  }
  all(".navlink").forEach((a) =>
    a.addEventListener("click", (e) => {
      if (e.button !== 0 || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey)
        return;
      e.preventDefault();
      if (location.href !== a.href) history.pushState(null, "", a.href);
      switchDirectory();
    }),
  );
  window.addEventListener("popstate", switchDirectory);
  window.addEventListener("hashchange", switchDirectory);
}
let examples = {
  calculator: "Add 2 and 3",
  random: "Roll 3 dice",
  text: "Uppercase",
  clock: "Set a timer for 2 minutes",
  units: "Convert 10 km to miles",
  image: "Compress to 200 KB",
  pdf: "Merge",
  qr: "Open website",
  geometry: "Open circle",
};
let timer;
function toast(s) {
  el("toast").textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => (el("toast").textContent = ""), 4500);
}
function command(raw) {
  let s = raw
      .toLowerCase()
      .replace(/[.?!]$/, "")
      .trim(),
    id,
    idx = 0;
  if (/^(dark|light|switch to dark|switch to light)/.test(s)) {
    write("dark", document.body.classList.toggle("dark", s.includes("dark")));
    return;
  }
  if (s === "go back") return history.back();
  if (s === "download" || s === "download the result")
    return $("#downloads a")?.click();
  if (current?.id === "clock" && window.handle?.(s)) return;
  if (/(toss|flip).*coin|roll.*(die|dice)|spin.*wheel|pick a number/.test(s)) {
    id = "random";
    idx = s.includes("roll")
      ? 1
      : s.includes("wheel")
        ? 3
        : s.includes("number")
          ? 2
          : 0;
  } else if (/timer|stopwatch/.test(s)) {
    id = "clock";
    idx = s.includes("stopwatch") ? 1 : 0;
  } else if (
    /^convert .*\d.* (to|into) /.test(s) &&
    !/(image|webp|jpg|png|pdf|mp4)/.test(s)
  )
    id = "units";
  else if (
    /^(calculate |what is |add |subtract |multiply |divide |\d+\s*[-+*/^])/.test(
      s,
    )
  )
    id = "calculator";
  else if (
    /(compress|resize).*(kb|px|pixel|image)/.test(s) &&
    !/(pdf|video|audio)/.test(s)
  ) {
    id = "image";
    idx = s.includes("compress") ? 1 : 0;
  } else if (/merge.*pdf/.test(s)) id = "pdf";
  if (!id && current && !s.startsWith("open ") && window.handle?.(s)) return;
  if (!id && current) {
    let btn = all("#panel button,#modes button")
      .filter(
        (b) =>
          !/^(?:reset|clear|delete|remove|start recording|print|erase)/i.test(
            b.textContent,
          ),
      )
      .filter((b) => b.textContent.length > 1)
      .sort((a, b) => b.textContent.length - a.textContent.length)
      .find(
        (b) =>
          norm(s) === norm(b.textContent) ||
          (" " + norm(s) + " ").includes(" " + norm(b.textContent) + " "),
      );
    if (btn) {
      btn.click();
      return;
    }
    let select = el("mode");
    if (select?.options) {
      let opt = [...select.options].find((o) => norm(s).includes(norm(o.text)));
      if (opt) {
        select.value = opt.value;
        select.dispatchEvent(new Event("change"));
        return;
      }
    }
  }
  if (!id) {
    let r = rank(s)[0];
    if (!r) {
      toast("No matching command. Try “open calculator”.");
      return;
    }
    id = r.a.id;
    idx = Math.max(0, r.i);
  }
  if (!tools.some((a) => a.id === id)) return;
  if (id !== t()) {
    sessionStorage.setItem("jarvis-command", JSON.stringify({ id, s }));
    location.href = link({ id }, idx);
    return;
  }
  if (window.handle?.(s)) return;
  let btn = all("#modes button")[idx];
  if (btn) btn.click();
  else if (el("mode")?.options) {
    el("mode").value = current.features[idx];
    el("mode").dispatchEvent(new Event("change"));
  } else toast("Choose a mode or action below.");
}
import { installVoice } from "./voice";
import { makeControls } from "./controls";
const voiceCommand = makeControls({
  current,
  command,
  tools,
  favorite,
  toast,
  modal,
  dialog,
  msg,
  refresh,
  setFilter: (value) => (filter = value),
  rank,
  link,
  clearData,
});
const readyVoice = installVoice({
  command: voiceCommand,
  toast,
  modal,
  dialog,
  msg,
});
if (current) {
  try {
    write("recent", [t(), ...recent.filter((x) => x !== t())].slice(0, 12));
  } catch {}
  let s = examples[t()] || "Open " + current.features[0];
  el("example").textContent = "“" + s + "”";
  el("example").onclick = () => command(s);
  let loaders = import.meta.glob("./tools/*.js");
  async function init() {
    let mod = await loaders["./tools/" + current.group + ".js"]();
    p.replaceChildren();
    let params = new URLSearchParams(location.search),
      mode = params.get("mode") || "",
      i = /^\d+$/.test(mode)
        ? +mode
        : current.features.findIndex((f) => norm(f) === norm(mode));
    if (i < 0) i = 0;
    await mod.default(current, current.features[i] ? i : 0);
    let pending = JSON.parse(
      sessionStorage.getItem("jarvis-command") || "null",
    );
    sessionStorage.removeItem("jarvis-command");
    if (pending?.id === t()) window.handle?.(pending.s);
  }
  init()
    .then(readyVoice)
    .catch((e) => {
      p.textContent = "Unable to start. Reload to retry.";
      error(e);
    });
} else readyVoice();
