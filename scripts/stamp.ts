// 0단계 확인용: 현재 시각만 적힌 페이지를 만든다.
// GitHub Actions가 이 파일을 바꿔 커밋했을 때 실제 사이트도 바뀌는지 보려는 것이다.
import { mkdirSync, writeFileSync } from "node:fs";

const time = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Seoul" });

mkdirSync("public", { recursive: true });
writeFileSync(
  "public/index.html",
  `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>자동 배포 확인</title>
</head>
<body>
<p>마지막 업데이트: <time id="updated">${time}</time> (한국 시간)</p>
<footer>서강대학교 공식 서비스가 아닙니다</footer>
</body>
</html>
`,
);
console.log(`시각 기록: ${time}`);
