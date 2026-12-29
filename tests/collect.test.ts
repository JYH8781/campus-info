import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, test } from "node:test";
import { collect } from "../collector/collect.ts";
import { describeError } from "../collector/errors.ts";
import * as sogang from "../collector/schools/sogang.ts";
import type { Detail, ListItem, Notice, School } from "../collector/types.ts";

const NOW = new Date("2026-12-30T10:00:00+09:00");
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const item = (id: string, title: string, posted = "2026-12-20"): ListItem => ({
  id, title, postedAt: `${posted}T10:00:00+09:00`, department: "학생지원팀", pinned: false, url: `https://www.sogang.ac.kr/ko/detail/${id}`,
});

const SCHOLARSHIPS = ["1", "2", "3", "4"].map((id) => item(id, `[교외] 장학 ${id}(1/14 마감, 등록금 전액)`));
const EVENTS = [item("9", "[도서관] 특강 (1/20)")];

function fakeSchool(scholarship = SCHOLARSHIPS, details: Record<string, Detail | null | Error> = {}) {
  const reads: string[] = [];
  const school: School = {
    listNotices: async () => ({ scholarship, event: EVENTS }),
    getNotice: async (id) => {
      reads.push(id);
      if (id in details) {
        const value = details[id];
        if (value instanceof Error) throw value;
        return value;
      }
      const found = [...scholarship, ...EVENTS].find((x) => x.id === id);
      return { title: found?.title ?? "", endDate: null, contentHtml: "<p>본문이 있는 공지입니다.</p>" };
    },
  };
  return { school, reads };
}

const tempDir = () => mkdtempSync(join(tmpdir(), "campus-info-"));
const run = (dataDir: string, school: School, now = NOW) =>
  collect({ school, schoolId: "sogang", dataDir, now, log: () => {} });
const load = (dir: string): Notice[] => JSON.parse(readFileSync(join(dir, "notices.json"), "utf8")).items;
const find = (dir: string, id: string) => load(dir).find((n) => n.id === `sogang-${id}`);
const raw = (dir: string) => ["notices.json", "state.json"].map((f) => readFileSync(join(dir, f), "utf8")).join();

async function filled() {
  const dir = tempDir();
  await run(dir, fakeSchool().school);
  return dir;
}

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
const networkError = (code: string) => Object.assign(new TypeError("fetch failed"), { cause: { code } });

const BROKEN: [string, () => Promise<Response>, RegExp][] = [
  ["인터넷 끊김", async () => { throw networkError("ENOTFOUND"); }, /^수집 실패: .*ENOTFOUND/],
  ["인증서 오류", async () => { throw networkError("UNABLE_TO_VERIFY_LEAF_SIGNATURE"); }, /^인증서 오류/],
  ["빈 목록", async () => json({ data: { list: [] } }), /0건/],
  ["JSON이 아닌 응답", async () => new Response("<html>점검 중</html>"), /JSON/],
  ["모양이 바뀐 응답", async () => json({ result: [] }), /모양이 바뀌었다/],
  ["서버 오류", async () => new Response("", { status: 503 }), /503/],
  ["목록 404", async () => new Response("", { status: 404 }), /모양이 바뀌었다/],
];

for (const [name, response, message] of BROKEN) {
  test(`${name}: 이전 데이터를 그대로 둔다`, async () => {
    const dir = await filled();
    const before = raw(dir);
    globalThis.fetch = response as typeof fetch;
    await assert.rejects(run(dir, sogang), (error) => {
      assert.match(describeError(error), message);
      return true;
    });
    assert.equal(raw(dir), before);
  });
}

test("마감 전 항목이 30% 넘게 줄면 저장하지 않는다", async () => {
  const dir = await filled();
  const before = raw(dir);
  const broken = SCHOLARSHIPS.map((x) => ({ ...x, title: "[교외] 날짜 표기가 바뀐 제목" }));
  await assert.rejects(run(dir, fakeSchool(broken).school), /30%/);
  assert.equal(raw(dir), before);
});

test("마감이 지나서 빠진 것은 줄어든 것으로 세지 않는다", async () => {
  const dir = await filled();
  await run(dir, fakeSchool().school, new Date("2027-01-25T10:00:00+09:00"));
  assert.equal(load(dir).length, 5);
});

test("필수 항목이 비면 저장하지 않는다", async () => {
  await assert.rejects(run(tempDir(), fakeSchool([item("5", "")]).school), /필수 항목/);
});

test("글 세 건을 못 읽으면 멈추고, 한 건이면 나머지를 저장한다", async () => {
  const bad = new Error("읽기 실패");
  await assert.rejects(run(tempDir(), fakeSchool(SCHOLARSHIPS, { 1: bad, 2: bad, 3: bad }).school), /멈춘다/);
  const dir = tempDir();
  await run(dir, fakeSchool(SCHOLARSHIPS, { 1: bad }).school);
  assert.equal(load(dir).length, 4);
});

test("같은 날에는 다시 읽지 않고, 다음 날에는 마감 전 글만 읽는다", async () => {
  const dir = await filled();
  const same = fakeSchool();
  await run(dir, same.school);
  assert.deepEqual(same.reads, []);
  const later = fakeSchool();
  await run(dir, later.school, new Date("2027-01-15T10:00:00+09:00"));
  assert.deepEqual(later.reads, ["9"]);
});

test("제목이 바뀐 글은 같은 날에도 다시 읽는다", async () => {
  const dir = await filled();
  const changed = SCHOLARSHIPS.map((x) => (x.id === "1" ? { ...x, title: "[교외] 장학 1(1/20 마감, 등록금 전액)" } : x));
  const { school, reads } = fakeSchool(changed);
  await run(dir, school);
  assert.deepEqual(reads, ["1"]);
  assert.equal(find(dir, "1")?.end_date, "2027-01-20");
});

test("이틀 연속 없을 때만 숨기고, 다시 나타나면 되살린다", async () => {
  const dir = await filled();
  const gone = () => fakeSchool(SCHOLARSHIPS.filter((x) => x.id !== "1"), { 1: null }).school;
  await run(dir, gone(), new Date("2026-12-31T10:00:00+09:00"));
  assert.equal(find(dir, "1")?.removed, false);
  await run(dir, gone(), new Date("2027-01-01T10:00:00+09:00"));
  assert.equal(find(dir, "1")?.removed, true);
  await run(dir, fakeSchool().school, new Date("2027-01-02T10:00:00+09:00"));
  assert.equal(find(dir, "1")?.removed, false);
});

test("사람이 고친 값은 덮어쓰지 않고, 고친 값을 지우면 원래대로 돌아간다", async () => {
  const dir = tempDir();
  const overrides = JSON.stringify({ "sogang-1": { end_date: "2027-01-31" } });
  writeFileSync(join(dir, "overrides.json"), overrides);
  writeFileSync(join(dir, "manual.json"), "[1]");
  const mismatch = { 1: { title: SCHOLARSHIPS[0].title, endDate: "2027-01-15", contentHtml: "" } };
  for (const now of [NOW, new Date("2026-12-31T10:00:00+09:00")]) {
    await run(dir, fakeSchool(SCHOLARSHIPS, mismatch).school, now);
    const n = find(dir, "1");
    assert.deepEqual([n?.end_date, n?.date_kind, n?.date_source, n?.needs_review], ["2027-01-31", "deadline", "manual", false]);
  }
  assert.equal(readFileSync(join(dir, "overrides.json"), "utf8"), overrides);
  assert.equal(readFileSync(join(dir, "manual.json"), "utf8"), "[1]");
  writeFileSync(join(dir, "overrides.json"), "{}");
  await run(dir, fakeSchool(SCHOLARSHIPS, mismatch).school, new Date("2026-12-31T12:00:00+09:00"));
  assert.equal(find(dir, "1")?.needs_review, true);
});
