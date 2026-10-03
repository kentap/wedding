import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  ATTENDANCE, CONTACT_STATUS, PRIORITY, RELATIONSHIP, SIDE, type Guest, type Household,
} from "../constants";
import { toCsv } from "../csv";

export async function GET(request: NextRequest) {
  const attendingOnly = request.nextUrl.searchParams.has("attending");
  const supabase = await createClient();
  let query = supabase.from("guests").select("*, households(name, postal_code, address)").order("created_at");
  if (attendingOnly) query = query.eq("attendance", "yes");
  const { data, error } = await query;
  if (error) return new Response(error.message, { status: 500 });

  const rows = (data as (Guest & { households: Pick<Household, "name" | "postal_code" | "address"> | null })[]).map((g) => [
    g.last_name, g.first_name, g.last_name_kana, g.first_name_kana, g.honorific,
    SIDE[g.side], RELATIONSHIP[g.relationship_category], g.relationship_detail, g.group_tag,
    g.households?.name, g.households?.postal_code, g.households?.address,
    PRIORITY[g.priority], CONTACT_STATUS[g.contact_status], ATTENDANCE[g.attendance],
    g.is_child ? "子ども" : "", g.allergies, g.notes,
  ]);
  const header = ["姓", "名", "せい", "めい", "敬称", "側", "関係性", "関係の詳細", "グループ",
    "世帯", "郵便番号", "住所", "優先度", "声かけ", "出席", "子ども", "アレルギー", "メモ"];

  return new Response(toCsv([header, ...rows]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="guests${attendingOnly ? "-attending" : ""}.csv"`,
    },
  });
}
