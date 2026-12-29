// 제목의 "마감" 뒤에서 금액과 대상을 뽑는 규칙 (기획서 7.1-2). 해석하거나 고쳐 쓰지 않는다.
import type { AidType } from "./types.ts";

const MONEY = /등록금|생활비|거주비|학업|장려금|장학금|보조금|지원금|\d\s*만\s*(?:원|엔)/;
// 대상이 아니라 신청 방법이나 시각을 적은 조각
const NOT_TARGET = /필수|응답|제출|신청|접수|문의|참조|참고|오전|오후|\d\s*시|자정/;

export function parseAmount(group: string | null) {
  const empty = { amountText: null, targetText: null, aidTypes: [] as AidType[] };
  const after = group?.match(/마감([\s\S]*)$/)?.[1];
  if (!after) return empty;

  const parts = after
    .split(/,(?!\d{3}(?!\d))/)
    .map((part) => part.trim())
    .filter(Boolean);
  const amountText = parts.filter((part) => MONEY.test(part)).join(", ") || null;
  const targetText = parts.filter((part) => !MONEY.test(part) && !NOT_TARGET.test(part)).join(", ") || null;

  const aidTypes: AidType[] = [];
  if (amountText && /등록금/.test(amountText)) aidTypes.push("tuition");
  if (amountText && /생활비|거주비|학업\s*장려|학업\s*보조/.test(amountText)) aidTypes.push("living");
  return { amountText, targetText, aidTypes };
}
