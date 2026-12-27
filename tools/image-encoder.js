// Run CPU-intensive codecs away from the interface.
self.onmessage = async ({ data: { pixels, format, quality, lossless } }) => {
  try {
    let bytes;
    if (format === "webp") {
      const { default: encode } = await import("@jsquash/webp/encode.js");
      bytes = await encode(pixels, {
        quality: 75,
        lossless: 1,
        exact: 1,
        method: 4,
        low_memory: 1,
      });
    } else if (format === "png") {
      const { default: png } = await import("upng-js");
      bytes = png.encode(
        [pixels.data.buffer],
        pixels.width,
        pixels.height,
        Math.max(4, Math.round(quality * 256)),
      );
    } else {
      const { default: encode } = await import("@jsquash/avif/encode.js");
      bytes = await encode(pixels, { quality: Math.round(quality * 100) });
    }
    self.postMessage({ bytes }, [bytes]);
  } catch (err) {
    self.postMessage({ error: err.message });
  }
};
