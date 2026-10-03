import { z } from "zod";
import {
  ATTENDANCE,
  CONTACT_STATUS,
  HONORIFIC,
  PRIORITY,
  RELATIONSHIP,
  SIDE,
} from "./constants";

export const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
// 空欄は null として保存
export const optional = z.string().trim().max(500).transform((v) => v || null);

export const guestSchema = z.object({
  household_id: z.string().transform((v) => v || null).pipe(z.uuid().nullable()),
  last_name: z.string().trim().min(1, "姓は必須です").max(50),
  first_name: z.string().trim().max(50),
  last_name_kana: optional,
  first_name_kana: optional,
  honorific: z.enum(HONORIFIC),
  side: z.enum(keys(SIDE)),
  relationship_category: z.enum(keys(RELATIONSHIP)),
  relationship_detail: optional,
  group_tag: optional,
  priority: z.enum(keys(PRIORITY)),
  contact_status: z.enum(keys(CONTACT_STATUS)),
  attendance: z.enum(keys(ATTENDANCE)),
  is_child: z.boolean(),
  allergies: optional,
  notes: optional,
});

// 一覧からの一括/インライン更新で変えてよい項目
export const bulkUpdateSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(500),
  patch: z.union([
    z.object({ contact_status: z.enum(keys(CONTACT_STATUS)) }),
    z.object({ attendance: z.enum(keys(ATTENDANCE)) }),
    z.object({ priority: z.enum(keys(PRIORITY)) }),
  ]),
});

// スキーマのキーだけ FormData から取り出す（未送信は空文字）
export const formToObject = (shape: object, form: FormData) =>
  Object.fromEntries(Object.keys(shape).map((k) => [k, form.get(k) ?? ""]));

export function parseGuestForm(form: FormData) {
  return guestSchema.safeParse({
    ...formToObject(guestSchema.shape, form),
    is_child: form.get("is_child") === "on",
  });
}
