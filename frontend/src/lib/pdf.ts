/**
 * Minimal PDF 1.4 writer — no dependency.
 * Uses the 14 standard fonts (Helvetica, Helvetica-Bold, Courier, Courier-Bold)
 * with WinAnsiEncoding, which covers French accents.
 * Coordinates are in points from the TOP-left corner (converted internally).
 */

export const A4 = { width: 595.28, height: 841.89 };

export type FontName = "regular" | "bold" | "mono" | "monoBold";
type RGB = [number, number, number];

const FONT_RESOURCES: Record<FontName, { key: string; base: string }> = {
  regular: { key: "F1", base: "Helvetica" },
  bold: { key: "F2", base: "Helvetica-Bold" },
  mono: { key: "F3", base: "Courier" },
  monoBold: { key: "F4", base: "Courier-Bold" },
};

export function hex(color: string): RGB {
  const v = color.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255) as RGB;
}

/** WinAnsi (cp1252) code points outside Latin-1. */
const CP1252: Record<string, number> = {
  "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "œ": 0x9c, "Œ": 0x8c,
};

function encodeText(input: string): string {
  let out = "";
  for (const ch of input.normalize("NFC")) {
    let code: number;
    if (ch === "\u202f" || ch === "\u00a0") code = 0x20;
    else if (ch === "−") code = 0x2d;
    else if (CP1252[ch] !== undefined) code = CP1252[ch]!;
    else {
      const cp = ch.codePointAt(0) ?? 0x3f;
      code = cp <= 0xff ? cp : 0x3f; // '?'
    }
    const c = String.fromCharCode(code);
    out += c === "(" || c === ")" || c === "\\" ? `\\${c}` : c;
  }
  return out;
}

/** Approximate Helvetica width (average glyph widths per class) — used only for wrapping. */
function helveticaWidth(text: string, size: number, bold = false): number {
  let units = 0;
  for (const ch of text) {
    if ("il.,:;'!|ìíîï".includes(ch)) units += 250;
    else if ("ft()[]rIj /".includes(ch)) units += 300;
    else if ("mwMW".includes(ch)) units += 860;
    else if (ch >= "A" && ch <= "Z") units += 680;
    else if (ch >= "0" && ch <= "9") units += 556;
    else units += 540;
  }
  return (units / 1000) * size * (bold ? 1.06 : 1);
}

const n = (v: number) => (Math.round(v * 100) / 100).toString();

class Page {
  ops: string[] = [];
  constructor(private readonly height: number) {}

  private y(top: number) {
    return this.height - top;
  }

  rect(x: number, top: number, w: number, h: number, fill: RGB) {
    this.ops.push(`${fill.map(n).join(" ")} rg ${n(x)} ${n(this.y(top + h))} ${n(w)} ${n(h)} re f`);
  }

  line(x1: number, top1: number, x2: number, top2: number, color: RGB, width = 0.6, dash?: number[]) {
    this.ops.push(
      `${color.map(n).join(" ")} RG ${n(width)} w ${dash ? `[${dash.join(" ")}] 0 d` : "[] 0 d"} ${n(x1)} ${n(this.y(top1))} m ${n(x2)} ${n(this.y(top2))} l S`,
    );
  }

  /** `top` is the text baseline measured from the top of the page. */
  text(x: number, top: number, value: string, opts: { size?: number; font?: FontName; color?: RGB; align?: "left" | "right" } = {}) {
    const size = opts.size ?? 10;
    const font = opts.font ?? "regular";
    let left = x;
    if (opts.align === "right") {
      const width = font.startsWith("mono") ? value.length * size * 0.6 : helveticaWidth(value, size, font === "bold");
      left = x - width;
    }
    const color = opts.color ?? [0, 0, 0];
    this.ops.push(`BT /${FONT_RESOURCES[font].key} ${n(size)} Tf ${color.map(n).join(" ")} rg ${n(left)} ${n(this.y(top))} Td (${encodeText(value)}) Tj ET`);
  }
}

export class PdfDocument {
  private pages: Page[] = [];
  readonly width: number;
  readonly height: number;

  constructor(size = A4) {
    this.width = size.width;
    this.height = size.height;
  }

  addPage(): Page {
    const page = new Page(this.height);
    this.pages.push(page);
    return page;
  }

  /** Greedy word wrap based on approximate widths. */
  static wrap(text: string, maxWidth: number, size: number, bold = false): string[] {
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = "";
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (helveticaWidth(candidate, size, bold) > maxWidth && current) {
        lines.push(current);
        current = w;
      } else current = candidate;
    }
    if (current) lines.push(current);
    return lines;
  }

  build(meta: { title: string }): Uint8Array {
    const objects: string[] = [];
    const add = (body: string) => {
      objects.push(body);
      return objects.length;
    };

    const catalogId = add(""); // placeholder, filled below
    const pagesId = add("");
    const fontIds = (Object.keys(FONT_RESOURCES) as FontName[]).map((f) =>
      add(`<< /Type /Font /Subtype /Type1 /BaseFont /${FONT_RESOURCES[f].base} /Encoding /WinAnsiEncoding >>`),
    );
    const fontDict = (Object.keys(FONT_RESOURCES) as FontName[]).map((f, i) => `/${FONT_RESOURCES[f].key} ${fontIds[i]} 0 R`).join(" ");

    const pageIds: number[] = [];
    for (const page of this.pages) {
      const stream = page.ops.join("\n");
      const contentId = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      pageIds.push(
        add(
          `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${n(this.width)} ${n(this.height)}] /Resources << /Font << ${fontDict} >> >> /Contents ${contentId} 0 R >>`,
        ),
      );
    }
    objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
    const infoId = add(`<< /Title (${encodeText(meta.title)}) /Producer (AKIBA) /Creator (AKIBA Documents) >>`);

    let out = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
    const offsets: number[] = [];
    objects.forEach((body, i) => {
      offsets.push(out.length);
      out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    });
    const xref = out.length;
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (const off of offsets) out += `${off.toString().padStart(10, "0")} 00000 n \n`;
    out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
    return bytes;
  }
}

export function downloadBytes(bytes: Uint8Array | string, filename: string, mime: string) {
  const blob = new Blob([typeof bytes === "string" ? bytes : (bytes as BlobPart)], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
