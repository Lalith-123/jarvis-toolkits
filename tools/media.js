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
  tabs,
} from "../ui";
export default function ({ id, features }, i) {
  if (id === "music") {
    let ac,
      interval,
      taps = [];
    function stop() {
      clearInterval(interval);
      ac?.close();
      ac = null;
    }
    tabs(
      features,
      (m, j) => {
        stop();
        field(
          "freq",
          j === 1 ? "BPM" : "Frequency Hz",
          j === 1 ? 100 : 440,
          "number",
        );
        function tone(hz, d) {
          ac ??= new AudioContext();
          let o = ac.createOscillator(),
            g = ac.createGain();
          o.frequency.value = hz;
          g.gain.value = 0.05;
          o.connect(g);
          g.connect(ac.destination);
          o.start();
          if (d) o.stop(ac.currentTime + d);
        }
        if (j === 2)
          return run("Tap", () => {
            taps.push(performance.now());
            taps = taps.slice(-8);
            if (taps.length > 1)
              show(
                Math.round(
                  (60000 * (taps.length - 1)) / (taps.at(-1) - taps[0]),
                ) + " BPM",
              );
          });
        if (j === 5) {
          let k = box();
          ["C", "D", "E", "F", "G", "A", "B", "C5"].forEach((s, z) =>
            button(
              s,
              () =>
                tone(261.63 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12][z] / 12), 0.5),
              k,
            ),
          );
          return;
        }
        run("Play", () => {
          stop();
          if (!j) tone(n("freq"));
          else if (j === 1)
            interval = setInterval(
              () => tone(800, 0.05),
              60000 / Math.min(400, Math.max(20, n("freq"))),
            );
          else {
            ac = new AudioContext();
            let b = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate),
              a = b.getChannelData(0),
              last = 0;
            for (let k = 0; k < a.length; k++) {
              let x = Math.random() * 2 - 1;
              last = (last + 0.02 * x) / 1.02;
              a[k] = j === 3 ? x * 0.05 : last * 0.3;
            }
            let s = ac.createBufferSource();
            s.buffer = b;
            s.loop = true;
            s.connect(ac.destination);
            s.start();
          }
        });
        button("Stop", stop);
      },
      i,
    );
    return;
  }
  let mode = field("mode", "Mode", features[i], features);
  if (id === "record") {
    let r,
      streams = [],
      parts = [],
      preview = node("video", {
        controls: true,
        muted: true,
        playsInline: true,
      });
    function stop() {
      if (r && r.state !== "inactive") r.stop();
      streams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
      streams = [];
    }
    window.addEventListener("pagehide", stop);
    run("Start recording", async () => {
      if (streams.length) return;
      let j = mode.selectedIndex;
      try {
        let stream =
          j < 2
            ? await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: j === 1,
              })
            : await navigator.mediaDevices.getDisplayMedia({
                video: true,
                audio: j === 2,
              });
        streams.push(stream);
        if (j === 3) {
          let mic = await navigator.mediaDevices.getUserMedia({ audio: true });
          streams.push(mic);
          stream.addTrack(mic.getAudioTracks()[0]);
        }
        preview.srcObject = stream;
        preview.muted = true;
        preview.play();
        parts = [];
        r = new MediaRecorder(stream);
        r.ondataavailable = (e) => parts.push(e.data);
        r.onstop = () => {
          let b = new Blob(parts, { type: r.mimeType });
          preview.srcObject = null;
          preview.muted = false;
          preview.src = save(
            b,
            "recording." + (r.mimeType.includes("mp4") ? "mp4" : "webm"),
            downloads(),
          ).href;
          show("Recording ready");
        };
        stream.getTracks()[0].onended = stop;
        r.start(1000);
        show("Recording…");
      } catch (e) {
        stop();
        throw e;
      }
    });
    button("Pause / resume", () => {
      if (r.state === "paused") {
        r.resume();
        show("Recording…");
      } else {
        r.pause();
        show("Paused");
      }
    });
    button("Stop recording", stop);
    return;
  }
  let audio = id === "audio",
    file = files(audio ? "audio/*,video/*" : "video/*"),
    player = node(audio ? "audio" : "video", {
      controls: true,
      playsInline: true,
    });
  file.onchange = safe(() => {
    if (player.src) URL.revokeObjectURL(player.src);
    player.src = url(selected(80)[0]);
  });
  let grid = box("fields");
  field(
    "format",
    "Format",
    "",
    audio ? ["mp3", "wav", "ogg", "flac", "aac"] : ["mp4", "webm"],
    grid,
  );
  for (let [k, l, d] of [
    ["begin", "Start seconds", 0],
    ["duration", "Duration seconds (0 = full)", 0],
    ["speed", "Speed / pitch factor", 1.25],
    ["gain", "Volume %", 120],
    ["bitrate", "Bitrate kbps", audio ? 128 : 900],
    ["width", "Width px", 720],
    ["height", "Crop height px", 480],
  ])
    field(k, l, d, "number", grid);
  field("channels", "Channels", "1", ["1", "2"], grid);
  line(
    "80 MB combined limit. The first edit loads a local media engine (~35 MB). Keep this tab open. Merge requires matching formats. Speed changes to video remove audio. Files never leave this browser.",
  );
  let engine;
  run("Process " + id, async () => {
    let fs = selected(80),
      m = mode.value,
      d = downloads(),
      f = fs[0];
    if (m === "Waveform") {
      let ctx = new AudioContext(),
        buffer = await ctx.decodeAudioData(await f.arrayBuffer()),
        a = buffer.getChannelData(0),
        c = canvas(800, 200),
        g = c.getContext("2d");
      g.fillStyle = "#865fee";
      for (let i = 0; i < 800; i++) {
        let k = Math.floor(a.length / 800),
          h = 0;
        for (let x = i * k; x < (i + 1) * k; x += 4)
          h = Math.max(h, Math.abs(a[x]));
        g.fillRect(i, 100 - h * 100, 1, h * 200);
      }
      await ctx.close();
      save(await blob(c), "waveform.png", d);
      return;
    }
    show("Preparing local processor…");
    let { FFmpeg } = await import("@ffmpeg/ffmpeg"),
      ff = (engine = new FFmpeg());
    try {
      let base = new URL("../ffmpeg-core.", location.href).href;
      await ff.load({ coreURL: base + "js", wasmURL: base + "wasm" });
      ff.on("progress", ({ progress }) =>
        show(
          "Processing " +
            Math.max(0, Math.min(100, Math.round(progress * 100))) +
            "%",
        ),
      );
      let names = [];
      for (let [k, f] of (m === "Merge" ? fs : [fs[0]]).entries()) {
        let name =
          "input" + k + "." + f.name.split(".").pop().replace(/\W/g, "");
        names.push(name);
        await ff.writeFile(name, new Uint8Array(await f.arrayBuffer()));
      }
      let args = ["-i", names[0]],
        ext = v("format");
      if (m === "Merge") {
        await ff.writeFile(
          "list.txt",
          new TextEncoder().encode(
            names.map((x) => "file '" + x + "'").join("\n"),
          ),
        );
        args = ["-f", "concat", "-safe", "0", "-i", "list.txt"];
      }
      if (m === "Loop") args.unshift("-stream_loop", "1");
      if (n("begin")) args.push("-ss", v("begin"));
      if (n("duration") > 0) args.push("-t", v("duration"));
      let speed = Math.min(2, Math.max(0.5, n("speed")));
      if (audio) {
        args.push("-vn");
        let filter = {
          Volume: "volume=" + n("gain") / 100,
          Speed: "atempo=" + speed,
          Reverse: "areverse",
          Normalize: "loudnorm",
          Fade: "afade=t=in:d=2",
          Pitch:
            "aresample=44100,asetrate=" +
            Math.round(44100 * speed) +
            ",aresample=44100,atempo=" +
            1 / speed,
          "Remove silence":
            "silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=1:stop_threshold=-45dB",
        }[m];
        if (filter) args.push("-af", filter);
        if (m === "Channels") args.push("-ac", v("channels"));
        if (!["wav", "flac"].includes(ext))
          args.push("-b:a", v("bitrate") + "k");
      } else if (m === "Extract audio") {
        args.push("-vn");
        ext = "mp3";
      } else if (m === "Thumbnail") {
        args.push("-frames:v", "1");
        ext = "jpg";
      } else {
        let filter = {
          Resize: "scale=" + v("width") + ":-2",
          Crop: "crop=" + v("width") + ":" + v("height"),
          Rotate: "transpose=1",
          Flip: "hflip",
          Speed: "setpts=PTS/" + speed,
          Reverse: "reverse",
          GIF: "fps=12,scale=480:-2",
        }[m];
        if (filter) args.push("-vf", filter);
        if (["Mute", "Reverse", "Speed", "GIF"].includes(m)) args.push("-an");
        if (m === "GIF") ext = "gif";
        else
          args.push(
            "-b:v",
            v("bitrate") + "k",
            ...(ext === "mp4"
              ? ["-preset", "ultrafast"]
              : ["-deadline", "realtime"]),
          );
      }
      let out = "result." + ext;
      if ((await ff.exec([...args, out])) !== 0)
        throw Error(
          "Unsupported combination. Try another format, size or trim range.",
        );
      let data = await ff.readFile(out);
      save(data, out, d);
      show("Ready · " + (data.length / 1048576).toFixed(2) + " MB");
    } finally {
      ff.terminate();
      engine = null;
    }
  });
  button("Cancel", () => {
    engine?.terminate();
    show("Stopped");
  });
}
