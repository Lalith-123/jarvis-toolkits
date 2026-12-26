import {
  p,
  el,
  v,
  n,
  box,
  node,
  line,
  button,
  field,
  run,
  show,
  tabs,
  read,
  write,
  random,
  save,
  downloads,
  canvas,
  safe,
} from "../ui";
const pad = (x) => String(x).padStart(2, "0"),
  time = (s) =>
    [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(pad).join(":");
function chime() {
  let ctx = new AudioContext(),
    o = ctx.createOscillator(),
    g = ctx.createGain();
  o.connect(g);
  g.connect(ctx.destination);
  g.gain.value = 0.1;
  o.frequency.value = 660;
  o.start();
  o.stop(ctx.currentTime + 0.65);
  o.onended = () => ctx.close();
}
export default function ({ id, features }, i) {
  let cleanup = () => {},
    draft = "";
  tabs(
    features,
    (m, j) => {
      cleanup();
      cleanup = () => {};
      window.handle = null;
      if (id === "clock") {
        let display = box("big"),
          started = 0,
          elapsed = 0,
          total = 0,
          lap = 0,
          phase = 0,
          done = false;
        if (j === 4) {
          let z = field(
            "zone",
            "Time zone",
            Intl.DateTimeFormat().resolvedOptions().timeZone,
            Intl.supportedValuesOf("timeZone"),
          );
          function clock() {
            display.textContent = new Date().toLocaleTimeString("en-GB", {
              timeZone: z.value,
            });
          }
          clock();
          let tm = setInterval(clock, 500);
          cleanup = () => clearInterval(tm);
          return;
        }
        if (j === 5) field("alarm", "Local alarm", "08:00", "time");
        else if (j !== 1) {
          let grid = box("fields");
          field(
            "min",
            "Minutes",
            j === 2 ? 25 : j === 3 ? 0 : 5,
            "number",
            grid,
          );
          field("sec", "Seconds", j === 3 ? 40 : 0, "number", grid);
          if (j >= 2) {
            field("rest", "Break seconds", j === 2 ? 300 : 20, "number", grid);
            field("rounds", "Rounds", 4, "number", grid);
          }
        }
        let row = box(),
          status = line(
            "Keep this tab open. Sleeping devices may delay alarms.",
          ),
          laps = line("");
        function reset() {
          phase = started = elapsed = lap = 0;
          done = false;
          total = (n("min") * 60 + n("sec")) * 1000;
          if (j === 5) {
            let date = new Date(),
              [h, m] = v("alarm").split(":");
            date.setHours(+h, +m, 0, 0);
            total = date - Date.now();
            if (total < 0) total += 864e5;
          }
          display.textContent = time(Math.floor(total / 1000));
          laps.textContent = "";
        }
        function tick() {
          if (!started) return;
          let ms = elapsed + Date.now() - started;
          display.textContent =
            j === 1
              ? time(Math.floor(ms / 1000)) +
                "." +
                pad(Math.floor(ms / 10) % 100)
              : time(Math.max(0, Math.ceil((total - ms) / 1000)));
          if (j !== 1 && ms >= total) {
            chime();
            if (
              (j === 2 || j === 3) &&
              ++phase < Math.min(200, n("rounds") * 2 - 1)
            ) {
              started = Date.now();
              elapsed = 0;
              total = 1000 * (phase % 2 ? n("rest") : n("min") * 60 + n("sec"));
              status.textContent = phase % 2 ? "Break" : "Work";
            } else {
              done = true;
              started = 0;
              status.textContent = "Time’s up!";
            }
          }
        }
        function start() {
          if (started) return;
          if (done || !elapsed) reset();
          started = Date.now();
          status.textContent = "Running";
          tick();
        }
        function pause() {
          if (started) {
            elapsed += Date.now() - started;
            started = 0;
            status.textContent = "Paused";
          }
        }
        run("Start", start, row);
        button("Pause", pause, row);
        button(
          "Reset",
          () => {
            reset();
            status.textContent = "Ready";
          },
          row,
        );
        if (j === 1)
          button(
            "Lap",
            () =>
              (laps.textContent += ++lap + " · " + display.textContent + "   "),
            row,
          );
        p.oninput = reset;
        reset();
        let tm = setInterval(tick, j === 1 ? 40 : 200);
        cleanup = () => {
          clearInterval(tm);
          p.oninput = null;
        };
        window.handle = (s) => {
          s = s
            .trim()
            .replace(/^please /, "")
            .replace(/\bstop watch\b/g, "stopwatch")
            .replace(/\b(?:paws|pose)\b/g, "pause")
            .replace(/\bre set\b/g, "reset")
            .replace(/^started /, "start ");
          const action = s.match(
            /^(?:(?:click|press|hit) )?(?:the )?(?:(?:timer|stopwatch|countdown|clock|pomodoro) )?(pause|hold|stop|freeze|resume|continue|unpause|restart|reset|start|begin|set|cancel|lap)\b(.*)$/,
          );
          if (!action) return false;
          let [, verb, target] = action;
          if (
            target &&
            !/^(?: (?:the|a|an|my|this|current|your|running|active|stopwatch|timer|clock|countdown|it|pomodoro|now|please|button|time|again|on|for|to|from|back|of|and|at|zero|over|minute|second|hour|minutes|seconds|hours|mins?|secs?|[0-9]+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|hundred))*$/.test(
              target,
            )
          )
            return false;
          if (
            verb === "set" &&
            !/\b(?:timer|countdown|minutes?|seconds?|hours?)\b/.test(s)
          )
            return false;
          if (
            (s.includes("stopwatch") && j !== 1) ||
            (s.includes("timer") && j === 1)
          ) {
            el("modes").children[j === 1 ? 0 : 1].click();
            return window.handle(s);
          }
          if (["pause", "hold", "stop", "freeze"].includes(verb)) {
            pause();
            return true;
          }
          if (["reset", "cancel"].includes(verb)) {
            reset();
            status.textContent = "Ready";
            return true;
          }
          if (verb === "lap") {
            if (j === 1) row.lastElementChild.click();
            return true;
          }
          if (verb === "restart") reset();
          const names =
            "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
              " ",
            );
          let sum = 0,
            quantity = 0,
            hasTime = false;
          for (let w of target.trim().split(/\s+/)) {
            if (/^\d+$/.test(w)) quantity = Number(w);
            else if (names.includes(w)) quantity += names.indexOf(w);
            else if (
              ["twenty", "thirty", "forty", "fifty", "sixty"].includes(w)
            )
              quantity +=
                20 +
                10 * ["twenty", "thirty", "forty", "fifty", "sixty"].indexOf(w);
            else if (w === "hundred") quantity *= 100;
            else if (/^(sec|second|min|minute|hour)s?$/.test(w)) {
              sum +=
                (quantity || 1) *
                (w.startsWith("hour") ? 3600 : w.startsWith("min") ? 60 : 1);
              quantity = 0;
              hasTime = true;
            }
          }
          if (hasTime && el("min")) {
            if (/^set (minutes|seconds) to/.test(s)) return false;
            el("min").value = Math.floor(sum / 60);
            el("sec").value = sum % 60;
            reset();
          }
          start();
          return true;
        };
      } else if (id === "dates") {
        let now = new Date(),
          today = new Date(Date.now() - now.getTimezoneOffset() * 60000)
            .toISOString()
            .slice(0, 10),
          row = box("fields");
        if (j === 8) {
          field("a", "Start", "08:30", "time", row);
          field("b", "End", "17:00", "time", row);
        } else {
          field(
            "a",
            j === 0 ? "Date of birth" : "Date",
            j === 0 ? "2000-01-01" : today,
            "date",
            row,
          );
          if (j < 3) field("b", "Until", today, "date", row);
          if (j === 3) field("days", "Days", 7, "number", row);
          if (j === 9) {
            field("hour", "Local time", "12:00", "time", row);
            field(
              "zone",
              "To",
              "Asia/Kolkata",
              Intl.supportedValuesOf("timeZone"),
              row,
            );
          }
        }
        function calc() {
          if (j === 8) {
            let mins = (s) => +s.slice(0, 2) * 60 + +s.slice(-2);
            return show(
              ((mins(v("b")) - mins(v("a")) + 1440) % 1440) + " minutes",
            );
          }
          let a = new Date(v("a")),
            b = new Date(v("b") || today),
            y = a.getUTCFullYear(),
            month = a.getUTCMonth(),
            day = a.getUTCDate(),
            d = (b - a) / 864e5;
          if (j === 0) {
            if (d < 0) return show("Choose an earlier birth date.");
            let age =
              b.getUTCFullYear() -
              y -
              (b.getUTCMonth() < month ||
                (b.getUTCMonth() === month && b.getUTCDate() < day));
            show(age + " completed years · " + d + " days");
          }
          if (j === 1) show(d + " days · " + (d / 7).toFixed(2) + " weeks");
          if (j === 2) {
            let k = Math.floor(Math.abs(d) / 7) * 5,
              start = Math.min(+a, +b);
            for (let i = 0; i < Math.abs(d) % 7; i++) {
              let day = new Date(start + i * 864e5).getUTCDay();
              if (day && day < 6) k++;
            }
            show(k + " weekdays, excluding the end date. Holidays included.");
          }
          if (j === 3)
            show(new Date(+a + n("days") * 864e5).toISOString().slice(0, 10));
          if (j === 4)
            show(
              y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)
                ? "Leap year"
                : "Common year",
            );
          if (j === 5) {
            a.setUTCDate(day + 4 - (a.getUTCDay() || 7));
            show(
              "ISO week " +
                Math.ceil(
                  ((a - Date.UTC(a.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7,
                ),
            );
          }
          if (j === 6) show(-d + " days from today");
          if (j === 7) {
            let days = new Date(Date.UTC(y, month + 1, 0)).getUTCDate(),
              offset = new Date(Date.UTC(y, month, 1)).getUTCDay();
            show(
              "Su Mo Tu We Th Fr Sa\n" +
                (
                  "   ".repeat(offset) +
                  Array.from({ length: days }, (_, i) => pad(i + 1) + " ").join(
                    "",
                  )
                ).replace(/(.{21})/g, "$1\n"),
            );
            el("out").style.fontFamily = "monospace";
          }
          if (j === 9)
            show(
              new Date(v("a") + "T" + v("hour")).toLocaleString("en-GB", {
                timeZone: v("zone"),
              }),
            );
        }
        row.oninput = safe(calc);
        calc();
      } else if (id === "notes") {
        let key = "plan-" + j,
          a = field("entry", m, read(key) || "", "area");
        line(
          "Saved in this browser on this device. Clear local data removes every planner entry.",
        );
        let list = box(),
          status = line(""),
          start = 0;
        function sync() {
          write(key, a.value);
          list.replaceChildren();
          status.textContent = "Saved locally";
          if ([1, 2, 3, 8].includes(j))
            a.value.split("\n").forEach((s, k) => {
              if (s)
                button(
                  s.startsWith("✓ ") ? s : "○ " + s,
                  () => {
                    let x = a.value.split("\n");
                    x[k] = s.startsWith("✓ ") ? s.slice(2) : "✓ " + s;
                    a.value = x.join("\n");
                    sync();
                  },
                  list,
                );
            });
          if (j === 9)
            status.textContent =
              "Balance " +
              a.value
                .split("\n")
                .reduce((s, x) => s + (parseFloat(x) || 0), 0)
                .toFixed(2);
        }
        if (j === 9)
          a.placeholder = "One signed amount per line, e.g. -20 groceries";
        if (j === 7)
          button("Start / end session", () => {
            if (start) {
              a.value +=
                "\n" +
                new Date().toLocaleString() +
                " · " +
                Math.round((Date.now() - start) / 1000) +
                " seconds";
              start = 0;
              sync();
            } else {
              start = Date.now();
              status.textContent = "Tracking…";
            }
          });
        a.oninput = safe(sync);
        sync();
        run("Export notes", () =>
          save(a.value, m + ".txt", downloads()).click(),
        );
      } else if (id === "print") {
        let title = field("title", "Heading", m),
          a = field("body", "Body (one item per line)", draft, "area");
        if (j < 4) {
          a.placeholder = "Client and document details";
          field(
            "items",
            "Items (name, quantity, unit price)",
            "Service, 1, 100",
            "area",
          );
        }
        let sheet = box("sheet");
        function update() {
          draft = a.value;
          sheet.replaceChildren();
          node("h2", { textContent: title.value }, sheet);
          line(
            "\n" +
              (j === 6
                ? a.value
                    .split("\n")
                    .map((x) => "□ " + x)
                    .join("\n")
                : a.value),
            sheet,
          );
          if (j < 4) {
            let sum = 0;
            for (let s of v("items").split("\n")) {
              let [name, q, c] = s.split(",");
              sum += +q * +c;
              line(
                name + "     " + q + " × " + c + " = " + (+q * +c).toFixed(2),
                sheet,
              );
            }
            node("strong", { textContent: "Total " + sum.toFixed(2) }, sheet);
          }
          if ([7, 8, 9].includes(j)) {
            sheet.style.backgroundImage =
              j === 9
                ? "radial-gradient(#999 1px,transparent 1px)"
                : "linear-gradient(#bbb 1px, transparent 1px)" +
                  (j === 7
                    ? ",linear-gradient(90deg,#bbb 1px,transparent 1px)"
                    : "");
            sheet.style.backgroundSize = "20px 20px";
            sheet.style.printColorAdjust = "exact";
          }
        }
        p.oninput = update;
        cleanup = () => (p.oninput = null);
        update();
        run("Print or save PDF", () => window.print());
      } else if (id === "device") {
        if (j === 0)
          show(
            [
              navigator.userAgent,
              screen.width + " × " + screen.height + " screen",
              innerWidth + " × " + innerHeight + " viewport",
              devicePixelRatio + " pixel ratio",
              navigator.language,
              navigator.hardwareConcurrency + " logical cores",
            ].join("\n"),
          );
        if (j === 1) {
          let c = box("big");
          c.style.height = "320px";
          let k = 0;
          c.onclick = () =>
            (c.style.background = ["red", "green", "blue", "white", "black"][
              k++ % 5
            ]);
          c.click();
          line("Tap the display to cycle colors.");
          run("Full screen", () => c.requestFullscreen());
        }
        if (j >= 2 && j <= 4) {
          let d = box("big");
          d.textContent = "Tap here or press a key";
          d.style.touchAction = "none";
          window.onkeydown = (e) => show(e.code + " · " + e.key);
          d.onpointerdown = (e) =>
            show(
              e.pointerType +
                " · button " +
                e.button +
                " · " +
                e.clientX +
                ", " +
                e.clientY,
            );
          cleanup = () => (window.onkeydown = null);
        }
        if (j === 5) {
          let tm = setInterval(
            () =>
              show(
                Array.from(navigator.getGamepads())
                  .filter(Boolean)
                  .map(
                    (g) =>
                      g.id + " · " + g.buttons.map((b) => +b.pressed).join(""),
                  )
                  .join("\n") || "Connect a gamepad and press a button.",
              ),
            250,
          );
          cleanup = () => clearInterval(tm);
        }
        if (j === 6) run("Play test tone", chime);
        if (j > 6) {
          let a = node(j === 7 ? "video" : "audio", {
            controls: true,
            autoplay: true,
            muted: j === 7,
          });
          line(
            j === 8
              ? "Use headphones to prevent feedback."
              : "Allow camera access for a local preview.",
          );
          cleanup = () => a.srcObject?.getTracks().forEach((t) => t.stop());
          run("Test", async () => {
            cleanup();
            a.srcObject = await navigator.mediaDevices.getUserMedia({
              video: j === 7,
              audio: j === 8,
            });
          });
          button("Stop", cleanup);
        }
      } else {
        let d = box("big"),
          k = 0,
          start = 0,
          tm,
          answer,
          active = false;
        cleanup = () => clearTimeout(tm);
        if (j === 0) {
          d.textContent = "Test your reaction";
          let b = run("Begin", () => {
            if (!active) {
              active = true;
              start = 0;
              b.textContent = "Wait for green";
              tm = setTimeout(
                () => {
                  start = performance.now();
                  b.style.background = "#09995a";
                  b.textContent = "Tap now!";
                },
                900 + random(2500),
              );
            } else {
              clearTimeout(tm);
              d.textContent = start
                ? Math.round(performance.now() - start) + " ms"
                : "Too early";
              active = false;
              b.style.background = "";
              b.textContent = "Try again";
            }
          });
        }
        if (j === 1) {
          d.textContent = 0;
          run("Click for 5 seconds", () => {
            if (!active) {
              active = true;
              k = 0;
              tm = setTimeout(() => {
                active = false;
                d.textContent = k / 5 + " clicks / s";
              }, 5000);
            }
            d.textContent = ++k;
          });
        }
        if ([2, 3, 4, 6].includes(j)) {
          let a = field("answer", "Your answer");
          function next() {
            a.value = "";
            start = Date.now();
            let x = 1 + random(15),
              y = 1 + random(15);
            if (j === 2) {
              answer = String(random(10 ** Math.min(k + 3, 10)));
              d.textContent = answer;
              tm = setTimeout(() => (d.textContent = "?"), 2000);
            }
            if (j === 3) {
              d.style.fontSize = "24px";
              answer = d.textContent = "Small steps make a big difference.";
            }
            if (j === 4) {
              answer = String(x * y);
              d.textContent = x + " × " + y;
            }
            if (j === 6) {
              answer = String(1 + random(100));
              d.textContent = "1 to 100";
            }
          }
          let b = run("Check", () => {
            if (a.value === answer) {
              clearTimeout(tm);
              show(
                j === 3
                  ? Math.round(
                      ((answer.length / 5) * 60000) / (Date.now() - start),
                    ) + " WPM"
                  : "Correct! " + ++k,
              );
              next();
            } else
              show(
                j === 6
                  ? +a.value < +answer
                    ? "Higher"
                    : "Lower"
                  : "Try again",
              );
          });
          a.onkeydown = (e) => {
            if (e.key === "Enter") b.click();
          };
          next();
        }
        if (j === 5) {
          let g = box("keys");
          g.style.gridTemplateColumns = "repeat(3,1fr)";
          let cells = Array.from({ length: 9 }, () =>
            button(
              "·",
              (e) => {
                let b = e.currentTarget;
                if (b.textContent !== "·" || active) return;
                b.textContent = k++ % 2 ? "O" : "X";
                for (let r of [
                  "012",
                  "345",
                  "678",
                  "036",
                  "147",
                  "258",
                  "048",
                  "246",
                ])
                  if (
                    [...r].every((x) => cells[x].textContent === b.textContent)
                  ) {
                    active = true;
                    d.textContent = b.textContent + " wins";
                  }
                if (k === 9 && !active) d.textContent = "Draw";
              },
              g,
            ),
          );
          button("Restart", () => el("modes").children[j].click());
        }
        if (j === 7) {
          let a = 0,
            b = 0;
          function update() {
            d.textContent = a + " : " + b;
          }
          update();
          let r = box();
          button(
            "Team A +1",
            () => {
              a++;
              update();
            },
            r,
          );
          button(
            "Team B +1",
            () => {
              b++;
              update();
            },
            r,
          );
          button(
            "Reset",
            () => {
              a = b = 0;
              update();
            },
            r,
          );
        }
        if (j === 8) {
          field(
            "cards",
            "Question | answer per line",
            "2 + 3 | 5\nCapital of France | Paris",
            "area",
          );
          let flip = false;
          run("Flip / next", () => {
            let a = v("cards").split("\n");
            d.textContent = a[k % a.length].split("|")[+flip] || "—";
            if (flip) k++;
            flip = !flip;
          });
        }
      }
    },
    i,
  );
}
