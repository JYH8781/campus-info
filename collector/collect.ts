// 수집의 전체 흐름: 읽기 → 정리 → 검사 → 저장. 학교별 차이는 모른다.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildNotice, hash } from "./build.ts";
import { daysBetween, parseTitleDate } from "./dates.ts";
import { describeError } from "./errors.ts";
import type { Detail, ListItem, Notice, School, Source } from "./types.ts";
import { isOpen, validate } from "./validate.ts";

const RECENT_DAYS = 90;
const MAX_FAILURES = 3;

/** 글마다 기억하는 것: 읽을 때의 제목, 마지막으로 확인한 날, 처음 없어진 날, 사람이 고쳤는지 */
type State = Record<string, { title: string; checked: string; missing?: string; overridden?: true }>;
type Override = Partial<Pick<Notice, "title" | "subcategory" | "start_date" | "end_date" | "date_kind" | "amount_text" | "aid_types" | "target_text" | "how_to_apply" | "summary" | "removed">>;

const read = <T>(path: string, fallback: T): T =>
  existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : fallback;

/** 쓰다가 멈춰도 기존 파일이 깨지지 않게 임시 파일에 쓴 뒤 바꾼다. */
function write(path: string, value: unknown) {
  writeFileSync(`${path}.tmp`, `${JSON.stringify(value, null, 2)}\n`);
  renameSync(`${path}.tmp`, path);
}

export const koreanDate = (now: Date) => now.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });

function applyOverride(notice: Notice, override: Override): Notice {
  const next = { ...notice, ...override };
  if ("end_date" in override || "start_date" in override || "date_kind" in override) {
    if (override.end_date && !override.date_kind && !["deadline", "event"].includes(notice.date_kind)) {
      next.date_kind = "deadline";
    }
    next.date_source = "manual";
    next.needs_review = false;
    next.review_reason = null;
    next.closed_after = null;
  }
  return next;
}

export async function collect(options: {
  school: School;
  schoolId: string;
  dataDir: string;
  now?: Date;
  log?: (message: string) => void;
}) {
  const { school, schoolId, dataDir, now = new Date(), log = console.log } = options;
  const today = koreanDate(now);
  const file = (name: string) => join(dataDir, name);

  const previous = read<{ items: Notice[] }>(file("notices.json"), { items: [] }).items;
  const state: State = structuredClone(read<State>(file("state.json"), {}));
  // 사람이 고치는 파일이라 읽기만 한다.
  const overrides = read<Record<string, Override>>(file("overrides.json"), {});

  const lists = await school.listNotices();
  const notices = new Map(previous.map((n) => [n.id, n]));
  const recent = (postedAt: string) => daysBetween(postedAt.slice(0, 10), today) <= RECENT_DAYS;
  const watching = (n: Notice) => isOpen(n, today) || (n.end_date === null && recent(n.posted_at));

  // 읽을 글 고르기: 새 글, 제목이 바뀐 글, 하루 한 번 다시 볼 마감 전 글
  const targets: { source: Source; item: ListItem }[] = [];
  const listed = new Set<string>();
  for (const [source, items] of Object.entries(lists) as [Source, ListItem[]][]) {
    for (const item of items) {
      const id = `${schoolId}-${item.id}`;
      if (listed.has(id)) continue;
      listed.add(id);
      const known = state[id];
      const saved = notices.get(id);
      const titleEnd = parseTitleDate(item.title, item.postedAt.slice(0, 10), source).end;
      const wanted = known
        ? known.title !== hash(item.title) ||
          (known.overridden && !overrides[id]) ||
          (saved && watching(saved) && known.checked !== today) ||
          (known.missing && known.checked !== today)
        : recent(item.postedAt) || item.pinned || (titleEnd !== null && titleEnd >= today);
      if (wanted) targets.push({ source, item });
    }
  }
  // 목록에서 밀려났거나 사라진 마감 전 글도 확인한다.
  for (const n of previous) {
    if (n.school !== schoolId || listed.has(n.id) || !lists[n.source] || state[n.id]?.checked === today) continue;
    if (!watching(n) && !(n.removed && recent(n.posted_at))) continue;
    const item = { id: n.id.slice(schoolId.length + 1), title: "", postedAt: n.posted_at, department: n.department, pinned: false, url: n.url };
    targets.push({ source: n.source, item });
  }

  let readCount = 0;
  let failures = 0;
  const missing: string[] = [];
  for (const { source, item } of targets) {
    const id = `${schoolId}-${item.id}`;
    let detail: Detail | null;
    try {
      detail = await school.getNotice(item.id);
    } catch (error) {
      failures += 1;
      log(`${id} 읽기 실패. 다음 실행 때 다시 읽는다. ${describeError(error)}`);
      if (failures >= MAX_FAILURES) throw new Error(`글 ${failures}건을 읽지 못해 멈춘다`, { cause: (error as Error).cause });
      continue;
    }
    if (!detail) {
      missing.push(id);
      continue;
    }
    readCount += 1;
    const notice = buildNotice(schoolId, source, item, detail);
    state[id] = { title: hash(item.title || detail.title), checked: today };
    if (notices.has(id) || recent(notice.posted_at) || isOpen(notice, today)) notices.set(id, notice);
  }

  // 다른 글은 읽히는데 이 글만 이틀 연속 없을 때 숨긴다.
  if (readCount > 0) {
    for (const id of missing) {
      const saved = notices.get(id);
      if (!saved) continue;
      const since = state[id]?.missing;
      state[id] = { ...state[id], checked: today, missing: since ?? today };
      if (since && since < today) notices.set(id, { ...saved, removed: true });
    }
  }

  for (const [id, override] of Object.entries(overrides)) {
    const notice = notices.get(id);
    if (!notice) continue;
    notices.set(id, applyOverride(notice, override));
    state[id] = { ...state[id], overridden: true };
  }

  const items = [...notices.values()].sort((a, b) => b.posted_at.localeCompare(a.posted_at) || b.id.localeCompare(a.id));
  const problems = validate(lists, previous, items, today);
  if (problems.length > 0) throw new Error(`저장 전 검사에 걸려 이전 데이터를 유지한다\n- ${problems.join("\n- ")}`);

  mkdirSync(dataDir, { recursive: true });
  write(file("state.json"), state);
  write(file("notices.json"), { updated_at: now.toISOString(), items });
  const review = items.filter((n) => n.needs_review).length;
  log(`저장 완료: 전체 ${items.length}건, 마감 전 ${items.filter((n) => isOpen(n, today)).length}건, 확인 필요 ${review}건, 이번에 읽은 글 ${readCount}건`);
}
