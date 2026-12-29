// 담당자 연락처가 공개 파일에 실리지 않게 막는다.
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const PHONE = /(?<![\w-])(?:0\d{1,2}[-.) ]\s?)?\d{3,4}[-. ]\d{4}(?![\w-])|(?<!\w)01\d{8,9}(?!\w)/;

export const hasContact = (text: string) => EMAIL.test(text) || PHONE.test(text);

/** 연락처가 들어 있으면 그 값만 비운다. */
export const dropContact = (text: string | null) => (text && hasContact(text) ? null : text);

/** 제목은 비울 수 없으므로 연락처 부분만 지운다. */
export const maskContact = (text: string) =>
  text.replace(new RegExp(EMAIL, "g"), "").replace(new RegExp(PHONE, "g"), "").trim();
