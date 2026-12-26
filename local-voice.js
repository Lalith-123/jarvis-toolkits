// The model is cached by Vosk's worker in IndexedDB. Never transmit microphone samples.
const root = new URL(document.body.dataset.id ? "../" : "./", location.href);
let modelPromise;
function loadModel() {
  if (!modelPromise)
    modelPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const guard = setTimeout(
        () => reject(Error("Speech model download timed out.")),
        150000,
      );
      script.onload = () =>
        window.Vosk.createModel(
          new URL("jarvis-en-015.tar.gz", root).href,
          -1,
        ).then((m) => {
          clearTimeout(guard);
          resolve(m);
        }, reject);
      script.onerror = () => reject(Error("Speech engine download failed."));
      script.src = new URL("vosk-008.js", root).href;
      document.head.append(script);
    }).catch((e) => {
      modelPromise = null;
      throw e;
    });
  return modelPromise;
}
export class LocalSpeech {
  local = true;
  closed = false;
  muted = false;
  async start() {
    try {
      this.progress?.("Allow microphone access…");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      if (this.closed) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      const ctx = (this.ctx = new AudioContext({ sampleRate: 16000 }));
      this.progress?.("Loading on-device speech…");
      ctx.resume().catch(() => {});
      const model = await loadModel();
      if (this.closed) return;
      if (ctx.state !== "running") {
        this.progress?.("Tap to resume audio");
        this.onblocked?.();
        await ctx.resume();
      }
      if (this.closed) return;
      this.model = model;
      this.newDecoder();
      this.source = ctx.createMediaStreamSource(stream);
      const processor = (this.processor = ctx.createScriptProcessor(
        4096,
        1,
        1,
      ));
      processor.onaudioprocess = (e) => {
        if (this.closed || this.muted) return;
        this.pulse?.();
        const pcm = e.inputBuffer.getChannelData(0);
        let max = 0;
        for (let i = 0; i < pcm.length; i += 16)
          max = Math.max(max, Math.abs(pcm[i]));
        if (max > 0.02) this.level?.();
        this.decoder.acceptWaveformFloat(new Float32Array(pcm), ctx.sampleRate);
      };
      this.source.connect(processor);
      processor.connect(ctx.destination);
      stream.getAudioTracks()[0].onended = () => this.onend?.();
      this.onstart?.();
    } catch (e) {
      if (!this.closed)
        this.onerror?.({
          error:
            e.name === "NotAllowedError"
              ? "not-allowed"
              : e.name === "NotFoundError"
                ? "audio-capture"
                : "model-failed",
          message: e.message,
        });
    }
  }
  newDecoder() {
    this.decoder?.remove();
    const decoder = (this.decoder = new this.model.KaldiRecognizer(16000));
    const emit = (text, isFinal) => {
      if (!text || this.closed || this.muted || decoder !== this.decoder)
        return;
      const result = [{ transcript: text }];
      result.isFinal = isFinal;
      this.onresult?.({ results: [result], resultIndex: 0 });
    };
    decoder.on("partialresult", (e) => emit(e.result.partial, false));
    decoder.on("result", (e) => emit(e.result.text, true));
  }
  mute(value) {
    if (this.closed || this.muted === value) return;
    this.muted = value;
    if (!value && this.model) this.newDecoder();
  }
  abort() {
    this.closed = true;
    if (this.processor) {
      this.processor.onaudioprocess = null;
      this.processor.disconnect();
    }
    this.source?.disconnect();
    this.stream?.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
    this.decoder?.remove();
    this.ctx?.close().catch(() => {});
  }
}
