// 읽은 글 하나를 data/notices.json의 한 항목으로 정리한다.
import { createHash } from "node:crypto";
import { parseAmount } from "./amount.ts";
import { daysBetween, parseTitleDate, stripWeekdays } from "./dates.ts";
import { dropContact, maskContact } from "./privacy.ts";
import type { Detail, ListItem, Notice, Source } from "./types.ts";

export const hash = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 16);

const toText = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|\s+/g, " ")
    .trim();

type Dates = Pick<Notice, "start_date" | "end_date" | "date_kind" | "date_source" | "needs_review" | "review_reason" | "closed_after">;

/** 확실한 날짜만 채운다. 확인이 필요하면 날짜를 비우고 이유를 남겨 화면에 틀린 값이 나갈 길을 없앤다. */
export function decideDates(title: string, postedOn: string, source: Source, field: string | null) {
  const parsed = parseTitleDate(title, postedOn, source);
  // 마감이 없는 안내글에는 9999-09-09 같은 값이 들어 있다.
  const edate = field && Math.abs(daysBetween(postedOn, field)) < 730 ? field : null;

  const blank: Dates = {
    start_date: null,
    end_date: null,
    date_kind: "unknown",
    date_source: "none",
    needs_review: false,
    review_reason: null,
    closed_after: null,
  };
  const review = (reason: string): Dates => ({ ...blank, needs_review: true, review_reason: reason });

  let dates: Dates;
  if (parsed.kind === "start_only") {
    dates = {
      ...review(`제목에 시작일만 있다. 학교 필드 ${edate ?? "없음"}`),
      start_date: parsed.start,
      date_kind: "start_only",
      date_source: "title",
    };
  } else if (parsed.kind === "unknown") {
    dates = edate ? review(`제목에 날짜가 없다. 학교 필드 ${edate}`) : blank;
  } else if (parsed.needsReview) {
    dates = review(`제목 날짜가 확실하지 않다: ${parsed.group}`);
  } else if (edate && edate !== parsed.end) {
    dates = {
      ...review(`제목 ${parsed.end}, 학교 필드 ${edate}`),
      closed_after: parsed.end && parsed.end > edate ? parsed.end : edate,
    };
  } else {
    dates = {
      ...blank,
      start_date: parsed.start,
      end_date: parsed.end,
      date_kind: parsed.kind,
      date_source: edate ? "field" : "title",
    };
  }
  return { dates, group: parsed.group };
}

/** 맨 앞 [말머리]와, 따로 보여 주는 날짜 괄호를 제목에서 뺀다. */
function cleanTitle(title: string, group: string | null, dropGroup: boolean) {
  let text = stripWeekdays(title).replace(/^(?:\s*\[[^\]]*\])+/, "");
  if (group !== null && dropGroup) text = text.replace(`(${group})`, " ");
  return maskContact(text.replace(/[\s\uFEFF]+/g, " ").trim());
}

export function buildNotice(school: string, source: Source, item: ListItem, detail: Detail): Notice {
  const postedOn = item.postedAt.slice(0, 10);
  const { dates, group } = decideDates(detail.title, postedOn, source, detail.endDate);
  const amount =
    source === "scholarship" ? parseAmount(group) : { amountText: null, targetText: null, aidTypes: [] };
  const label = detail.title.match(/^\s*\[([^\]]*)\]/)?.[1].trim() || null;
  const text = toText(detail.contentHtml);
  // 장소나 시각이 함께 적힌 행사 괄호는 남긴다.
  const dropGroup = source === "scholarship" ? /마감/.test(group ?? "") || !/[가-힣]/.test(group ?? "") : !/[가-힣A-Za-z:]/.test(group ?? "");

  return {
    id: `${school}-${item.id}`,
    school,
    source,
    category: source === "scholarship" ? "scholarship" : "event",
    subcategory: source === "scholarship" ? label : null,
    title: cleanTitle(detail.title, group, dropGroup),
    // 행사는 게시판 관리 부서보다 말머리에 적힌 주최 부서가 쓸모 있다.
    department: source === "scholarship" ? item.department : (label ?? item.department),
    posted_at: item.postedAt,
    ...dates,
    amount_text: dropContact(amount.amountText),
    aid_types: amount.aidTypes,
    target_text: dropContact(amount.targetText),
    how_to_apply: null,
    summary: null,
    image_only: text.length < 10 && /<img/i.test(detail.contentHtml),
    removed: false,
    url: item.url,
    content_hash: hash([detail.title, detail.endDate, text].join("\n")),
  };
}
