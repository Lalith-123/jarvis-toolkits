import {
  p,
  el,
  box,
  line,
  v,
  n,
  node,
  button,
  run,
  field,
  show,
  output,
  fmt,
  tabs,
  random,
  shuffle,
  canvas,
  error,
  safe,
} from "../ui";
let ans = 0;
function evaluate(s, mode, deg = false) {
  return new Promise((resolve, reject) => {
    let w = new Worker(new URL("../engine.js", import.meta.url), {
        type: "module",
      }),
      tm = setTimeout(() => {
        w.terminate();
        reject(Error("Expression too complex."));
      }, 7000);
    w.onmessage = (e) => {
      clearTimeout(tm);
      w.terminate();
      e.data.error ? reject(Error(e.data.error)) : resolve(e.data);
    };
    w.postMessage({ s, mode, deg, ans });
  });
}
function speak(s) {
  if (window.speechSynthesis) {
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(String(s)));
  }
}
function words(s) {
  return s.replace(
    /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/g,
    (x) =>
      "zero one two three four five six seven eight nine ten"
        .split(" ")
        .indexOf(x),
  );
}
export default async function ({ id, features }, i) {
  if (id === "calculator") {
    let history = [],
      revision = 0,
      scientific = i > 0 && i !== 3;
    const initial = [
      "",
      "",
      "",
      "25% of 200",
      "1/3 + 1/6",
      "sin(30)",
      "log10(100)",
      "5!",
      "lcm(12,18)",
      "gcd(12,18)",
      "factorize(24)",
      "[[1,2],[3,4]] * 2",
      "0xff",
    ][i];

    const bar = box("calcBar"),
      toggle = button("Scientific", () => setMode(!scientific), bar);
    const deg = field(
      "angle",
      "Angles",
      "Degrees",
      ["Degrees", "Radians"],
      bar,
    );
    const screen = box("calcScreen"),
      input = node(
        "input",
        { id: "expression", placeholder: "0", value: display(initial) },
        screen,
      );
    input.setAttribute("aria-label", "Expression");
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setSelectionRange(input.value.length, input.value.length);
    const out = node("output", { id: "out" }, screen);
    const pad = box("calcPad"),
      extra = box("keys science", pad),
      keys = box("keys", pad);
    function setMode(on) {
      scientific = on;
      toggle.textContent = on ? "Basic" : "Scientific";
      toggle.setAttribute("aria-label", toggle.textContent);
      toggle.dataset.tip = on
        ? "Return to basic calculator"
        : "Show scientific functions";
      deg.parentElement.hidden = extra.hidden = !on;
      pad.classList.toggle("expanded", on);
    }
    setMode(scientific);
    function edited() {
      revision++;
      error();
      out.textContent = "";
    }

    function display(value) {
      return value
        .replace(/[*✕✖·]/g, "×")
        .replace(/\//g, "÷")
        .replace(/[−–]/g, "-")
        .replace(/[xX]/g, (x, pos, str) => {
          const left = str.slice(0, pos);
          if (
            scientific &&
            (/(?:^|[^0-9.])0$/.test(left) || /(?:^|[^a-z])e$/i.test(left))
          )
            return "x";
          return "×";
        });
    }
    const names =
      "sin cos tan asin acos atan sqrt cbrt nthRoot abs exp log log10 mod gcd lcm factorize det pi e i ans ln".split(
        " ",
      );
    function allowed(value, partial = false) {
      if (value.length > 500) return false;
      let stripped = value.replace(/%\s*of\b/gi, "%").replace(/\bans\b/g, "0");
      if (!scientific) return /^[0-9+×÷%().\s-]*$/.test(stripped);
      stripped = stripped
        .replace(/\b0x[a-f0-9]*/gi, "0")
        .replace(/\b0b[01]*/g, "0");
      return (
        /^[0-9a-zA-Z+×÷%().\s!,π^√∛\[\]-]*$/.test(stripped) &&
        [...stripped.matchAll(/[a-zA-Z]+/g)].every(
          ([word], index, all) =>
            names.includes(word) ||
            (partial &&
              index === all.length - 1 &&
              names.some((n) => n.startsWith(word))),
        )
      );
    }
    let previous = input.value;
    function syncInput(event) {
      const value = display(input.value),
        caret = input.selectionStart;
      if (
        !event?.inputType?.startsWith("delete") &&
        !allowed(
          value,
          event?.inputType === "insertText" && event.data?.length === 1,
        )
      ) {
        input.value = previous;
        input.setSelectionRange(
          Math.max(0, caret - (event?.data?.length || 0)),
          Math.max(0, caret - (event?.data?.length || 0)),
        );
        return;
      }
      if (value !== input.value) {
        input.value = value;
        input.setSelectionRange(caret, caret);
      }
      previous = value;
      edited();
    }
    input.oninput = syncInput;
    deg.onchange = edited;
    function append(x) {
      let a = input.selectionStart,
        b = input.selectionEnd;
      if (
        out.textContent &&
        a === b &&
        a === input.value.length &&
        /^(?:\d|\.|ans|pi|e|0x|0b|[a-z0-9]+\()$/.test(x)
      )
        a = 0;
      if (x === "⌫") {
        if (a === b) a = Math.max(0, a - 1);
        x = "";
      }
      if (x === "Clear") {
        a = 0;
        b = input.value.length;
        x = "";
      }
      input.setRangeText(x, a, b, "end");
      syncInput({
        inputType: x ? "insertText" : "deleteContentBackward",
        data: x,
      });
      input.scrollLeft = input.scrollWidth;
    }
    function key(label, value, parent, cls = "op") {
      const b = button(
        label,
        () => (label === "=" ? calc() : append(value)),
        parent,
        cls,
      );
      if (value !== label) b.dataset.tip = "Insert " + value;
    }
    for (let k of [
      "sin",
      "cos",
      "tan",
      "ln",
      "log10",
      "√",
      "^",
      "!",
      "π",
      "e",
      "abs",
      ",",
      "gcd",
      "lcm",
      "factors",
      "det",
      "[",
      "]",
      "i",
      "0x",
      "0b",
      "∛",
      "exp",
      "mod",
      "sin⁻¹",
      "cos⁻¹",
      "tan⁻¹",
      "ʸ√x",
      "x²",
      "x³",
      "1÷x",
      "10ⁿ",
    ]) {
      key(
        k,
        {
          "sin⁻¹": "asin(",
          "cos⁻¹": "acos(",
          "tan⁻¹": "atan(",
          "ʸ√x": "nthRoot(",
          "x²": "^2",
          "x³": "^3",
          "1÷x": "^(-1)",
          "10ⁿ": "10^(",
          "∛": "cbrt(",
          exp: "exp(",
          mod: "mod(",
          ln: "log(",
          "√": "sqrt(",
          π: "pi",
          factors: "factorize(",
        }[k] || (/^(sin|cos|tan|log10|abs|gcd|lcm|det)$/.test(k) ? k + "(" : k),
        extra,
      );
    }
    for (let k of [
      "Clear",
      "(",
      ")",
      "⌫",
      "7",
      "8",
      "9",
      "÷",
      "4",
      "5",
      "6",
      "×",
      "1",
      "2",
      "3",
      "-",
      "0",
      ".",
      "%",
      "+",
    ]) {
      key(k, k, keys, /^[0-9.]$/.test(k) ? "" : "op");
    }
    key("Ans", "ans", keys);
    key("=", "=", keys, "primary");
    const historyPanel = node(
      "section",
      { className: "calcHistory" },
      el("work"),
    );
    const heading = box("historyHeading", historyPanel);
    node("h3", { textContent: "History" }, heading);
    const clearHistory = button(
      "Clear history",
      () => {
        history = [];
        renderHistory();
      },
      heading,
    );
    const hist = box("historyList", historyPanel);
    function insertAnswer(value) {
      let a = input.selectionStart,
        b = input.selectionEnd;
      if (out.textContent && a === b && b === input.value.length) a = 0;
      const left = input.value.slice(0, a),
        right = input.value.slice(b);
      const token = /^-|i$/.test(value) ? "(" + value + ")" : value;
      const next = left + token + right;
      if (next.length > 500)
        return error("The expression is too long to insert this answer.");
      if (!allowed(next) && !scientific) setMode(true);
      if (!allowed(next))
        return error("Choose a position between operators for this answer.");
      input.setRangeText(token, a, b, "end");
      syncInput();
      focusExpression();
      input.scrollIntoView({ block: "nearest" });
    }
    function renderHistory() {
      hist.replaceChildren();
      clearHistory.hidden = !history.length;
      if (!history.length)
        line(
          "Select a previous answer to insert it into your calculation.",
          hist,
        );
      for (const { expression, value } of history) {
        const entry = button(
          "",
          () => insertAnswer(value),
          hist,
          "historyEntry",
        );
        entry.setAttribute(
          "aria-label",
          "Insert " + value + " from " + expression,
        );
        entry.dataset.tip = "Insert answer at cursor";
        entry.disabled = /NaN|Infinity/.test(value);
        entry.addEventListener("mousedown", (e) => e.preventDefault());
        node("span", { textContent: expression }, entry);
        node("strong", { textContent: "= " + value }, entry);
      }
      hist.scrollTop = 0;
    }
    renderHistory();
    async function calc(say = false) {
      let s = input.value
        .replace(/factorize\((\d+)\)/g, (_, x) => {
          let a = [],
            k = +x;
          if (k < 2 || k > 1e10)
            throw Error("Choose a positive integer between 2 and 10 billion.");
          for (let f = 2; f * f <= k; f++)
            while (k % f === 0) {
              a.push(f);
              k /= f;
            }
          if (k > 1) a.push(k);
          return "[" + a.join(",") + "]";
        })
        .replace(/√/g, "sqrt")
        .replace(/∛/g, "cbrt")
        .replace(/π/g, "pi")
        .replace(/\bln\(/g, "log(")
        .replace(/×/g, "*")
        .replace(/÷/g, "/")
        .replace(/(\d+(?:\.\d+)?)%\s*of\s*/gi, "($1/100)*");
      if (!s.trim()) return;
      const stamp = ++revision;
      let result;
      try {
        result = await evaluate(s, "Calculator", deg.value === "Degrees");
      } catch (e) {
        if (stamp === revision) throw e;
        return;
      }
      if (stamp !== revision) return;

      input.setSelectionRange(input.value.length, input.value.length);
      ans = result.ans;
      show(
        result.value +
          (scientific &&
          result.fraction?.includes("/") &&
          !result.fraction.endsWith("/1")
            ? "   ≈   " + result.fraction
            : ""),
      );
      if (say) speak(result.value);
      history.unshift({ expression: input.value, value: result.value });
      history.length = Math.min(history.length, 8);
      renderHistory();
    }
    // Keep pointer users on the expression without opening a touch keyboard.
    const focusExpression = () => input.focus({ preventScroll: true });
    if (
      matchMedia("(pointer:fine)").matches &&
      document.activeElement === document.body
    )
      focusExpression();
    p.addEventListener("click", (e) => {
      if (
        e.detail &&
        e.target.closest("button") &&
        matchMedia("(pointer:fine)").matches
      )
        focusExpression();
    });
    document.addEventListener("keydown", (e) => {
      const { key, target } = e;
      if (
        e.defaultPrevented ||
        e.isComposing ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector("dialog[open]") ||
        target.isContentEditable ||
        (target !== input &&
          target.closest("input,textarea,select,[role=combobox]"))
      )
        return;
      if (key === "Enter" && target.closest("button,a,summary")) return;
      if (key === "Enter" || key === "=") {
        e.preventDefault();
        focusExpression();
        safe(calc)();
      } else if (
        key === "Escape" &&
        (target === input || target === document.body)
      ) {
        e.preventDefault();
        append("Clear");
      } else if (
        target !== input &&
        (key === "Backspace" || /^[a-zA-Z0-9+*/^!%.,()\[\]×÷π-]$/.test(key))
      ) {
        e.preventDefault();
        focusExpression();
        append(key === "Backspace" ? "⌫" : key);
      }
    });
    input.addEventListener("beforeinput", (e) => {
      if (
        e.inputType === "insertText" &&
        e.data?.length === 1 &&
        !scientific &&
        !/^[0-9xX+*/×÷%(). −–-]$/.test(e.data)
      ) {
        e.preventDefault();
        return;
      }
      if (
        e.inputType === "insertText" &&
        out.textContent &&
        input.selectionStart === input.value.length &&
        (/^[0-9.]/.test(e.data || "") ||
          (scientific &&
            /^[a-zA-Z]$/.test(e.data || "") &&
            !/^[xX]$/.test(e.data)))
      )
        input.select();
    });
    window.handle = (s) => {
      if (
        /^(?:open |switch to |show )?(basic|scientific)(?: calculator| mode)?$/.test(
          s,
        )
      ) {
        setMode(s.includes("scientific"));
        return true;
      }
      if (!/^(calculate|what is|add |multiply |subtract |divide |\d)/.test(s))
        return false;
      const spoken = words(s)
        .replace(/^(calculate |what is )/, "")
        .replace(/add (.+) and (.+)/, "$1+$2")
        .replace(/multiply (.+) (by|and) (.+)/, "$1*$3")
        .replace(/subtract (.+) from (.+)/, "$2-$1")
        .replace(/divide (.+) by (.+)/, "$1/$2")
        .replace(/plus/g, "+")
        .replace(/minus/g, "-")
        .replace(/times|multiplied by/g, "*")
        .replace(/divided by/g, "/")
        .replace(/percent/g, "%")
        .replace(/that/g, "ans");
      const value = display(spoken);
      if (!allowed(value)) {
        error("Use a mathematical expression.");
        return true;
      }
      previous = input.value = value;
      edited();
      safe(calc)(true);
      return true;
    };
  } else if (id === "units") {
    let units = {
      Length: {
        m: 1,
        km: 1000,
        cm: 0.01,
        mm: 0.001,
        inches: 0.0254,
        feet: 0.3048,
        yards: 0.9144,
        miles: 1609.344,
        "nautical miles": 1852,
      },
      Weight: {
        kg: 1,
        g: 0.001,
        mg: 1e-6,
        tonnes: 1e3,
        lb: 0.45359237,
        oz: 0.028349523,
      },
      Temperature: { C: 1, F: 1, K: 1 },
      Area: {
        "m²": 1,
        "cm²": 0.0001,
        "km²": 1e6,
        "ft²": 0.09290304,
        acre: 4046.85642,
        hectare: 1e4,
      },
      Volume: {
        L: 1,
        mL: 0.001,
        "m³": 1000,
        "US gallon": 3.785411784,
        "US cup": 0.2365882365,
        tbsp: 0.01478676,
        tsp: 0.00492892,
      },
      Time: {
        seconds: 1,
        minutes: 60,
        hours: 3600,
        days: 86400,
        weeks: 604800,
        ms: 0.001,
      },
      Speed: { "m/s": 1, "km/h": 1 / 3.6, mph: 0.44704, knots: 0.514444 },
      Data: {
        B: 1,
        bit: 0.125,
        KB: 1000,
        MB: 1e6,
        GB: 1e9,
        TB: 1e12,
        KiB: 1024,
        MiB: 1024 ** 2,
        GiB: 1024 ** 3,
      },
      Power: { W: 1, kW: 1000, MW: 1e6, hp: 745.7 },
      Energy: { J: 1, kJ: 1e3, Wh: 3600, kWh: 36e5, kcal: 4184 },
      Pressure: { Pa: 1, bar: 1e5, psi: 6894.757, atm: 101325 },
      Force: { N: 1, kN: 1e3, lbf: 4.44822 },
      Angle: { degrees: 1, radians: 180 / Math.PI, turns: 360 },
      Frequency: { Hz: 1, kHz: 1e3, MHz: 1e6, GHz: 1e9 },
      Fuel: { "km/L": 1, "US mpg": 0.4251437, "L/100km": 1 },
      "Data rate": { Mbps: 1, "MB/s": 8, Gbps: 1000, kbps: 0.001 },
      Voltage: { V: 1, mV: 0.001, kV: 1000 },
      Current: { A: 1, mA: 0.001, kA: 1000 },
      Resistance: { Ω: 1, kΩ: 1000, MΩ: 1e6 },
      Acceleration: { "m/s²": 1, g: 9.80665, "ft/s²": 0.3048 },
      Density: { "kg/m³": 1, "g/cm³": 1000, "lb/ft³": 16.01846 },
      "Shoe size": { "US men": 0, "US women": 1.5, UK: -1 },
    };
    tabs(
      features,
      (m) => {
        let u = units[m],
          opts = Object.keys(u),
          row = box("fields");
        field("amount", "Value", 1, "number", row);
        let a = field("from", "From", opts[0], opts, row),
          b = field("to", "To", opts[1], opts, row);
        function calc() {
          let x = n("amount"),
            f = a.value,
            t = b.value,
            y = (x * u[f]) / u[t];
          if (m === "Temperature") {
            let c = f === "C" ? x : f === "F" ? (x - 32) / 1.8 : x - 273.15;
            y = t === "C" ? c : t === "F" ? c * 1.8 + 32 : c + 273.15;
          }
          if (m === "Fuel") {
            let k = f === "L/100km" ? 100 / x : x * u[f];
            y = t === "L/100km" ? 100 / k : k / u[t];
          }
          if (m === "Shoe size") y = x - u[f] + u[t];
          show(fmt(y) + " " + t);
        }
        button("⇄ Swap units", () => {
          let f = a.value;
          a.value = b.value;
          b.value = f;
          calc();
        });
        row.oninput = calc;
        calc();
        if (m === "Shoe size")
          line("Approximate adult sizes. Brand charts vary.");
      },
      i,
    );
    window.handle = (s) => {
      let r = words(s).match(/(-?[\d.]+)\s*(.+?) (?:to|into) (.+)/);
      if (!r) return false;
      let alias = (x) =>
        (
          ({
            kilometres: "km",
            kilometers: "km",
            meters: "m",
            pounds: "lb",
            kilograms: "kg",
            centimeters: "cm",
            celsius: "C",
            fahrenheit: "F",
            foot: "feet",
            mile: "miles",
            inch: "inches",
          })[x] || x
        ).toLowerCase();
      for (let [m, u] of Object.entries(units)) {
        let get = (x) =>
            Object.keys(u).find((k) => k.toLowerCase() === alias(x)),
          a = get(r[2]),
          b = get(r[3]);
        if (a && b) {
          el("modes").children[features.indexOf(m)].click();
          el("amount").value = r[1];
          el("from").value = a;
          el("to").value = b;
          el("amount").dispatchEvent(new Event("input", { bubbles: true }));
          speak(el("out").textContent);
          return true;
        }
      }
      error("Select the units below.");
      return true;
    };
  } else if (id === "random") {
    tabs(
      features,
      (m, j) => {
        let opts = "Alex\nJamie\nSam\nTaylor\nRobin\nLee";
        if ([3, 4, 5, 6].includes(j))
          field("opts", "One choice per line", opts, "area");
        if ([0, 1, 5].includes(j))
          field(
            "count",
            j === 5 ? "Teams" : "Count",
            j === 5 ? 2 : 1,
            "number",
          );
        if (j === 1) field("sides", "Sides", 6, "number");
        if (j === 2) {
          let row = box("fields");
          field("min", "Minimum", 1, "number", row);
          field("max", "Maximum", 100, "number", row);
        }
        let display = box("big"),
          wheel,
          history = [];
        if (j === 3) {
          wheel = canvas(320, 320);
          wheel.style.margin = "auto";
        }
        let btn = run(
          ["Toss", "Roll", "Generate", "Spin", "Pick", "Divide", "Shuffle"][
            j
          ] || "Generate",
          () => {
            let a = shuffle(v("opts").split("\n").filter(Boolean)),
              k = Math.min(100, Math.max(1, Math.floor(n("count")))),
              pick = (a) => a[random(a.length)];
            if (
              (j === 2 && n("min") > n("max")) ||
              (j === 1 && n("sides") < 2) ||
              ([3, 4, 5, 6].includes(j) && !a.length)
            )
              throw Error("Check the range or choices.");
            let y =
              j < 2
                ? Array.from({ length: k }, () =>
                    j
                      ? random(Math.floor(n("sides"))) + 1
                      : pick(["Heads", "Tails"]),
                  ).join(" · ")
                : j === 2
                  ? n("min") + random(n("max") - n("min") + 1)
                  : j === 5
                    ? Array.from(
                        { length: k },
                        (_, l) =>
                          "Team " +
                          (l + 1) +
                          ": " +
                          a.filter((_, i) => i % k === l).join(", "),
                      ).join("\n")
                    : j === 6
                      ? a.join(" · ")
                      : j === 7
                        ? pick(["Yes", "No"])
                        : j === 8
                          ? String.fromCharCode(65 + random(26))
                          : j === 9
                            ? new Date(
                                Date.now() + random(365) * 864e5,
                              ).toDateString()
                            : j === 10
                              ? "#" +
                                random(16777216).toString(16).padStart(6, "0")
                              : j === 11
                                ? pick([
                                    "🍓",
                                    "🍇",
                                    "🍊",
                                    "🐣",
                                    "🌞",
                                    "🍒",
                                    "🌈",
                                  ])
                                : j === 12
                                  ? pick([
                                      "What always makes you laugh?",
                                      "Where would you travel tomorrow?",
                                      "What would you invent?",
                                    ])
                                  : j === 13
                                    ? pick([
                                        "Speak in rhyme for a minute",
                                        "Draw with your eyes closed",
                                        "Name five blue objects",
                                      ])
                                    : j === 14
                                      ? pick(["Rock", "Paper", "Scissors"])
                                      : a[0];
            if (wheel) {
              let ctx = wheel.getContext("2d"),
                step = (2 * Math.PI) / a.length;
              ctx.save();
              ctx.translate(160, 160);
              a.forEach((x, z) => {
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.arc(0, 0, 158, -step / 2, step / 2);
                ctx.fillStyle = z
                  ? "hsl(" + (z * 360) / a.length + ",60%,52%)"
                  : "#6543ed";
                ctx.fill();
                ctx.fillStyle = "white";
                ctx.fillText(x, 70, 3, 75);
                ctx.rotate(step);
              });
              ctx.restore();
              wheel.animate(
                [
                  { transform: "rotate(-1080deg)" },
                  { transform: "rotate(0deg)" },
                ],
                { duration: 1000, easing: "ease-out" },
              );
            }
            display.textContent = y;
            display.style.whiteSpace = "pre-wrap";
            display.style.fontSize = String(y).length > 15 ? "22px" : "";
            if (j === 10) display.style.color = y;
            display.animate(
              [
                { transform: j ? "scale(.65)" : "rotateX(540deg)" },
                { transform: "none" },
              ],
              { duration: 490 },
            );
            history.unshift(y);
            hist.textContent = "History · " + history.slice(0, 6).join(" / ");
          },
        );
        let hist = line("");
        button("Reset", () => {
          history = [];
          hist.textContent = display.textContent = "";
        });
        window.handle = (s) => {
          let target = s.includes("roll")
            ? 1
            : s.includes("wheel")
              ? 3
              : s.includes("number")
                ? 2
                : s.includes("coin")
                  ? 0
                  : j;
          if (target !== j) {
            el("modes").children[target].click();
            return window.handle(s);
          }
          if (!/(toss|roll|flip|spin|pick a number|again)/.test(s))
            return false;
          let a = words(s).match(/\d+/g) || [];
          if (el("count") && a[0]) el("count").value = a[0];
          if (j === 2 && a.length > 1) {
            el("min").value = a[0];
            el("max").value = a[1];
          }
          btn.click();
          return true;
        };
      },
      i,
    );
  } else if (id === "statistics") {
    let a = field(
      "nums",
      "Numbers separated by spaces or commas",
      "2, 4, 5, 5, 6, 8",
      "area",
    );
    function calc() {
      let x = a.value
          .trim()
          .split(/[\s,]+/)
          .map(Number)
          .sort((a, b) => a - b),
        l = x.length,
        avg = x.reduce((a, b) => a + b, 0) / l,
        varn = x.reduce((s, n) => s + (n - avg) ** 2, 0) / l,
        map = {};
      x.forEach((y) => (map[y] = (map[y] || 0) + 1));
      let q = (f) => {
        let h = f * (l - 1),
          j = Math.floor(h);
        return x[j] + (h - j) * (x[Math.ceil(h)] - x[j]);
      };
      show(
        Object.entries({
          Count: l,
          Mean: avg,
          Median: q(0.5),
          Mode: Object.keys(map)
            .filter((y) => map[y] === Math.max(...Object.values(map)))
            .join(", "),
          "Population variance": varn,
          "Standard deviation": Math.sqrt(varn),
          Q1: q(0.25),
          Q3: q(0.75),
        })
          .map(([k, v]) => k + "  " + fmt(v))
          .join("\n"),
      );
    }
    a.oninput = calc;
    calc();
    let row = box("fields");
    field("N", "Total (n)", 10, "number", row);
    field("R", "Select (r)", 3, "number", row);
    run("Probability & combinations", () => {
      let a = n("N"),
        b = n("R");
      if (!(a >= b && b >= 0 && a <= 170)) throw Error("Use 0 ≤ r ≤ n ≤ 170");
      let c = 1,
        d = 1;
      for (let i = 0; i < b; i++) {
        c *= a - i;
        d *= i + 1;
      }
      show(
        "Permutations " +
          c +
          " · Combinations " +
          c / d +
          " · P(r favorable out of n) " +
          fmt(b / a),
      );
    });
  } else if (id === "graph") {
    tabs(
      features,
      (m, j) => {
        let a = field(
          "formula",
          j === 1
            ? "Coefficients a,b,c"
            : j === 2
              ? "Coefficients a,b"
              : j === 4
                ? "Integrate from 0 to 1"
                : "Expression",
          [
            "sin(x)",
            "1,-3,2",
            "2,4",
            "x^3",
            "x^2",
            "[[1,2],[3,4]]",
            "[[1,2],[3,4]]",
            "[[1,2],[3,4]]",
          ][j],
        );
        let c = j === 0 ? canvas(600, 400) : null;
        let b = run("Solve", async () => {
          if (j === 1 || j === 2) {
            let [x, y, z] = a.value.split(",").map(Number),
              d = y * y - 4 * x * z;
            if (!x) throw Error("Leading coefficient cannot be zero.");
            show(
              j === 2
                ? fmt(-y / x)
                : d < 0
                  ? "No real roots"
                  : [1, -1]
                      .map((r) => fmt((-y + r * Math.sqrt(d)) / (2 * x)))
                      .join(", "),
            );
            return;
          }
          let r = await evaluate(
            j > 4
              ? ["inv", "det", "transpose"][j - 5] + "(" + a.value + ")"
              : a.value,
            m,
          );
          if (j) return show(r.value || r);
          let ctx = c.getContext("2d");
          ctx.fillStyle = "#f6f5ff";
          ctx.fillRect(0, 0, 600, 400);
          ctx.strokeStyle = "#b3b0c7";
          ctx.beginPath();
          ctx.moveTo(0, 200);
          ctx.lineTo(600, 200);
          ctx.moveTo(300, 0);
          ctx.lineTo(300, 400);
          ctx.stroke();
          ctx.strokeStyle = "#663fee";
          ctx.lineWidth = 3;
          ctx.beginPath();
          r.forEach((y, x) => {
            if (isFinite(y)) ctx.lineTo(x, 200 - 25 * y);
          });
          ctx.stroke();
          show("x: −10 to 10 · y: −8 to 8");
        });
        b.click();
      },
      i,
    );
  } else {
    let { default: num } = await import("number-to-words");
    tabs(
      features,
      (m, j) => {
        let a = field("val", "Integer", j === 0 ? "1010" : "123");
        if (j === 7) field("rate", "Exchange rate", 1, "number");
        let b = run("Convert", () => {
          let x = parseInt(a.value, [2, 10, 16, 8][j] || 10),
            r = x,
            roman = "";
          if (!Number.isSafeInteger(x)) throw Error("Enter a valid integer.");
          if (x > 0 && x < 4000)
            for (let [k, s] of [
              [1000, "M"],
              [900, "CM"],
              [500, "D"],
              [400, "CD"],
              [100, "C"],
              [90, "XC"],
              [50, "L"],
              [40, "XL"],
              [10, "X"],
              [9, "IX"],
              [5, "V"],
              [4, "IV"],
              [1, "I"],
            ])
              while (r >= k) {
                r -= k;
                roman += s;
              }
          show(
            [
              "Binary " + x.toString(2),
              "Decimal " + x,
              "Hex " + x.toString(16),
              "Octal " + x.toString(8),
              "Roman " + (roman || "1–3999 only"),
              "Indian " + x.toLocaleString("en-IN"),
              "International " + x.toLocaleString("en-US"),
              num.toWords(x),
              j === 7 ? "Converted " + fmt(x * n("rate")) : "",
            ].join("\n"),
          );
        });
        b.click();
      },
      i,
    );
  }
}
