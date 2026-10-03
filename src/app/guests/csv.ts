// Excel が数式として評価しないよう、= + - @ タブ CR 始まりは ' を前置
function cell(v: unknown) {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

// UTF-8 BOM 付きで Excel でも文字化けしない
export function toCsv(rows: unknown[][]) {
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

// RFC 4180 の CSV を行×列に分解（"" エスケープ・セル内改行・BOM に対応）
export function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = text.charCodeAt(0) === 0xfeff ? 1 : 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cur += c;
      else if (text[i + 1] === '"') cur += text[i++];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cur);
      cur = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      rows.push([...row, cur]);
      row = [];
      cur = "";
    } else cur += c;
  }
  if (cur || row.length) rows.push([...row, cur]);
  // 書き出し時に付けた数式よけの ' を外す
  return rows.map((r) => r.map((s) => (/^'[=+\-@\t\r]/.test(s) ? s.slice(1) : s)));
}

// Excel の「CSV（コンマ区切り）」は Shift_JIS で保存されるため両対応
export function decodeCsv(buf: ArrayBuffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("shift_jis").decode(buf);
  }
}
