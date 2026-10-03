import { expect, test } from "vitest";
import { itemSchema } from "./schema";

test("amount is null when blank (auto) and keeps an explicit 0", () => {
  const base = { category: "food", name: "x", unit_price: "100", quantity: "2", per_guest: false, notes: "" };
  expect(itemSchema.parse({ ...base, amount: "" }).amount).toBeNull();
  expect(itemSchema.parse({ ...base, amount: "0" }).amount).toBe(0);
  expect(itemSchema.parse({ ...base, amount: " 500 " }).amount).toBe(500);
  expect(itemSchema.safeParse({ ...base, amount: "abc" }).success).toBe(false);
});
