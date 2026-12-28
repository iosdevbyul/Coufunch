import { Amount, price } from "../domain/shift";
import { monthly } from "../data/records";
import type { Book, Entry, Pattern } from "../data/schema";
export type Report = ReturnType<typeof monthly>;
export const won = (n: number) => n.toLocaleString("ko-KR") + "원";
export function hours(n: number) {
  return [
    Math.floor(n / 60) ? Math.floor(n / 60) + "시간" : "",
    n % 60 || !n ? (n % 60) + "분" : "",
  ]
    .filter(Boolean)
    .join(" ");
}
export const status = { completed: "완료", confirmed: "확정", applied: "지원" };
export function today(now = Date.now()) {
  return new Date(now + 9 * 3600000).toISOString().slice(0, 10);
}
export function moveMonth(day: string, delta: number) {
  const d = new Date(day + "T00:00Z");
  const target = new Date(d);
  target.setUTCMonth(d.getUTCMonth() + delta + 1, 0);
  if (target.getUTCFullYear() < 1 || target.getUTCFullYear() > 9999) return day;
  target.setUTCDate(Math.min(target.getUTCDate(), d.getUTCDate()));
  return target.toISOString().slice(0, 10);
}
export function daysIn(month: string) {
  const first = new Date(month + "-01T00:00Z");
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  return {
    offset: first.getUTCDay(),
    days: Array.from(
      { length: last.getUTCDate() },
      (_, i) => month + "-" + String(i + 1).padStart(2, "0"),
    ),
  };
}
export function minutes(clock: string) {
  const [h, m] = clock.split(":").map(Number);
  return h * 60 + m;
}
export function clock(n: number) {
  return [Math.floor(n / 60) % 24, n % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
}
export function endClock(end: number) {
  return (
    (end === 2880 ? "다다음 날 " : end >= 1440 ? "다음 날 " : "") + clock(end)
  );
}
export function times(t: Entry | Pattern) {
  const start =
    typeof t.start === "string" ? minutes(t.start.slice(11)) : t.start;
  const end = start + t.duration;
  return clock(start) + " – " + endClock(end);
}
export function dayTotal(rows: Report["entries"]) {
  return rows
    .reduce(
      (sum, { record: r }) =>
        r.status === "completed"
          ? sum.plus(price(r).total).plus(new Amount(BigInt(r.incentive ?? 0)))
          : sum,
      new Amount(),
    )
    .won();
}
export function overview(report: Report) {
  const completed = report.entries.filter(
    (e) => e.record.status === "completed",
  );
  const paid = completed.reduce((total, e) => total + e.pay.worked, 0);
  function receipts(basis: "gross" | "net") {
    const rows = completed.filter((e) => e.record.receipt?.basis === basis);
    return rows.length
      ? rows.reduce((sum, e) => sum + e.record.receipt!.amount, 0)
      : null;
  }
  return { paid, received: receipts("net"), receivedGross: receipts("gross") };
}
export function history(book: Book, id: string, month: string) {
  return Array.from({ length: 6 }, (_, i) => {
    const key = moveMonth(month + "-01", i - 5).slice(0, 7);
    const summary = monthly(book, id, key).summary;
    return { month: key, total: summary.total, days: summary.days };
  });
}
