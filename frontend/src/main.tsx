import React, { useState as state, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, NavLink, useLocation } from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { Layers, Menu, Moon, ArrowUpRight } from "lucide-react";
import Calendar from "@fullcalendar/react";
import dayGrid from "@fullcalendar/daygrid";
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
function Login() {
  const { register, handleSubmit } = useForm();
  return (
    <form
      className="login"
      onSubmit={handleSubmit(async (a) => {
        try {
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
      />
      <input
        {...register("password")}
        type="password"
        required
        placeholder="Password"
      />
      <button>Sign in</button>
    </form>
  );
}
const kinds =
  "Revenue|Cost of sales|Expense|Budget|Payable|Receivable|Tax|Payment|Reschedule|Stock transfer|Intercompany|Cash in|Cash out|Adjustment".split(
    "|",
  );
const next = {
  Draft: ["Submitted", "Cancelled"],
  Submitted: ["Review", "Rejected"],
  Review: ["Approved", "Rejected"],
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
  const items = rows.filter((r) => r.kind === kind);
  return items.length
    ? items.reduce((s, r) => s + Math.round(Number(r.amount) * 10000), 0) /
        10000
    : null;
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
  async function preview(file) {
    if (!file) return;
    const f = new FormData();
    f.append("file", file);
    f.append("op", "preview");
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
        <h2>Monthly gross revenue with tax</h2>
        <p>Choose the 2025 GROUP REV or October 2026 workbook. Up to 4 MB.</p>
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
      !entries.some((e) => e.slot === mapping[r.name] + "/" + r.month)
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
                {r.header} → {r.month}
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
  const [month, period] = state(
      new Date()
        .toLocaleDateString("sv-SE", { timeZone: "Asia/Colombo" })
        .slice(0, 7),
    ),
    [company, choose] = state(""),
    [search, find] = state(""),
    [dark, toggle] = state(false),
    [hidden, collapse] = state(false),
    [kind, type] = state(
      user.role === "warehouse" ? "Stock transfer" : "Revenue",
    ),
    [busy, lock] = state(false);
  const page =
    decodeURIComponent(useLocation().pathname.slice(1)) || "Overview";
  if (!query.data)
    return <p>{query.error?.message || "Loading financial records…"}</p>;
  const { companies, entries, audit, closed } = query.data;
  const boss = ["cfo", "admin"].includes(user.role),
    write = !["director", "auditor", "viewer"].includes(user.role),
    stock = user.role === "warehouse";
  const pages = [
    ...(!stock
      ? ["Overview", "Comparisons", "Cash flow", "Obligations", "Calendar"]
      : []),
    "Register",
    ...(write ? ["New entry"] : []),
    ...(boss ? ["Excel import", "Periods", "Audit history"] : []),
    ...(user.role === "admin" ? ["Companies"] : []),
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
      alert(e);
      return false;
    } finally {
      lock(false);
    }
  }
  const debts = all
    .filter((r) => ["Tax", "Payable", "Receivable"].includes(r.kind))
    .map((r) => ({
      ...r,
      due:
        all.find((p) => p.parent === r.id && p.kind === "Reschedule")?.date ||
        r.date,
      left:
        +r.amount -
        (sum(
          all.filter((p) => p.parent === r.id),
          "Payment",
        ) || 0),
    }));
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
          <small>SUPUN GROUP</small>
          {pages.map((p) => (
            <NavLink key={p} to={"/" + p} className={page === p ? "on" : ""}>
              {p}
            </NavLink>
          ))}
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
          <select value={company} onChange={(e) => choose(e.target.value)}>
            <option value="">All accessible entities</option>
            {options}
          </select>
          <input
            type="month"
            value={month}
            onChange={(e) => e.target.value && period(e.target.value)}
          />
          <button onClick={() => toggle(!dark)}>
            <Moon />
          </button>
        </header>
        <small>SUPUN GROUP / {page.toUpperCase()}</small>
        <h1>{page}</h1>
        {page === "Overview" && (
          <>
            <p>
              Published records · LKR · {month} ·{" "}
              {current.filter((r) => r.kind === "Revenue").length} revenue
              submissions
            </p>
            <div className="cards">
              {["Revenue", "Budget", "Cost of sales", "Expense"].map((k) => (
                <section key={k}>
                  {k}
                  <h2>{money(sum(current, k))}</h2>
                </section>
              ))}
            </div>
            <section>
              <h2>
                Monthly revenue <ArrowUpRight />
              </h2>
              <Trend rows={all} year={year} />
            </section>
            <NavLink to="/Obligations">
              {debts.filter((r) => r.left > 0.00005).length} open obligations
              across all periods →
            </NavLink>
          </>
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
                    "After expenses",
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
                      v = sum(now, "Revenue"),
                      p = sum(
                        data.filter((r) => r.date.startsWith(prior)),
                        "Revenue",
                      ),
                      b = sum(now, "Budget"),
                      cost = sum(now, "Cost of sales"),
                      exp = sum(now, "Expense"),
                      gp = v != null && cost != null ? v - cost : null;
                    return (
                      <tr key={c.id}>
                        <td>{c.name}</td>
                        <td>{money(v)}</td>
                        <td>{money(p)}</td>
                        <td>
                          {v != null && p
                            ? (((v - p) / p) * 100).toFixed(1) + "%"
                            : "—"}
                        </td>
                        <td>
                          {money(
                            sum(
                              data.filter(
                                (r) =>
                                  r.date.startsWith(String(year)) &&
                                  r.date.slice(0, 7) <= month,
                              ),
                              "Revenue",
                            ),
                          )}
                        </td>
                        <td>{money(v != null && b != null ? v - b : null)}</td>
                        <td>{money(gp)}</td>
                        <td>
                          {money(gp != null && exp != null ? gp - exp : null)}
                        </td>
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
            {["xlsx", "pdf"].map((ext) => (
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
                      {r.parent && " #" + r.parent}
                      {r.source && (
                        <details>
                          <summary>Source</summary>
                          {r.source}
                        </details>
                      )}
                    </td>
                    <td>{r.amount}</td>
                    <td>{r.state}</td>
                    <td>
                      {write &&
                        (r.state === "Draft"
                          ? user.id === r.author
                          : boss && user.id !== r.author) &&
                        next[r.state]?.map((t) => (
                          <button
                            key={t}
                            onClick={() => {
                              const comment = prompt(
                                t + " • Optional review comment",
                              );
                              if (comment !== null)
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
        {page === "New entry" && write && (
          <form
            key={month + company}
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
                alert(
                  "Draft saved. Open Register for the entry month to submit.",
                );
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
                {(stock ? ["Stock transfer"] : kinds).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            {["Payment", "Reschedule"].includes(kind) && (
              <label>
                Published obligation
                <select name="parent" required>
                  {debts.map((r) => (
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
              Amount in LKR (zero for reschedule)
              <input required name="amount" />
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
                    "Current due",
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
                    <td>{r.date}</td>
                    <td>{r.due}</td>
                    <td>{r.amount}</td>
                    <td>{money(r.left)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
        {page === "Calendar" && (
          <section>
            <Calendar
              key={month}
              initialDate={month + "-01"}
              plugins={[dayGrid]}
              events={debts
                .filter((r) => r.left > 0.00005)
                .map((r) => ({
                  title:
                    name(r.company) + " · " + r.reference + " " + money(r.left),
                  start: r.due,
                }))}
              eventClick={(e) => alert(e.event.title)}
              height="auto"
            />
          </section>
        )}
        {page === "Excel import" && boss && (
          <Import {...{ companies, entries, change }} />
        )}
        {page === "Periods" && boss && (
          <section>
            Closed months · {closed.join(", ") || "None"}{" "}
            <button
              onClick={() =>
                confirm("Change month status?") &&
                change({ op: "period", month })
              }
            >
              {closed.includes(month) ? "Reopen" : "Close"} {month}
            </button>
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
        {page === "Companies" &&
          user.role === "admin" &&
          [{}, ...companies].map((c) => (
            <form
              key={c.id || 0}
              onSubmit={(e) => {
                e.preventDefault();
                const a = Object.fromEntries(new FormData(e.currentTarget));
                change({ ...a, op: "company", id: c.id, active: !!a.active });
              }}
            >
              #{c.id || "New"}{" "}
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
