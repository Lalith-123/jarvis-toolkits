import { LocalSpeech } from "./local-voice";
import "./voice.css";
import { el, node, button } from "./ui";

const wake =
  /^(?:(?:hey|hay|hi|hello|okay|ok|a|he|hey there)[\s,!.:-]+)?(?:jarvis|jarves|jervis|jarvice|jar vis|jar viz|jar vizs|jar vs|jarv is|jarviss|jarvys|javis|javas)\b[\s,!.?:-]*/i;
const sleep =
  /^(?:go to sleep|sleep|take a rest|take a break|stand by|standby|stop listening|goodbye|bye|thank you|thanks)(?: jarvis)?$/i;
const off =
  /^(?:turn off (?:the )?(?:microphone|mic|hands[ -]?free(?: mode)?)|mic off|disable hands[ -]?free(?: mode)?)$/i;
const key = "jarvis:hands-free";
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
  const engineKey = "jarvis:speech-mode";
  let useLocal = localAvailable;
  try {
    useLocal =
      localAvailable && sessionStorage.getItem(engineKey) !== "browser";
  } catch {}
  const synth = window.speechSynthesis;
  const panel = node(
    "section",
    { id: "voicePanel", hidden: true },
    document.body,
  );
  document.querySelector("header").after(panel);
  const label = node("span", { role: "status" }, panel);
  const indicator = node("small", { id: "heard", hidden: true }, panel);
  let clearHeard;
  function heard(text) {
    clearTimeout(clearHeard);
    indicator.hidden = false;
    indicator.textContent = text;
    clearHeard = setTimeout(() => (indicator.hidden = true), 4400);
  }
  const mic = el("voice");
  mic.setAttribute("aria-label", "Voice assistant");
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
  function route(raw) {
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
  function display() {
    panel.hidden = !enabled && !once;
    panel.dataset.active = String(Boolean(until || once));
    mic.setAttribute("aria-pressed", String(enabled || !!once));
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
    if (old) {
      old.onresult = old.onstart = old.onerror = old.onend = null;
      try {
        old.abort();
      } catch {}
    }
  }
  function stop(message) {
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
    indicator.hidden = true;
    if (message) toast(message);
  }
  button("Mic off", () => stop("Microphone off"), panel);
  button(
    "Commands",
    () => {
      if (enabled) activate();
      command("voice help");
    },
    panel,
  );

  window.addEventListener("jarvis-mic-off", () => stop("Microphone off"));
  function resetActions() {
    window.dispatchEvent(new Event("jarvis-reset-actions"));
  }
  function startLater(ms = 300) {
    clearTimeout(retry);
    if ((enabled || once) && !paused) {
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
    if (!until || paused || !enabled) return;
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
  function reconnect(issue = "") {
    detach();
    if (!enabled || once) {
      once = null;
      display();
      toast(issue || "No speech detected. Try again.");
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
      (!enabled && !once) ||
      utterance ||
      speaking
    )
      return;

    let engine = (rec = useLocal ? new LocalSpeech() : new API());
    engine.progress = (text) => {
      if (engine === rec) label.textContent = text;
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
      label.onclick = () => engine.ctx.resume();
    };
    const born = (lastEvent = Date.now());
    engine.lang = "en-US";
    engine.continuous = enabled && !once;
    engine.interimResults = enabled && !once;
    engine.onstart = () => {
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
          if (!once && enabled && wake.test(raw) && !until) activate();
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
          "On-device speech could not load. Try browser speech in Voice assistant.",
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
          e.error.includes("not-allowed")
            ? "Allow microphone and speech access, then enable Jarvis again."
            : "Check microphone and English speech support, then retry.",
        );
        return;
      }
      reconnect(
        e.error === "no-speech"
          ? "No speech detected."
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
    let mode;
    const single = () => {
      if (mode) useLocal = mode.value === "local";
      dialog.close();
      detach();
      once = dictate || ((raw) => route(raw.replace(wake, "")));
      start();
    };
    if (dictate && enabled) return single();
    modal("English voice assistant");
    const engineLabel = node(
      "label",
      { textContent: "Speech recognition" },
      msg,
    );
    mode = node("select", { id: "speechEngine" }, engineLabel);
    if (localAvailable) mode.add(new Option("On device · English", "local"));
    if (API) mode.add(new Option("Browser speech service", "browser"));
    mode.value = useLocal ? "local" : "browser";
    node(
      "p",
      {
        textContent:
          "On-device recognition downloads about 40 MB on first use and processes speech locally. Browser speech may send audio to its provider. Jarvis does not save recordings.",
      },
      msg,
    );
    if (!dictate) {
      node(
        "p",
        {
          textContent:
            "Hands-free keeps the microphone on in this visible tab, including standby. Say “Hey Jarvis”, “Hi Jarvis” or “Hello Jarvis”, then a command. Say “voice help” for commands. After a quiet period or “go to sleep”, Jarvis returns to standby. Use Mic off to stop completely.",
        },
        msg,
      );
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
      delay.onchange = () => setDelay(Number(delay.value));
      button(
        enabled ? "Listen now" : "Enable hands-free",
        () => {
          dialog.close();
          detach();
          once = null;
          shortEnds = 0;
          useLocal = mode.value === "local";
          if (enabled) activate();
          else {
            enabled = true;
            until = 0;
            store();
          }
          start();
        },
        msg,
        "primary",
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
  mic.onclick = () => options();
  if (el("talk")) el("talk").onclick = () => (enabled ? activate() : options());
  window.listen = options;
  function pause() {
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
    if (!enabled || paused || utterance) return;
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
  return () => {
    ready = true;
    resume();
  };
}
