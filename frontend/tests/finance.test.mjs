import test from "node:test";
import assert from "node:assert/strict";
import {
  balances,
  forecast,
  profit,
  ratio,
  units,
  fmt,
  total,
} from "../src/finance.ts";
const line = (kind, amount, extra = {}) => ({
  id: 1,
  company: 1,
  date: "2026-01-01",
  state: "Published",
  kind,
  amount,
  ...extra,
});
test("missing and zero remain distinct", () => {
  assert.equal(total([], "Revenue"), null);
  assert.equal(total([line("Revenue", "0")], "Revenue"), 0n);
  assert.equal(ratio(1n, 0n), "Not available");
  assert.equal(fmt(units("99999999999999.1234")), "99,999,999,999,999.1234");
});
test("internal plans never extend statutory deadlines", () => {
  const [t] = balances(
    [
      line("Tax", 100),
      line("Reschedule", 0, { parent: 1, id: 2, date: "2026-04-01" }),
    ],
    "2026-02-01",
  );
  assert.equal(t.age, "31–60");
  assert.equal(t.due, "2026-01-01");
  assert.equal(t.plan, "2026-04-01");
});
test("cash projection eliminates internal movements and respects dated allocations", () => {
  const rows = [
    line("Intercompany", 100, { buyer: 2 }),
    line("Payment", 60, { id: 2, parent: 1, date: "2026-01-15" }),
    line("Bank balance", 5, { id: 3 }),
  ];
  assert.equal(balances(rows, "2026-01-04")[0].outstanding, units(100));
  assert.equal(
    forecast(rows, [1, 2], "2026-02-01", "2026-03-01").events.length,
    0,
  );
  assert.equal(
    forecast(rows, [2], "2026-02-01", "2026-03-01").events[0].amount,
    units(-40),
  );
});
test("profit requires complete components", () => {
  const rows = [line("Net sales", 100), line("Cost of sales", 25)];
  assert.equal(profit(rows)["Net profit"], null);
  for (const kind of [
    "Expense",
    "Operating income",
    "Finance costs",
    "Finance income",
    "Income tax",
  ])
    rows.push(line(kind, 1));
  assert.equal(profit(rows)["Net profit"], units(74));
});

import { reportingMonths, aggregateProfit } from "../src/finance.ts";
test("fiscal reports span years and require every month", () => {
  const months = reportingMonths("2026-01", "YTD", 11);
  assert.deepEqual(months, ["2025-11", "2025-12", "2026-01"]);
  assert.equal(
    aggregateProfit([line("Net sales", 100)], months)["Net revenue"],
    null,
  );
  assert.equal(reportingMonths("2025-04", "Year", 4).at(-1), "2026-03");
});
test("credit and debit notes change open balance only after posting", () => {
  const rows = [
    line("Opening balance", 100, { buyer: 2 }),
    line("Credit note", 20, { id: 2, parent: 1, date: "2026-01-15" }),
    line("Debit note", 5, { id: 3, parent: 1 }),
  ];
  assert.equal(balances(rows, "2026-01-04")[0].outstanding, units(105));
  assert.equal(balances(rows, "2026-01-16")[0].outstanding, units(85));
});

test("statutory deadline changes only for published evidence-backed extensions", () => {
  const rows = [
    line("Tax", 100),
    line("Official extension", 0, {
      id: 2,
      parent: 1,
      date: "2026-02-01",
      state: "Draft",
    }),
  ];
  assert.equal(balances(rows)[0].due, "2026-01-01");
  rows[1].state = "Published";
  assert.equal(balances(rows)[0].due, "2026-02-01");
  assert.equal(balances(rows)[0].original, "2026-01-01");
});

import { consolidation } from "../src/finance.ts";
test("approved scope eliminates a reconciled net invoice exactly once", () => {
  const rows = [
    line("Net sales", 100),
    line("Net sales", 140, { company: 2 }),
    line("Intercompany", 100, { id: 3, buyer: 2, metadata: { net: "100" } }),
    line("Consolidation policy", 0, {
      metadata: {
        group: "Test",
        basis: "Reconciled invoices",
        members: [1, 2],
      },
    }),
  ];
  const history = [{ entry: 3, state: "Reconciled" }];
  assert.equal(
    consolidation(rows, [1, 2], "Test", history, []).result[0][3],
    units(140),
  );
  assert.equal(
    consolidation(rows, [1], "Test", history, []).result[0][3],
    null,
  );
  assert.equal(consolidation(rows, [1, 2], "Test", [], []).result[0][3], null);
});
