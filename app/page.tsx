import { Browser } from "../components/browser.tsx";
import { listItems, updatedAt } from "../lib/notices.ts";
import { koreanToday } from "../lib/time.ts";

export default function Home() {
  return (
    <>
      <h1 className="mt-2 mb-4 text-2xl leading-8 font-extrabold tracking-tight text-balance">서강대 장학금·행사, 마감이 가까운 순서로</h1>
      <Browser items={listItems} builtOn={koreanToday(new Date(updatedAt))} />
    </>
  );
}
