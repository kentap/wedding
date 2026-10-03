// DB の check 制約と対応させる（supabase/migrations/*_init.sql）
export const SIDE = { groom: "新郎側", bride: "新婦側", both: "共通" } as const;
export const RELATIONSHIP = {
  family: "親族",
  friend: "友人",
  boss: "職場上司",
  colleague: "職場同僚・後輩",
  teacher: "恩師",
  other: "その他",
} as const;
export const PRIORITY = { must: "必ず", want: "できれば", maybe: "人数次第" } as const;
export const CONTACT_STATUS = {
  candidate: "候補",
  asked: "打診済",
  agreed: "内諾",
  invited: "招待状送付済",
  replied: "返信済",
  skipped: "見送り",
} as const;
export const ATTENDANCE = { unknown: "未回答", yes: "出席", no: "欠席" } as const;
export const HONORIFIC = ["様", "くん", "ちゃん"] as const;
export const INVITATION_METHOD = { hand: "手渡し", mail: "郵送", web: "Web招待状" } as const;

export type Guest = {
  id: string;
  household_id: string | null;
  last_name: string;
  first_name: string;
  last_name_kana: string | null;
  first_name_kana: string | null;
  honorific: (typeof HONORIFIC)[number];
  side: keyof typeof SIDE;
  relationship_category: keyof typeof RELATIONSHIP;
  relationship_detail: string | null;
  group_tag: string | null;
  priority: keyof typeof PRIORITY;
  contact_status: keyof typeof CONTACT_STATUS;
  attendance: keyof typeof ATTENDANCE;
  is_child: boolean;
  allergies: string | null;
  notes: string | null;
  updated_by: string | null;
  updated_at: string;
};

export type Household = {
  id: string;
  name: string;
  side: keyof typeof SIDE;
  postal_code: string | null;
  address: string | null;
  invitation_method: keyof typeof INVITATION_METHOD | null;
  notes: string | null;
};
