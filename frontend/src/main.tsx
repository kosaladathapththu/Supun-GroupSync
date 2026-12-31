import { RevenueHome } from "./RevenueHome";
import { Approvals } from "./Approvals";
import { Settings, profileFields } from "./Settings";
import { Overview } from "./Analysis";
import { Fields } from "./Fields";
import { pages as reports, Reports } from "./Reports";
import {
  balances,
  metadata,
  today,
  fmt,
  units,
  total,
  decimal,
  profit,
  ratio,
} from "./finance";
import React, { useState as state, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, NavLink, useLocation } from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { Layers, Menu, Moon, ArrowUpRight } from "lucide-react";
import { CalendarView } from "./CalendarView";
import * as chart from "echarts";
import { useForm } from "react-hook-form";
import { z } from "zod";
import "./style.css";
const client = new QueryClient();
let token = "";
async function api(path: string, data?: any) {
  const result = await fetch("/api/" + path, {
    method: data ? "POST" : "GET",
    headers: {
      Accept: "application/json",
      "X-CSRF-TOKEN": token,
      ...(data instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
    },
    body: data instanceof FormData ? data : JSON.stringify(data),
  });
  const json = await result.json().catch(() => null);
  if (!result.ok)
    throw Error(json?.message || "Request failed. Refresh and try again.");
  return json;
}
function Security({ user }) {
  const [key, set] = state("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const input = Object.fromEntries(new FormData(e.currentTarget));
        try {
          const result = await api("authenticator", {
            ...input,
            action: user.mfa_enabled ? "disable" : key ? "enable" : "begin",
          });
          if (result.key) set(result.key);
          else location.reload();
        } catch (error) {
          alert(error);
        }
      }}
    >
      <h2>{user.email}</h2>
      <p>
        Authenticator verification is {user.mfa_enabled ? "enabled" : "off"}.
        Keep access to your authenticator. Email password recovery does not
        remove verification.
      </p>
      <label>
        Current password
        <input
          required
          name="password"
          type="password"
          autoComplete="current-password"
        />
      </label>
      {key && (
        <p>
          Enter this setup key in your authenticator app within ten minutes.
          Keep it private. <strong>{key}</strong>
        </p>
      )}
      {(key || user.mfa_enabled) && (
        <label>
          New six-digit code
          <input
            required
            name="code"
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6}"
          />
        </label>
      )}
      <button>
        {user.mfa_enabled
          ? "Disable authenticator"
          : key
            ? "Verify and enable"
            : "Set up authenticator"}
      </button>
    </form>
  );
}
function Login() {
  const recovering = location.hash.startsWith("#/recover?");
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const [forgot, setForgot] = state(false);
  const { register, handleSubmit } = useForm();
  return (
    <form
      className="login"
      onSubmit={handleSubmit(async (a) => {
        try {
          if (recovering) {
            await api("reset", { ...a, token: params.get("token") });
            location.replace("/");
            return;
          }
          if (forgot) {
            await api("forgot", { email: a.email });
            alert("If the account exists, check its email for a reset link.");
            setForgot(false);
            return;
          }
          await api("login", a);
          location.reload();
        } catch (e) {
          alert(e);
        }
      })}
    >
      <Layers size={38} />
      <h1>Supun GroupSync</h1>
      <p>Group Financial Intelligence & Compliance Platform</p>
      <input
        {...register("email")}
        type="email"
        required
        placeholder="Work email"
        defaultValue={params.get("email") || ""}
      />
      {!forgot && (
        <input
          {...register("password")}
          type="password"
          required
          placeholder="Password"
        />
      )}
      {recovering ? (
        <input
          required
          type="password"
          placeholder="Confirm password"
          {...register("password_confirmation")}
        />
      ) : (
        !forgot && (
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="Authenticator code if enabled"
            {...register("code")}
          />
        )
      )}
      <button>
        {recovering
          ? "Reset password"
          : forgot
            ? "Email reset link"
            : "Sign in"}
      </button>
      {!recovering && (
        <button type="button" onClick={() => setForgot(!forgot)}>
          {forgot ? "Back to sign in" : "Forgot password?"}
        </button>
      )}
      <p>Connect Companies. Control Finances. Drive Growth.</p>
    </form>
  );
}
const kinds =
  "Revenue|Cost of sales|Expense|Budget|Payable|Receivable|Tax|Payment|Reschedule|Stock transfer|Intercompany|Cash in|Cash out|Adjustment|Discounts|Sales returns|Sales tax|Operating income|Finance income|Finance costs|Income tax|Bank balance|Opening balance|Official extension|Return filed|Calendar event|Stock receipt|Elimination|Consolidation policy|Net sales|Internal sales|Internal costs|Credit note|Debit note|Capital expenditure".split(
    "|",
  );
const next = {
  Draft: ["Submitted", "Cancelled"],
  Submitted: ["Review", "Rejected", "Correction requested"],
  Review: ["Approved", "Rejected", "Correction requested"],
  "Correction requested": ["Draft", "Cancelled"],
  Approved: ["Published"],
  Published: ["Reversed"],
};
const money = (x: number | null) =>
  x == null
    ? "—"
    : x.toLocaleString("en-GB", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 4,
      });
function sum(rows: any[], kind: string) {
  const n = total(rows, kind);
  return n === null ? null : Number(decimal(n));
}
function Trend({ rows, year }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = chart.init(ref.current!);
    c.setOption({
      color: ["#2563eb", "#f59e0b"],
      grid: { left: 74, right: 20, bottom: 28, top: 48 },
      tooltip: { trigger: "axis" },
      legend: { textStyle: { color: "#8496ad" } },
      xAxis: {
        type: "category",
        data: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "),
      },
      yAxis: {
        type: "value",
        axisLabel: {
          formatter: (v) =>
            Intl.NumberFormat("en", { notation: "compact" }).format(v),
        },
      },
      series: [year, year - 1].map((y, i) => ({
        name: String(y),
        type: i ? "line" : "bar",
        data: Array.from({ length: 12 }, (_, m) =>
          sum(
            rows.filter((r) =>
              r.date.startsWith(y + "-" + String(m + 1).padStart(2, "0")),
            ),
            "Revenue",
          ),
        ),
      })),
    });
    const ro = new ResizeObserver(() => c.resize());
    ro.observe(ref.current!);
    return () => {
      ro.disconnect();
      c.dispose();
    };
  }, [rows, year]);
  return <div ref={ref} style={{ height: 310 }} />;
}
function Import({ companies, entries, change }) {
  const [b, set] = state<any>(),
    [mapping, map] = state<any>({}),
    [selected, pick] = state<number[]>([]);
  const [sheet, chooseSheet] = state(""),
    [columns, setColumns] = state<Record<string, string>>({});
  async function preview(file) {
    if (!file) return;
    const f = new FormData();
    f.append("file", file);
    f.append("op", "preview");
    if (sheet) f.append("sheet", sheet);
    for (const [key, value] of Object.entries(columns))
      if (value) f.append("columns[" + key + "]", value);
    try {
      const a = await api("change", f);
      set(a);
      map(
        Object.fromEntries(
          a.rows.map((r) => [
            r.name,
            companies.find((c) => c.name === r.name)?.id || "",
          ]),
        ),
      );
      pick([]);
    } catch (e) {
      set(null);
      alert(e);
    }
  }
  if (!b)
    return (
      <section>
        <h2>Monthly financial import</h2>
        <details>
          <summary>Custom worksheet and column mapping</summary>
          <label>
            Worksheet name
            <input
              value={sheet}
              onChange={(e) => chooseSheet(e.target.value)}
            />
          </label>
          <p>
            Leave columns blank to detect headers. For custom layouts enter
            column letters for Company, Month and Amount, plus all applicable
            optional fields. Data starts on row 2.
          </p>
          {[
            "Company",
            "Month",
            "Amount",
            "Kind",
            "Category",
            "Version",
            "Reference",
          ].map((k) => (
            <label key={k}>
              {k}
              <input
                maxLength={2}
                value={columns[k] || ""}
                onChange={(e) =>
                  setColumns({ ...columns, [k]: e.target.value.toUpperCase() })
                }
              />
            </label>
          ))}
        </details>
        <p>
          Choose GROUP REV, October 2026 or a GroupSync sheet with Company,
          Month (YYYY-MM text), Revenue. Up to 4 MB.
        </p>
        <input
          type="file"
          accept=".xlsx"
          onChange={(e) => preview(e.target.files?.[0])}
        />
      </section>
    );
  const eligible = b.rows
    .map((r, i) =>
      r.amount != null &&
      mapping[r.name] &&
      !entries.some((e) =>
        r.kind && r.kind !== "Revenue"
          ? e.slot === "import/" + mapping[r.name] + "/" + r.month + "/" + r.key
          : e.slot?.startsWith(mapping[r.name] + "/" + r.month),
      )
        ? i
        : -1,
    )
    .filter((i) => i >= 0);
  return (
    <section>
      <button onClick={() => set(null)}>Change file</button>
      <h2>
        {b.filename} · {b.rows[0].sheet}
      </h2>
      {Array.from(new Set<string>(b.rows.map((r) => r.name))).map((n) => (
        <label key={n}>
          {n}{" "}
          <select
            value={mapping[n]}
            onChange={(e) => {
              map({ ...mapping, [n]: e.target.value });
              pick([]);
            }}
          >
            <option value="">Skip / map company</option>
            {companies
              .filter((c) => c.active)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </label>
      ))}
      <details>
        <summary>Check monthly totals</summary>
        {Object.entries<any>(b.totals).map(([m, t]) => (
          <p key={m}>
            {m} · reported {t.reported} · calculated {t.sum} · difference{" "}
            {t.difference}
          </p>
        ))}
      </details>
      <p>
        Missing, unmapped and existing months are excluded. Check source
        formulas and confirm any AIG 26 → August mapping separately.
      </p>
      <button onClick={() => pick(eligible.filter((i) => !b.rows[i].warn))}>
        Select eligible except AIG
      </button>{" "}
      <button
        disabled={!selected.length}
        onClick={async () => {
          if (
            confirm("Submit selected values and mappings for review?") &&
            (await change({ op: "import", mapping, selected, key: b.key }))
          )
            set(null);
        }}
      >
        Submit {selected.length}
      </button>
      <table>
        <tbody>
          {b.rows.map((r, i) => (
            <tr key={i}>
              <td>
                {eligible.includes(i) ? (
                  <input
                    type="checkbox"
                    checked={selected.includes(i)}
                    onChange={(e) =>
                      pick(
                        e.target.checked
                          ? [...selected, i]
                          : selected.filter((x) => x !== i),
                      )
                    }
                  />
                ) : r.amount == null ? (
                  "Missing"
                ) : mapping[r.name] ? (
                  "Duplicate"
                ) : (
                  "Unmapped"
                )}
              </td>
              <td>{r.cell}</td>
              <td>{r.name}</td>
              <td>
                {r.header} → {r.month} {r.reference}
              </td>
              <td>{r.amount}</td>
              <td>{String(r.raw ?? "")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
function Desk({ user }) {
  const query = useQuery({
    queryKey: ["finance"],
    queryFn: () => api("data"),
    retry: false,
  });
  const [chosenMonth, period] = state(""),
    [notice, notify] = state(""),
    [company, choose] = state(""),
    [search, find] = state(""),
    [dark, toggle] = state(false),
    [hidden, collapse] = state(false),
    [kind, type] = state(
      user.role === "warehouse" ? "Stock transfer" : "Revenue",
    ),
    [busy, lock] = state(false);
  const page =
    decodeURIComponent(useLocation().pathname.slice(1)) ||
    (user.role === "warehouse" ? "Stock history" : "Overview");
  useEffect(() => {
    window.scrollTo(0, 0);
    notify("");
  }, [page]);
  if (!query.data)
    return <p>{query.error?.message || "Loading financial records…"}</p>;
  const { companies, entries, audit, closed } = query.data;
  const revenueRows = entries.filter(
    (r) =>
      (!company || r.company == company) &&
      r.kind === "Revenue" &&
      (["Approved", "Published"].includes(r.state) ||
        (!!r.batch && ["Submitted", "Review"].includes(r.state))),
  );
  const latest = revenueRows
    .map((r) => r.date.slice(0, 7))
    .sort()
    .at(-1);
  const month =
    chosenMonth ||
    ([
      "Overview",
      "Approval Centre",
      "Comparisons",
      "Register",
      "Explorer",
    ].includes(page) &&
      latest) ||
    today().slice(0, 7);
  const allowed = (key) => query.data.permissions.includes(key);
  const boss = ["cfo", "admin"].includes(user.role),
    write = !["director", "auditor", "viewer"].includes(user.role),
    stock = user.role === "warehouse";
  const pages = [
    ...(!stock
      ? [
          "Overview",
          ...(boss && allowed("workflow") ? ["Approval Centre"] : []),
          ...reports.filter((item) => item !== "Forecast"),
          "Comparisons",
          "Obligations",
          "Calendar",
        ]
      : []),
    "Security",
    "Stock history",
    "Register",
    ...(write && allowed("entry") ? ["New entry"] : []),
    ...(boss
      ? [
          ...(allowed("import") ? ["Excel import"] : []),
          ...(allowed("period") ? ["Periods"] : []),
          "Audit history",
        ]
      : []),
    ...(user.role === "admin" ? ["Companies", "Users", "Settings"] : []),
  ];
  const name = (id) => companies.find((c) => c.id == id)?.name;
  const rows = entries.filter(
    (r) =>
      (!company || r.company == company) &&
      [r.reference, name(r.company), r.kind, r.state, r.id]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const all = entries.filter(
    (r) => r.state === "Published" && (!company || r.company == company),
  );
  const current = all.filter((r) => r.date.startsWith(month)),
    year = Number(month.slice(0, 4));
  const prior = year - 1 + month.slice(4);
  async function change(a) {
    if (busy) return false;
    lock(true);
    try {
      await api("change", a);
      await query.refetch();
      return true;
    } catch (e) {
      notify(String(e));
      window.scrollTo(0, 0);
      return false;
    } finally {
      lock(false);
    }
  }
  const debts = balances(all);
  const transfers = all.filter((r) => r.kind === "Stock transfer");
  const options = companies
    .filter((c) => c.active)
    .map((c) => (
      <option key={c.id} value={c.id}>
        {c.name}
      </option>
    ));
  const visible = rows.filter((r) => r.date.startsWith(month));
  return (
    <div className={(dark ? "dark " : "") + "shell"}>
      {!hidden && (
        <aside>
          <h2>
            <Layers /> GroupSync
          </h2>
          <small>{query.data.settings.name}</small>
          {[
            "Overview",
            "Approval Centre",
            "Register",
            "New entry",
            "Excel import",
            "Comparisons",
          ]
            .filter((p) => pages.includes(p))
            .map((p) => (
              <NavLink key={p} to={"/" + p} className={page === p ? "on" : ""}>
                {p}
              </NavLink>
            ))}
          {Object.entries({
            Reports: [
              "Profit & loss",
              "Budget variance",
              "Explorer",
              "Consolidation",
            ],
            Operations: [
              "Balances",
              "Reconciliation",
              "Stock history",
              "Obligations",
              "Calendar",
              "Alerts",
            ],
            "Settings & access": [
              "Security",
              "Periods",
              "Audit history",
              "Companies",
              "Users",
              "Settings",
            ],
          }).map(
            ([title, items]) =>
              items.some((p) => pages.includes(p)) && (
                <details key={title} open={items.includes(page)}>
                  <summary>{title}</summary>
                  {items
                    .filter((p) => pages.includes(p))
                    .map((p) => (
                      <NavLink
                        key={p}
                        to={"/" + p}
                        className={page === p ? "on" : ""}
                      >
                        {p}
                      </NavLink>
                    ))}
                </details>
              ),
          )}
          <hr />
          {user.name} · {user.role}
          <button
            onClick={async () => {
              await api("logout", {});
              location.replace("/");
            }}
          >
            Sign out
          </button>
        </aside>
      )}
      <main>
        <header>
          <button onClick={() => collapse(!hidden)}>
            <Menu />
          </button>
          <select
            value={company}
            onChange={(e) => {
              choose(e.target.value);
              find("");
            }}
          >
            <option value="">All companies</option>
            {options}
          </select>
          <input
            type="month"
            value={month}
            onChange={(e) => e.target.value && period(e.target.value)}
          />
          <input
            aria-label="Global search"
            placeholder="Search register"
            value={search}
            onChange={(e) => {
              find(e.target.value);
              if (page !== "Register") location.hash = "/Register";
            }}
          />
          <button aria-label="Theme" onClick={() => toggle(!dark)}>
            <Moon />
          </button>
        </header>

        <h1>{page}</h1>
        {notice && (
          <p role="status" className="previewLine">
            {notice}
          </p>
        )}
        {page === "Approval Centre" && boss && allowed("workflow") && (
          <Approvals
            key={company + month}
            {...{
              entries,
              company,
              month,
              user,
              name,
              change,
              busy,
              periods: query.data.periods,
            }}
          />
        )}
        {!stock && page === "Cash flow" && (
          <Approvals
            summary
            {...{
              entries,
              company,
              month,
              user,
              name,
              change,
              busy,
              periods: query.data.periods,
              page,
              canReview: boss && allowed("workflow"),
              canWrite: write && allowed("entry"),
            }}
          />
        )}
        {page === "Security" && <Security user={user} />}
        {page === "Overview" && !stock && (
          <>
            <RevenueHome
              rows={revenueRows}
              {...{ name, month, period, Trend }}
              review={boss && allowed("workflow")}
              canWrite={write && allowed("entry")}
            />
            <details className="moreMetrics">
              <summary>More financial figures · Published only</summary>
              <Overview {...{ current, companies, debts, entries, company }} />
              <NavLink to="/Obligations">Open obligations</NavLink>
            </details>
          </>
        )}
        {page === "Alerts" && !stock && (
          <section>
            <h2>Today's reminders</h2>
            {query.data.reminders
              .filter((x) => all.some((r) => r.id === x.entry))
              .map((x) => (
                <p key={x.id}>
                  {x.category} #{x.entry} · {x.due}
                </p>
              ))}
            {!query.data.reminders.length && (
              <p>No reminders generated today.</p>
            )}
          </section>
        )}
        {reports.includes(page) && !stock && (
          <Reports
            key={page + company}
            {...{
              page,
              entries: [...entries, ...query.data.incoming],
              companies,
              company,
              month,
              user,
              change,
              allowed,
              history: query.data.reconciliations,
            }}
          />
        )}
        {page === "Stock history" && (
          <section>
            <h2>Published transfers</h2>
            {transfers.map((r) => {
              const m = metadata(r);
              const received = all
                .filter((p) => p.parent === r.id && p.kind === "Stock receipt")
                .reduce((n, p) => n + units(metadata(p).quantity), 0n);
              return (
                <p key={r.id}>
                  {r.date} · {r.reference} · {m.warehouse} → {m.receiving} ·{" "}
                  {m.item} ·{" "}
                  {m.quantity
                    ? fmt(received) +
                      " / " +
                      m.quantity +
                      " " +
                      m.unit +
                      " · " +
                      (received === units(m.quantity)
                        ? "Received"
                        : received
                          ? "Partially received"
                          : "Dispatched")
                    : "Quantity unavailable"}
                </p>
              );
            })}
            {!transfers.length && <p>No published transfers.</p>}
          </section>
        )}
        {page === "Cash flow" && (
          <section>
            <h2>Published cash entries · {year}</h2>
            <p>
              Only explicit cash in and cash out entries are counted.
              Obligations show remaining amounts by due month.
            </p>
            <table>
              <thead>
                <tr>
                  {[
                    "Month",
                    "Cash in",
                    "Cash out",
                    "Net movement",
                    "Receivable",
                    "Payable",
                    "Tax due",
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 12 }, (_, i) => {
                  const m = year + "-" + String(i + 1).padStart(2, "0"),
                    items = all.filter((r) => r.date.startsWith(m)),
                    inc = sum(items, "Cash in"),
                    out = sum(items, "Cash out");
                  const pending = debts
                    .filter((r) => r.due.startsWith(m))
                    .map((r) => ({ ...r, amount: r.left }));
                  return (
                    <tr key={m}>
                      <td>{m}</td>
                      {[
                        inc,
                        out,
                        inc != null && out != null ? inc - out : null,
                        ...["Receivable", "Payable", "Tax"].map((k) =>
                          sum(pending, k),
                        ),
                      ].map((v, j) => (
                        <td key={j}>{money(v)}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}
        {page === "Comparisons" && (
          <section>
            <h2>Published revenue · LKR</h2>
            <table>
              <thead>
                <tr>
                  {[
                    "Company",
                    month,
                    prior,
                    "YoY",
                    "YTD (reported months)",
                    "Budget variance",
                    "Gross profit",
                    "Operating profit",
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {companies
                  .filter((c) => !company || c.id == company)
                  .map((c) => {
                    const data = all.filter((r) => r.company === c.id),
                      now = data.filter((r) => r.date.startsWith(month)),
                      v = total(now, "Revenue"),
                      p = total(
                        data.filter((r) => r.date.startsWith(prior)),
                        "Revenue",
                      ),
                      b = total(
                        now.filter(
                          (r) =>
                            (metadata(r).category || "Revenue") === "Revenue" &&
                            !metadata(r).version,
                        ),
                        "Budget",
                      ),
                      gp = profit(now)["Gross profit"];
                    return (
                      <tr key={c.id}>
                        <td>{c.name}</td>
                        <td>{fmt(v)}</td>
                        <td>{fmt(p)}</td>
                        <td>
                          {ratio(v != null && p != null ? v - p : null, p)}
                        </td>
                        <td>
                          {fmt(
                            total(
                              data.filter(
                                (r) =>
                                  r.date.startsWith(String(year)) &&
                                  r.date.slice(0, 7) <= month,
                              ),
                              "Revenue",
                            ),
                          )}
                        </td>
                        <td>{fmt(v != null && b != null ? v - b : null)}</td>
                        <td>{fmt(gp)}</td>
                        <td>{fmt(profit(now)["Operating profit"])}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
            <p>
              Indicative only. Imported revenue includes tax. Confirm consistent
              accounting bases before using profit figures.
            </p>
          </section>
        )}
        {page === "Register" && (
          <section>
            <input
              placeholder="Search this month"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
            {allowed("export") &&
              ["xlsx", "pdf", "csv"].map((ext) => (
                <a
                  key={ext}
                  className="mx-3 text-blue-600"
                  href={
                    "/api/export/" +
                    ext +
                    "?" +
                    new URLSearchParams({ month, company, search })
                  }
                >
                  Download {ext.toUpperCase()}
                </a>
              ))}
            <table>
              <thead>
                <tr>
                  {[
                    "ID",
                    "Date",
                    "Company",
                    "Type",
                    "Reference",
                    "Amount",
                    "Status",
                    "Actions",
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.id}>
                    <td>{r.id}</td>
                    <td>{r.date}</td>
                    <td>{name(r.company)}</td>
                    <td>{r.kind}</td>
                    <td>
                      {r.reference}
                      {query.data.documents
                        .filter((d) => d.entry === r.id)
                        .map((d) => (
                          <p key={d.id}>
                            <a href={"/api/documents/" + d.id}>
                              Attachment #{d.id} ({d.extension})
                            </a>
                          </p>
                        ))}
                      {write &&
                        allowed("attach") &&
                        user.id === r.author &&
                        r.state === "Draft" && (
                          <label>
                            Attach
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const data = new FormData();
                                data.append("file", file);
                                try {
                                  await api(
                                    "entries/" + r.id + "/documents",
                                    data,
                                  );
                                  await query.refetch();
                                } catch (error) {
                                  alert(error);
                                }
                              }}
                            />
                          </label>
                        )}
                      {r.parent && " #" + r.parent}
                      {r.metadata && (
                        <details>
                          <summary>Details</summary>
                          {Object.entries(metadata(r)).map(([k, v]) => (
                            <p key={k}>
                              {k}: {String(v)}
                            </p>
                          ))}
                        </details>
                      )}
                      {r.buyer && <p>Buyer: {name(r.buyer)}</p>}
                      {r.source && (
                        <details>
                          <summary>Source</summary>
                          {r.source}
                        </details>
                      )}
                    </td>
                    <td>{r.amount}</td>
                    <td>
                      {r.state}
                      {r.feedback && <p>{r.feedback}</p>}
                      {write &&
                        allowed("entry") &&
                        user.id === r.author &&
                        ["Draft", "Correction requested"].includes(r.state) &&
                        [
                          "Revenue",
                          "Expense",
                          "Budget",
                          "Cost of sales",
                          "Tax",
                          "Payable",
                          "Receivable",
                          "Cash in",
                          "Cash out",
                          "Payment",
                          "Net sales",
                          "Discounts",
                          "Sales returns",
                          "Sales tax",
                          "Operating income",
                          "Finance income",
                          "Finance costs",
                          "Income tax",
                          "Bank balance",
                        ].includes(r.kind) && (
                          <button
                            onClick={() => {
                              const amount = prompt("Correct amount", r.amount);
                              if (amount) {
                                const reason = prompt("Correction reason");
                                if (reason)
                                  change({
                                    op: "correct",
                                    id: r.id,
                                    amount,
                                    reason,
                                  });
                              }
                            }}
                          >
                            Correct
                          </button>
                        )}
                    </td>
                    <td>
                      {write &&
                        allowed("workflow") &&
                        (["Draft", "Correction requested"].includes(r.state)
                          ? user.id === r.author
                          : boss && user.id !== r.author) &&
                        next[r.state]?.map((t) => (
                          <button
                            key={t}
                            onClick={() => {
                              const comment = [
                                "Correction requested",
                                "Rejected",
                                "Reversed",
                              ].includes(t)
                                ? prompt(t + " · Reason")
                                : null;
                              if (
                                [
                                  "Correction requested",
                                  "Rejected",
                                  "Reversed",
                                ].includes(t) &&
                                !comment
                              )
                                return;
                              if (
                                ["Published", "Cancelled"].includes(t) &&
                                !confirm(t + " · " + r.reference + "?")
                              )
                                return;
                              if (!busy)
                                change({
                                  op: "workflow",
                                  id: r.id,
                                  target: t,
                                  comment,
                                });
                            }}
                          >
                            {t}
                          </button>
                        ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!visible.length && <p>No records match this month and filter.</p>}
          </section>
        )}
        {page === "New entry" && write && allowed("entry") && (
          <form
            key={month + company + kind}
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget,
                a = Object.fromEntries(new FormData(form));
              if (
                !z
                  .string()
                  .regex(/^-?\d+(\.\d{1,4})?$/)
                  .safeParse(a.amount).success
              )
                return alert("Enter up to four decimal places");
              if (await change({ ...a, op: "add", kind })) {
                form.reset();
                period(String(a.date).slice(0, 7));
                find("");
                notify("Draft saved. Open Register to submit it.");
              }
            }}
          >
            <label>
              Company
              <select required name="company" defaultValue={company}>
                <option value="">Choose</option>
                {options}
              </select>
            </label>
            <label>
              Type
              <select value={kind} onChange={(e) => type(e.target.value)}>
                {(stock
                  ? ["Stock transfer", "Stock receipt"]
                  : kinds.filter(
                      (k) =>
                        boss ||
                        !["Elimination", "Consolidation policy"].includes(k),
                    )
                ).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            {kind === "Official extension" && (
              <p>
                Use the new official due date. Attach evidence in Register
                before submitting.
              </p>
            )}
            <datalist id="taxes">
              {query.data.settings.tax_types.split(",").map((t) => (
                <option key={t} value={t.trim()} />
              ))}
            </datalist>
            <datalist id="accounts">
              {query.data.settings.expenses.split(",").map((t) => (
                <option key={t} value={t.trim()} />
              ))}
            </datalist>
            <Fields {...{ kind, options }} />
            {[
              "Payment",
              "Reschedule",
              "Stock receipt",
              "Official extension",
              "Return filed",
              "Credit note",
              "Debit note",
            ].includes(kind) && (
              <label>
                Published parent
                <select name="parent" required>
                  {(kind === "Stock receipt"
                    ? transfers
                    : debts.filter((r) =>
                        ["Debit note", "Credit note"].includes(kind)
                          ? !!r.buyer
                          : !["Official extension", "Return filed"].includes(
                              kind,
                            ) || r.kind === "Tax",
                      )
                  ).map((r) => (
                    <option value={r.id} key={r.id}>
                      #{r.id} {name(r.company)} · {r.reference} ·{" "}
                      {money(r.left)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Posting or due date
              <input
                name="date"
                type="date"
                required
                defaultValue={month + "-01"}
              />
            </label>
            <label>
              {kind === "Tax"
                ? "Tax payable (use statutory date above)"
                : "Amount in LKR"}
              <input
                required
                name="amount"
                {...([
                  "Stock transfer",
                  "Stock receipt",
                  "Consolidation policy",
                  "Official extension",
                  "Return filed",
                  "Reschedule",
                ].includes(kind)
                  ? {
                      value: "0",
                      readOnly: true,
                      title: "Calculated or non-cash",
                    }
                  : {})}
              />
            </label>
            <label>
              Reference / reason
              <input name="reference" required maxLength={200} />
            </label>
            <button disabled={busy}>Save draft</button>
          </form>
        )}
        {page === "Obligations" && (
          <section>
            <h2>All published obligations</h2>
            <table>
              <thead>
                <tr>
                  {[
                    "ID",
                    "Entity",
                    "Type",
                    "Reference",
                    "Original due",
                    "Effective due",
                    "Payment plan",
                    "Status",
                    "Return",
                    "Amount",
                    "Outstanding",
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {debts.map((r) => (
                  <tr key={r.id}>
                    <td>{r.id}</td>
                    <td>{name(r.company)}</td>
                    <td>{r.kind}</td>
                    <td>{r.reference}</td>
                    <td>{r.original}</td>
                    <td>{r.due}</td>
                    <td>{r.plan}</td>
                    <td>
                      {r.age}
                      {r.outstanding > 0n && r.due < today() ? " overdue" : ""}
                    </td>
                    <td>
                      {r.kind === "Tax"
                        ? r.filed
                          ? "Filed"
                          : metadata(r).return_due || "Unknown"
                        : "—"}
                    </td>
                    <td>{r.amount}</td>
                    <td>{fmt(r.outstanding)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
        {page === "Calendar" && !stock && (
          <CalendarView
            {...{ month, all, debts, name, exportable: allowed("export") }}
          />
        )}
        {page === "Excel import" && boss && allowed("import") && (
          <>
            <Import {...{ companies, entries, change }} />
            <section>
              <h2>Source archive</h2>
              {query.data.batches.map((b) => (
                <p key={b.id}>
                  <a href={"/api/imports/" + b.id}>
                    {b.filename} · {b.created_at} · #{b.author}
                  </a>
                </p>
              ))}
              <h2>Active imports</h2>
              {Array.from(
                new Set<string>(
                  entries.filter((e) => e.batch && e.slot).map((e) => e.batch),
                ),
              ).map((batch) => {
                const active = entries.filter(
                  (e) => e.batch === batch && e.slot,
                );
                return (
                  <p key={batch}>
                    {JSON.parse(active[0].source).filename} · {active.length}{" "}
                    entries · {batch}{" "}
                    {user.id !== active[0].author && (
                      <button
                        onClick={() => {
                          const reason = prompt(
                            "Cancel or reverse every active entry in this batch? Enter reason.",
                          );
                          if (reason) change({ op: "rollback", batch, reason });
                        }}
                      >
                        Rollback
                      </button>
                    )}
                  </p>
                );
              })}
            </section>
          </>
        )}
        {page === "Periods" && boss && allowed("period") && (
          <section>
            Closed months · {closed.join(", ") || "None"}{" "}
            {(() => {
              const p = query.data.periods.find((p) => p.month === month);
              const actions = p?.closed
                ? p.locked
                  ? user.role === "admin"
                    ? ["reopen"]
                    : []
                  : ["lock", "reopen"]
                : p?.requested_by
                  ? p.requested_by === user.id
                    ? ["reopen"]
                    : ["close", "reopen"]
                  : ["request"];
              return (
                <div>
                  <h2>
                    {month} ·{" "}
                    {p?.locked
                      ? "Locked"
                      : p?.closed
                        ? "Closed"
                        : p?.requested_by
                          ? "Under review by #" + p.requested_by
                          : "Open"}
                  </h2>
                  {actions.map((action) => (
                    <button
                      key={action}
                      onClick={() => {
                        const reason =
                          action === "reopen"
                            ? prompt("Reason for reopening")
                            : undefined;
                        if (
                          action === "reopen"
                            ? !reason
                            : !confirm(action + " · " + month + "?")
                        )
                          return;
                        change({ op: "period", month, action, reason });
                      }}
                    >
                      {action === "request" ? "Request closure" : action}
                    </button>
                  ))}
                </div>
              );
            })()}
          </section>
        )}
        {page === "Audit history" && boss && (
          <section>
            {audit.map((a) => (
              <p key={a.id}>
                {a.at} · user #{a.actor} · {a.action} {a.details}
              </p>
            ))}
          </section>
        )}
        {page === "Settings" && user.role === "admin" && (
          <Settings data={query.data} change={change} />
        )}
        {page === "Users" &&
          user.role === "admin" &&
          [{}, ...query.data.users.filter((u) => u.id !== user.id)].map((u) => (
            <form
              key={u.id || 0}
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const data = new FormData(form);
                if (
                  await change({
                    ...Object.fromEntries(data),
                    scope: data.getAll("scope"),
                    op: "user",
                    id: u.id,
                  })
                ) {
                  form.reset();
                  alert("Access saved");
                }
              }}
            >
              <h2>{u.name || "Create account"}</h2>
              <input
                name="name"
                defaultValue={u.name}
                required
                placeholder="Name"
              />
              <input
                name="email"
                type="email"
                required
                defaultValue={u.email}
                placeholder="Email"
              />
              <select name="role" defaultValue={u.role || "assistant"}>
                {[
                  "assistant",
                  "accountant",
                  "warehouse",
                  "auditor",
                  "director",
                  "cfo",
                  "admin",
                ].map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
              <label>
                Assigned companies (admin, CFO and director have group access)
                <select
                  multiple
                  name="scope"
                  defaultValue={JSON.parse(u.scope || "[]").map(String)}
                >
                  {companies.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={72}
                required={!u.id}
                placeholder={
                  u.id ? "Optional new password" : "Password (12+ characters)"
                }
              />
              <label>
                Role restrictions
                <select name="profile_id" defaultValue={u.profile_id || ""}>
                  <option value="">Standard base role</option>
                  {query.data.profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.role})
                    </option>
                  ))}
                </select>
              </label>
              <button disabled={busy}>Save account</button>
            </form>
          ))}
        {page === "Companies" &&
          user.role === "admin" &&
          [{}, ...companies].map((c) => (
            <form
              key={c.id || 0}
              onSubmit={(e) => {
                e.preventDefault();
                const a = Object.fromEntries(new FormData(e.currentTarget));
                change({
                  ...a,
                  profile: Object.fromEntries(
                    Object.keys(profileFields).map((k) => [k, a[k]]),
                  ),
                  op: "company",
                  id: c.id,
                  active: !!a.active,
                });
              }}
            >
              #{c.id || "New"}{" "}
              <details>
                <summary>Legal identity and contacts</summary>
                {Object.entries(profileFields).map(([k, label]) => (
                  <label key={k}>
                    {label}
                    <input
                      name={k}
                      defaultValue={JSON.parse(c.profile || "{}")[k] || ""}
                    />
                  </label>
                ))}
                <label>
                  Parent
                  <select name="parent_id" defaultValue={c.parent_id || ""}>
                    <option value="">None</option>
                    {companies
                      .filter((x) => x.id !== c.id)
                      .map((x) => (
                        <option value={x.id} key={x.id}>
                          {x.name}
                        </option>
                      ))}
                  </select>
                </label>
              </details>
              <input
                required
                name="name"
                placeholder="Company"
                defaultValue={c.name}
              />
              <input
                required
                name="category"
                placeholder="Classification"
                defaultValue={c.category}
              />
              <input
                name="code"
                placeholder="Unique code"
                defaultValue={c.code}
              />
              <input
                name="reporting_group"
                placeholder="Reporting group"
                defaultValue={c.reporting_group}
              />
              <label>
                First fiscal month
                <input
                  type="number"
                  min="1"
                  max="12"
                  required
                  name="year_start"
                  defaultValue={c.year_start || 1}
                />
              </label>
              <input
                name="details"
                placeholder="Registration / contacts"
                defaultValue={JSON.parse(c.details || "null") || ""}
              />
              <label>
                <input
                  name="active"
                  type="checkbox"
                  defaultChecked={c.active ?? true}
                />{" "}
                Active
              </label>
              <button>Save</button>
            </form>
          ))}
      </main>
    </div>
  );
}
function App() {
  const q = useQuery({ queryKey: ["session"], queryFn: () => api("session") });
  if (!q.data) return <p>{q.error?.message || "Connecting…"}</p>;
  token = q.data.token;
  return q.data.user ? <Desk user={q.data.user} /> : <Login />;
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <HashRouter>
      <App />
    </HashRouter>
  </QueryClientProvider>,
);
