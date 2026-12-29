import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { BackLink, ShareButton } from "../../../components/actions.tsx";
import { Remaining } from "../../../components/today.tsx";
import { dateLabel, type Item } from "../../../lib/list.ts";
import { notices } from "../../../lib/notices.ts";
import { reportUrl } from "../../../lib/site.ts";
import { fullDate, monthDay } from "../../../lib/time.ts";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => notices.map(({ id }) => ({ id }));

const find = async ({ params }: Props) => {
  const { id } = await params;
  return notices.find((n) => n.id === id) ?? notFound();
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const notice = await find(props);
  // 미리보기는 오래 남으므로 남은 날 대신 날짜를 쓴다.
  const date = !notice.end_date
    ? dateLabel(notice)
    : notice.date_kind === "event"
      ? `행사일 ${monthDay(notice.start_date ?? notice.end_date)}`
      : `${monthDay(notice.end_date)} 마감`;
  const description = [date, notice.target_text && `대상 ${notice.target_text}`, notice.amount_text].filter(Boolean).join(" · ");
  return {
    title: notice.title,
    description,
    openGraph: { title: notice.title, description, type: "article", locale: "ko_KR", url: `/n/${notice.id}` },
  };
}

function Field({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-3 border-b border-line py-3">
      <dt className="text-muted">{name}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

export default async function NoticePage(props: Props) {
  const notice = await find(props);
  const isEvent = notice.category === "event";
  const isDeadline = notice.date_kind === "deadline";
  const report = reportUrl(notice.id);
  // 확인 필요 이유 같은 내부 값은 브라우저로 보내지 않는다.
  const { id, category, subcategory, title, department, posted_at, start_date, end_date, date_kind, closed_after, amount_text, aid_types, target_text, url } = notice;
  const item: Item = { id, category, subcategory, title, department, posted_at, start_date, end_date, date_kind, closed_after, amount_text, aid_types, target_text, url };

  return (
    <article>
      <BackLink />
      {notice.removed && <p className="mt-2 rounded-lg bg-alert-tint px-4 py-3 font-semibold text-alert">학교가 내린 공지예요. 원문이 열리지 않을 수 있어요.</p>}
      <h1 className="mt-2 text-2xl leading-8 font-extrabold tracking-tight text-balance">{title}</h1>

      <div className="mt-5 rounded-xl bg-tint px-4 py-4">
        <Remaining item={item} />
        <p className="text-lg font-bold">
          {!end_date ? dateLabel(notice) : isDeadline ? `${fullDate(end_date)} 마감` : dateLabel(notice)}
        </p>
        <p className="mt-1 text-[0.9375rem]">
          {!end_date
            ? "정확한 날짜를 확인하지 못했어요. 원문에서 꼭 확인하세요."
            : isDeadline
              ? "마감 시각은 원문을 확인하세요."
              : "시각과 장소는 원문을 확인하세요."}
        </p>
      </div>

      {notice.image_only && <p className="mt-4 rounded-xl border border-line px-4 py-3">포스터 이미지로 올라온 공지예요. 원문을 확인하세요.</p>}

      <dl className="mt-4 text-[0.9375rem] leading-6">
        {!isEvent && (
          <>
            {notice.date_kind !== "start_only" && <Field name="접수 시작">{start_date ? fullDate(start_date) : "접수 시작일은 원문 확인"}</Field>}
            <Field name="대상">{target_text ? `${target_text} (자세한 조건은 원문 확인)` : "대상은 원문 확인"}</Field>
            <Field name="금액">{amount_text ?? "금액은 원문 확인"}</Field>
            <Field name="신청 방법">{notice.how_to_apply ?? "신청 방법은 원문 확인"}</Field>
          </>
        )}
        {subcategory && <Field name="분류">{subcategory}</Field>}
        {department && <Field name={isEvent ? "주최" : "올린 부서"}>{department}</Field>}
        <Field name="올린 날">{fullDate(posted_at.slice(0, 10))}</Field>
      </dl>
      {notice.summary && <p className="mt-4 leading-7">{notice.summary}</p>}

      <div className="mt-6 space-y-3">
        <a href={url} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center justify-center rounded-xl bg-pine px-4 font-bold text-white">
          학교 원문 보기<span className="sr-only"> (새 창)</span>
        </a>
        <ShareButton title={title} />
        {report && (
          <a href={report} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-center text-sm text-muted underline underline-offset-4">
            틀린 내용 알리기
          </a>
        )}
      </div>
    </article>
  );
}
