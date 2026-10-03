import { expect, test } from "vitest";
import { decodeCsv, parseCsv, toCsv } from "./csv";
import { planImport, rowsToGuests } from "./import";

test("parseCsv round-trips toCsv output", () => {
  const rows = [["姓", "メモ"], ["山田", 'a,"b"\nc'], ["=1+1", ""]];
  expect(parseCsv(toCsv(rows))).toEqual(rows);
});

test("decodeCsv reads Shift_JIS from Excel", () => {
  const sjis = new Uint8Array([0x8e, 0x52, 0x93, 0x63]); // 山田
  expect(decodeCsv(sjis.buffer)).toBe("山田");
});

test("rowsToGuests maps labels, keys and defaults, and collects households", () => {
  const { rows, errors } = rowsToGuests(parseCsv(
    "姓,名,側,関係性,世帯,住所,出席,子ども\n山田,太郎,新郎側,友人,山田家,東京都,出席,\n山田,花子,groom,family,山田家,,,子ども\n\n",
  ));
  expect(errors).toEqual([]);
  expect(rows).toHaveLength(2);
  expect(rows[0].guest).toMatchObject({ last_name: "山田", side: "groom", relationship_category: "friend", attendance: "yes", honorific: "様", priority: "must", is_child: false });
  expect(rows[0].household).toEqual({ name: "山田家", postal_code: null, address: "東京都" });
  expect(rows[1].guest).toMatchObject({ relationship_category: "family", attendance: "unknown", is_child: true });
});

test("rowsToGuests reports invalid rows with line numbers", () => {
  const { errors } = rowsToGuests(parseCsv("姓,側,関係性\n,新郎側,友人\n佐藤,両方,友人\n"));
  expect(errors).toEqual(["2行目: 「姓」は必須です", "3行目: 「側」の値「両方」が不正です"]);
  expect(rowsToGuests(parseCsv("名前\nx")).errors).toHaveLength(1);
});

test("planImport skips registered guests and resolves households without merging namesakes", () => {
  const { rows } = rowsToGuests(parseCsv([
    "姓,名,側,関係性,世帯,住所",
    "山田,太郎,新郎側,親族,山田家,東京都", // 登録済み
    "山田,花子,新郎側,親族,山田家,東京都", // 既存の山田家（東京都）へ
    "山田,一郎,新婦側,友人,山田家,大阪府", // 別の山田家を新規作成
    "山田,次郎,新婦側,友人,山田家,大阪府", // ↑と同じ新規世帯
    "佐藤,,新郎側,友人,佐藤家,", // 佐藤家が2件あり決まらない
    "山田 ,一郎,新婦側,友人,,", // ファイル内の重複
  ].join("\n")));
  const plan = planImport(rows, {
    guests: [{ last_name: "山田", first_name: "太郎" }],
    households: [
      { id: "h1", name: "山田家", address: "東京都" },
      { id: "s1", name: "佐藤家", address: "千葉県" },
      { id: "s2", name: "佐藤家", address: "埼玉県" },
    ],
  });
  expect(plan.skipped).toEqual(["山田 太郎", "山田 一郎"]);
  expect(plan.guests.map((g) => [g.guest.first_name, g.householdId, g.newHousehold])).toEqual([
    ["花子", "h1", null],
    ["一郎", null, "山田家\t大阪府"],
    ["次郎", null, "山田家\t大阪府"],
    ["", null, null],
  ]);
  expect([...plan.newHouseholds.values()]).toEqual([{ name: "山田家", postal_code: null, address: "大阪府", side: "bride" }]);
  expect(plan.warnings).toEqual(["佐藤: 世帯「佐藤家」が複数あるため紐付けていません"]);
});
