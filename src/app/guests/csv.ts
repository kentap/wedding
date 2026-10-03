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
