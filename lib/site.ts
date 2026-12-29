// 이름은 아직 정하지 않았다(기획서 14장). 정해지면 여기만 바꾼다.
export const SITE_NAME = "장학·행사 모아보기";
export const SITE_URL = "https://campus-info-umber.vercel.app";
export const SITE_DESCRIPTION = "서강대 장학금과 교내 행사 공지를 마감이 가까운 순서로 보여 드려요.";

/** 오류 신고용 구글 폼의 "미리 채운 링크". {id} 자리에 글 번호가 들어간다. 비어 있으면 버튼을 숨긴다. */
const REPORT_FORM: string = "";
export const reportUrl = (id: string) => (REPORT_FORM ? REPORT_FORM.replace("{id}", encodeURIComponent(id)) : null);
