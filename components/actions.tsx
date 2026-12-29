"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FILTER_KEY } from "./browser.tsx";

/** 보던 필터를 그대로 둔 목록으로 돌아간다. */
export function BackLink() {
  const router = useRouter();
  return (
    <a
      href="/"
      onClick={(event) => {
        event.preventDefault();
        router.push(`/${sessionStorage.getItem(FILTER_KEY) ?? ""}`);
      }}
      className="inline-flex min-h-11 items-center text-[0.9375rem] font-semibold text-pine underline-offset-4 hover:underline"
    >
      목록으로
    </a>
  );
}

export function ShareButton({ title }: { title: string }) {
  const [message, setMessage] = useState("");
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) return await navigator.share({ title, url });
      await navigator.clipboard.writeText(url);
      setMessage("링크를 복사했어요.");
    } catch (error) {
      if ((error as Error).name !== "AbortError") setMessage("복사하지 못했어요. 주소창의 링크를 복사해 주세요.");
    }
  };
  return (
    <>
      <button type="button" onClick={share} className="min-h-12 w-full cursor-pointer rounded-xl border border-pine px-4 font-semibold text-pine">
        공유하기
      </button>
      <p role="status" className="text-center text-sm text-muted empty:hidden">
        {message}
      </p>
    </>
  );
}
