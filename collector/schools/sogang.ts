// 서강대만의 차이는 모두 이 파일 안에 둔다. 밖으로는 listNotices와 getNotice만 내놓는다.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import type { Detail, ListItem, Source } from "../types.ts";

// 학교가 중단을 요청하면 해당 게시판의 enabled를 false로 바꾼다.
// 일반공지 두 곳은 채용·보안 공지가 섞여 있어, AI 분류를 붙일 때 켠다.
const BOARDS: { source: Source; fk: number; enabled: boolean }[] = [
  { source: "scholarship", fk: 141, enabled: true },
  { source: "event", fk: 142, enabled: true },
  { source: "general", fk: 1, enabled: false },
  { source: "student", fk: 34, enabled: false },
];

const API = "https://www.sogang.ac.kr/api/api/v1/mainKo/BbsData";
const USER_AGENT = "campus-info-collector/0.1 (+https://github.com/JYH8781/campus-info)";
const DEPARTMENT = /(?:팀|처|센터|실|원|단|소|과|부|관|대학|대학원)$/;

let lastRequest = 0;

/** 글이 없으면(404) null. 개발할 때는 COLLECT_CACHE 폴더에 저장해 둔 응답을 다시 쓴다. */
async function getJson(url: string): Promise<any> {
  const cacheDir = process.env.COLLECT_CACHE;
  const cacheFile = cacheDir && join(cacheDir, `${new URL(url).search.slice(1)}.json`);
  if (cacheFile && existsSync(cacheFile)) return JSON.parse(readFileSync(cacheFile, "utf8"));
  const body = await request(url);
  if (cacheFile && body) {
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(cacheFile, JSON.stringify(body));
  }
  return body;
}

async function request(url: string): Promise<any> {
  // 학교 서버에 부담을 주지 않도록 요청 사이에 1초를 쉰다.
  await sleep(Math.max(0, lastRequest + 1000 - Date.now()));
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(20_000),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`학교 서버 응답 코드 ${response.status}`);
    return await response.json();
  } finally {
    lastRequest = Date.now();
  }
}

const postedAt = (value: string) =>
  value.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, "$1-$2-$3T$4:$5:$6+09:00");

export async function listNotices(): Promise<Partial<Record<Source, ListItem[]>>> {
  const result: Partial<Record<Source, ListItem[]>> = {};
  for (const { source, fk, enabled } of BOARDS) {
    if (!enabled) continue;
    const body = await getJson(`${API}/boardList?pageNum=1&pageSize=100&bbsConfigFk=${fk}`);
    const list = body?.data?.list;
    if (!Array.isArray(list)) throw new Error(`${source} 목록의 모양이 바뀌었다`);
    result[source] = list.map((row: any) => ({
      id: String(row.pkId ?? ""),
      title: String(row.title ?? "").trim(),
      postedAt: postedAt(String(row.regDate ?? "")),
      // 부서 이름처럼 생기지 않은 값은 사람 이름일 수 있어 싣지 않는다.
      department: DEPARTMENT.test(row.userName ?? "") ? row.userName : null,
      pinned: row.isTop === "Y",
      url: `https://www.sogang.ac.kr/ko/detail/${row.pkId}`,
    }));
  }
  return result;
}

export async function getNotice(id: string): Promise<Detail | null> {
  const body = await getJson(`${API}?pkId=${id}`);
  if (body === null) return null;
  if (typeof body !== "object" || !("data" in body)) throw new Error("상세의 모양이 바뀌었다");
  const data = body.data;
  if (!data || data.del === "Y") return null;
  if (String(data.pkId) !== id) throw new Error("다른 글이 돌아왔다");
  const end = /^\d{8}$/.test(data.edate ?? "") ? data.edate.replace(/(\d{4})(\d\d)(\d\d)/, "$1-$2-$3") : null;
  return { title: String(data.title ?? "").trim(), endDate: end, contentHtml: String(data.content ?? "") };
}
