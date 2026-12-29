import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { StaleNotice } from "../components/today.tsx";
import { updatedAt } from "../lib/notices.ts";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "../lib/site.ts";
import { koreanDateTime } from "../lib/time.ts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} | 서강대 장학금·행사`, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  openGraph: { title: SITE_NAME, description: SITE_DESCRIPTION, siteName: SITE_NAME, locale: "ko_KR", type: "website", url: "/" },
  // 공개하기 전까지 검색에 나오지 않게 한다.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4">
        <header className="flex items-center justify-between">
          <Link href="/" className="flex min-h-12 items-center font-bold text-pine">
            {SITE_NAME}
          </Link>
          <Link href="/about" className="flex min-h-12 items-center px-1 text-sm text-muted underline-offset-4 hover:underline">
            소개
          </Link>
        </header>
        <StaleNotice updatedAt={updatedAt} />
        <main className="flex-1">{children}</main>
        <footer className="mt-12 border-t border-line py-6 text-sm leading-6 text-muted">
          <p className="font-semibold text-ink">서강대학교 공식 서비스가 아닙니다</p>
          <p>신청하기 전에 꼭 원문을 확인하세요.</p>
          <p>
            마지막 업데이트 <time dateTime={updatedAt}>{koreanDateTime(updatedAt)}</time>
          </p>
        </footer>
      </body>
    </html>
  );
}
