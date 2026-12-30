import { Analysis } from "./Analysis";
import { createContext, useContext, useState } from "react";
import {
  consolidation,
  reportingMonths,
  aggregateProfit,
  today,
  balances,
  forecast,
  fmt,
  internal,
  metadata,
  profit,
  ratio,
  total,
  units,
} from "./finance";

export const pages = [
  "Profit & loss",
  "Budget variance",
  "Explorer",
  "Consolidation",
  "Balances",
  "Reconciliation",
  "Forecast",
  "Alerts",
];
const CanExport = createContext(false);
function Grid({ heads, rows }) {
  const [order, sort] = useState(-1),
    [ascending, direction] = useState(true),
    [term, filter] = useState("");
  const value = (v) =>
    typeof v === "object"
      ? v === null
        ? "Not available"
        : ""
      : String(v ?? "");
  const displayed = rows.filter((row) =>
    row.some((v) => value(v).toLowerCase().includes(term.toLowerCase())),
  );
  if (order >= 0)
    displayed.sort((a, b) => {
      const x = a[order],
        y = b[order];
      const delta =
        typeof x === "bigint" && typeof y === "bigint"
          ? x === y
            ? 0
            : x < y
              ? -1
              : 1
          : value(x).localeCompare(value(y), undefined, { numeric: true });
      return ascending ? delta : -delta;
    });
  function download() {
    const quote = (v) => {
      let text = typeof v === "bigint" ? fmt(v).replaceAll(",", "") : value(v);
      if (typeof v !== "bigint" && /^\s*[-+=@]/.test(text)) text = "'" + text;
      return '"' + text.replaceAll('"', '""') + '"';
    };
    const data = [
      [
        "Supun GroupSync",
        document.querySelector("h1")?.textContent,
        today(),
        document.querySelector("[data-summary]")?.textContent,
        "Filter " + term,
      ],
      heads,
      ...displayed,
    ];
    const url = URL.createObjectURL(
      new Blob(
        ["\ufeff" + data.map((row) => row.map(quote).join(",")).join("\r\n")],
        { type: "text/csv;charset=utf-8" },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "GroupSync-" + today() + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <>
      <input
        placeholder="Filter table"
        value={term}
        onChange={(e) => filter(e.target.value)}
      />
      {useContext(CanExport) && <button onClick={download}>Export CSV</button>}
      <table>
        <thead>
          <tr>
            {heads.map((h, i) => (
              <th key={i}>
                <button
                  className="sort"
                  onClick={() => {
                    direction(i !== order || !ascending);
                    sort(i);
                  }}
                >
                  {h}
                  {order === i ? (ascending ? " ↑" : " ↓") : ""}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {displayed.map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (
                <td key={j}>
                  {typeof v === "bigint" || v === null ? fmt(v) : v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!displayed.length && <p>No matching records.</p>}
    </>
  );
}
const offset = (date, n) =>
  new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10);
export function Reports({
  page,
  entries,
  companies,
  company,
  month,
  user,
  change,
  allowed,
  history,
}) {
  const [mode, period] = useState("Month"),
    [fiscal, basis] = useState(false),
    [interval, roll] = useState("Daily");
  const [group, setGroup] = useState(""),
    [asOf, date] = useState(today()),
    [end, until] = useState(offset(today(), 30)),
    [scenario, adjust] = useState("0"),
    [metric, select] = useState("Revenue"),
    [from, start] = useState(month),
    [previous, compare] = useState(
      String(Number(month.slice(0, 4)) - 1) + month.slice(4),
    ),
    [chosen, choose] = useState<string[]>([]),
    [paired, pair] = useState(false);
  const published = entries.filter((r) => r.state === "Published");
  const scope = companies.filter(
    (c) =>
      (!company || c.id == company) &&
      (!group || c.reporting_group === group) &&
      (!chosen.length || chosen.includes(String(c.id))),
  );
  const ids = scope.map((c) => c.id);
  const range = reportingMonths(
    month,
    mode,
    fiscal && scope.length === 1 ? Number(scope[0].year_start) : 1,
  );
  const all = published.filter((r) => ids.includes(r.company)),
    current = all.filter((r) => range.includes(r.date.slice(0, 7)));
  const name = (id) => companies.find((c) => c.id == id)?.name || "#" + id;
  const historical = entries
    .filter(
      (r) =>
        r.state === "Published" ||
        (r.state === "Reversed" && r.reversed_on > asOf),
    )
    .map((r) => ({ ...r, state: "Published" }));
  const debts = balances(historical, asOf).filter(
    (r) => (ids.includes(r.company) || ids.includes(r.buyer)) && r.date <= asOf,
  );
  const groupReport = consolidation(current, ids, group, history, debts);
  const calc = (rows, key) =>
    Object.hasOwn(profit(rows), key) ? profit(rows)[key] : total(rows, key);
  const metrics = [
    "Revenue",
    "Expense",
    "Cost of sales",
    "Payment",
    "Payable",
    "Receivable",
    "Stock transfer",
    "Cash in",
    "Cash out",
    ...Object.keys(profit([])),
  ];
  const plans = current.filter((r) => r.kind === "Budget");
  const flow = forecast(published, ids, asOf, end);
  let cash =
    flow.opening === null
      ? null
      : flow.opening +
        units(/^-?\d+(\.\d{1,4})?$/.test(scenario) ? scenario : 0);
  const trend = new Map<string, bigint | null>();
  const lines = flow.events.map((e) => {
    if (cash !== null) cash += e.amount;
    const bucket =
      interval === "Daily"
        ? e.date
        : offset(
            asOf,
            7 * Math.floor((Date.parse(e.date) - Date.parse(asOf)) / 604800000),
          );
    trend.set(bucket, cash);
    return [
      e.date,
      e.label,
      e.amount,
      cash,
      cash !== null && cash < 0n ? "Shortage" : "",
    ];
  });
  const months = (value) =>
    Number(value.slice(0, 4)) * 12 + Number(value.slice(5)) - 1;
  const key = (n) =>
    Math.floor(n / 12) + "-" + String((n % 12) + 1).padStart(2, "0");
  const length = months(month) - months(from) + 1;
  const valid = length > 0 && length <= 120 && previous;
  const compared = scope
    .map((c) => {
      const rows = all.filter((r) => r.company === c.id);
      const series = (first) =>
        Array.from({ length: valid ? length : 0 }, (_, i) =>
          calc(
            rows.filter((r) => r.date.startsWith(key(months(first) + i))),
            metric,
          ),
        );
      const a = series(from),
        b = series(previous);
      const sum = (x, y) => {
        const ok = x.filter((v, i) => v != null && (!paired || y[i] != null));
        return [ok.length ? ok.reduce((s, v) => s + v, 0n) : null, ok.length];
      };
      const [x, n] = sum(a, b),
        [y, m] = sum(b, a),
        delta = x === null || y === null ? null : x - y;
      return [
        c.name,
        x,
        y,
        delta,
        ratio(delta === null ? null : BigInt(x) - BigInt(y), y),
        n + "/" + length + " vs " + m + "/" + length,
      ];
    })
    .sort((a, b) =>
      a[1] === b[1]
        ? 0
        : a[1] === null
          ? 1
          : b[1] === null
            ? -1
            : a[1] > b[1]
              ? -1
              : 1,
    );
  return (
    <CanExport.Provider value={allowed("export")}>
      <section>
        <p data-summary>
          Supun GroupSync · {group || "All groups"} ·{" "}
          {company ? name(company) : "Accessible entities"} ·{" "}
          {page === "Forecast"
            ? asOf + " to " + end
            : page === "Balances"
              ? asOf
              : page === "Explorer"
                ? metric + " " + from + " to " + month
                : range[0] + " to " + range.at(-1)}{" "}
          · Published records · LKR · Generated {today()} · Partial data may
          omit unreported activity.
        </p>
        <label>
          Reporting group
          <select value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">All</option>
            {Array.from(
              new Set<string>(
                companies.map((c) => c.reporting_group).filter(Boolean),
              ),
            ).map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
        {allowed("export") && (
          <button onClick={() => window.print()}>Print / PDF</button>
        )}
        {["Profit & loss", "Budget variance"].includes(page) && (
          <>
            <label>
              Period
              <select value={mode} onChange={(e) => period(e.target.value)}>
                {["Month", "Quarter", "YTD", "Year"].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            {scope.length === 1 && (
              <label>
                <input
                  type="checkbox"
                  checked={fiscal}
                  onChange={(e) => basis(e.target.checked)}
                />
                Company fiscal year
              </label>
            )}
          </>
        )}
        {page === "Profit & loss" && (
          <>
            <p>
              Requires explicit net sales or all sales deductions. Confirm zero
              amounts separately.
            </p>
            <Grid
              heads={[
                "Company",
                ...Object.keys(profit([])),
                "Gross margin",
                "Net margin",
              ]}
              rows={scope.map((c) => {
                const p = aggregateProfit(
                  current.filter((r) => r.company === c.id),
                  range,
                );
                return [
                  c.name,
                  ...Object.values(p),
                  ratio(p["Gross profit"], p["Net revenue"]),
                  ratio(p["Net profit"], p["Net revenue"]),
                ];
              })}
            />
            <h2>Expense analysis</h2>
            <Grid
              heads={["Company", "Account", "Reference", "Expense"]}
              rows={current
                .filter((r) => r.kind === "Expense")
                .map((r) => [
                  name(r.company),
                  metadata(r).category,
                  r.reference,
                  units(r.amount),
                ])}
            />
          </>
        )}
        {page === "Budget variance" && (
          <Grid
            heads={[
              "Company",
              "Version",
              "Metric",
              "Budget",
              "Actual",
              "Variance",
              "Change",
              "Assessment",
            ]}
            rows={Array.from(
              new Set(
                plans.map((r) =>
                  JSON.stringify([
                    r.company,
                    metadata(r).category || "Revenue",
                    metadata(r).version || "Original",
                  ]),
                ),
              ),
            ).map((k: any) => {
              const [id, category, v] = JSON.parse(k),
                rows = current.filter((r) => r.company === id),
                b = total(
                  rows.filter(
                    (r) =>
                      (metadata(r).category || "Revenue") === category &&
                      (metadata(r).version || "Original") === v,
                  ),
                  "Budget",
                )!,
                a = range.some(
                  (m) =>
                    !rows.some(
                      (r) =>
                        r.kind === "Budget" &&
                        (metadata(r).category || "Revenue") === category &&
                        (metadata(r).version || "Original") === v &&
                        r.date.startsWith(m),
                    ) ||
                    calc(
                      rows.filter((r) => r.date.startsWith(m)),
                      category,
                    ) == null,
                )
                  ? null
                  : category === "Net profit"
                    ? aggregateProfit(rows, range)["Net profit"]
                    : calc(rows, category),
                d = a === null ? null : a - b;
              return [
                name(id),
                v,
                category,
                b,
                a,
                d,
                ratio(d, b),
                d === null
                  ? "Unavailable"
                  : !d
                    ? "On plan"
                    : d > 0n !==
                        [
                          "Expense",
                          "Payment",
                          "Cash out",
                          "Capital expenditure",
                        ].includes(category)
                      ? "Favourable"
                      : "Unfavourable",
              ];
            })}
          />
        )}
        {page === "Explorer" && (
          <>
            {["MoM", "YoY", "YTD", "Quarter", "Year"].map((k) => (
              <button
                key={k}
                onClick={() => {
                  const n = months(month),
                    begin =
                      k === "YTD"
                        ? n - (n % 12)
                        : k === "Quarter"
                          ? n - (n % 3)
                          : k === "Year"
                            ? n - 11
                            : n;
                  start(key(begin));
                  compare(
                    key(begin - (k === "MoM" ? 1 : k === "Quarter" ? 3 : 12)),
                  );
                }}
              >
                {k}
              </button>
            ))}
            <label>
              Companies
              <select
                multiple
                value={chosen}
                onChange={(e) =>
                  choose(Array.from(e.target.selectedOptions, (o) => o.value))
                }
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Metric
              <select value={metric} onChange={(e) => select(e.target.value)}>
                {metrics.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label>
              Start through {month}
              <input
                type="month"
                value={from}
                onChange={(e) => start(e.target.value)}
              />
            </label>
            <label>
              Compare from
              <input
                type="month"
                value={previous}
                onChange={(e) => compare(e.target.value)}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={paired}
                onChange={(e) => pair(e.target.checked)}
              />
              Matched months only
            </label>
            {valid && (
              <Analysis
                rows={compared}
                labels={["Current", "Previous"]}
                onSelect={(name) =>
                  choose(
                    scope
                      .filter((c) => c.name === name)
                      .map((c) => String(c.id)),
                  )
                }
              />
            )}
            <button onClick={() => choose([])}>Reset companies</button>
            {valid ? (
              <Grid
                heads={[
                  "Company",
                  from + " to " + month,
                  previous + " to " + key(months(previous) + length - 1),
                  "Difference",
                  "Change",
                  "Months reported",
                ]}
                rows={compared}
              />
            ) : (
              <p>Select 1–120 months ending in the header month.</p>
            )}
          </>
        )}
        {page === "Consolidation" && (
          <>
            <h2>Provisional consolidation</h2>
            <p>
              Select the full reporting group. Publish one CFO-approved policy
              each month. Invoice mode uses only reconciled in-scope net
              invoices without credit or debit notes or overlapping manual trade
              deductions. Missing or conflicting figures remain unavailable.
              Internal balances are as of {asOf}.
            </p>
            {group && !company && (
              <>
                <p>
                  {groupReport.valid
                    ? groupReport.policy.basis +
                      " · " +
                      groupReport.policy.policy
                    : "Incomplete scope or missing monthly policy"}
                </p>
                <Grid
                  heads={[
                    "Account",
                    "Combined",
                    "Eliminations",
                    "After adjustments",
                  ]}
                  rows={groupReport.result}
                />
                <h2>Adjustment register</h2>
                <Grid
                  heads={["Entry", "Account", "Reference", "Amount"]}
                  rows={current
                    .filter(
                      (r) =>
                        r.kind === "Elimination" && metadata(r).group === group,
                    )
                    .map((r) => [
                      r.id,
                      metadata(r).target,
                      r.reference,
                      units(r.amount),
                    ])}
                />
              </>
            )}
          </>
        )}
        {["Balances", "Forecast", "Consolidation"].includes(page) && (
          <label>
            As of
            <input
              type="date"
              value={asOf}
              onChange={(e) => date(e.target.value || today())}
            />
          </label>
        )}
        {page === "Reconciliation" && (
          <>
            <h2>Internal invoices and opening balances</h2>
            <p>
              Confirm for the buyer. Another independent group reviewer
              completes reconciliation. Notes are visible to both parties.
            </p>
            <Grid
              heads={[
                "Reference",
                "Seller",
                "Buyer",
                "Gross",
                "Notes (net)",
                "Paid",
                "Outstanding",
                "History",
                "Actions",
              ]}
              rows={debts
                .filter((r) => r.buyer)
                .map((r) => {
                  const events = history.filter((e) => e.entry === r.id);
                  const actions =
                    allowed("reconcile") &&
                    ["admin", "cfo", "accountant"].includes(user.role)
                      ? [
                          "Disputed",
                          ...(companies.some((c) => c.id === r.buyer)
                            ? ["Confirmed"]
                            : []),
                          ...(["admin", "cfo"].includes(user.role) &&
                          events[0]?.state === "Confirmed" &&
                          events[0].actor !== user.id &&
                          r.author !== user.id
                            ? ["Reconciled"]
                            : []),
                        ]
                      : [];
                  return [
                    r.reference,
                    name(r.company),
                    name(r.buyer),
                    units(r.amount),
                    r.notes,
                    r.paid,
                    r.outstanding,
                    <details>
                      <summary>{events[0]?.state || "Pending"}</summary>
                      {events.map((e) => (
                        <p key={e.id}>
                          {e.created_at} · #{e.actor} · {e.state} · {e.reason}
                        </p>
                      ))}
                    </details>,
                    <>
                      {actions.map((state) => (
                        <button
                          key={state}
                          onClick={() => {
                            const reason = prompt(
                              state + " · Comment for both companies",
                            );
                            if (reason)
                              change({
                                op: "reconcile",
                                entry: r.id,
                                state,
                                reason,
                              });
                          }}
                        >
                          {state}
                        </button>
                      ))}
                    </>,
                  ];
                })}
            />
          </>
        )}
        {page === "Balances" && (
          <>
            <p>
              Uses posting and settlement dates and recorded reversal dates
              where visible. Older reversals and director views may lack
              history. Aging uses the latest plan except for statutory tax
              dates.
            </p>
            {["Receivables", "Payables"].map((side, i) => (
              <div key={side}>
                <h2>{side}</h2>
                <Grid
                  heads={[
                    "Company",
                    "Counterparty",
                    "Reference",
                    "Due",
                    "Gross",
                    "Notes",
                    "Paid",
                    "Open",
                    "Days overdue",
                  ]}
                  rows={debts
                    .filter((r) =>
                      internal.includes(r.kind)
                        ? ids.includes(i ? r.buyer : r.company)
                        : i
                          ? r.kind !== "Receivable"
                          : r.kind === "Receivable",
                    )
                    .map((r) => [
                      name(i && r.buyer ? r.buyer : r.company),
                      r.buyer ? name(i ? r.company : r.buyer) : "External",
                      r.reference,
                      r.due,
                      units(r.amount),
                      r.notes,
                      r.paid,
                      r.outstanding,
                      r.age,
                    ])}
                />
              </div>
            ))}
            <h2>Internal receivables by buyer</h2>
            <Grid
              heads={["Seller", ...scope.map((c) => c.name)]}
              rows={scope.map((c) => [
                c.name,
                ...scope.map((b) => {
                  const invoices = debts.filter(
                    (r) => r.company === c.id && r.buyer === b.id,
                  );
                  return invoices.length
                    ? invoices.reduce((n, r) => n + r.outstanding, 0n)
                    : null;
                }),
              ])}
            />
          </>
        )}
        {page === "Forecast" && (
          <>
            <label>
              Through
              <input
                type="date"
                min={asOf}
                value={end}
                onChange={(e) => until(e.target.value)}
              />
            </label>
            {[7, 14, 30, 60, 90].map((n) => (
              <button key={n} onClick={() => until(offset(asOf, n - 1))}>
                {n} days
              </button>
            ))}
            <label>
              Scenario adjustment
              <input
                value={scenario}
                type="number"
                step="0.0001"
                onChange={(e) => adjust(e.target.value)}
              />
            </label>
            <p>
              Latest balances per account plus open obligations and independent
              calendar flows. Overdue plans enter on day one. Internal pairs
              cancel within scope.
            </p>
            {end >= asOf && (
              <>
                <h2>
                  Opening {fmt(flow.opening)} · Projected close {fmt(cash)}
                </h2>
                <select value={interval} onChange={(e) => roll(e.target.value)}>
                  <option>Daily</option>
                  <option>Weekly</option>
                </select>
                <Analysis
                  rows={Array.from(trend)}
                  labels={["Projected cash"]}
                />
                <Grid
                  heads={[
                    "Date",
                    "Commitment",
                    "Movement",
                    "Projected cash",
                    "Warning",
                  ]}
                  rows={lines}
                />
              </>
            )}
          </>
        )}
        {page === "Alerts" && (
          <Grid
            heads={["Company", "Action", "Reference"]}
            rows={[
              ...scope.flatMap((c) => {
                const rows = current.filter((r) => r.company === c.id);
                const revenue = total(rows, "Revenue"),
                  last = total(
                    all.filter(
                      (r) =>
                        r.company === c.id &&
                        r.date.startsWith(key(months(month) - 1)),
                    ),
                    "Revenue",
                  ),
                  net = profit(rows)["Net profit"];
                return [
                  ...(revenue !== null && last !== null && revenue < last
                    ? [[c.name, "Revenue declined", fmt(revenue - last)]]
                    : []),
                  ...(net !== null && net < 0n
                    ? [[c.name, "Negative net profit", fmt(net)]]
                    : []),
                ];
              }),
              ...debts
                .filter(
                  (r) =>
                    r.buyer &&
                    history.find((h) => h.entry === r.id)?.state !==
                      "Reconciled",
                )
                .map((r) => [name(r.company), "Unreconciled", r.reference]),
              ...scope
                .filter(
                  (c) =>
                    c.active &&
                    c.category !== "Stock destination" &&
                    !current.some(
                      (r) => r.company === c.id && r.kind === "Revenue",
                    ),
                )
                .map((c) => [c.name, "Missing revenue", month]),
              ...entries
                .filter(
                  (r) =>
                    ids.includes(r.company) &&
                    ["Submitted", "Review", "Correction requested"].includes(
                      r.state,
                    ),
                )
                .map((r) => [name(r.company), r.state, r.reference]),
              ...balances(all)
                .filter(
                  (r) => r.outstanding > 0n && r.due <= offset(today(), 30),
                )
                .map((r) => [
                  name(r.company),
                  r.due < today() ? "Overdue" : "Upcoming",
                  r.reference + " · " + r.due,
                ]),
            ]}
          />
        )}
      </section>
    </CanExport.Provider>
  );
}
