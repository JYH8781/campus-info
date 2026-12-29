import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-12 text-center">
      <h1 className="text-xl font-bold">찾는 공지가 없어요</h1>
      <p className="mt-2 text-muted">주소가 바뀌었거나 없는 글이에요.</p>
      <Link href="/" className="mt-5 inline-flex min-h-11 items-center rounded-lg border border-pine px-4 font-semibold text-pine">
        목록 보기
      </Link>
    </div>
  );
}
