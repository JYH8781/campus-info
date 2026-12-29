import assert from "node:assert/strict";
import { test } from "node:test";
import { parseTitleDate } from "../collector/dates.ts";
import type { DateKind, Source } from "../collector/types.ts";

// 기획서 7.1의 실제 제목. 실패하면 이 표가 아니라 코드를 고친다.
const CASES: [string, Source, string, DateKind, string | null, string | null, boolean?][] = [
  ["2026-12-28", "scholarship", "희망근로기관 신청 (1/3 마감)", "deadline", null, "2027-01-03"],
  ["2026-12-24", "scholarship", "라성정형기재단 장학생 선발 안내(1/14 마감, 경영/경제, 등록금 전액)", "deadline", null, "2027-01-14"],
  ["2026-12-15", "scholarship", "핸쏘꿈 장학생 선발 안내(2/5 마감, 등록금 최대 500만원 및 학업보조금 월 50만원)", "deadline", null, "2027-02-05"],
  ["2026-03-10", "student", "새내기키트 언박싱 이벤트(3.20 마감)", "deadline", null, "2026-03-20"],
  ["2026-12-29", "general", "HUGS 6기 모집 안내(1/4~2/9)", "deadline", "2027-01-04", "2027-02-09"],
  ["2026-12-24", "general", "「고려전」 원문 강독 (~2027.1.5)", "deadline", null, "2027-01-05"],
  ["2026-11-27", "event", "제452회 글로벌 이슈 특강(Special Lecture on Global Issues) (12/2)", "event", null, "2026-12-02"],
  ["2026-11-19", "event", "Art & Technology Conference(11/26-29)", "event", "2026-11-26", "2026-11-29"],
  ["2026-12-15", "scholarship", "(다문화/외국인/동포/난민) 장학생 선발 안내(1/8 마감, ...)", "deadline", null, "2027-01-08"],
  ["2026-10-29", "scholarship", "2027-1 교내장학금(다산,지도교수) 신청 안내(11/30 마감)", "deadline", null, "2026-11-30"],
  ["2026-12-11", "event", "겨울방학 정보검색특강 안내", "unknown", null, null],
  ["2026-09-18", "scholarship", "장영희교수 장학금(10/5 마감, 영문 및 인문사회계열, 등록금 2/3)", "deadline", null, "2026-10-05"],
  ["2026-11-20", "scholarship", "학자금대출 사전신청 안내 (11/24~)", "start_only", "2026-11-24", null],
  ["2026-10-06", "scholarship", "풀브라이트 장학금 설명회 안내(11/6, 오후 12시)", "event", null, "2026-11-06"],
  ["2026-10-27", "general", "교환독서 프로젝트 참여자 모집 (10/26 ~ 11/1)", "deadline", "2026-10-26", "2026-11-01"],
  ["2026-12-15", "general", "어린이 이야기 공모전 안내 (12/15~27/1/15)", "deadline", "2026-12-15", "2027-01-15"],
  ["2026-10-30", "general", "연구원 채용(26.11.08.(일) 17:00 마감)", "deadline", null, "2026-11-08"],
  ["2026-12-02", "general", "학생 공청회 개최 안내(12/4(금) 오후 3시)", "event", null, "2026-12-04"],
  ["2026-09-09", "event", "금융 전략 세미나 (9월29일 오후 5시30분, PA관 101호)", "event", null, "2026-09-29"],
  ["2026-05-06", "event", "김초엽 작가 강연회 (~5/12)", "deadline", null, "2026-05-12"],
  ["2026-09-07", "event", "특강 안내(9/21, 9/28)", "event", "2026-09-21", "2026-09-28", true],
  // 표에는 없지만 실제 게시판과 규칙 4에 나오는 모양
  ["2026-06-16", "event", "인권과 성평등 이야기 운영 안내(~6/22일 18시까지 신청)", "deadline", null, "2026-06-22"],
  ["2026-05-15", "event", "2Days Workshop (05/23 - 05/24)", "event", "2026-05-23", "2026-05-24"],
  ["2026-04-29", "event", "춘계 기념 행사(5/2, 14:00-17:30)", "event", null, "2026-05-02"],
  ["2026-10-27", "scholarship", "집중근로 참여신청 안내 (10/30~11/12)", "deadline", "2026-10-30", "2026-11-12"],
  ["2026-12-20", "scholarship", "장학생 선발(27년 1월 3일 마감)", "deadline", null, "2027-01-03"],
  ["2026-11-25", "scholarship", "학자금대출 신청 (11/24~)", "start_only", "2026-11-24", null],
  // 이미 지난 날이 적혀 있으면 다음 해로 넘어가므로 확인 대상이 된다
  ["2026-10-06", "scholarship", "장학생 선발(10/5 마감)", "deadline", null, "2027-10-05", true],
];

for (const [posted, source, title, kind, start, end, review = false] of CASES) {
  test(`${posted} ${title}`, () => {
    const { group: _, ...actual } = parseTitleDate(title, posted, source);
    assert.deepEqual(actual, { kind, start, end, needsReview: review });
  });
}
