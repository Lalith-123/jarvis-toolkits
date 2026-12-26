import "./voice.css";
import { el, node, button } from "./ui";

const wake = /^(?:hey|hi|hello|okay|ok)[\s,!.:-]+jarvis\b[\s,!.?:-]*/i;
const sleep =
  /^(?:go to sleep|sleep|take a rest|take a break|stand by|standby|stop listening|goodbye|bye|thank you|thanks)(?: jarvis)?$/i;
const off =
  /^(?:turn off (?:the )?(?:microphone|mic|hands[ -]?free(?: mode)?)|mic off|disable hands[ -]?free(?: mode)?)$/i;
const key = "jarvis:hands-free";
const timeout = 15000;

export function installVoice({ command, toast, modal, dialog, msg }) {
  const API = window.SpeechRecognition || window.webkitSpeechRecognition;
  const synth = window.speechSynthesis;
  const panel = node(
    "section",
    { id: "voicePanel", hidden: true },
    document.body,
  );
  document.querySelector("header").after(panel);
  const label = node("span", { role: "status" }, panel);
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
  function store() {
    try {
      if (enabled) sessionStorage.setItem(key, String(until));
      else sessionStorage.removeItem(key);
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
            ? "Starting microphone…"
            : once
              ? "Listening once…"
              : until
                ? "Listening for commands…"
                : "Standby · Say “Hey Jarvis”";
  }
  function detach() {
    clearTimeout(retry);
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
    if (message) toast(message);
  }
  button("Mic off", () => stop("Microphone off"), panel);
  function startLater(ms = 300) {
    clearTimeout(retry);
    if ((enabled || once) && !paused) retry = setTimeout(start, ms);
  }
  function arm() {
    clearTimeout(deadline);
    if (!until || paused || !enabled) return;
    deadline = setTimeout(
      () => {
        if (synth?.speaking || synth?.pending || once) {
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
    clearTimeout(deadline);
    until = 0;
    store();
    detach();
    const text = "Say “Hey Jarvis” to speak to me again.";
    toast(text);
    if (!synth || !window.SpeechSynthesisUtterance || paused) {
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
      display();
      startLater(600);
    };
    u.onend = u.onerror = finish;
    voiceGuard = setTimeout(finish, 8500);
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
    if (!s || paused || utterance || synth?.speaking) return;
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
    if (!summoned && (!until || Date.now() > until)) return;
    if (sleep.test(s)) {
      rest();
      return;
    }
    activate();
    if (!s) {
      toast("I’m listening.");
      return;
    }
    // Avoid triggering destructive, recording or sharing actions from room audio.
    if (
      /\b(delete|remove|clear|reset|erase|record|start recording|export|download|copy|print|share|send|upload|encrypt|decrypt)\b/i.test(
        s,
      )
    ) {
      toast("Use the on-screen control for that action.");
      return;
    }
    toast(s);
    command(s);
  }
  function start() {
    if (
      !API ||
      paused ||
      rec ||
      (!ready && !once) ||
      (!enabled && !once) ||
      utterance ||
      speaking
    )
      return;
    if (synth?.speaking || synth?.pending) {
      startLater();
      return;
    }
    let engine = (rec = new API());
    const born = Date.now();
    engine.lang = "en-US";
    engine.continuous = enabled && !once;
    engine.interimResults = false;
    let handled = 0;
    engine.onstart = () => {
      started = true;
      display();
    };
    engine.onresult = (e) => {
      for (
        let i = Math.max(handled, e.resultIndex || 0);
        i < e.results.length && rec === engine;
        i++
      ) {
        if (!e.results[i].isFinal) continue;
        handled = i + 1;
        shortEnds = 0;
        hear(e.results[i][0].transcript);
      }
    };
    engine.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      stop(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "Allow microphone and speech access, then enable Jarvis again."
          : "Voice input stopped (" +
              e.error +
              "). Tap Voice assistant to retry.",
      );
    };
    engine.onend = () => {
      if (rec !== engine) return;
      rec = null;
      started = false;
      if (once) {
        once = null;
        toast("No speech detected. Try again.");
      }
      display();
      if (!enabled) return;
      shortEnds = Date.now() - born < 1300 ? shortEnds + 1 : 0;
      if (shortEnds >= 4)
        return stop(
          "This browser paused continuous listening. Tap Voice assistant to retry.",
        );
      startLater(350 + shortEnds * 500);
    };
    display();
    try {
      engine.start();
    } catch {
      stop("Tap Voice assistant to restart microphone access.");
    }
  }
  function options(dictate) {
    if (!API)
      return modal(
        "Voice input is unavailable here. Try a supported browser or type a command in search.",
      );
    const single = () => {
      dialog.close();
      detach();
      once = dictate || command;
      start();
    };
    if (dictate && enabled) return single();
    modal("English voice assistant");
    node(
      "p",
      {
        textContent:
          "Your browser may send audio to its speech service. Avoid sensitive conversations. Jarvis does not save recordings.",
      },
      msg,
    );
    if (!dictate) {
      node(
        "p",
        {
          textContent:
            "Hands-free keeps the microphone on in this visible tab, including standby. Say “Hey Jarvis”, “Hi Jarvis” or “Hello Jarvis”, then a command. After 15 seconds of quiet or “go to sleep”, Jarvis returns to standby. Use Mic off to stop completely.",
        },
        msg,
      );
      button(
        enabled ? "Listen now" : "Enable hands-free",
        () => {
          dialog.close();
          detach();
          once = null;
          shortEnds = 0;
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
    if (!ready || document.hidden || !API) return;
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
    const busy = !!(synth?.speaking || synth?.pending);
    if (busy === speaking) return;
    speaking = busy;
    if (busy) detach();
    else {
      if (until) activate();
      startLater(450);
    }
    display();
  }, 150);
  return () => {
    ready = true;
    resume();
  };
}
