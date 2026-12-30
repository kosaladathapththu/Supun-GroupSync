export const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Colombo" });
export const internal = ["Opening balance", "Intercompany"];
export const obligations = ["Tax", "Receivable", "Payable", ...internal];
export const metadata = (r) =>
  typeof r.metadata === "string" ? JSON.parse(r.metadata) : r.metadata || {};
export function units(value) {
  const [whole, fraction = ""] = String(value).replace(/^-/, "").split(".");
  return (
    (BigInt(whole) * 10000n + BigInt(fraction.padEnd(4, "0").slice(0, 4))) *
    (String(value).startsWith("-") ? -1n : 1n)
  );
}
export function decimal(n: bigint) {
  const v = n < 0n ? -n : n;
  return (
    (n < 0n ? "-" : "") +
    String(v / 10000n) +
    "." +
    String(v % 10000n).padStart(4, "0")
  );
}
export function fmt(n: bigint | null) {
  if (n == null) return "Not available";
  const [whole, fraction] = decimal(n).split(".");
  return (
    whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") +
    "." +
    fraction.replace(/0{1,2}$/, "")
  );
}
export function ratio(n: bigint | null, d: bigint | null) {
  if (n == null || !d) return "Not available";
  return Number((n * 10000n) / d) / 100 + "%";
}
export function total(rows: any[], kind: string): bigint | null {
  const items = rows.filter((r) => r.kind === kind);
  return items.length ? items.reduce((v, r) => v + units(r.amount), 0n) : null;
}
export function balances(rows: any[], asOf = today()) {
  const published = rows.filter((r) => r.state === "Published");
  return published
    .filter(
      (r) =>
        obligations.includes(r.kind) && (!internal.includes(r.kind) || r.buyer),
    )
    .map((r) => {
      const linked = published.filter((p) => p.parent === r.id);
      const paid =
        total(
          linked.filter((p) => p.date <= asOf),
          "Payment",
        ) ?? 0n;
      const original = r.due_date || r.date;
      const plan =
        linked
          .filter((p) => p.kind === "Reschedule")
          .sort((a, b) => b.id - a.id)[0]?.date ||
        metadata(r).planned ||
        original;
      const effective = linked
        .filter((p) => p.kind === "Official extension")
        .reduce((d, p) => (p.date > d ? p.date : d), original);
      const due = r.kind === "Tax" ? effective : plan;
      const days = (Date.parse(asOf) - Date.parse(due)) / 86400000;
      const movements = linked.filter((p) => p.date <= asOf);
      const notes =
        (total(movements, "Debit note") ?? 0n) -
        (total(movements, "Credit note") ?? 0n);
      const outstanding = units(r.amount) + notes - paid;
      return {
        ...r,
        original,
        plan,
        due,
        notes,
        outstanding,
        paid,
        left: Number(decimal(outstanding)),
        filed: linked.some((p) => p.kind === "Return filed" && p.date <= asOf),
        age:
          outstanding === 0n
            ? "Settled"
            : days <= 0
              ? "Not yet due"
              : days <= 30
                ? "1–30"
                : days <= 60
                  ? "31–60"
                  : days <= 90
                    ? "61–90"
                    : "Over 90",
      };
    });
}
export function profit(rows: any[]) {
  const sum = (k) => total(rows, k);
  const combine = (...xs: (bigint | null)[]) =>
    xs.some((x) => x === null) ? null : xs.reduce<bigint>((v, x) => v + x!, 0n);
  const subtract = (a: bigint | null, b: bigint | null) =>
    combine(a, b === null ? null : -b);
  const net =
    sum("Net sales") ??
    subtract(
      subtract(
        subtract(sum("Revenue"), sum("Discounts")),
        sum("Sales returns"),
      ),
      sum("Sales tax"),
    );
  const gross = subtract(net, sum("Cost of sales"));
  const operating = subtract(
    combine(gross, sum("Operating income")),
    sum("Expense"),
  );
  const before = subtract(
    combine(operating, sum("Finance income")),
    sum("Finance costs"),
  );
  return {
    "Net revenue": net,
    "Gross profit": gross,
    "Operating profit": operating,
    "Before tax": before,
    "Net profit": subtract(before, sum("Income tax")),
  };
}
export function forecast(
  rows: any[],
  ids: number[],
  start: string,
  end: string,
) {
  let opening: bigint | null = 0n;
  for (const id of ids) {
    const banks = rows
      .filter(
        (r) => r.company === id && r.kind === "Bank balance" && r.date <= start,
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    if (!banks.length) {
      opening = null;
      break;
    }
    const seen = new Set();
    for (const b of banks) {
      const key = metadata(b).category || "Default";
      if (!seen.has(key)) opening += units(b.amount);
      seen.add(key);
    }
  }
  const events: { date: string; amount: bigint; label: string }[] = [];
  for (const r of balances(rows, start)) {
    if (!r.outstanding || r.plan > end) continue;
    const seller = ids.includes(r.company),
      buyer = ids.includes(r.buyer);
    if (internal.includes(r.kind) && seller === buyer) continue;
    if (!seller && !buyer) continue;
    events.push({
      date: r.plan < start ? start : r.plan,
      label: r.reference,
      amount:
        (r.kind === "Receivable" || (seller && r.buyer) ? 1n : -1n) *
        r.outstanding,
    });
  }
  for (const r of rows.filter(
    (r) =>
      ids.includes(r.company) &&
      r.kind === "Calendar event" &&
      r.date >= start &&
      r.date <= end,
  )) {
    const direction = metadata(r).direction;
    if (direction !== "None")
      events.push({
        date: r.date,
        label: r.reference,
        amount: units(r.amount) * (direction === "In" ? 1n : -1n),
      });
  }
  return {
    opening,
    events: events.sort((a, b) => a.date.localeCompare(b.date)),
  };
}

export function reportingMonths(month: string, mode: string, first = 1) {
  const [year, m] = month.split("-").map(Number);
  const elapsed = (m - first + 12) % 12;
  const start =
    year * 12 +
    m -
    1 -
    (mode === "Month" ? 0 : mode === "Quarter" ? elapsed % 3 : elapsed);
  const size =
    mode === "Month"
      ? 1
      : mode === "Quarter"
        ? 3
        : mode === "Year"
          ? 12
          : elapsed + 1;
  return Array.from(
    { length: size },
    (_, i) =>
      Math.floor((start + i) / 12) +
      "-" +
      String(((start + i) % 12) + 1).padStart(2, "0"),
  );
}
export function aggregateProfit(rows: any[], months: string[]) {
  const components = months.map((m) =>
    profit(rows.filter((r) => r.date.startsWith(m))),
  );
  const p = profit([]);
  for (const key of Object.keys(p))
    p[key] = components.some((c) => c[key] === null)
      ? null
      : components.reduce((s, c) => s + c[key], 0n);
  return p;
}

export function consolidation(
  rows: any[],
  ids: number[],
  group: string,
  history: any[],
  open: any[],
) {
  const member = (r) => ids.includes(r.company) && ids.includes(r.buyer);
  const policies = rows.filter(
    (r) => r.kind === "Consolidation policy" && metadata(r).group === group,
  );
  const policy = policies.length === 1 ? metadata(policies[0]) : null;
  const valid =
    !!policy &&
    ids.length > 1 &&
    JSON.stringify([...ids].sort((a, b) => a - b)) ===
      JSON.stringify(policy.members);
  const invoices = rows.filter((r) => r.kind === "Intercompany" && member(r));
  const confirmed = (r) =>
    history.find((h) => h.entry === r.id)?.state === "Reconciled";
  const automatic = valid && policy.basis === "Reconciled invoices";
  const notes = rows.some((r) =>
    ["Credit note", "Debit note"].includes(r.kind),
  );
  const invoiceTotal =
    invoices.length &&
    !notes &&
    invoices.every((r) => confirmed(r) && metadata(r).net != null)
      ? invoices.reduce((n, r) => n + units(metadata(r).net), 0n)
      : null;
  const balances = open.filter(member);
  const paired = balances.length
    ? balances.reduce((n, r) => n + r.outstanding, 0n)
    : null;
  const matched = balances.length && balances.every(confirmed) ? paired : null;
  const result = [
    "Net sales",
    "Cost of sales",
    "Expense",
    "Operating income",
    "Inventory profit",
  ].map((k) => {
    const manual = total(
      rows.filter(
        (r) => metadata(r).target === k && metadata(r).group === group,
      ),
      "Elimination",
    );
    const isTrade = ["Net sales", "Cost of sales"].includes(k);
    const deduction =
      automatic && isTrade ? (manual === null ? invoiceTotal : null) : manual;
    const values = ids.map((id) => {
      const local = rows.filter((r) => r.company === id);
      return k === "Net sales"
        ? profit(local)["Net revenue"]
        : k === "Inventory profit"
          ? profit(local)["Gross profit"]
          : total(local, k);
    });
    const base = values.includes(null)
      ? null
      : values.reduce<bigint>((sum, v) => sum + v!, 0n);
    return [
      k === "Inventory profit" ? "Gross profit less unrealized profit" : k,
      base,
      deduction,
      valid && base !== null && deduction !== null ? base - deduction : null,
    ];
  });
  for (const side of ["Internal receivables", "Internal payables"])
    result.push([side, paired, matched, valid && matched !== null ? 0n : null]);
  return { result, valid, policy, automatic, invoiceTotal };
}
