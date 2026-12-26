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
} from "../ui";
async function pdfText(s, d) {
  let { jsPDF } = await import("jspdf"),
    doc = new jsPDF();
  let y = 20;
  for (let l of doc.splitTextToSize(s, 170)) {
    if (y > 275) {
      doc.addPage();
      y = 20;
    }
    doc.text(l, 20, y);
    y += 8;
  }
  save(doc.output("blob"), "document.pdf", d);
}
function pages(str, total) {
  if (!str.trim()) return Array.from({ length: total }, (_, i) => i);
  let out = [];
  for (let s of str.split(",")) {
    let [a, b = a] = s.trim().split("-").map(Number);
    if (
      !Number.isInteger(a) ||
      !Number.isInteger(b) ||
      a < 1 ||
      b > total ||
      b < a ||
      b - a > 500
    )
      throw Error("Check the page range.");
    for (let x = a; x <= b; x++) out.push(x - 1);
  }
  return out;
}
export default function ({ id, features }, i) {
  let mode = field("mode", "Action", features[i], features);
  if (id === "qr") {
    let a = field("text", "Content", "https://example.org"),
      opt = field("extra", "Options", "", "text"),
      color = field("color", "Ink", "#201937", "color"),
      f = files("image/*", false);
    function change() {
      let j = mode.selectedIndex;
      f.parentNode.hidden = j !== 11;
      a.parentNode.hidden = j === 11;
      opt.parentNode.hidden = ![2, 3, 5, 6, 7, 8, 9].includes(j);
      a.parentNode.firstChild.textContent = [
        "Text",
        "Website URL",
        "Wi-Fi name",
        "Email",
        "Phone",
        "Phone",
        "Phone with country code",
        "UPI ID",
        "Latitude",
        "Full name",
        "Barcode text",
        "",
      ][j];
      opt.parentNode.firstChild.textContent =
        [
          "",
          "",
          "Wi-Fi password",
          "",
          "",
          "Message",
          "Message",
          "Payee name",
          "Longitude",
          "Phone",
        ][j] || "Subject";
      opt.type = j === 2 ? "password" : "text";
    }
    mode.onchange = change;
    change();
    let result = box();
    run("Create or scan", async () => {
      result.replaceChildren();
      let d = downloads(),
        s = a.value,
        x = opt.value,
        j = mode.selectedIndex,
        q = encodeURIComponent(x);
      if (j === 11) {
        let { BrowserMultiFormatReader } = await import("@zxing/browser"),
          u = url(selected(10)[0]);
        try {
          show(
            (
              await new BrowserMultiFormatReader().decodeFromImageUrl(u)
            ).getText(),
          );
        } finally {
          URL.revokeObjectURL(u);
        }
        return;
      }
      let c = canvas(440, 440, result);
      if (j === 10) {
        let { default: bar } = await import("jsbarcode");
        bar(c, s, { lineColor: color.value });
      } else {
        let { default: qr } = await import("qrcode"),
          escape = (t) => t.replace(/[\\;,:"]/g, "\\$&");
        let text = [
          s,
          s,
          "WIFI:T:WPA;S:" + escape(s) + ";P:" + escape(x) + ";;",
          "mailto:" + s + "?subject=" + q,
          "tel:" + s,
          "sms:" + s + "?body=" + q,
          "https://wa.me/" + s.replace(/\D/g, "") + "?text=" + q,
          "upi://pay?pa=" + encodeURIComponent(s) + "&pn=" + q,
          "geo:" + s + "," + x,
          "BEGIN:VCARD\nVERSION:3.0\nFN:" + s + "\nTEL:" + x + "\nEND:VCARD",
        ][j];
        await qr.toCanvas(c, text, {
          width: 440,
          color: { dark: color.value },
        });
      }
      save(await blob(c), "code.png", d);
    });
    return;
  }
  let file = files(id === "pdf" ? ".pdf,image/*" : "");
  if (id === "archive") {
    field("name", "Output name or prefix", "files");
    field("size", "Split size MB", 5, "number");
    field("base", "Paste Base64 to decode", "", "area");
    run("Process", async () => {
      let d = downloads(),
        j = mode.selectedIndex,
        name = v("name");
      if (j === 8) {
        let b = atob(v("base").split(",").pop());
        return save(
          Uint8Array.from(b, (c) => c.charCodeAt(0)),
          name + ".bin",
          d,
        );
      }
      let fs = selected(),
        f = fs[0],
        m = mode.value;
      if (j === 0 || j === 2) {
        let { default: Zip } = await import("jszip"),
          z = new Zip();
        fs.forEach((f, i) =>
          z.file(
            j === 2
              ? name + "-" + (i + 1) + "." + f.name.split(".").pop()
              : i + 1 + "-" + f.name,
            f,
          ),
        );
        save(
          await z.generateAsync({ type: "blob", compression: "DEFLATE" }),
          name + ".zip",
          d,
        );
      } else if (j === 1 || j >= 9) {
        let lib = await import("fflate"),
          buf = new Uint8Array(await f.arrayBuffer());
        if (j === 1) {
          let total = 0,
            k = 0;
          lib.unzip(
            buf,
            {
              filter: (entry) => {
                total += entry.originalSize;
                if (total > 100e6 || ++k > 200)
                  throw Error("Archive too large.");
                return true;
              },
            },
            (err, data) => {
              if (err) return show(err.message);
              for (let [path, b] of Object.entries(data))
                if (!path.endsWith("/")) save(b, path.split("/").pop(), d);
            },
          );
        } else
          save(
            j === 9 ? lib.gzipSync(buf) : lib.gunzipSync(buf),
            j === 9 ? f.name + ".gz" : name + ".bin",
            d,
          );
      } else if (j === 3 || j === 4) {
        let seen = new Map(),
          lines = [];
        for (let f of fs) {
          let hash = Array.from(
            new Uint8Array(
              await crypto.subtle.digest("SHA-256", await f.arrayBuffer()),
            ),
            (x) => x.toString(16).padStart(2, "0"),
          ).join("");
          if (j === 3)
            lines.push(
              f.name +
                " · " +
                f.size +
                " bytes · " +
                f.type +
                "\nSHA-256 " +
                hash,
            );
          else if (seen.has(hash))
            lines.push(f.name + " matches " + seen.get(hash));
          seen.set(hash, f.name);
        }
        show(lines.join("\n") || "No duplicates found.");
      } else if (j === 5) {
        let size = Math.floor(n("size") * 1048576);
        if (size < 1 || f.size / size > 200)
          throw Error("Choose a size yielding 200 parts or fewer.");
        for (let k = 0; k < f.size; k += size)
          save(
            f.slice(k, k + size),
            f.name + ".part" + String(k / size).padStart(3, "0"),
            d,
          );
      } else if (j === 6) save(new Blob(fs), name + ".bin", d);
      else {
        let r = new FileReader();
        r.onload = () => save(r.result.split(",")[1], f.name + ".txt", d);
        r.readAsDataURL(f);
      }
    });
    return;
  }
  if (id === "document") {
    mode.parentNode.firstChild.textContent = "Export as";
    let a = field("text", "Text or Markdown", "", "area");
    file.onchange = safe(async () => {
      let f = selected(10)[0];
      if (/\.docx$/i.test(f.name)) {
        let M = await import("mammoth/mammoth.browser");
        a.value = (
          await M.extractRawText({ arrayBuffer: await f.arrayBuffer() })
        ).value;
      } else if (/\.html?$/i.test(f.name)) {
        let { default: T } = await import("turndown");
        a.value = new T().turndown(await f.text());
      } else a.value = await f.text();
    });
    line(
      "Import TXT, Markdown, HTML or DOCX. Word imports keep text only. PDF output uses Latin fonts.",
    );
    run("Export", async () => {
      let d = downloads(),
        s = a.value,
        j = mode.selectedIndex;
      if (j === 4) return pdfText(s, d);
      if (j === 1) {
        let { Document, Packer, Paragraph } = await import("docx");
        return save(
          await Packer.toBlob(
            new Document({
              sections: [
                {
                  children: s
                    .split("\n")
                    .map((text) => new Paragraph({ text })),
                },
              ],
            }),
          ),
          "document.docx",
          d,
        );
      }
      if (j === 3) {
        let { marked } = await import("marked"),
          { default: purify } = await import("dompurify");
        s = purify.sanitize(marked.parse(s), {
          FORBID_TAGS: ["style", "img", "video", "audio", "svg", "iframe"],
          FORBID_ATTR: ["style"],
        });
      }
      save(s, "document." + ["txt", "", "md", "html"][j], d);
    });
    return;
  }
  let range = field("pages", "Pages (example 3,1-2 or blank for all)"),
    angle = field("angle", "Clockwise rotation", "90", ["90", "180", "270"]),
    txt = field("text", "Text", "", "area");
  function change() {
    let j = mode.selectedIndex;
    file.parentNode.hidden = j === 15;
    range.parentNode.hidden = [0, 9, 14, 15].includes(j);
    angle.parentNode.hidden = j !== 4;
    txt.parentNode.hidden = ![7, 15, 16].includes(j);
    txt.parentNode.firstChild.textContent =
      j === 16 ? "Typed signature (visual only)" : "Text";
  }
  mode.onchange = change;
  change();
  line(
    "Multi-file merge follows selection order. Other PDF actions use the first file. Compression flattens to images and removes searchable text and links. Use a copy.",
  );
  run("Process PDF", async () => {
    let j = mode.selectedIndex,
      d = downloads();
    if (j === 15) return pdfText(txt.value, d);
    let fs = selected(40),
      { PDFDocument, degrees, rgb } = await import("pdf-lib"),
      out = await PDFDocument.create(),
      f = fs[0];
    if (j === 9) {
      for (let f of fs) {
        let a = await createImageBitmap(f),
          c = canvas(a.width, a.height, document.createElement("div"));
        c.getContext("2d").drawImage(a, 0, 0);
        let im = await out.embedPng(await (await blob(c)).arrayBuffer());
        out.addPage([a.width, a.height]).drawImage(im);
        a.close();
      }
    } else if (j >= 10 && j <= 13) {
      let pdf = await import("pdfjs-dist"),
        worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
      pdf.GlobalWorkerOptions.workerSrc = worker.default;
      let doc = await pdf.getDocument({
          data: await f.arrayBuffer(),
          isEvalSupported: false,
        }).promise,
        r = pages(range.value, doc.numPages),
        text = [];
      if (r.length > 100) throw Error("Process up to 100 pages at once.");
      for (let k of r) {
        let page = await doc.getPage(k + 1);
        if (j === 12) {
          text.push(
            (await page.getTextContent()).items.map((x) => x.str).join(" "),
          );
          continue;
        }
        let view = page.getViewport({ scale: j === 13 ? 1 : 1.5 }),
          c = canvas(view.width, view.height, document.createElement("div"));
        await page.render({ canvasContext: c.getContext("2d"), viewport: view })
          .promise;
        let b = await blob(
          c,
          j === 11 ? "image/png" : "image/jpeg",
          j === 13 ? 0.64 : 0.94,
        );
        if (j === 13) {
          let im = await out.embedJpg(await b.arrayBuffer());
          out.addPage([view.width, view.height]).drawImage(im);
        } else save(b, "page-" + (k + 1) + (j === 11 ? ".png" : ".jpg"), d);
        c.width = 1;
      }
      await doc.destroy();
      if (j === 12) {
        show(text.join("\n"));
        save(text.join("\n"), "text.txt", d);
      }
      if (j !== 13) return;
    } else {
      for (let file of j === 0 ? fs : [f]) {
        let doc = await PDFDocument.load(await file.arrayBuffer()),
          all = doc.getPageIndices(),
          r = pages(j === 0 ? "" : range.value, all.length);
        if (j === 14)
          return show(
            "Pages " +
              all.length +
              "\nTitle " +
              (doc.getTitle() || "—") +
              "\nAuthor " +
              (doc.getAuthor() || "—") +
              "\nSize " +
              file.size +
              " bytes",
          );
        if (j === 1) {
          if (r.length > 100) throw Error("Split up to 100 pages at once.");
          for (let k of r) {
            let part = await PDFDocument.create();
            part.addPage((await part.copyPages(doc, [k]))[0]);
            save(await part.save(), "page-" + (k + 1) + ".pdf", d);
          }
          return;
        }
        let order = [2, 3].includes(j)
          ? r
          : j === 5
            ? all.filter((k) => !r.includes(k))
            : j === 6
              ? all.flatMap((k) => (r.includes(k) ? [k, k] : [k]))
              : all;
        if (!order.length) throw Error("Keep at least one page.");
        let copied = await out.copyPages(doc, order);
        copied.forEach((page, k) => {
          out.addPage(page);
          if (!r.includes(k)) return;
          if (j === 4)
            page.setRotation(
              degrees((page.getRotation().angle + +angle.value) % 360),
            );
          if ([7, 8, 16].includes(j))
            page.drawText(j === 8 ? String(k + 1) : txt.value, {
              x: 24,
              y: j === 7 ? page.getHeight() / 2 : 24,
              size: j === 7 ? 30 : 14,
              opacity: j === 7 ? 0.4 : 1,
              color: rgb(0.2, 0.16, 0.4),
            });
        });
      }
    }
    let data = await out.save();
    show(
      out.getPageCount() +
        " pages · " +
        (data.length / 1024).toFixed(1) +
        " KB" +
        (j === 13 && data.length >= f.size ? " · Original is smaller." : ""),
    );
    save(data, "output.pdf", d);
  });
  window.handle = (s) => {
    if (!s.includes("merge")) return false;
    mode.selectedIndex = 0;
    change();
    if (file.files.length) document.querySelector("#panel .primary").click();
    return true;
  };
}
