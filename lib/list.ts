// 홈 목록의 묶기, 거르기, 정렬
import type { Notice } from "../collector/types.ts";
import { daysUntil, endOfWeek, monthDayWeekday } from "./time.ts";

export type Item = Pick<
  Notice,
  "id" | "category" | "subcategory" | "title" | "department" | "posted_at" | "start_date" | "end_date" | "date_kind" | "closed_after" | "amount_text" | "aid_types" | "target_text" | "url"
>;

export type Tab = "all" | Notice["category"];
export type Aid = "all" | "tuition" | "living" | "none";
export type Kind = "all" | "교내·국가" | "교외" | "근로" | "주거" | "기타";
export type When = "all" | "week" | "month";
export type Filters = { tab: Tab; aid: Aid; kind: Kind; when: When; query: string; sort: "deadline" | "latest"; past: boolean };

export const DEFAULT_FILTERS: Filters = { tab: "all", aid: "all", kind: "all", when: "all", query: "", sort: "deadline", past: false };

export function kindOf(subcategory: string | null): Exclude<Kind, "all"> {
  if (!subcategory) return "기타";
  if (/근로/.test(subcategory)) return "근로";
  if (/주거/.test(subcategory)) return "주거";
  if (/교외/.test(subcategory)) return "교외";
  if (/교내|국가장학|발전기금|동문/.test(subcategory)) return "교내·국가";
  return "기타";
}

/** 끝난 것이 확실한 날. 날짜가 서로 다른 글은 후보 중 가장 늦은 날을 쓴다. */
const closingDate = (item: Item) => item.end_date ?? item.closed_after;

export const isPast = (item: Item, today: string) => (closingDate(item) ?? today) < today;

const OLD_EVENT_DAYS = 60;

/** 날짜를 모르는 채 올라온 지 60일이 지난 행사. 끝났다고 확인된 것은 아니라서 기본 목록에서만 숨긴다. */
export const isOldUndatedEvent = (item: Item, today: string) =>
  item.category === "event" &&
  !item.end_date &&
  !item.start_date &&
  !item.closed_after &&
  daysUntil(today, item.posted_at.slice(0, 10)) > OLD_EVENT_DAYS;

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, "");

function matchesAid(item: Item, aid: Aid) {
  if (aid === "all") return true;
  return aid === "none" ? item.aid_types.length === 0 : item.aid_types.includes(aid);
}

export function filterItems(items: Item[], filters: Filters, today: string): Item[] {
  const words = filters.query.split(/\s+/).map(normalize).filter(Boolean);
  const until = filters.when === "week" ? endOfWeek(today) : `${today.slice(0, 7)}-31`;
  return items.filter((item) => {
    if (filters.tab !== "all" && item.category !== filters.tab) return false;
    if (!filters.past && (isPast(item, today) || isOldUndatedEvent(item, today))) return false;
    if (filters.tab === "scholarship") {
      if (filters.kind !== "all" && kindOf(item.subcategory) !== filters.kind) return false;
      if (!matchesAid(item, filters.aid)) return false;
    }
    if (filters.tab === "event" && filters.when !== "all") {
      if (!item.end_date || (item.start_date ?? item.end_date) > until) return false;
    }
    const text = normalize([item.title, item.department, item.subcategory, item.amount_text, item.target_text].filter(Boolean).join(" "));
    return words.every((word) => text.includes(word));
  });
}

/** 정렬 기준일. 이미 시작한 행사는 오늘로 본다. */
function sortDate(item: Item, today: string) {
  if (item.date_kind === "event" && item.start_date) return item.start_date > today ? item.start_date : today;
  return item.end_date ?? "";
}

export type Group = { key: "week" | "later" | "unknown" | "past" | "latest"; title: string; items: Item[] };

export function groupItems(items: Item[], sort: Filters["sort"], today: string): Group[] {
  const latest = [...items].sort((a, b) => b.posted_at.localeCompare(a.posted_at));
  if (sort === "latest") return latest.length ? [{ key: "latest", title: "최근에 올라온 순서", items: latest }] : [];

  const sunday = endOfWeek(today);
  const groups: Record<"week" | "later" | "unknown" | "past", Item[]> = { week: [], later: [], unknown: [], past: [] };
  for (const item of latest) {
    if (isPast(item, today)) groups.past.push(item);
    else if (!item.end_date) groups.unknown.push(item);
    else if (item.date_kind === "deadline" && item.end_date <= sunday) groups.week.push(item);
    else groups.later.push(item);
  }
  const soonest = (a: Item, b: Item) => sortDate(a, today).localeCompare(sortDate(b, today));
  groups.week.sort(soonest);
  groups.later.sort(soonest);
  groups.past.sort((a, b) => (closingDate(b) ?? "").localeCompare(closingDate(a) ?? ""));

  const result: Group[] = [
    { key: "week", title: "이번 주 마감", items: groups.week },
    { key: "later", title: "다가오는 일정", items: groups.later },
    { key: "unknown", title: "마감일 원문 확인", items: groups.unknown },
    { key: "past", title: "지난 일정", items: groups.past },
  ];
  return result.filter((group) => group.items.length > 0);
}

/** 날짜 자리에 크게 보이는 말. today가 없으면(자바스크립트가 돌기 전) 남은 날 대신 비워 둔다. */
export function remaining(item: Item, today: string | null): { text: string; urgent: boolean } | null {
  if (!today) return null;
  const isEvent = item.date_kind === "event";
  if (isPast(item, today)) return { text: isEvent ? "끝남" : "마감 지남", urgent: false };
  if (!item.end_date) return null;
  if (isEvent && (item.start_date ?? item.end_date) <= today) {
    return { text: item.end_date === today ? "오늘" : "진행 중", urgent: false };
  }
  const days = daysUntil(isEvent ? (item.start_date ?? item.end_date) : item.end_date, today);
  if (days === 0) return { text: "오늘 마감", urgent: true };
  return { text: `D-${days}`, urgent: !isEvent && days <= 3 };
}

/** "1월 14일(목) 마감" */
export function dateLabel(item: Pick<Item, "date_kind" | "start_date" | "end_date" | "category">): string {
  if (item.date_kind === "start_only" && item.start_date) return `${monthDayWeekday(item.start_date)} 시작, 마감일 원문 확인`;
  if (!item.end_date) return item.category === "event" ? "날짜 원문 확인" : "마감일 원문 확인";
  const end = monthDayWeekday(item.end_date);
  if (item.date_kind !== "event") return `${end} 마감`;
  return `행사일 ${item.start_date ? `${monthDayWeekday(item.start_date)} ~ ${end}` : end}`;
}
