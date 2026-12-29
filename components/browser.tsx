"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { type Aid, dateLabel, DEFAULT_FILTERS, filterItems, type Filters, type Group, groupItems, type Item, type Kind, remaining, type Tab, type When } from "../lib/list.ts";
import { Chips } from "./chips.tsx";
import { useToday } from "./today.tsx";

const TABS: { value: Tab; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "scholarship", label: "장학금" },
  { value: "event", label: "행사" },
  { value: "benefit", label: "혜택" },
];
const AIDS: { value: Aid; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "living", label: "생활비" },
  { value: "tuition", label: "등록금" },
  { value: "none", label: "분류 안 됨" },
];
const KINDS = (["all", "교내·국가", "교외", "근로", "주거", "기타"] as Kind[]).map((value) => ({ value, label: value === "all" ? "전체" : value }));
const WHENS: { value: When; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "week", label: "이번 주" },
  { value: "month", label: "이번 달" },
];
const CATEGORY = { scholarship: "장학금", event: "행사", benefit: "혜택" };
export const FILTER_KEY = "list-filters";

function readFilters(search: string, tabs: typeof TABS): Filters {
  const params = new URLSearchParams(search);
  const pick = <T extends string>(key: string, options: { value: T }[], fallback: T) =>
    options.find((option) => option.value === params.get(key))?.value ?? fallback;
  return {
    tab: pick("tab", tabs, "all"),
    aid: pick("aid", AIDS, "all"),
    kind: pick("kind", KINDS, "all"),
    when: pick("when", WHENS, "all"),
    query: params.get("query") ?? "",
    sort: params.get("sort") === "latest" ? "latest" : "deadline",
    past: params.get("past") === "true",
  };
}

function toSearch(filters: Filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== DEFAULT_FILTERS[key as keyof Filters]) params.set(key, String(value));
  }
  return params.size ? `?${params}` : "";
}

export function Browser({ items, builtOn }: { items: Item[]; builtOn: string }) {
  const now = useToday();
  // 자바스크립트가 돌기 전에는 마지막 업데이트 날을 기준으로 지난 글만 뺀다.
  const today = now ?? builtOn;
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  // 혜택이 한 건도 없으면 탭을 빼고, 들어오면 다시 보인다.
  const hasBenefit = items.some((item) => item.category === "benefit");
  const tabs = hasBenefit ? TABS : TABS.filter((tab) => tab.value !== "benefit");

  // 주소에 담긴 조건은 페이지를 만들 때 알 수 없어서 열린 뒤에 읽는다.
  useEffect(() => setFilters(readFilters(window.location.search, tabs)), [hasBenefit]);

  const change = (next: Partial<Filters>) => {
    const merged = { ...filters, ...next };
    setFilters(merged);
    const search = toSearch(merged);
    window.history.replaceState(null, "", `/${search}`);
    sessionStorage.setItem(FILTER_KEY, search);
  };

  const shown = filterItems(items, filters, today);
  const groups = groupItems(shown, filters.sort, today);
  const unsorted =
    filters.tab === "scholarship" && (filters.aid === "living" || filters.aid === "tuition")
      ? filterItems(items, { ...filters, aid: "none" }, today).length
      : 0;
  const noWeek = filters.sort === "deadline" && filters.tab !== "event" && shown.length > 0 && groups[0].key !== "week";

  return (
    <>
      <div className="space-y-4">
        <label className="block">
          <span className="sr-only">검색</span>
          <input
            type="search"
            value={filters.query}
            onChange={(event) => change({ query: event.target.value })}
            placeholder="장학금 이름, 학과, 부서로 찾기"
            className="min-h-12 w-full rounded-xl border border-[#7c8881] px-4 text-base placeholder:text-muted"
          />
        </label>
        <Chips strong legend="종류" name="tab" options={tabs} value={filters.tab} onChange={(tab) => change({ tab })} />
        {filters.tab === "scholarship" && (
          <>
            <Chips legend="어디에 쓰는 돈" name="aid" options={AIDS} value={filters.aid} onChange={(aid) => change({ aid })} />
            <Chips legend="장학금 종류" name="kind" options={KINDS} value={filters.kind} onChange={(kind) => change({ kind })} />
          </>
        )}
        {filters.tab === "event" && <Chips legend="기간" name="when" options={WHENS} value={filters.when} onChange={(when) => change({ when })} />}
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[0.9375rem]">
            <input type="checkbox" className="size-5 accent-pine" checked={filters.past} onChange={(event) => change({ past: event.target.checked })} />
            지난 글도 보기
          </label>
          <label className="flex items-center gap-2 text-[0.9375rem]">
            <span className="text-muted">정렬</span>
            <select
              value={filters.sort}
              onChange={(event) => change({ sort: event.target.value as Filters["sort"] })}
              className="min-h-11 rounded-lg border border-[#7c8881] bg-white px-2 text-ink"
            >
              <option value="deadline">마감순</option>
              <option value="latest">최신순</option>
            </select>
          </label>
        </div>
      </div>

      <p role="status" className="mt-3 text-sm text-muted">
        {shown.length}건
      </p>
      {unsorted > 0 && (
        <p className="mt-1 text-sm text-muted">
          금액이 분류되지 않은 장학금 {unsorted}건은 빠져 있어요.{" "}
          <button type="button" onClick={() => change({ aid: "none" })} className="min-h-11 cursor-pointer font-semibold text-pine underline underline-offset-4">
            따로 보기
          </button>
        </p>
      )}
      <noscript>
        <p className="mt-3 rounded-lg bg-tint px-4 py-3 text-sm">남은 날, 검색, 필터는 자바스크립트를 켜야 쓸 수 있어요. 날짜와 원문 링크는 그대로 볼 수 있어요.</p>
      </noscript>

      {noWeek && <p className="mt-6 rounded-xl bg-tint px-4 py-4 text-[0.9375rem]">이번 주에 마감되는 공지가 없어요.</p>}
      {groups.map((group) => (
        <Section key={group.key} group={group} today={now} eventsOnly={filters.tab === "event"} />
      ))}
      {shown.length === 0 && <Empty reset={() => change(DEFAULT_FILTERS)} />}
    </>
  );
}

function Section({ group, today, eventsOnly }: { group: Group; today: string | null; eventsOnly: boolean }) {
  const title = group.key === "unknown" && eventsOnly ? "날짜 원문 확인" : group.title;
  return (
    <section className="mt-7">
      <h2 className={`flex items-baseline gap-2 border-b-2 pb-2 text-lg font-bold ${group.key === "week" ? "border-alert text-alert" : "border-ink"}`}>
        {title} <span className="text-base font-medium tabular-nums">{group.items.length}</span>
      </h2>
      <ul>
        {group.items.map((item) => (
          <Row key={item.id} item={item} today={today} />
        ))}
      </ul>
    </section>
  );
}

function Row({ item, today }: { item: Item; today: string | null }) {
  const left = remaining(item, today);
  const details = [CATEGORY[item.category], item.category === "scholarship" ? item.subcategory : null, item.department].filter(Boolean).join(" · ");
  return (
    <li className="border-b border-line">
      <Link href={`/n/${item.id}`} className="grid grid-cols-[4rem_1fr] gap-x-3 py-4 hover:bg-tint">
        <span className={`text-lg leading-6 font-extrabold tabular-nums ${left?.urgent ? "text-alert" : left ? "text-pine" : "text-muted"}`}>
          {left?.text ?? (item.end_date ? "" : "확인")}
        </span>
        <span className="min-w-0">
          <span className="block text-[1.0625rem] leading-6 font-semibold">{item.title}</span>
          <span className="mt-1 block text-[0.9375rem]">
            {left && !item.end_date ? "날짜는 원문 확인" : dateLabel(item)}
            {left?.text === "오늘 마감" && <span className="font-semibold text-alert"> · 시각은 원문 확인</span>}
          </span>
          {item.target_text && <span className="block text-[0.9375rem]">대상 {item.target_text}</span>}
          {item.amount_text && <span className="block text-[0.9375rem]">{item.amount_text}</span>}
          <span className="mt-1 block text-sm text-muted">{details}</span>
        </span>
      </Link>
    </li>
  );
}

function Empty({ reset }: { reset: () => void }) {
  return (
    <div className="mt-6 rounded-xl bg-tint px-4 py-8 text-center">
      <p className="font-semibold">조건에 맞는 공지가 없어요.</p>
      <p className="mt-1 text-sm text-muted">검색어를 줄이거나 필터를 풀어 보세요.</p>
      <button type="button" onClick={reset} className="mt-4 min-h-11 cursor-pointer rounded-lg border border-pine px-4 font-semibold text-pine">
        전체 보기
      </button>
    </div>
  );
}
