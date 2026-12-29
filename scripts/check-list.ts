// 0단계 확인용: 장학공지 1쪽을 읽어 글 번호, 올린 시각, 제목만 출력한다.
// 응답에는 작성자 등 다른 정보도 들어 있으므로 통째로 출력하지 않는다.

import { describeError } from "../collector/errors.ts";

const LIST_URL =
  "https://www.sogang.ac.kr/api/api/v1/mainKo/BbsData/boardList?pageNum=1&pageSize=16&bbsConfigFk=141";

type Notice = { pkId: number | string; regDate: string; title: string };

// 응답 안에서 글 목록(pkId와 title이 있는 배열)을 찾는다.
function findNotices(value: unknown): Notice[] | null {
  if (Array.isArray(value)) {
    const first = value[0];
    return first && typeof first === "object" && "pkId" in first && "title" in first
      ? (value as Notice[])
      : null;
  }
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) {
      const found = findNotices(child);
      if (found) return found;
    }
  }
  return null;
}

async function main() {
  const response = await fetch(LIST_URL, {
    headers: { "User-Agent": "campus-info-collector/0.1", Accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`학교 서버 응답 코드 ${response.status}`);

  const text = await response.text();
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new Error(`JSON이 아닌 응답 (${response.headers.get("content-type")}, ${text.length}자)`);
  }

  const notices = findNotices(body);
  if (!notices) throw new Error("응답에서 글 목록을 찾지 못했다");

  console.log(`장학공지 1쪽: ${notices.length}건`);
  for (const { pkId, regDate, title } of notices) {
    console.log(`${pkId}\t${regDate}\t${title.trim()}`);
  }
}

main().catch((error: unknown) => {
  console.error(describeError(error));
  process.exitCode = 1;
});
