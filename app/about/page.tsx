import type { Metadata } from "next";

export const metadata: Metadata = { title: "소개" };

const link = "font-semibold text-pine underline underline-offset-4";

export default function About() {
  return (
    <article className="space-y-7 leading-7">
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight">소개</h1>
      <p>흩어져 있는 서강대 장학금과 교내 행사 공지를 모아, 마감이 가까운 순서로 보여 드려요. 로그인은 필요 없어요.</p>
      <section>
        <h2 className="text-lg font-bold">서강대학교 공식 서비스가 아닙니다</h2>
        <p className="mt-1">학생이 따로 만든 안내판이에요. 내용이 다르면 학교 원문이 맞아요. 신청하기 전에 꼭 원문을 확인하세요.</p>
      </section>
      <section>
        <h2 className="text-lg font-bold">어디서 모으나요</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>
            <a className={link} href="https://www.sogang.ac.kr/ko/scholarship-notice" target="_blank" rel="noopener noreferrer">서강대 장학공지</a>
          </li>
          <li>
            <a className={link} href="https://www.sogang.ac.kr/ko/story/notification-event" target="_blank" rel="noopener noreferrer">서강대 행사특강</a>
          </li>
        </ul>
        <p className="mt-2">로그인해야 보이는 곳은 모으지 않아요. 본문과 첨부파일은 옮기지 않고 원문으로 연결해요.</p>
      </section>
      <section>
        <h2 className="text-lg font-bold">날짜는 어떻게 정하나요</h2>
        <p className="mt-1">공지 제목과 학교가 적어 둔 마감일을 비교해, 확실할 때만 날짜를 보여 드려요. 확실하지 않으면 &ldquo;마감일 원문 확인&rdquo;이라고 써요. 접수 시작일과 마감 시각은 모으지 않으니 원문에서 확인하세요.</p>
      </section>
    </article>
  );
}
