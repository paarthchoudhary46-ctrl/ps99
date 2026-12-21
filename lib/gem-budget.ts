// Scale digits directly so large budgets never pass through floating point.
export function parseBudget(raw: string) {
  const input = raw.trim().toLowerCase();
  if (!input) return "";
  const match = /^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?([kmbt]?)$/.exec(input);
  if (!match) return null;
  const fraction = match[2] ?? "";
  const places = ["", "k", "m", "b", "t"].indexOf(match[3]) * 3;
  if (/[1-9]/.test(fraction.slice(places))) return null;
  const digits = (
    match[1].replaceAll(",", "") + fraction.slice(0, places).padEnd(places, "0")
  ).replace(/^0+(?=\d)/, "");
  return digits.length <= 20 ? digits : null;
}
