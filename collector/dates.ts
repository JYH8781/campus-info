// 제목에서 날짜를 찾는 규칙 (기획서 7.1)
import type { DateKind, Source } from "./types.ts";

export type TitleDate = {
  kind: DateKind;
  start: string | null;
  end: string | null;
  needsReview: boolean;
  /** 날짜를 찾은 괄호 안의 글자 */
  group: string | null;
};

type Token = { y: number | null; m: number; d: number; from: number; to: number };

const NONE: TitleDate = { kind: "unknown", start: null, end: null, needsReview: false, group: null };
const DAY = 86_400_000;
const RECRUIT = /모집|신청|공모|접수|채용|참가자|참여자/;
const DATE =
  /(?<![\d./])(?:(20\d\d|\d\d)\s*년\s*)?(\d{1,2})\s*월\s*(\d{1,2})\s*일|(?<![\d./])(20\d\d|\d\d)[./]\s?(\d{1,2})[./]\s?(\d{1,2})(?!\d|[./]\d)|(?<![\d./])(\d{1,2})[./](\d{1,2})(?!\d|[./]\d|\s*[만억%점배])/g;

/** 요일 괄호를 지운다. 남겨 두면 괄호 짝이 깨진다. */
export const stripWeekdays = (text: string) => text.replace(/\(\s*[월화수목금토일](?:요일)?\s*\)/g, "");

const iso = (y: number, m: number, d: number): string | null => {
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date.toISOString().slice(0, 10) : null;
};

export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

function findDates(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(DATE)) {
    const [whole, y1, m1, d1, y2, m2, d2, m3, d3] = match;
    const year = y1 ?? y2;
    const m = Number(m1 ?? m2 ?? m3);
    const d = Number(d1 ?? d2 ?? d3);
    const from = match.index;
    // "등록금 2/3"은 날짜가 아니라 3분의 2다.
    if (/등록금\s*$/.test(text.slice(0, from))) continue;
    // 2월 29일도 통과하도록 윤년으로 확인한다.
    if (!iso(2024, m, d)) continue;
    const y = year ? (year.length === 2 ? 2000 + Number(year) : Number(year)) : null;
    tokens.push({ y, m, d, from, to: from + whole.length });
  }
  return tokens;
}

/** base 이후(당일 포함) 처음 오는 날짜 */
function onOrAfter(token: Token, base: string): string | null {
  if (token.y) return iso(token.y, token.m, token.d);
  const year = Number(base.slice(0, 4));
  for (const y of [year, year + 1]) {
    const date = iso(y, token.m, token.d);
    if (date && date >= base) return date;
  }
  return null;
}

/** base 이전(당일 포함) 가장 가까운 날짜 */
function onOrBefore(token: Token, base: string): string | null {
  if (token.y) return iso(token.y, token.m, token.d);
  const year = Number(base.slice(0, 4));
  for (const y of [year, year - 1]) {
    const date = iso(y, token.m, token.d);
    if (date && date <= base) return date;
  }
  return null;
}

/** base에 가장 가까운 날짜. 끝나는 날이 없는 "11/24~"에만 쓴다. */
function nearest(token: Token, base: string): string | null {
  const candidates = [onOrBefore(token, base), onOrAfter(token, base)].filter((x) => x !== null);
  return candidates.sort((a, b) => Math.abs(daysBetween(base, a)) - Math.abs(daysBetween(base, b)))[0] ?? null;
}

export function parseTitleDate(title: string, postedOn: string, source: Source): TitleDate {
  const groups = [...stripWeekdays(title).matchAll(/\(([^()]*)\)/g)].map((m) => m[1]).reverse();
  for (const group of groups) {
    const result = parseGroup(group, title, postedOn, source);
    if (result) return { ...result, group };
  }
  return NONE;
}

function parseGroup(group: string, title: string, postedOn: string, source: Source): TitleDate | null {
  const closing = group.search(/마감|까지/);
  const text = closing >= 0 ? group.slice(0, closing) : group;
  const tokens = findDates(text);
  if (tokens.length === 0) return null;

  const first = tokens[0];
  let last = tokens[tokens.length - 1];
  const tail = text.slice(last.to);

  // "11/26-29"처럼 뒤에 날만 적은 기간
  const dayOnly = tail.match(/^\s*[~\-–]\s*(\d{1,2})\s*일?(?![\d/.:월시])/);
  if (tokens.length === 1 && dayOnly && iso(2024, first.m, Number(dayOnly[1]))) {
    last = { ...first, d: Number(dayOnly[1]) };
    tokens.push(last);
  } else if (closing < 0 && /^\s*일?\s*[~–]/.test(tail)) {
    const start = nearest(first, postedOn);
    return start === null ? null : { kind: "start_only", start, end: null, needsReview: tokens.length > 1, group };
  }

  // 끝나는 날부터 정하고, 시작일은 그보다 앞선 가장 가까운 날로 한다.
  const base = first.y && !last.y ? (iso(first.y, first.m, first.d) ?? postedOn) : postedOn;
  const end = onOrAfter(last, base);
  if (!end) return null;
  const start = tokens.length > 1 ? onOrBefore(first, end) : null;

  const between = tokens.length === 2 && last !== first ? text.slice(first.to, last.from) : "";
  const isRange = tokens.length === 2 && (last.from === first.from || /^\s*일?[^,]*[~\-–]\s*$/.test(between));
  const untilOnly = /[~–]\s*$/.test(text.slice(0, first.from));

  let kind: DateKind = "event";
  if (closing >= 0 || (tokens.length === 1 && untilOnly)) kind = "deadline";
  else if (isRange && source !== "event") {
    kind = source === "scholarship" || RECRUIT.test(title) ? "deadline" : "event";
  }

  const needsReview =
    (tokens.length > 1 && !isRange) ||
    Math.abs(daysBetween(postedOn, end)) > 300 ||
    (start !== null && start > end);
  return { kind, start: start !== null && start > end ? null : start, end, needsReview, group };
}
