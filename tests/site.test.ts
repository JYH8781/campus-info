import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { DEFAULT_FILTERS, dateLabel, filterItems, groupItems, type Item, kindOf, remaining } from "../lib/list.ts";
import { daysUntil, endOfWeek, isStale, koreanToday } from "../lib/time.ts";

const item = (id: string, over: Partial<Item> = {}): Item => ({
  id, category: "scholarship", subcategory: "교외", title: `장학 ${id}`, department: "학생지원팀", posted_at: "2026-12-20T10:00:00+09:00",
  start_date: null, end_date: "2027-01-14", date_kind: "deadline", closed_after: null, amount_text: null, aid_types: [], target_text: null, url: "https://example.com", ...over,
});
const TODAY = "2026-12-30"; // 수요일
const ids = (items: Item[]) => items.map((x) => x.id).join();

test("한국 자정을 넘기면 날짜가 바뀌고 남은 날이 하루 준다", () => {
  const before = koreanToday(new Date("2026-12-30T23:59:59+09:00"));
  const after = koreanToday(new Date("2026-12-31T00:00:00+09:00"));
  assert.deepEqual([before, after], ["2026-12-30", "2026-12-31"]);
  assert.deepEqual([daysUntil("2027-01-02", before), daysUntil("2027-01-02", after)], [3, 2]);
});

test("기기 시간대가 달라도 한국 날짜로 계산한다", () => {
  const code = `import {koreanToday,daysUntil,endOfWeek,monthDayWeekday} from "./lib/time.ts";
    const t=koreanToday(new Date("2026-12-30T15:30:00Z"));console.log(t,daysUntil("2027-01-03",t),endOfWeek(t),monthDayWeekday("2027-01-03"))`;
  for (const TZ of ["America/Los_Angeles", "Asia/Seoul", "Pacific/Kiritimati", "Europe/London"]) {
    const out = execFileSync(process.execPath, ["--input-type=module-typescript", "-e", code], { env: { ...process.env, TZ }, encoding: "utf8" });
    assert.equal(out.trim(), "2026-12-31 3 2027-01-03 1월 3일(일)", TZ);
  }
});

test("한 주는 일요일에 끝난다", () => {
  assert.equal(endOfWeek("2026-12-30"), "2027-01-03");
  assert.equal(endOfWeek("2027-01-03"), "2027-01-03");
  assert.equal(endOfWeek("2027-01-04"), "2027-01-10");
});

test("마감 당일에는 숫자 대신 오늘 마감이라고 쓴다", () => {
  assert.deepEqual(remaining(item("1", { end_date: TODAY }), TODAY), { text: "오늘 마감", urgent: true });
  assert.equal(remaining(item("1", { end_date: "2027-01-02" }), TODAY)?.text, "D-3");
  assert.equal(remaining(item("1", { end_date: "2026-12-29" }), TODAY)?.text, "마감 지남");
  assert.equal(remaining(item("1", { end_date: null }), TODAY), null);
  assert.equal(remaining(item("1"), null), null);
});

test("행사는 마감과 구분해 쓴다", () => {
  const event = item("1", { category: "event", date_kind: "event", start_date: "2026-12-29", end_date: "2027-01-02" });
  assert.equal(remaining(event, TODAY)?.text, "진행 중");
  assert.equal(dateLabel(event), "행사일 12월 29일(화) ~ 1월 2일(토)");
  assert.equal(dateLabel(item("1")), "1월 14일(목) 마감");
  assert.equal(dateLabel(item("1", { end_date: null, date_kind: "unknown" })), "마감일 원문 확인");
  assert.equal(dateLabel(item("1", { end_date: null, start_date: "2026-11-24", date_kind: "start_only" })), "11월 24일(화) 시작, 마감일 원문 확인");
});

test("마감순으로 묶고 지난 글은 숨긴다", () => {
  const items = [
    item("later", { end_date: "2027-01-20" }),
    item("sunday", { end_date: "2027-01-03" }),
    item("today", { end_date: TODAY }),
    item("past", { end_date: "2026-12-29" }),
    item("unknown", { end_date: null, date_kind: "unknown" }),
    item("event", { category: "event", date_kind: "event", end_date: "2027-01-02" }),
  ];
  const groups = groupItems(filterItems(items, DEFAULT_FILTERS, TODAY), "deadline", TODAY);
  assert.deepEqual(groups.map((g) => [g.key, ids(g.items)]), [["week", "today,sunday"], ["later", "event,later"], ["unknown", "unknown"]]);
  const all = groupItems(filterItems(items, { ...DEFAULT_FILTERS, past: true }, TODAY), "deadline", TODAY);
  assert.equal(all.at(-1)?.key, "past");
});

test("날짜가 서로 다른 글은 후보가 모두 지났을 때만 지난 글이다", () => {
  const conflict = (closed_after: string) => item("x", { end_date: null, date_kind: "unknown", closed_after });
  const keys = (x: Item, past = false) => groupItems(filterItems([x], { ...DEFAULT_FILTERS, past }, TODAY), "deadline", TODAY).map((g) => g.key);
  assert.deepEqual(keys(conflict("2026-12-29")), []);
  assert.deepEqual(keys(conflict("2026-12-29"), true), ["past"]);
  assert.equal(remaining(conflict("2026-12-29"), TODAY)?.text, "마감 지남");
  for (const date of [TODAY, "2027-01-10"]) {
    assert.deepEqual(keys(conflict(date)), ["unknown"], date);
    assert.equal(remaining(conflict(date), TODAY), null);
  }
});

test("날짜를 모르는 행사는 60일까지 보이고 61일째부터 기본 목록에서 숨는다", () => {
  const undated = (posted: string, over: Partial<Item> = {}) =>
    item("x", { category: "event", end_date: null, date_kind: "unknown", posted_at: `${posted}T23:00:00+09:00`, ...over });
  const count = (x: Item, past = false) => filterItems([x], { ...DEFAULT_FILTERS, past }, TODAY).length;
  const [day60, day61] = ["2026-10-31", "2026-10-30"];
  assert.equal(count(undated(day60)), 1);
  assert.equal(count(undated(day61)), 0);
  // 끝난 것으로 다루지 않으므로 지난 일정이 아니라 원문 확인에 나온다.
  assert.equal(count(undated(day61), true), 1);
  assert.deepEqual(groupItems([undated(day61)], "deadline", TODAY).map((g) => g.key), ["unknown"]);
  assert.equal(remaining(undated(day61), TODAY), null);
  assert.equal(dateLabel(undated(day61)), "날짜 원문 확인");
  // 장학금과, 시작일이나 후보 날짜가 있는 행사는 숨기지 않는다.
  assert.equal(count(undated(day61, { category: "scholarship" })), 1);
  assert.equal(count(undated(day61, { start_date: "2026-11-24", date_kind: "start_only" })), 1);
  assert.equal(count(undated(day61, { closed_after: TODAY })), 1);
});

test("금액, 분류, 기간, 검색으로 거른다", () => {
  const items = [
    item("both", { aid_types: ["tuition", "living"], amount_text: "등록금 전액 및 생활비" }),
    item("none", { subcategory: "국가근로" }),
    item("soon", { category: "event", date_kind: "event", end_date: "2027-01-02" }),
    item("far", { category: "event", date_kind: "event", end_date: "2027-02-02" }),
  ];
  const pick = (over: object) => ids(filterItems(items, { ...DEFAULT_FILTERS, ...over }, TODAY));
  assert.equal(pick({ tab: "scholarship", aid: "living" }), "both");
  assert.equal(pick({ tab: "scholarship", aid: "none" }), "none");
  assert.equal(pick({ tab: "scholarship", kind: "근로" }), "none");
  assert.equal(pick({ tab: "event", when: "week" }), "soon");
  assert.equal(pick({ query: "등록금전액" }), "both");
  assert.equal(pick({ query: "없는말" }), "");
  assert.deepEqual(["교내/국가", "발전기금", "국가근로", "주거지원", "대청교", null].map(kindOf), ["교내·국가", "교내·국가", "근로", "주거", "기타", "기타"]);
});

test("이틀을 넘겨야 늦어진다고 알린다", () => {
  const updated = "2026-12-28T10:00:00Z";
  assert.equal(isStale(updated, new Date("2026-12-30T10:00:00Z")), false);
  assert.equal(isStale(updated, new Date("2026-12-30T10:00:01Z")), true);
});
