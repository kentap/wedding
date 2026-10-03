import { ATTENDANCE, CONTACT_STATUS, PRIORITY, RELATIONSHIP, SIDE } from "./constants";
import { guestSchema } from "./schema";

// 「全件CSV」の見出しと同じ。世帯の3列は households へ
const COLUMNS = {
  姓: "last_name", 名: "first_name", せい: "last_name_kana", めい: "first_name_kana", 敬称: "honorific",
  側: "side", 関係性: "relationship_category", 関係の詳細: "relationship_detail", グループ: "group_tag",
  世帯: "household", 郵便番号: "postal_code", 住所: "address",
  優先度: "priority", 声かけ: "contact_status", 出席: "attendance", 子ども: "is_child", アレルギー: "allergies", メモ: "notes",
} as const;
const LABELS: Record<string, Record<string, string>> = {
  side: SIDE, relationship_category: RELATIONSHIP, priority: PRIORITY, contact_status: CONTACT_STATUS, attendance: ATTENDANCE,
};
const DEFAULTS: Record<string, string> = { honorific: "様", priority: "must", contact_status: "candidate", attendance: "unknown" };
const header = Object.fromEntries(Object.entries(COLUMNS).map(([h, k]) => [k, h]));

// 表示名（新郎側）と英語キー（groom）のどちらでも受け付ける
const toKey = (labels: Record<string, string>, v: string) => Object.entries(labels).find(([k, l]) => v === k || v === l)?.[0] ?? v;

export type ImportRow = {
  guest: ReturnType<typeof guestSchema.parse>;
  household: { name: string; postal_code: string | null; address: string | null } | null;
};

export function rowsToGuests([head, ...rows]: string[][]) {
  const cols = (head ?? []).map((h) => COLUMNS[h.trim() as keyof typeof COLUMNS]);
  if (!cols.includes("last_name")) return { rows: [], errors: ["1行目に見出し（姓・側・関係性 など）が必要です"] };

  const out: ImportRow[] = [];
  const errors: string[] = [];
  rows.forEach((cells, n) => {
    if (cells.every((c) => !c.trim())) return;
    const raw: Record<string, string> = { ...DEFAULTS };
    cols.forEach((k, i) => {
      const v = cells[i]?.trim();
      if (k && v) raw[k] = LABELS[k] ? toKey(LABELS[k], v) : v;
    });
    const parsed = guestSchema.safeParse({
      ...Object.fromEntries(Object.keys(guestSchema.shape).map((k) => [k, raw[k] ?? ""])),
      household_id: "",
      is_child: !!raw.is_child && raw.is_child !== "0" && raw.is_child.toLowerCase() !== "false",
    });
    if (!parsed.success) {
      const key = String(parsed.error.issues[0].path[0]);
      errors.push(`${n + 2}行目: 「${header[key] ?? key}」${raw[key] ? `の値「${raw[key]}」が不正です` : "は必須です"}`);
      return;
    }
    out.push({
      guest: parsed.data,
      household: raw.household
        ? { name: raw.household.slice(0, 100), postal_code: raw.postal_code?.slice(0, 500) ?? null, address: raw.address?.slice(0, 500) ?? null }
        : null,
    });
  });
  if (!errors.length && !out.length) errors.push("データ行がありません");
  return { rows: out, errors };
}

type Existing = {
  guests: { last_name: string; first_name: string }[];
  households: { id: string; name: string; address: string | null }[];
};

const fullName = (g: { last_name: string; first_name: string }) => (g.last_name + g.first_name).replace(/\s/g, "");
const label = (g: { last_name: string; first_name: string }) => `${g.last_name} ${g.first_name}`.trim();

// 既存と照合して登録内容を決める
// - 招待者: 姓名（空白無視）が既存または同じファイル内の前の行と一致すればスキップ
// - 世帯: 同名の世帯は別世帯もありうるので、名前＋住所で既存を探し、1件に決まらなければ紐付けない
export function planImport(rows: ImportRow[], existing: Existing) {
  const seen = new Set(existing.guests.map(fullName));
  const skipped: string[] = [];
  const warnings: string[] = [];
  const newHouseholds = new Map<string, NonNullable<ImportRow["household"]> & { side: string }>();
  const guests: { guest: ImportRow["guest"]; householdId: string | null; newHousehold: string | null }[] = [];

  for (const { guest, household } of rows) {
    const name = fullName(guest);
    if (seen.has(name)) {
      skipped.push(label(guest));
      continue;
    }
    seen.add(name);
    if (!household) {
      guests.push({ guest, householdId: null, newHousehold: null });
      continue;
    }
    const matches = existing.households.filter(
      (h) => h.name === household.name && (!household.address || h.address === household.address),
    );
    if (matches.length === 1) {
      guests.push({ guest, householdId: matches[0].id, newHousehold: null });
    } else if (matches.length > 1) {
      warnings.push(`${label(guest)}: 世帯「${household.name}」が複数あるため紐付けていません`);
      guests.push({ guest, householdId: null, newHousehold: null });
    } else {
      const key = `${household.name}\t${household.address ?? ""}`;
      if (!newHouseholds.has(key)) newHouseholds.set(key, { ...household, side: guest.side });
      guests.push({ guest, householdId: null, newHousehold: key });
    }
  }
  return { guests, newHouseholds, skipped, warnings };
}
