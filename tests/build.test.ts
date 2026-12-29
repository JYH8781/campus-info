import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAmount } from "../collector/amount.ts";
import { buildNotice } from "../collector/build.ts";
import type { Source } from "../collector/types.ts";

const build = (id: string, posted: string, title: string, endDate: string | null, contentHtml = "<p>본문이 있는 공지입니다.</p>", source: Source = "scholarship") =>
  buildNotice(
    "sogang",
    source,
    { id, title, postedAt: `${posted}T10:00:00+09:00`, department: "학생지원팀", pinned: false, url: `https://www.sogang.ac.kr/ko/detail/${id}` },
    { title, endDate, contentHtml },
  );

test("제목과 학교 필드가 같으면 날짜를 싣고 제목에서 말머리와 괄호를 뺀다", () => {
  const n = build("552209", "2026-12-24", "[교외] 라성정형기재단 장학생 선발 안내(1/14 마감, 경영/경제, 등록금 전액)", "2027-01-14");
  assert.equal(n.title, "라성정형기재단 장학생 선발 안내");
  assert.equal(n.subcategory, "교외");
  assert.equal(n.end_date, "2027-01-14");
  assert.equal(n.date_source, "field");
  assert.equal(n.amount_text, "등록금 전액");
  assert.equal(n.target_text, "경영/경제");
  assert.equal(n.needs_review, false);
});

test("552196: 제목과 학교 필드가 다르면 날짜를 싣지 않는다", () => {
  const n = build("552196", "2026-12-23", "[교외] 이한열기념사업회 장학생 선발 안내(1/9 마감, 학업장려금 150만원)", "2027-01-10");
  assert.equal(n.needs_review, true);
  assert.equal(n.end_date, null);
  assert.equal(n.date_kind, "unknown");
  assert.doesNotMatch(n.title, /1\/9/);
});

test("날짜가 서로 다르면 더 늦은 날을 끝난 글 판단에만 남긴다", () => {
  const n = build("551715", "2026-10-29", "[교내/국가] 교내장학금 신청 안내(11/30 마감)", "2026-12-07");
  assert.deepEqual([n.end_date, n.closed_after, n.needs_review], [null, "2026-12-07", true]);
  const later = build("552072", "2026-12-15", "[교외] 장학생 선발 안내(1/22 마감)", "2027-01-20");
  assert.equal(later.closed_after, "2027-01-22");
  const startOnly = build("551893", "2026-11-20", "[학자금대출] 사전신청 안내 (11/24~)", "2026-12-31");
  assert.equal(startOnly.closed_after, null);
});

test("551893: 제목이 시작일만 말하면 마감일을 싣지 않는다", () => {
  const n = build("551893", "2026-11-20", "[학자금대출] 2027-1학기 학자금대출 사전신청 안내 (11/24~)", "2026-12-31");
  assert.equal(n.needs_review, true);
  assert.equal(n.end_date, null);
  assert.equal(n.start_date, "2026-11-24");
  assert.equal(n.date_kind, "start_only");
});

test("제목에 날짜가 없으면 학교 필드만 믿지 않는다", () => {
  const guide = build("551636", "2026-10-19", "[교내/국가] ★ 학자금 지원구간 산정체계 개편 안내", "2027-02-28");
  assert.deepEqual([guide.end_date, guide.needs_review], [null, true]);
  const always = build("549916", "2026-04-21", "[교외] ★ 추천서 요청방법 안내", "9999-09-09");
  assert.deepEqual([always.end_date, always.needs_review], [null, false]);
});

test("글자 없이 이미지만 있는 공지를 알아본다", () => {
  assert.equal(build("1", "2026-12-24", "안내", null, '<p><img src="a.jpg">&nbsp;</p>').image_only, true);
  assert.equal(build("1", "2026-12-24", "안내", null).image_only, false);
});

test("연락처는 싣지 않는다", () => {
  const n = build("1", "2026-12-24", "[교외] 안내 문의 a.b@example.com 02-705-0000(1/14 마감, 등록금 문의 010-0000-0000)", null);
  assert.equal(n.amount_text, null);
  assert.equal(n.title, "안내 문의");
});

test("행사는 말머리를 부서로 쓰고 장소가 적힌 괄호는 남긴다", () => {
  const n = build("2", "2026-09-09", "[학군단] 금융 전략 세미나 (9월29일 오후 5시30분, PA관 101호)", null, undefined, "event");
  assert.equal(n.department, "학군단");
  assert.match(n.title, /PA관 101호/);
  assert.deepEqual([n.date_kind, n.end_date, n.date_source], ["event", "2026-09-29", "title"]);
});

test("금액과 대상을 그대로 뽑고 추측하지 않는다", () => {
  const cases: [string, string | null, string | null, string[]][] = [
    ["1/15 마감, 2학년, 등록금 전액 및 학업장려금 연 200만원", "등록금 전액 및 학업장려금 연 200만원", "2학년", ["tuition", "living"]],
    ["1/7 마감, 봉사장학금 300만원", "봉사장학금 300만원", null, []],
    ["1/20 마감, 거주비 전액 무료", "거주비 전액 무료", null, ["living"]],
    ["2/26 마감, 최대 30만엔", "최대 30만엔", null, []],
    ["2/3 마감, 생활비 1,000만원", "생활비 1,000만원", null, ["living"]],
    ["11/26 마감, 구글폼 응답 필수", null, null, []],
    ["1/3 마감", null, null, []],
  ];
  for (const [group, amountText, targetText, aidTypes] of cases) {
    assert.deepEqual(parseAmount(group), { amountText, targetText, aidTypes }, group);
  }
});
