"use client";

import { useSyncExternalStore } from "react";
import { type Item, remaining } from "../lib/list.ts";
import { isStale, koreanToday } from "../lib/time.ts";

function subscribe(update: () => void) {
  const timer = setInterval(update, 30_000);
  document.addEventListener("visibilitychange", update);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", update);
  };
}

/** 한국 시간의 오늘. 자정을 넘기면 저절로 바뀐다. 페이지를 만들 때는 null이다. */
export const useToday = () => useSyncExternalStore<string | null>(subscribe, () => koreanToday(new Date()), () => null);

export function StaleNotice({ updatedAt }: { updatedAt: string }) {
  const stale = useSyncExternalStore(subscribe, () => isStale(updatedAt, new Date()), () => false);
  if (!stale) return null;
  return (
    <p role="status" className="mb-3 rounded-lg bg-alert-tint px-4 py-3 text-sm font-medium text-alert">
      업데이트가 늦어지고 있어요. 원문을 확인하세요.
    </p>
  );
}

/** 상세 화면 맨 위의 남은 날 */
export function Remaining({ item }: { item: Item }) {
  const today = useToday();
  const left = remaining(item, today);
  if (!left) return null;
  return (
    <p className={`text-3xl font-extrabold tabular-nums tracking-tight ${left.urgent ? "text-alert" : "text-pine"}`}>
      {left.text}
    </p>
  );
}
