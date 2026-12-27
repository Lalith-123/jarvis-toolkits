import { LocalSpeech } from "./local-voice";
import "./voice.css";
import { el, node, button } from "./ui";

const wake =
  /^(?:(?:hey|hay|hi|hello|okay|ok|a|he|hey there)[\s,!.:-]+)?(?:jarvis|jarves|jervis|jarvice|jar vis|jar viz|jar vizs|jar vs|jarv is|jarviss|jarvys|javis|javas)\b[\s,!.?:-]*/i;
const sleep =
  /^(?:go to sleep|sleep|take a rest|take a break|stand by|standby|stop listening|goodbye|bye|thank you|thanks)(?: jarvis)?$/i;
const off =
  /^(?:turn off (?:the )?(?:microphone|mic|hands[ -]?free(?: mode)?)|mic off|disable hands[ -]?free(?: mode)?)$/i;
const key = "jarvis:hands-free:v2";
const delayKey = "jarvis:quiet-time";
let timeout = 15000;
try {
  timeout = Number(sessionStorage.getItem(delayKey)) || 15000;
} catch {}

export function installVoice({ command, toast, modal, dialog, msg }) {
  const API = window.SpeechRecognition || window.webkitSpeechRecognition;
  const localAvailable = !!(
    navigator.mediaDevices?.getUserMedia &&
    window.AudioContext &&
    window.WebAssembly
  );
  // Changing the default must not silently transfer a local mic session to a browser provider.
  const engineKey = "jarvis:speech-mode:v2",
    languageKey = "jarvis:english-locale";
  const locales = {
    "en-IN": "English (India)",
    "en-US": "English (United States)",
    "en-GB": "English (United Kingdom)",
    "en-AU": "English (Australia)",
    "en-CA": "English (Canada)",
    "en-NZ": "English (New Zealand)",
    "en-IE": "English (Ireland)",
    "en-ZA": "English (South Africa)",
    "en-SG": "English (Singapore)",
    "en-PH": "English (Philippines)",
  };
  let language =
    (navigator.languages || [navigator.language]).find((tag) =>
      Object.hasOwn(locales, tag),
    ) || "en-US";
  let useLocal = !API && localAvailable;
  try {
    const preferred =
      sessionStorage.getItem(engineKey) || localStorage.getItem(engineKey);
    useLocal = localAvailable && (!API || preferred === "local");
    const locale = localStorage.getItem(languageKey);
    if (Object.hasOwn(locales, locale)) language = locale;
  } catch {}
  function applySettings(mode, locale) {
    if (!mode) return;
    useLocal = mode.value === "local";
    language = locale.value;
    try {
      sessionStorage.setItem(engineKey, mode.value);
      localStorage.setItem(engineKey, mode.value);
      localStorage.setItem(languageKey, language);
    } catch {}
  }
  const synth = window.speechSynthesis;
  const mic = el("voice");
  const panel = node("span", { id: "voicePanel", hidden: true }, mic);
  const label = node("span", { role: "status" }, panel);
  const status = node("b", {}, panel);
  mic.setAttribute("aria-describedby", "voicePanel");
  const rail = node("div", { className: "jarvisRail" }, mic.parentElement);
  const bubble = node("div", { className: "jarvisBubble", hidden: true }, rail);
  mic.before(rail);
  function measureHeader() {
    const nav = mic.parentElement;

    document.documentElement.style.setProperty(
      "--header-height",
      nav.offsetHeight + "px",
    );
  }
  const observer = new ResizeObserver(measureHeader);

  observer.observe(mic.parentElement);
  const tip = node("div", {}, bubble);
  node("small", { textContent: "Try saying" }, tip);
  const example = button("", () => {}, tip);
  example.id = "example";
  function suggest(text, run) {
    example.textContent = "“" + text + "”";
    example.onclick = run;
    bubble.hidden = false;
    measureHeader();
  }
  function heard(text) {
    toast(text);
  }
  mic.setAttribute("aria-label", "Hello Jarvis");
  let enabled = false,
    until = 0,
    rec = null,
    once = null,
    paused = document.hidden,
    ready = false;
  let retry = 0,
    shortEnds = 0,
    deadline = 0,
    utterance = null,
    voiceGuard = 0;
  let speaking = false,
    started = false;
  let lastEvent = 0,
    retryAt = 0,
    talkingSince = 0,
    speechStart = 0;
  const setDelay = (ms) => {
    timeout = ms;
    try {
      sessionStorage.setItem(delayKey, String(ms));
    } catch {}
    if (until) activate();
  };
  let writing = null,
    lastField = null;
  const available = (a) =>
    a?.isConnected &&
    a.matches("[data-dictate]") &&
    a.getClientRects().length &&
    !a.readOnly &&
    !a.disabled;
  document.addEventListener("focusin", (e) => {
    if (available(e.target)) {
      lastField = e.target;
      e.target.dataset.positioned = "yes";
    }
  });
  function mark(a, on) {
    const b = a.closest(".dictationField")?.querySelector(".dictateButton");
    if (!b) return;
    b.setAttribute("aria-pressed", String(on));
    b.lastChild.textContent = on ? "Stop" : "Dictate";
    b.dataset.tip = on
      ? "Stop dictation"
      : "Start dictation · Say “Hey Jarvis, start dictation”";
  }
  function clearWriting() {
    if (writing) mark(writing, false);
    writing = null;
  }
  function finishWriting() {
    if (!writing) return;
    clearWriting();
    if (enabled) activate();
    else {
      detach();
      display();
    }
  }
  function beginWriting(a) {
    if (writing === a && a) return finishWriting();
    if (!available(a))
      return toast("Choose a text field with a Dictate button.");
    if (!API && !useLocal)
      return toast("Speech recognition is unavailable in this browser.");
    if (utterance || speaking || once || paused)
      return toast("Wait for Jarvis to finish speaking and try again.");
    clearWriting();
    writing = lastField = a;
    mark(a, true);
    clearTimeout(deadline);
    if (enabled) {
      until = 0;
      store();
    }
    if (a.selectionStart === 0 && a.selectionEnd === 0 && !a.dataset.positioned)
      a.setSelectionRange(a.value.length, a.value.length);
    a.scrollIntoView({ block: "nearest" });
    display();
    start();
    if (!enabled)
      toast(
        useLocal
          ? "On-device dictation · Say “Stop dictation” to finish."
          : "Your browser may send audio to its speech provider. Say “Stop dictation” to finish.",
      );
  }
  window.addEventListener("jarvis-dictate", (e) => beginWriting(e.detail));
  function writeSpeech(raw) {
    const a = writing;
    if (!available(a) || dialog.open) return finishWriting();
    const phrase = raw
      .trim()
      .replace(wake, "")
      .replace(/[.!?]+$/, "")
      .trim();
    if (off.test(phrase)) return stop("Microphone off");
    if (
      /^(?:stop|end|finish|cancel|disable|turn off|switch off) (?:the )?(?:dictation|dictating|voice typing|voice input|typing|writing|listening)$/i.test(
        phrase,
      )
    )
      return finishWriting();
    const lines = /^new (line|paragraph)[.!?]?$/i.exec(raw);
    const left = a.value.slice(0, a.selectionStart),
      right = a.value.slice(a.selectionEnd);
    let text = lines
      ? a.tagName === "TEXTAREA"
        ? lines[1].toLowerCase() === "line"
          ? "\n"
          : "\n\n"
        : " "
      : raw.trim();
    if (!lines) {
      if (left && !/[\s([{]$/.test(left) && !/^[,.;:!?]/.test(text))
        text = " " + text;
      if (right && !/^[\s,.;:!?]/.test(right)) text += " ";
    }
    a.setRangeText(text, a.selectionStart, a.selectionEnd, "end");
    a.dispatchEvent(new Event("input", { bubbles: true }));
    if (a.selectionEnd === a.value.length) a.scrollTop = a.scrollHeight;
  }
  function route(raw) {
    if (
      el("switchTrigger") &&
      /^(?:open |show )?(?:switch tools|tool switcher|tool search)$/i.test(
        raw.trim(),
      )
    ) {
      if (el("switchMenu").hidden) el("switchTrigger").click();
      return;
    }
    const request = raw
      .trim()
      .replace(/[.!?]+$/, "")
      .match(
        /^(?:(?:please )?(?:start|enable|activate|switch on|turn on|click|press) (?:the )?)?(?:dictate|dictation|dictating|voice typing|voice input|speech to text|typing|writing)(?: button)?(?: (?:in|into|for|on) (?:the )?(.+))?$/i,
      );
    if (request) {
      const fields = Array.from(
        document.querySelectorAll("#panel [data-dictate]"),
      ).filter(available);
      const target = request[1]
        ? fields.find((a) =>
            [a.id, a.parentElement.firstChild.textContent].some(
              (n) => n.toLowerCase() === request[1].toLowerCase(),
            ),
          )
        : available(lastField)
          ? lastField
          : fields[0];
      return beginWriting(target);
    }
    let choice = raw
      .replace(/\bfifteen\b/gi, "15")
      .replace(/\bthirty\b/gi, "30")
      .replace(/\bone\b/gi, "1")
      .replace(/\bfive\b/gi, "5")
      .toLowerCase()
      .match(
        /^(?:set |change )?(?:the )?(?:standby|sleep|inactivity) (?:delay|timeout|time)(?: to)? (15 seconds|30 seconds|1 minute|5 minutes|15 minutes)$/,
      );
    if (choice) {
      setDelay(
        parseInt(choice[1]) * (choice[1].includes("minute") ? 60000 : 1000),
      );
      toast("Standby after " + choice[1]);
      return;
    }
    command(raw);
  }
  function store() {
    try {
      if (enabled) {
        sessionStorage.setItem(key, String(until));
        sessionStorage.setItem(engineKey, useLocal ? "local" : "browser");
      } else sessionStorage.removeItem(key);
    } catch {}
  }
  let searchCallback = null;
  function display() {
    if (searchCallback && once !== searchCallback) {
      searchCallback = null;
      el("switchMic").setAttribute("aria-pressed", "false");
      el("switchStatus").textContent = el("switchInput").value
        ? "Search results"
        : "Main tools";
    }
    panel.hidden = !enabled && !once && !writing;
    panel.dataset.active = String(Boolean(until || once || writing));
    mic.setAttribute("aria-pressed", String(enabled || !!once || !!writing));
    status.textContent = paused
      ? "Paused"
      : utterance
        ? "Standby"
        : speaking
          ? "Speaking"
          : !started
            ? retryAt > Date.now()
              ? "Retrying"
              : "Starting"
            : writing
              ? "Dictating"
              : once || until
                ? "Listening"
                : "Standby";
    panel.dataset.live = String(
      started &&
        !paused &&
        !speaking &&
        !utterance &&
        Boolean(writing || once || until),
    );
    label.textContent = paused
      ? "Mic paused"
      : utterance
        ? "Returning to standby…"
        : speaking
          ? "Voice reply…"
          : !started
            ? retryAt > Date.now()
              ? "Reconnecting microphone…"
              : "Starting microphone…"
            : writing
              ? "Dictating · Say “Stop dictation”"
              : once
                ? "Listening once…"
                : until
                  ? "Listening for commands…"
                  : "Standby · Say “Hey Jarvis”";
  }
  function detach() {
    clearTimeout(retry);
    retryAt = 0;
    speechStart = 0;
    let old = rec;
    rec = null;
    started = false;
    label.onclick = null;
    if (old) {
      old.onresult = old.onstart = old.onerror = old.onend = null;
      try {
        old.abort();
      } catch {}
    }
  }
  function stop(message) {
    clearWriting();
    resetActions();
    enabled = false;
    speaking = false;
    once = null;
    until = 0;
    store();
    detach();
    clearTimeout(deadline);
    clearTimeout(voiceGuard);
    if (utterance) {
      utterance = null;
      synth.cancel();
    }
    display();
    if (message) notifyIssue(message);
  }
  window.addEventListener("jarvis-mic-off", () => stop("Microphone off"));
  function resetActions() {
    window.dispatchEvent(new Event("jarvis-reset-actions"));
  }
  function startLater(ms = 300) {
    clearTimeout(retry);
    if ((enabled || once || writing) && !paused) {
      retryAt = Date.now() + ms;
      retry = setTimeout(() => {
        retryAt = 0;
        start();
      }, ms);
      display();
    }
  }
  function arm() {
    clearTimeout(deadline);
    if (!until || paused || !enabled || writing) return;
    deadline = setTimeout(
      () => {
        if (
          speaking ||
          once ||
          (speechStart && Date.now() - speechStart < 12000)
        ) {
          deadline = setTimeout(arm, 500);
          return;
        }
        rest();
      },
      Math.max(0, until - Date.now()),
    );
  }
  function activate() {
    until = Date.now() + timeout;
    store();
    arm();
    display();
  }
  function rest() {
    resetActions();
    clearTimeout(deadline);
    until = 0;
    store();
    if (rec?.local) rec.mute(true);
    else detach();
    const text = "Say “Hey Jarvis” to speak to me again.";
    toast(text);
    if (!synth || !window.SpeechSynthesisUtterance || paused) {
      rec?.mute?.(false);
      display();
      startLater();
      return;
    }
    const u = (utterance = new SpeechSynthesisUtterance(text));
    u.lang = "en-US";
    const finish = () => {
      if (utterance !== u) return;
      clearTimeout(voiceGuard);
      utterance = null;
      if (rec?.local) rec.mute(false);
      else startLater(220);
      display();
    };
    u.onend = u.onerror = finish;
    voiceGuard = setTimeout(() => {
      if (utterance === u) {
        synth.cancel();
        finish();
      }
    }, 6500);
    display();
    try {
      synth.speak(u);
    } catch {
      finish();
    }
  }
  function hear(raw) {
    let s = raw
      .trim()
      .replace(/[.!?]+$/, "")
      .trim();
    if (!s || paused || utterance || speaking) return;
    if (/^say [“"]?hey jarvis.*speak to me again/i.test(s)) return;
    if (writing) return writeSpeech(raw);
    if (once) {
      const callback = once;
      once = null;
      detach();
      display();
      if (enabled) startLater();
      callback(raw);
      return;
    }
    if (!enabled) return;
    const summoned = wake.test(s);
    if (summoned) s = s.replace(wake, "").trim();
    if (off.test(s)) {
      stop("Microphone off");
      return;
    }
    if (!summoned && !until) {
      heard("Waiting for “Hey Jarvis”");
      return;
    }
    if (
      s &&
      !/^(type|dictate|enter|append|write|insert|set password) /i.test(s)
    )
      heard("Heard “" + s.slice(0, 65) + "”");
    if (sleep.test(s)) {
      rest();
      return;
    }
    activate();
    if (!s) {
      toast("I’m listening.");
      return;
    }
    route(s);
  }
  function notifyIssue(message) {
    const preview = el("speechPreview");
    if (dialog.open && preview && !preview.hidden)
      preview.textContent = message;
    else toast(message);
  }
  function reconnect(issue = "") {
    detach();
    if (writing && issue && !issue.startsWith("No speech")) {
      finishWriting();
      notifyIssue(issue);
      if (enabled) startLater();
      return;
    }
    if ((!enabled && !writing) || once) {
      once = null;
      display();
      notifyIssue(issue || "No speech detected. Try again.");
      return;
    }
    shortEnds = Math.min(6, shortEnds + 1);
    startLater(Math.min(8000, 250 * 2 ** shortEnds));
  }
  function start() {
    if (
      (!API && !useLocal) ||
      paused ||
      rec ||
      (!ready && !once) ||
      (!enabled && !once && !writing) ||
      utterance ||
      speaking
    )
      return;

    let engine = (rec = useLocal ? new LocalSpeech() : new API());
    engine.progress = (text) => {
      if (engine === rec) {
        label.textContent = text;
        if (once && dialog.open && el("speechPreview"))
          el("speechPreview").textContent = text;
      }
    };
    engine.pulse = () => {
      lastEvent = Date.now();
    };
    engine.level = () => {
      panel.dataset.signal = "yes";
      clearTimeout(engine.light);
      engine.light = setTimeout(() => delete panel.dataset.signal, 320);
    };
    engine.onblocked = () => {
      status.textContent = "Resume";
      label.onclick = (e) => {
        e.stopPropagation();
        engine.ctx.resume();
      };
    };
    const born = (lastEvent = Date.now());
    engine.lang = useLocal ? "en-US" : language;
    engine.continuous = !!(enabled || writing) && !once;
    engine.interimResults = !!(enabled || writing) && !once;
    engine.onstart = () => {
      if (dialog.open && once && el("speechPreview"))
        el("speechPreview").textContent = "Listening. Say a short phrase…";
      label.onclick = null;
      started = true;
      lastEvent = Date.now();
      display();
    };
    engine.onspeechstart = () => {
      lastEvent = speechStart = Date.now();
    };
    engine.onspeechend = () => {
      lastEvent = Date.now();
      speechStart = 0;
    };
    engine.onresult = (e) => {
      // resultIndex is the first changed entry. Some mobile engines replace index 0.
      lastEvent = Date.now();
      shortEnds = 0;
      for (
        let i = e.resultIndex || 0;
        i < e.results.length && rec === engine;
        i++
      ) {
        let item = e.results[i],
          raw = item[0].transcript.trim();
        if (!item.isFinal) {
          if (!once && enabled && wake.test(raw) && !until)
            heard("Wake phrase detected…");
          if (until) speechStart = Date.now();
          continue;
        }
        speechStart = 0;
        hear(raw);
      }
    };
    engine.onerror = (e) => {
      if (e.error === "model-failed") {
        stop(
          "On-device speech could not load. Try browser speech in Voice settings.",
        );
        return;
      }
      if (
        [
          "not-allowed",
          "service-not-allowed",
          "language-not-supported",
          "audio-capture",
        ].includes(e.error)
      ) {
        stop(
          e.error === "language-not-supported"
            ? "Choose another English variant in Voice settings."
            : e.error.includes("not-allowed")
              ? "Allow microphone and speech access, then enable Jarvis again."
              : "Check microphone and English speech support, then retry.",
        );
        return;
      }
      reconnect(
        e.error === "network"
          ? "The browser speech service could not connect. Retry or choose on-device recognition."
          : e.error === "no-speech"
            ? "No speech detected. Check the microphone and try again."
            : "Voice input interrupted. Try again.",
      );
    };
    engine.onend = () => {
      if (rec !== engine) return;
      if (once || Date.now() - born < 1500) {
        reconnect();
        return;
      }
      detach();
      shortEnds = 0;
      startLater(200);
    };
    display();
    try {
      engine.start();
    } catch (e) {
      if (e.name === "NotAllowedError")
        stop("Allow microphone access and enable Jarvis again.");
      else reconnect();
    }
  }
  function options(dictate) {
    if (!API && !localAvailable)
      return modal(
        "Voice input is unavailable here. Try a supported browser or type a command in search.",
      );
    let mode, locale;
    const single = () => {
      applySettings(mode, locale);
      dialog.close();
      detach();
      once = dictate || ((raw) => route(raw.replace(wake, "")));
      start();
    };
    if (dictate && enabled) return single();
    modal(dictate ? "Voice input" : "Voice settings");
    const engineLabel = node(
      "label",
      { textContent: "Speech recognition" },
      msg,
    );
    mode = node("select", { id: "speechEngine" }, engineLabel);
    if (API) mode.add(new Option("Browser speech service", "browser"));
    if (localAvailable)
      mode.add(new Option("On device · Vosk (US English)", "local"));
    mode.value = useLocal ? "local" : "browser";
    const localeLabel = node("label", { textContent: "English variant" }, msg);
    locale = node("select", { id: "englishVariant" }, localeLabel);
    for (const [code, title] of Object.entries(locales))
      locale.add(new Option(title, code));
    locale.value = language;
    const info = node("p", {}, msg);
    function describe() {
      const local = mode.value === "local";
      localeLabel.hidden = local;
      info.textContent = local
        ? "Vosk uses a fixed US English model. First use downloads about 40 MB. Speech is processed on this device."
        : "Choose the English variant closest to your speech. Your browser may send audio to its speech provider, including while waiting for the wake phrase.";
    }
    mode.onchange = describe;
    describe();
    if (!dictate) {
      button(
        "Save voice settings",
        () => {
          if (once) {
            once = null;
            detach();
            display();
          }
          applySettings(mode, locale);
          dialog.close();
          if (enabled) {
            detach();
            store();
            start();
          }
          toast("Voice settings saved");
        },
        msg,
        "primary",
      );
    }
    if (!dictate && !enabled) {
      const preview = node(
        "output",
        { id: "speechPreview", hidden: true },
        msg,
      );
      const sample = (raw) => {
        preview.textContent = "Heard “" + raw + "”";
      };
      const test = button(
        "Test recognition",
        () => {
          applySettings(mode, locale);
          detach();
          preview.hidden = false;
          preview.textContent = "Say a short phrase. No command will run.";
          once = sample;
          start();
        },
        msg,
      );
      test.id = "testSpeech";
      dialog.addEventListener(
        "close",
        () => {
          if (once && once === sample) {
            once = null;
            detach();
            display();
          }
          preview.textContent = "";
        },
        { once: true },
      );
    }
    if (enabled)
      button(
        "Turn off microphone",
        () => {
          dialog.close();
          stop("Microphone off");
        },
        msg,
      );
    else
      button(
        dictate ? "Dictate once" : "Speak once",
        single,
        msg,
        dictate ? "primary" : "",
      );
  }
  el("voiceSettings").onclick = () => options();
  function standbyOptions() {
    if (!API && !localAvailable) return options();
    if (label.onclick) {
      label.click();
      return;
    }
    modal("Hello Jarvis");
    msg.classList.add("standby");
    dialog.addEventListener("close", () => msg.classList.remove("standby"), {
      once: true,
    });
    const symbol = mic.querySelector("svg").cloneNode(true);
    msg.firstElementChild.prepend(symbol);
    const setting = node(
      "label",
      { textContent: "Return to standby after" },
      msg,
    );
    const delay = node("select", { id: "quietTime" }, setting);
    for (const [ms, title] of [
      [15000, "15 seconds"],
      [30000, "30 seconds"],
      [60000, "1 minute"],
      [300000, "5 minutes"],
      [900000, "15 minutes"],
    ])
      delay.add(new Option(title, ms, false, ms === timeout));

    if (!enabled)
      node(
        "p",
        {
          className: "mic-note",
          textContent: useLocal
            ? "The microphone stays on in this tab. On-device speech downloads about 40 MB on first use."
            : "The microphone stays on in this tab. Your browser may send audio to its speech provider.",
        },
        msg,
      );
    button(
      enabled ? "Save" : "Enable hands-free",
      () => {
        setDelay(Number(delay.value));
        dialog.close();
        if (enabled) {
          toast("Standby time saved");
          return;
        }
        detach();
        once = null;
        shortEnds = 0;
        enabled = true;
        until = 0;
        store();
        start();
      },
      msg,
      "primary",
    );
    if (enabled || writing || once) {
      const actions = node("div", { className: "jarvisActions" }, msg);
      button(
        "Mic off",
        () => {
          dialog.close();
          stop("Microphone off");
        },
        actions,
      );
      button(
        "Commands",
        () => {
          dialog.close();
          if (writing) finishWriting();
          if (enabled) activate();
          command("voice help");
        },
        actions,
      );
    }
  }
  mic.onclick = standbyOptions;
  if (el("talk"))
    el("talk").onclick = () => (enabled ? activate() : standbyOptions());
  window.listen = options;
  function pause() {
    clearWriting();
    resetActions();
    paused = true;
    speaking = false;
    once = null;
    clearTimeout(deadline);
    detach();
    if (utterance) {
      utterance = null;
      clearTimeout(voiceGuard);
      synth.cancel();
    }
    display();
  }
  function resume() {
    if (!ready || document.hidden || (!API && !localAvailable)) return;
    paused = false;
    let saved = null;
    try {
      saved = sessionStorage.getItem(key);
    } catch {}
    enabled = saved !== null;
    if (!enabled) {
      display();
      return;
    }
    until = Number(saved) > Date.now() ? Number(saved) : 0;
    store();
    arm();
    start();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
    else {
      if (paused && enabled) {
        until = 0;
        store();
      }
      resume();
    }
  });
  window.addEventListener("pagehide", pause);
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) resume();
  });
  // Do not interpret spoken calculator answers or synthesized reading as commands.
  setInterval(() => {
    if (writing && (!available(writing) || dialog.open)) finishWriting();
    if ((!enabled && !writing) || paused || utterance) return;
    const now = Date.now();
    // Recycle a silent service, including engines that never deliver onend.
    if (
      rec &&
      now - lastEvent >
        (rec.local ? (started ? 9000 : 160000) : started ? 62000 : 9000)
    ) {
      reconnect();
      return;
    }
    if (!rec && !speaking && !retryAt) startLater(200);
    let busy = !!(synth?.speaking || synth?.pending);
    if (busy && !talkingSince) talkingSince = now;
    if (!busy) talkingSince = 0;
    if (busy && now - talkingSince > (el("voices") ? 600000 : 18000)) {
      synth.cancel();
      busy = false;
      talkingSince = 0;
    }

    if (busy === speaking) return;
    speaking = busy;
    if (busy) {
      if (writing) finishWriting();
      if (rec?.local) rec.mute(true);
      else detach();
    } else {
      if (until) activate();
      if (rec?.local) rec.mute(false);
      else startLater(450);
    }
    display();
  }, 150);
  window.addEventListener("online", () => {
    if (enabled && !paused && !rec) startLater(150);
  });
  return {
    listenForTool(callback) {
      if (searchCallback) {
        once = null;
        detach();
        display();
        if (enabled) startLater();
        return;
      }
      if (!callback) return;
      if (!API && !useLocal)
        return toast("Voice input is unavailable in this browser.");
      if (once || paused || speaking || utterance || writing)
        return toast("Finish the current voice session first.");
      detach();
      once = searchCallback = (raw) =>
        callback(
          raw
            .replace(wake, "")
            .replace(/^(?:search for|find) /i, "")
            .replace(/[.!?]+$/, ""),
        );
      el("switchMic").setAttribute("aria-pressed", "true");
      el("switchStatus").textContent = "Listening… Say a tool name";
      start();
    },
    suggest,
    readyVoice() {
      ready = true;
      resume();
    },
  };
}
