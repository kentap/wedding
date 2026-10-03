import { expect, test } from "vitest";
import { toCsv } from "./csv";

test("toCsv escapes quotes, commas and formulas, and adds BOM", () => {
  expect(toCsv([["a,b", 'say "hi"', "=1+1", null, 3]])).toBe(
    '﻿"a,b","say ""hi""",\'=1+1,,3\r\n',
  );
});
