import { domToJpeg } from "modern-screenshot";

// A4 landscape: in CSS pixels for drawing, and in points for the PDF page.
const SHEET_WIDTH = 1123;
const SHEET_HEIGHT = 794;
const PAGE_WIDTH = 841.89;
const PAGE_HEIGHT = 595.28;
/** About 290 dots per inch on A4, enough for sharp print. */
const SCALE = 3;

/** A one-page PDF filled by one JPEG. */
function pdfFromJpeg(jpeg: Uint8Array<ArrayBuffer>, width: number, height: number): Blob {
  const content = `q ${PAGE_WIDTH} 0 0 ${PAGE_HEIGHT} 0 0 cm /Certificate Do Q`;
  const objects: (string | Uint8Array<ArrayBuffer>)[][] = [
    ["<< /Type /Catalog /Pages 2 0 R >>"],
    ["<< /Type /Pages /Kids [3 0 R] /Count 1 >>"],
    [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Contents 4 0 R /Resources << /XObject << /Certificate 5 0 R >> >> >>`,
    ],
    [`<< /Length ${content.length} >>\nstream\n${content}\nendstream`],
    [
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
      jpeg,
      "\nendstream",
    ],
  ];

  const parts: (string | Uint8Array<ArrayBuffer>)[] = [];
  let size = 0;
  const add = (part: string | Uint8Array<ArrayBuffer>) => {
    parts.push(part);
    size += part.length; // Every string here is ASCII, so its length is its size in bytes.
  };

  add("%PDF-1.4\n");
  const offsets = objects.map((object, index) => {
    const offset = size;
    add(`${index + 1} 0 obj\n`);
    object.forEach(add);
    add("\nendobj\n");
    return offset;
  });
  const tableStart = size;
  add(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`);
  for (const offset of offsets) add(`${String(offset).padStart(10, "0")} 00000 n \n`);
  add(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${tableStart}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}

/**
 * Draws a certificate as an A4 PDF in the browser. The browser lays out the text, so names and
 * labels in Indian scripts come out exactly as on the page. A copy is drawn at full A4 width off
 * screen, so a phone gets the landscape sheet too.
 */
export async function certificatePdf(certificate: HTMLElement): Promise<Blob> {
  const stage = document.createElement("div");
  stage.style.cssText = `position:fixed;top:0;left:-${SHEET_WIDTH * 2}px;width:${SHEET_WIDTH}px`;
  const copy = certificate.cloneNode(true) as HTMLElement;
  copy.style.cssText = `max-width:none;height:${SHEET_HEIGHT}px;border-radius:0;box-shadow:none`;
  stage.append(copy);
  document.body.append(stage);
  try {
    await document.fonts.ready;
    await Promise.all([...copy.querySelectorAll("img")].map((image) => image.decode()));
    const url = await domToJpeg(copy, { width: SHEET_WIDTH, height: SHEET_HEIGHT, scale: SCALE, quality: 0.92, backgroundColor: "#ffffff" });
    const jpeg = Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), (char) => char.charCodeAt(0));
    return pdfFromJpeg(jpeg, SHEET_WIDTH * SCALE, SHEET_HEIGHT * SCALE);
  } finally {
    stage.remove();
  }
}
