// 저장 전 검사 (기획서 7.4). 문제가 하나라도 있으면 저장하지 않는다.
import type { ListItem, Notice, Source } from "./types.ts";

export const isOpen = (notice: Notice, today: string) =>
  !notice.removed && notice.end_date !== null && notice.end_date >= today;

export function validate(
  lists: Partial<Record<Source, ListItem[]>>,
  previous: Notice[],
  next: Notice[],
  today: string,
): string[] {
  const problems: string[] = [];
  for (const source of ["scholarship", "event"] as const) {
    if (lists[source]?.length === 0) problems.push(`${source} 게시판에서 읽은 글이 0건이다`);
  }

  const before = previous.filter((n) => isOpen(n, today)).length;
  const after = next.filter((n) => isOpen(n, today)).length;
  if (after < before * 0.7) problems.push(`마감 전 항목이 ${before}건에서 ${after}건으로 30% 넘게 줄었다`);

  const ids = new Set<string>();
  for (const n of next) {
    if (!/^[a-z]+-\d+$/.test(n.id) || !n.title || !n.url || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+09:00$/.test(n.posted_at)) {
      problems.push(`필수 항목이 비었거나 모양이 다르다: ${n.id || "(번호 없음)"}`);
    }
    if (n.start_date && n.end_date && n.start_date > n.end_date) problems.push(`시작일이 끝나는 날보다 늦다: ${n.id}`);
    if (ids.has(n.id)) problems.push(`같은 글이 두 번 들어 있다: ${n.id}`);
    ids.add(n.id);
  }
  return problems;
}
