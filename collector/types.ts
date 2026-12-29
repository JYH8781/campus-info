export type Source = "scholarship" | "event" | "general" | "student";
export type DateKind = "deadline" | "event" | "start_only" | "unknown";
export type AidType = "tuition" | "living";

/** 목록에서 읽은 글 */
export type ListItem = {
  id: string;
  title: string;
  /** 한국 시간 ISO 문자열 */
  postedAt: string;
  department: string | null;
  pinned: boolean;
  url: string;
};

/** 상세에서 읽은 글 */
export type Detail = {
  title: string;
  /** 학교가 적어 둔 마감일, YYYY-MM-DD */
  endDate: string | null;
  contentHtml: string;
};

/** 학교별 파일이 내놓는 것. 꺼 둔 게시판은 결과에 없다. */
export type School = {
  listNotices(): Promise<Partial<Record<Source, ListItem[]>>>;
  /** 학교가 글을 내렸으면 null, 읽지 못했으면 오류 */
  getNotice(id: string): Promise<Detail | null>;
};

/** data/notices.json의 한 항목 */
export type Notice = {
  id: string;
  school: string;
  source: Source;
  category: "scholarship" | "event" | "benefit";
  subcategory: string | null;
  title: string;
  department: string | null;
  posted_at: string;
  start_date: string | null;
  end_date: string | null;
  date_kind: DateKind;
  date_source: "field" | "title" | "ai" | "manual" | "none";
  amount_text: string | null;
  /** 금액이 있는데 비어 있으면 "분류 안 됨" */
  aid_types: AidType[];
  target_text: string | null;
  how_to_apply: string | null;
  summary: string | null;
  image_only: boolean;
  needs_review: boolean;
  review_reason: string | null;
  /** 날짜 후보가 서로 다를 때 그중 가장 늦은 날. 이날이 지나면 어느 쪽이 맞아도 끝난 글이다. 화면에 날짜로 쓰지 않는다. */
  closed_after: string | null;
  removed: boolean;
  url: string;
  content_hash: string;
};
