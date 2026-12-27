import { MagickReadSettings } from "@imagemagick/magick-wasm";
import { initializeImageMagick, ImageMagick } from "@imagemagick/magick-wasm";
import wasm from "@imagemagick/magick-wasm/magick.wasm?url";
const ready = initializeImageMagick(new URL(wasm, import.meta.url));
self.onmessage = async ({ data: { input, png, format, quality, preview } }) => {
  try {
    await ready;
    if (input) {
      const bytes = ImageMagick.read(
        new Uint8Array(png),
        new MagickReadSettings({ format: input.toUpperCase() }),
        (image) => {
          if (image.width * image.height > 50000000)
            throw Error("Image too large");
          return image.write("PNG", (data) => data.slice());
        },
      );
      self.postMessage({ bytes }, [bytes.buffer]);
      return;
    }
    const bytes = ImageMagick.read(new Uint8Array(png), (image) => {
      if (
        ["ico", "cur"].includes(format) &&
        Math.max(image.width, image.height) > 256
      )
        image.resize(256, 256);
      if (["jp2", "j2k", "jxl", "pjpeg"].includes(format))
        image.quality = quality;
      return image.write(format.toUpperCase(), (data) => data.slice());
    });
    if (!bytes.length) throw Error("Empty export");
    let proof = null;
    if (
      preview &&
      !["pdf", "pdfa", "ps", "ps2", "ps3", "eps", "eps2", "eps3"].includes(
        format,
      )
    ) {
      try {
        proof = ImageMagick.read(bytes, (image) => {
          if (Math.max(image.width, image.height) > 1200)
            image.resize(1200, 1200);
          return image.write("PNG", (data) => data.slice());
        });
      } catch {}
    }
    self.postMessage(
      { bytes, proof },
      proof ? [bytes.buffer, proof.buffer] : [bytes.buffer],
    );
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
