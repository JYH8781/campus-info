// 공개되는 파일에 연락처, 담당자 이름, 본문이 들어가지 않는지 막는다.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { hasContact } from "../collector/privacy.ts";

const ALLOWED = [
  "id", "school", "source", "category", "subcategory", "title", "department", "posted_at", "start_date", "end_date",
  "date_kind", "date_source", "amount_text", "aid_types", "target_text", "how_to_apply", "summary", "image_only",
  "needs_review", "review_reason", "closed_after", "removed", "url", "content_hash",
];

test("연락처 모양을 알아본다", () => {
  for (const text of ["a@b.ac.kr", "02-705-0000", "02) 705-0000", "705-0000", "010-0000-0000", "01000000000"]) {
    assert.equal(hasContact(text), true, text);
  }
  for (const text of ["2026-12-30T10:00:00+09:00", "생활비 1,000만원", "2027-1학기", "https://www.sogang.ac.kr/ko/detail/552209"]) {
    assert.equal(hasContact(text), false, text);
  }
});

for (const name of readdirSync("data").filter((x) => x.endsWith(".json"))) {
  test(`data/${name}에 연락처가 없다`, () => {
    const visit = (value: unknown): void => {
      if (typeof value === "string") assert.equal(hasContact(value), false, value);
      else if (value && typeof value === "object") Object.values(value).forEach(visit);
    };
    visit(JSON.parse(readFileSync(`data/${name}`, "utf8")));
  });
}

test("notices.json에는 정해 둔 항목만 있고 긴 글이 없다", { skip: !existsSync("data/notices.json") }, () => {
  for (const notice of JSON.parse(readFileSync("data/notices.json", "utf8")).items) {
    assert.deepEqual(Object.keys(notice).filter((key) => !ALLOWED.includes(key)), []);
    for (const value of Object.values(notice)) if (typeof value === "string") assert.ok(value.length <= 300, notice.id);
  }
});
