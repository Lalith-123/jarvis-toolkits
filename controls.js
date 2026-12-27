import { el, all, $, node, button, write } from "./ui";
import { categories } from "./catalog";

const clean = (s) =>
  String(s)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const counts =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const tens =
  "zero ten twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const number = (s) => {
  let x = s
    .toLowerCase()
    .replace(/^(?:number|field|option|result|button) /, "")
    .replace(/(\d+)(?:st|nd|rd|th)$/, "$1");
  if (/^-?\d+(\.\d+)?$/.test(x)) return Number(x);
  let nth =
    "zero first second third fourth fifth sixth seventh eighth ninth tenth"
      .split(" ")
      .indexOf(x);
  if (nth > 0) return nth;
  let val = 0,
    total = 0;
  for (let w of x.split(/[\s-]+/)) {
    if (counts.includes(w)) val += counts.indexOf(w);
    else if (tens.includes(w)) val += 10 * tens.indexOf(w);
    else if (w === "hundred") val *= 100;
    else if (w === "thousand") {
      total += val * 1000;
      val = 0;
    } else if (w !== "and") return NaN;
  }
  return total + val;
};
const visible = (e) =>
  !!e?.getClientRects().length && !e.disabled && !e.closest("[hidden]");
const fields = () =>
  all("#panel input,#panel select,#panel textarea").filter(visible);
const label = (e) =>
  e?.getAttribute("aria-label") ||
  e?.closest("label")?.firstChild?.textContent ||
  e?.textContent ||
  e?.id ||
  "";
const allowed = (e) =>
  e && e.type !== "file" && e.type !== "password" && !e.readOnly;
const homeKey = "jarvis:home-action";
export function makeControls({
  current,
  tools,
  favorite,
  command,
  toast,
  dialog,
  modal,
  msg,
  refresh,
  setFilter,
  rank,
  link,
  clearData,
}) {
  let numbered = [],
    pending = null,
    focus = null,
    nextSearch = false,
    expires = 0;
  const hide = () => {
    all(".voice-number").forEach((e) => e.remove());
    numbered = [];
  };
  function reset() {
    hide();
    pending = null;
    focus = null;
    nextSearch = false;
  }
  window.addEventListener("jarvis-reset-actions", reset);
  function ask(question, action) {
    pending = action;
    expires = Date.now() + 14000;
    toast(question + " Say “confirm” or “cancel”.");
  }
  function home(action) {
    if (current) {
      sessionStorage.setItem(homeKey, JSON.stringify(action));
      location.href = "../";
      return;
    }
    let { query = "", group = "", category = 0 } = action;
    history.replaceState(
      null,
      "",
      location.pathname + (group ? "#" + group : ""),
    );
    el("search").value = query;
    setFilter(category);
    refresh();
    if (query || action.focus) {
      el("search").scrollIntoView({ block: "start" });
      toast(el("count").textContent + " · Say “open first result”");
      if (action.focus) {
        nextSearch = true;
        toast("What should I search for?");
      }
    } else window.scrollTo(0, 0);
  }
  if (!current) {
    let saved = sessionStorage.getItem(homeKey);
    sessionStorage.removeItem(homeKey);
    if (saved) home(JSON.parse(saved));
  }
  function matchField(name) {
    let key = clean(name),
      arr = fields();
    if (/^(?:field |input )?\d+$/.test(key))
      return numbered[number(key) - 1] || arr[number(key) - 1];
    if (/^(field|input) /.test(key) && Number.isFinite(number(key)))
      return arr[number(key) - 1];
    let names = (e) => [clean(label(e)), clean(e.id)];
    return (
      arr.find((e) => names(e).includes(key)) ||
      arr.find((e) => names(e).some((n) => n.startsWith(key + " "))) ||
      arr.find((e) => clean(label(e)).split(" ").includes(key))
    );
  }
  function change(e, value, append = false) {
    if (!allowed(e))
      return toast(
        e?.type === "file"
          ? "Choose local files manually."
          : e?.type === "password"
            ? "Enter passwords privately."
            : "Field not found. Say “show numbers”.",
      );
    if (e === el("search")) return home({ query: value });
    if (!e.matches("input,textarea,select"))
      return toast("Choose an input number.");
    if (e.options) {
      let text = clean(value),
        opts = [...e.options];
      const aliases = {
        kilometers: "km",
        kilometres: "km",
        meters: "m",
        metres: "m",
        kilograms: "kg",
        centimeters: "cm",
        centimetres: "cm",
        pounds: "lb",
        jpg: "jpeg",
        celsius: "c",
        fahrenheit: "f",
      };
      let opt =
        opts.find((o) => clean(o.text) === (aliases[text] || text)) ||
        opts.find((o) => clean(o.text).startsWith(text + " ")) ||
        opts[number(text) - 1];
      if (!opt) return toast("No such option. Say “list options”.");
      e.value = opt.value;
    } else if (e.type === "checkbox" || e.type === "radio")
      e.checked = !/^(off|false|no|uncheck)$/i.test(value);
    else {
      if (["number", "range"].includes(e.type) && value) {
        const val = number(
          value
            .replace(/,/g, "")
            .replace(
              /\s*(?:percent|%|kb|px|pixels?|seconds?|minutes?|degrees?|cm|kg)$/i,
              "",
            )
            .trim(),
        );
        if (!Number.isFinite(val)) return toast("Say a numeric value.");
        value = String(val);
      }
      if (e.type === "color") {
        let c = document.createElement("canvas").getContext("2d");
        if (!CSS.supports("color", value)) return toast("Say a color name.");
        c.fillStyle = value;
        value = c.fillStyle;
      }
      e.value = append ? e.value + (e.value ? " " : "") + value : value;
    }
    e.dispatchEvent(new Event("input", { bubbles: true }));
    e.dispatchEvent(new Event("change", { bubbles: true }));
    focus = e;
    hide();
    e.scrollIntoView({ block: "nearest" });
    toast("Updated " + label(e));
  }
  function choose(e) {
    if (!visible(e)) return toast("Control unavailable. Say “show numbers”.");
    hide();
    if (e.matches("input,textarea,select")) {
      if (!allowed(e)) return change(e, "");
      if (e.type === "checkbox" || e.type === "radio") return e.click();
      focus = e;
      e.focus();
      e.scrollIntoView({ block: "center" });
      return toast(
        e.options
          ? "Say “choose” and an option."
          : "Say “type” followed by your text.",
      );
    }
    let name = label(e).trim();
    if (e === el("clear")) return ask("Erase local Jarvis data?", clearData);
    if (
      /^(delete|remove|clear|reset|erase|start recording|record|print|share|send)\b/i.test(
        name,
      )
    )
      return ask(name + "?", () => e.click());
    e.click();
  }
  function listNumbers() {
    hide();
    let root = dialog.open ? dialog : document.body;
    numbered = [
      ...root.querySelectorAll("a,button,summary,input,select,textarea"),
    ].filter(
      (e) =>
        visible(e) &&
        !e.closest("#voicePanel,.ad") &&
        allowed(e) &&
        e.getBoundingClientRect().width > 0,
    );
    let i = 0;
    for (let e of numbered) {
      const badge = node(
        "b",
        { className: "voice-number", textContent: ++i },
        root,
      );
      badge.setAttribute("aria-hidden", "true");
    }
    position();
    toast("Say “click 3”, “set 4 to 10” or “hide numbers”.");
  }
  function position() {
    if (!numbered.length) return;
    all(".voice-number").forEach((b, k) => {
      const e = numbered[k];
      if (!visible(e)) {
        b.hidden = true;
        return;
      }
      const r = e.getBoundingClientRect();
      b.hidden =
        r.top > innerHeight ||
        r.bottom < 0 ||
        r.right < 0 ||
        r.left >= innerWidth;
      b.style.left = Math.max(0, Math.min(innerWidth - 30, r.left + 3)) + "px";
      b.style.top = Math.max(1, r.top - 9) + "px";
    });
  }
  window.addEventListener("scroll", position, true);
  window.addEventListener("resize", position);
  function help() {
    modal("Control Jarvis by voice");
    const guide = node("div", { className: "commandGuide" }, msg);
    node(
      "p",
      { textContent: "Say “Hey Jarvis” to wake me, then speak a command." },
      guide,
    );
    const search = node(
      "input",
      { type: "search", placeholder: "Find a command…" },
      guide,
    );
    search.setAttribute("aria-label", "Find a voice command");
    const groups = node("div", { className: "commandGroups" }, guide);
    const rows = [];
    for (let [title, s] of [
      [
        "Navigate",
        "Open all tools · Show favorites · Open recent tools · Go back · Scroll down · Dark mode",
      ],
      [
        "Find a tool",
        "Search for PDF · Open the first result · Clear search · Open calculator",
      ],
      [
        "Work with controls",
        "Show numbers · Click 4 · Set 5 to 30 · Set width to 800 · Choose WebP · Click process images · Download result",
      ],
      [
        "Enter text",
        "Start dictation · New line · Stop dictation · Type hello world · Clear text · Read result · Copy result",
      ],
      [
        "Stay hands-free",
        "Go to sleep · Hey Jarvis · Set standby timeout to 15 minutes · Mic off · Close help",
      ],
    ]) {
      const group = node("details", { open: !rows.length }, groups);
      node("summary", { textContent: title }, group);
      const list = node("ul", {}, group);
      const items = s
        .split(" · ")
        .map((text) => node("li", { textContent: text }, list));
      rows.push({ title, group, items });
    }
    const none = node(
      "p",
      {
        role: "status",
        textContent: "No matching commands. Try “search” or “text”.",
        hidden: true,
      },
      groups,
    );
    search.oninput = () => {
      const term = search.value.trim().toLowerCase();
      for (const { title, group, items } of rows) {
        for (const li of items)
          li.hidden = !(title + " " + li.textContent)
            .toLowerCase()
            .includes(term);
        group.hidden = items.every((li) => li.hidden);
        group.open = term ? !group.hidden : group === rows[0].group;
      }
      none.hidden = rows.some((row) => !row.group.hidden);
      groups.scrollTop = 0;
    };
    node(
      "p",
      {
        textContent:
          "Choose files and enter passwords manually. Your browser may ask for permission.",
      },
      guide,
    );
  }
  return function route(raw) {
    let text = raw
        .trim()
        .replace(/[.!?]+$/, "")
        .replace(/^please\s+/i, ""),
      s = clean(text);
    if (!s) return;
    if (!/^(?:type|write|append|dictate|insert|enter) /.test(s)) {
      s = s
        .replace(/\b(p d f|pee dee eff)\b/g, "pdf")
        .replace(/\bq r\b/g, "qr")
        .replace(/\b(?:c s s)\b/g, "css")
        .replace(/\bs v g\b/g, "svg")
        .replace(/\bp n g\b/g, "png")
        .replace(/\b(?:j p g|j peg)\b/g, "jpeg")
        .replace(/\bhtml five\b/g, "html")
        .replace(/\b(?:he x|h e x)\b/g, "hex")
        .replace(/\bs e o\b/g, "seo");
    }
    if (
      /^(cancel|never mind|nevermind|close|close help|close dialog|dismiss|hide help)$/.test(
        s,
      )
    ) {
      reset();
      dialog.close();
      toast("Closed");
      return;
    }
    if (pending) {
      let action = pending;
      pending = null;
      if (/^(yes|confirm|yes confirm|go ahead)$/.test(s)) {
        if (Date.now() < expires) action();
        else toast("Confirmation expired.");
        return;
      }
    }
    if (
      /^(voice help|help|show commands|voice commands|what can i say|what can you do)$/.test(
        s,
      )
    )
      return help();
    if (dialog.open) dialog.close();
    if (/^(show numbers|number controls|show labels|show controls)$/.test(s))
      return listNumbers();
    if (/^(hide numbers|hide labels|hide controls)$/.test(s)) return hide();
    s = s
      .replace(/^(?:can you |could you |would you |please )+/, "")
      .replace(/ please$/, "")
      .replace(/\bfavou?rites?\b/g, "favorites")
      .replace(/\bfavou?rite s\b/g, "favorites")
      .replace(/\bbookmarks?\b/g, "favorites");
    if (
      /^(?:open |show |show me |take me to |go to |navigate to |view |display |click |click on )?(?:(?:the|my|me|all) )*(?:favorites|starred)(?: tools| list| section| page| tab)?$/.test(
        s,
      )
    ) {
      reset();
      return home({ group: "favorites" });
    }
    if (
      !/^(?:type|enter|append|search|find|write|dictate) /.test(s) &&
      (/\bfavorites\b/.test(s) || /^(?:unstar|star|unfavou?rite) /.test(s))
    ) {
      const remove =
        /^(?:unstar|unfavou?rite|remove|delete|take off|unmark)/.test(s);
      let target = s
        .replace(
          /^(?:add|save|mark|set|put|make|remove|delete|take off|unmark|star|unstar|unfavou?rite|favorites|pin)\s+/,
          "",
        )
        .replace(
          /(?:^| )(?:(?:as|to|from|in|into|under|on|off|out of) )?(?:(?:a|my|the|an) )?favorites(?: list| section| tab)?$/,
          "",
        )
        .replace(/^(?:the |my )/, "")
        .replace(/ tool$/, "")
        .trim();
      let visibleTools = all("article:not([hidden])");
      let id;
      if (
        !target ||
        /^(?:it|this|that|current|this one|that one|tool|this page|current page)$/.test(
          target,
        )
      )
        id =
          current?.id ||
          (visibleTools.length === 1 ? visibleTools[0].dataset.id : null);
      else {
        let idx = number(target.replace(/ (?:one|result|tool)$/, ""));
        if (idx > 0) id = visibleTools[idx - 1]?.dataset.id;
        else {
          let direct = tools.find((a) =>
            [clean(a.name), a.id].includes(target),
          );
          let hit = rank(target)[0];
          id = direct?.id || hit?.a.id;
        }
      }
      if (!id)
        return toast("Name a tool, for example “Add calculator to favorites”.");
      return favorite(id, !remove);
    }
    if (current?.id === "clock" && window.handle?.(s)) return;
    let nav = s.replace(
      /^(?:open|show|take me to|go to|go|navigate to|view|display) (?:the |my )?/,
      "",
    );
    if (
      /^(home|homepage|home page|main page|all tools|tools|tool directory|dashboard)$/.test(
        nav,
      ) ||
      s === "clear search"
    ) {
      reset();
      return home({ top: nav.startsWith("home") });
    }
    if (
      /^(favorites|favourites|favorite tools|favourite tools|recent|recent tools|recently used tools)$/.test(
        nav,
      )
    )
      return home({ group: nav.startsWith("rec") ? "recent" : "favorites" });
    let q = text.match(
      /^(?:search(?: the site)?(?: for)?|look (?:up|for)|find)(?:\s+(.+))?$/i,
    );
    if (q || nextSearch) {
      nextSearch = false;
      return home({ query: q ? q[1] || "" : text, focus: !!q && !q[1] });
    }
    if (/^(open|launch|show|navigate to|go to|take me to|view) /.test(s)) {
      const exact = tools.find(
        (t) =>
          clean(t.name) === nav ||
          t.id === nav ||
          clean(t.name).replace(/ and /g, " ") === nav,
      );
      if (exact) {
        if (current?.id !== exact.id) location.href = link(exact, 0);
        return;
      }
    }
    let category = categories.findIndex(
      (c) => clean(c) === nav.replace(/ category$/, ""),
    );
    if (category > 0 && !rank(nav).some((r) => clean(r.a.name) === nav))
      return home({ category });
    if (/^(go back|back|previous page)$/.test(s)) return history.back();
    if (/^(go forward|forward|next page)$/.test(s)) return history.forward();
    if (/^(refresh|reload)( page)?$/.test(s)) return location.reload();
    if (/^(scroll |go )?(to )?(the )?(top|bottom|up|down)$/.test(s)) {
      if (s.endsWith("top") || s.endsWith("bottom"))
        window.scrollTo(0, s.endsWith("top") ? 0 : document.body.scrollHeight);
      else
        window.scrollBy(0, innerHeight * 0.72 * (s.endsWith("down") ? 1 : -1));
      return;
    }
    if (/^(toggle|switch) theme$/.test(s)) return el("theme").click();
    if (
      /^(?:turn on |switch to |enable |use |set )?(dark|light)( mode| theme)?$/.test(
        s,
      )
    )
      return command(s.includes("dark") ? "dark mode" : "light mode");
    if (!current && /^(?:switch to |show |use )?(list|grid) view$/.test(s))
      return el("grid").classList.toggle("compact", s.includes("list"));
    let match = s.match(
      /^(?:open|select|choose|click)(?: the)? (?:result |tool )?([\w ]+?)(?: result| tool| one)?$/,
    );
    if (!current && match && number(match[1]) > 0 && !numbered.length) {
      let a = all("article:not([hidden]) a")[number(match[1]) - 1];
      return a ? a.click() : toast("No result at that position.");
    }
    if (
      /^(?:choose |select |open |attach |upload |add )(?:a |the )?(?:local )?files?$/.test(
        s,
      )
    )
      return toast("Please choose the files manually.");
    if (
      /^(?:click|press|select|tap|choose|focus)(?: on)? (?:number )?[\w ]+$/.test(
        s,
      ) &&
      numbered.length
    ) {
      let index = number(s.replace(/^\w+(?: on)? /, ""));
      if (index > 0) return choose(numbered[index - 1]);
    }
    let edit = text.match(
      /^(?:set|change|fill|update|put)\s+(?:the )?(.+?)\s+(?:to|as|with|equals?)\s+(.+)$/i,
    );
    if (edit) {
      let e = matchField(edit[1]);
      if (e) return change(e, edit[2]);
      if (!/^set (a )?timer/i.test(text))
        return toast("Field not found. Say “show numbers”.");
    }
    let type = text.match(/^(type|enter|write|append|insert|dictate)\s+(.+)$/i);
    if (type) {
      let value = type[2],
        target = value.match(/^(.+?) (?:in|into) (?:the )?(.+)$/i);
      let e = target && matchField(target[2]);
      if (e) value = target[1];
      return change(
        e ||
          (visible(focus) && focus) ||
          fields().find((e) =>
            e.matches("textarea,input[type=text],input[type=number]"),
          ) ||
          el("search"),
        value,
        /^append$/i.test(type[1]),
      );
    }
    if (
      /^(?:focus|select|go to) (?:the )?(?:next|previous) (?:input|field)$/.test(
        s,
      )
    ) {
      let arr = fields().filter(allowed),
        idx = arr.indexOf(focus);
      return choose(
        arr[(idx + (s.includes("next") ? 1 : -1) + arr.length) % arr.length],
      );
    }
    if (s === "list options") {
      let e = focus?.options ? focus : fields().find((x) => x.options);
      return toast(
        e
          ? [...e.options]
              .map((o) => o.text)
              .join(" · ")
              .slice(0, 260)
          : "No options here.",
      );
    }
    if (/^clear (?:the )?(.+)$/.test(s)) {
      let name = s.replace(/^clear (the )?/, "");
      let e =
        matchField(name) ||
        (name === "text" ? $("textarea") : name === "field" ? focus : null);
      if (e) return change(e, "");
    }
    if (
      /^(?:read|copy)(?: out| aloud)? (?:the )?(result|answer|output|text)$/.test(
        s,
      )
    ) {
      let result = s.endsWith("text")
        ? $("textarea")
        : $("#out") || $(".big") || $("#panel output") || $("textarea");
      let value = result?.value || result?.textContent;
      if (!value) return toast("No result yet.");
      if (s.startsWith("copy"))
        return navigator.clipboard
          ?.writeText(value)
          .then(() => toast("Copied"))
          .catch(() => toast("Your browser requires a tap to copy."));
      if (["security", "filetools"].includes(current?.id))
        return toast("Private results are not read aloud.");
      if (window.speechSynthesis)
        speechSynthesis.speak(
          new SpeechSynthesisUtterance(value.slice(0, 1200)),
        );
      return;
    }
    if (/^download(?: the)?(?: result| output| file| zip| [\w]+)?$/.test(s)) {
      let a = all("#downloads a"),
        item = s.endsWith("zip")
          ? a.find((x) => x.download.endsWith(".zip"))
          : a[(number(s.split(" ").at(-1)) || 1) - 1];
      if (item) return item.click();
      if (!all("#panel button").some((b) => clean(label(b)) === "download"))
        return toast("Process a file before downloading.");
    }
    if (
      /^open |^go to |^launch |^navigate to /.test(s) &&
      rank(nav).some((r) => [clean(r.a.name), r.a.id].includes(nav))
    ) {
      let target = rank(nav).find((r) =>
        [clean(r.a.name), r.a.id].includes(nav),
      );
      if (target.a.id !== current?.id) location.href = link(target.a, 0);
      return;
    }
    let media = $("#panel audio,#panel video");
    if (media) {
      if (/^(play|resume)( the)?( audio| video| media)?$/.test(s))
        return media.play().catch(() => toast("Tap Play to allow playback."));
      if (/^(pause|stop)( the)?( audio| video| media)?$/.test(s)) {
        media.pause();
        if (s.startsWith("stop")) media.currentTime = 0;
        return;
      }
      if (/^(mute|unmute)( the)?( audio| video| media)?$/.test(s)) {
        media.muted = s.startsWith("mute");
        return;
      }
      let seek = s.match(
        /^(?:skip|seek|jump|rewind)(?: to| forward| back)? (.+) seconds?$/,
      );
      if (seek && Number.isFinite(number(seek[1]))) {
        media.currentTime = Math.max(
          0,
          (s.includes(" to ") ? 0 : media.currentTime) +
            (/rewind|back/.test(s) ? -1 : 1) * number(seek[1]),
        );
        return;
      }
    }
    if (
      /^(?:run|apply|process|submit|go ahead|calculate|start processing)$/.test(
        s,
      )
    ) {
      const action = all("#panel .primary").filter(visible);
      if (action.length === 1) return choose(action[0]);
    }
    const local = s
      .replace(
        /^(?:click|tap|press|select|choose|use|switch to|open|focus|check|uncheck)(?: on)? (?:the )?/,
        "",
      )
      .replace(/ button$/, "");
    const aliases = {
      equals: "=",
      plus: "+",
      minus: "-",
      multiply: "×",
      divide: "÷",
      backspace: "⌫",
      decimal: ".",
    };
    let buttons = all(
      "#modes button,#panel button,summary,footer button",
    ).filter(visible);
    let b = buttons.find(
      (b) =>
        clean(label(b)) === local || b.textContent.trim() === aliases[local],
    );
    if (
      !b &&
      /^(?:click|press|tap|select|choose) /.test(s) &&
      Number.isFinite(number(local))
    )
      b = buttons.find((e) => e.textContent.trim() === String(number(local)));
    if (!b && local.endsWith(" mode"))
      b = buttons.find((b) => clean(label(b)) === local.slice(0, -5));
    if (b) return choose(b);
    if (/^focus |^check |^uncheck |^click |^tap /.test(s)) {
      let input = matchField(local);
      if (input)
        return input.type === "checkbox"
          ? change(input, s.startsWith("uncheck") ? "off" : "on")
          : choose(input);
    }
    if (/^(select|choose|switch to|use) /.test(s)) {
      let e = fields().find(
        (e) => e.options && [...e.options].some((o) => clean(o.text) === local),
      );
      if (e || focus?.options) return change(e || focus, local);
    }
    if (/^(?:open|launch|go to|navigate to) /.test(s)) {
      let r = rank(nav)[0];
      if (r && r.a.id !== current?.id) {
        location.href = link(r.a, r.i);
        return;
      }
    }
    if (/^(?:click|press|tap|choose|focus) /.test(s))
      return toast("No matching control. Say “show numbers”.");
    if (
      /^(?:remove|delete|erase|reset|clear|record|start recording|print|share|send)\b/.test(
        s,
      ) &&
      current?.id !== "text"
    )
      return toast("Say “show numbers” and choose the control.");
    if (
      current?.id === "calculator" &&
      /^(?:what s |calculate |what is |[a-z0-9]+ (?:plus|minus|times|divided by|multiplied by) )/.test(
        s,
      )
    )
      return command(
        "calculate " + text.replace(/^(?:what.s |what is |calculate )/i, ""),
      );
    command(text);
  };
}
