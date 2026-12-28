// Korean civil dates. Ordinary Sundays are not named holidays.
// Sources and refresh instructions are in miniapp/README.md.
const fixed: Record<string, string> = {
  "01-01": "신정",
  "03-01": "삼일절",
  "05-01": "노동절",
  "05-05": "어린이날",
  "06-06": "현충일",
  "07-17": "제헌절",
  "08-15": "광복절",
  "10-03": "개천절",
  "10-09": "한글날",
  "12-25": "성탄절",
};
const calendar: Record<string, Record<string, string>> = {
  "2026": {
    ...fixed,
    "02-16": "설 연휴",
    "02-17": "설날",
    "02-18": "설 연휴",
    "03-02": "삼일절 대체공휴일",
    "05-24": "부처님오신날",
    "05-25": "부처님오신날 대체공휴일",
    "06-03": "지방선거일",
    "08-17": "광복절 대체공휴일",
    "09-24": "추석 연휴",
    "09-25": "추석",
    "09-26": "추석 연휴",
    "10-05": "개천절 대체공휴일",
  },
  "2027": {
    ...fixed,
    "02-06": "설 연휴",
    "02-07": "설날",
    "02-08": "설 연휴",
    "02-09": "설날 대체공휴일",
    "05-03": "노동절 대체공휴일",
    "05-13": "부처님오신날",
    "07-19": "제헌절 대체공휴일",
    "08-16": "광복절 대체공휴일",
    "09-14": "추석 연휴",
    "09-15": "추석",
    "09-16": "추석 연휴",
    "10-04": "개천절 대체공휴일",
    "10-11": "한글날 대체공휴일",
    "12-27": "성탄절 대체공휴일",
  },
};

// null means a known ordinary date. undefined means no calendar for that year.
export function holidayName(date: string): string | null | undefined {
  const year = calendar[date.slice(0, 4)];
  return year ? (year[date.slice(5, 10)] ?? null) : undefined;
}
