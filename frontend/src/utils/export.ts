/** Exportação CSV e XLSM (pasta de trabalho habilitada para macro, sem macros), sem dependências. */
export type Cell = string | number | null | { date: string };
export interface Table { name: string; headers: string[]; rows: Cell[][] }

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const csvCell = (c: Cell) => {
  if (c === null) return '';
  if (typeof c === 'number') return String(c).replace('.', ',');
  let s = typeof c === 'string' ? c : c.date.split('-').reverse().join('/');
  if (/^[=+]/.test(s)) s = `'${s}`; // texto que o Excel leria como fórmula
  return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV com ";" e BOM UTF-8 (abre direto no Excel em pt-BR). */
export function csvBlob(t: Table) {
  const linhas = [t.headers as Cell[], ...t.rows].map((r) => r.map(csvCell).join(';') + '\r\n');
  return new Blob(['﻿', ...linhas], { type: 'text/csv;charset=utf-8' });
}
export const downloadCsv = (t: Table) => download(csvBlob(t), `${t.name}.csv`);

/* ---------- XLSM ---------- */
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const enc = new TextEncoder();
const le = (size: 2 | 4, n: number) => Array.from({ length: size }, (_, i) => (n >>> (8 * i)) & 255);

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const s = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

async function zip(files: { name: string; data: Uint8Array }[]): Promise<BlobPart[]> {
  const parts: Uint8Array[] = [], central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name), body = await deflate(f.data);
    const meta = [...le(2, 20), ...le(2, 0x0800), ...le(2, 8), ...le(2, 0), ...le(2, 0x21), ...le(4, crc32(f.data)), ...le(4, body.length), ...le(4, f.data.length), ...le(2, name.length), ...le(2, 0)];
    const local = new Uint8Array([...le(4, 0x04034b50), ...meta, ...name]);
    central.push(new Uint8Array([...le(4, 0x02014b50), ...le(2, 20), ...meta, ...le(2, 0), ...le(2, 0), ...le(2, 0), ...le(4, 0), ...le(4, offset), ...name]));
    parts.push(local, body);
    offset += local.length + body.length;
  }
  const size = central.reduce((s, c) => s + c.length, 0);
  const end = new Uint8Array([...le(4, 0x06054b50), ...le(4, 0), ...le(2, files.length), ...le(2, files.length), ...le(4, size), ...le(4, offset), ...le(2, 0)]);
  return [...parts, ...central, end] as BlobPart[];
}

// caracteres que o XML 1.0 não aceita
const INVALIDOS = /[\x00-\x08\x0B\x0C\x0E-\x1F￾￿]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
const esc = (s: string) => s.replace(INVALIDOS, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colName = (i: number): string => (i < 26 ? '' : colName(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26));
const serial = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 864e5 + 25569;

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

const LARGURA: Record<string, number> = { Data: 12, 'Título': 70, Postagem: 70, Ementa: 70, Link: 48, Colaboradores: 40 };

export async function xlsmBlob(t: Table) {
  const linha = (r: Cell[], ri: number, header = false) => `<row r="${ri}">${r.map((c, ci) => {
    if (c === null || c === '') return '';
    const ref = `r="${colName(ci)}${ri}"`;
    if (typeof c === 'number') return `<c ${ref}><v>${c}</v></c>`;
    if (typeof c === 'object') return `<c ${ref} s="1"><v>${serial(c.date)}</v></c>`;
    return `<c ${ref} t="inlineStr"${header ? ' s="2"' : ''}><is><t xml:space="preserve">${esc(c.slice(0, 32767))}</t></is></c>`;
  }).join('')}</row>`;
  const larguras = t.headers.map((h, i) => `<col min="${i + 1}" max="${i + 1}" width="${LARGURA[h] ?? 16}" customWidth="1"/>`).join('');
  // codifica em blocos para não montar uma string gigante
  const chunks: Uint8Array[] = [enc.encode(`${HEAD}<worksheet ${NS}><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${larguras}</cols><sheetData>${linha(t.headers, 1, true)}`)];
  for (let i = 0; i < t.rows.length; i += 2000) chunks.push(enc.encode(t.rows.slice(i, i + 2000).map((r, j) => linha(r, i + j + 2)).join('')));
  chunks.push(enc.encode(`</sheetData><autoFilter ref="A1:${colName(t.headers.length - 1)}${t.rows.length + 1}"/></worksheet>`));
  const sheet = new Uint8Array(await new Blob(chunks as BlobPart[]).arrayBuffer());
  const x = (name: string, s: string) => ({ name, data: enc.encode(HEAD + s) });
  const aba = esc(t.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));
  const parts = await zip([
    x('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.ms-excel.sheet.macroEnabled.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
    x('_rels/.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    x('xl/workbook.xml', `<workbook ${NS} xmlns:r="${REL}"><sheets><sheet name="${aba}" sheetId="1" r:id="rId1"/></sheets></workbook>`),
    x('xl/_rels/workbook.xml.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`),
    x('xl/styles.xml', `<styleSheet ${NS}><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf xfId="0"/><xf xfId="0" numFmtId="14" applyNumberFormat="1"/><xf xfId="0" fontId="1" applyFont="1"/></cellXfs></styleSheet>`),
    { name: 'xl/worksheets/sheet1.xml', data: sheet },
  ]);
  return new Blob(parts, { type: 'application/vnd.ms-excel.sheet.macroEnabled.12' });
}
export const downloadXlsm = async (t: Table) => download(await xlsmBlob(t), `${t.name}.xlsm`);
