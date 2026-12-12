export function audioInDateRange(timestamp: number, start: string, end: string) {
  if (!start && !end) return true;
  const date = new Date(timestamp * 1000);
  if (!Number.isFinite(date.getTime())) return false;
  const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return (!start || day >= start) && (!end || day <= end);
}