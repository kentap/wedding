import { ATTENDANCE, CONTACT_STATUS, RELATIONSHIP, SIDE, type Guest } from "./constants";

const count = <K extends string>(guests: Guest[], key: (g: Guest) => K, labels: Record<K, string>) =>
  Object.entries(labels).map(([k, label]) => ({
    label: label as string,
    count: guests.filter((g) => key(g) === k).length,
  }));

export function summarize(guests: Guest[]) {
  const active = guests.filter((g) => g.contact_status !== "skipped");
  const attending = guests.filter((g) => g.attendance === "yes");
  return {
    total: active.length,
    // 見積の人数連動試算に使う予定人数
    expected: active.filter((g) => g.attendance !== "no").length,
    contact: count(guests, (g) => g.contact_status, CONTACT_STATUS),
    attendance: count(active, (g) => g.attendance, ATTENDANCE),
    side: count(active, (g) => g.side, SIDE),
    relationship: count(active, (g) => g.relationship_category, RELATIONSHIP),
    attendingChildren: attending.filter((g) => g.is_child).length,
    attendingWithAllergies: attending.filter((g) => g.allergies).length,
  };
}
