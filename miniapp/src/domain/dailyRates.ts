// Published ordinary gross by paid minutes and paid night minutes. The base
// split for night shifts is inferred from the table, not an hourly override.
const rows = [
  { start: "08:00", duration: 540, paid: 480, night: 0, ob: 83120, hub: 85040 },
  {
    start: "17:30",
    duration: 540,
    paid: 480,
    night: 270,
    ob: 106498,
    hub: 108548,
  },
  {
    start: "21:00",
    duration: 540,
    paid: 480,
    night: 420,
    ob: 119485,
    hub: 121785,
  },
  { start: "08:00", duration: 210, paid: 210, night: 0, ob: 36365, hub: 37205 },
  {
    start: "21:00",
    duration: 330,
    paid: 300,
    night: 240,
    ob: 72730,
    hub: 74130,
  },
];
export function standardPay(
  start: string,
  process: string | undefined,
  duration: number,
  paid: number,
  night: number,
) {
  if (!start.startsWith("2026-")) return;
  const row = rows.find(
    (r) =>
      r.start === start.slice(11) &&
      r.duration === duration &&
      r.paid === paid &&
      r.night === night,
  );
  if (!row) return;
  const hub = ["허브", "상차", "HUB", "상차(HUB)"].includes(
    process?.toUpperCase() ?? "",
  );
  if (
    !hub &&
    !["출고", "OB", "출고(OB)"].includes(process?.toUpperCase() ?? "")
  )
    return;
  const gross = hub ? row.hub : row.ob;
  const base = Math.round((gross * (2 * paid)) / (2 * paid + night));
  return { base, gross };
}
