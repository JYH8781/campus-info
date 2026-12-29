// 남은 날은 볼 때, 기기 시간대와 상관없이 한국 시간으로 계산한다.
const DAY = 86_400_000;
const WEEKDAYS = "일월화수목금토";

const utc = (date: string) => new Date(`${date}T00:00:00Z`);

export const koreanToday = (now: Date) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

export const daysUntil = (date: string, today: string) => Math.round((utc(date).getTime() - utc(today).getTime()) / DAY);

/** 이번 주 일요일. 한 주는 월요일에 시작한다. */
export function endOfWeek(today: string) {
  const date = utc(today);
  date.setUTCDate(date.getUTCDate() + ((7 - date.getUTCDay()) % 7));
  return date.toISOString().slice(0, 10);
}

/** 1월 14일 */
export const monthDay = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;

/** 1월 14일(목) */
export const monthDayWeekday = (date: string) => `${monthDay(date)}(${WEEKDAYS[utc(date).getUTCDay()]})`;

/** 2027년 1월 14일(목) */
export const fullDate = (date: string) => `${date.slice(0, 4)}년 ${monthDayWeekday(date)}`;

export const koreanDateTime = (iso: string) =>
  new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

export const isStale = (updatedAt: string, now: Date) => now.getTime() - Date.parse(updatedAt) > 2 * DAY;
