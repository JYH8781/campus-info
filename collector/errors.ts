// 학교 서버는 중간 인증서를 보내지 않는다. 그래서 package.json에서 NODE_EXTRA_CA_CERTS로
// certs/sectigo-ov-r36.pem을 채워 준다. 인증서 검증은 끄지 않는다.
export function describeError(error: unknown): string {
  const { message, cause } = error as Error & { cause?: { code?: string } };
  const code = cause?.code ?? "";
  if (/CERT|SIGNATURE|ALTNAME/.test(code)) {
    return `인증서 오류: ${code}. 해외 접속 차단이 아니다. 학교 인증서의 만료일과 발급 기관이 바뀌었는지, certs/의 중간 인증서가 맞는지 확인한다.`;
  }
  return `수집 실패: ${message}${code ? ` (${code})` : ""}`;
}
