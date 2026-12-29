// 사이트를 만들 때 파일에서 공지를 읽는다. 브라우저로는 보내지 않는다.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Notice } from "../collector/types.ts";
import type { Item } from "./list.ts";

const read = (name: string) => JSON.parse(readFileSync(join(process.cwd(), "data", name), "utf8"));

const collected: { updated_at: string; items: Notice[] } = read("notices.json");
// 직접 더한 혜택(manual.json)도 같은 모양으로 적는다.
export const notices: Notice[] = [...(read("manual.json") as Notice[]), ...collected.items];
export const updatedAt = collected.updated_at;

/** 목록에 필요한 값만 보낸다. 확인 필요 이유(review_reason)는 화면에 내보내지 않는다. */
export const listItems: Item[] = notices
  .filter((n) => !n.removed)
  .map(({ id, category, subcategory, title, department, posted_at, start_date, end_date, date_kind, closed_after, amount_text, aid_types, target_text, url }) => ({
    id, category, subcategory, title, department, posted_at, start_date, end_date, date_kind, closed_after, amount_text, aid_types, target_text, url,
  }));
