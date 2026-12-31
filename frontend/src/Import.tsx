import { useState } from "react";
import { NavLink } from "react-router-dom";
import { FileSpreadsheet } from "lucide-react";

export function Import({
  companies,
  entries,
  change,
  api,
  periods,
  busy,
  showMonth,
}) {
  const [b, set] = useState<any>(null),
    [mapping, map] = useState<Record<string, string>>({}),
    [excluded, skip] = useState<number[]>([]),
    [august, confirmMonth] = useState(false);
  const [sheet, chooseSheet] = useState(""),
    [columns, setColumns] = useState<Record<string, string>>({});
  const [loading, load] = useState(false),
    [error, fail] = useState(""),
    [saved, done] = useState(0);
  const active = companies.filter((c) => c.active);
  async function preview(file: File) {
    const f = new FormData();
    f.append("op", "preview");
    f.append("file", file);
    if (sheet) f.append("sheet", sheet);
    for (const [k, v] of Object.entries(columns))
      if (v) f.append("columns[" + k + "]", v);
    load(true);
    fail("");
    try {
      const batch = await api("change", f);
      map(
        Object.fromEntries(
          batch.rows.map((r) => [
            r.name,
            String(active.find((c) => c.name === r.name)?.id ?? ""),
          ]),
        ),
      );
      skip([]);
      confirmMonth(false);
      set(batch);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Could not read workbook.");
    } finally {
      load(false);
    }
  }
  if (saved)
    return (
      <section className="importBox" role="status">
        <h2>
          {saved} {saved === 1 ? "record" : "records"} imported
        </h2>
        <p>Available in reports now. Existing records were kept.</p>
        <NavLink className="resultLink" to="/Overview">
          View overview →
        </NavLink>{" "}
        <button
          onClick={() => {
            done(0);
            set(null);
          }}
        >
          Choose another file
        </button>
      </section>
    );
  if (!b)
    return (
      <section className="importBox">
        <div className="filePicker">
          <FileSpreadsheet size={36} />
          <h2>Choose an Excel workbook</h2>
          <p>
            Choose your .xlsx file, then click Submit. New records appear in
            reports immediately.
          </p>
          <label className="fileChoice">
            {loading ? "Reading workbook…" : "Choose file"}
            <input
              aria-label="Choose file"
              type="file"
              disabled={loading}
              accept=".xlsx"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) preview(file);
              }}
            />
          </label>
          <p>.xlsx · Up to 4 MB</p>
          {error && <p role="alert">{error}</p>}
        </div>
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
      </section>
    );
  const names = Object.keys(mapping),
    unmatched = names.filter((n) => !mapping[n]);
  const slots = new Map<string, { amount: string }>(
    entries
      .filter((e) => e.slot)
      .map((e) => [
        e.kind === "Revenue" ? e.company + "/" + e.date.slice(0, 7) : e.slot,
        e,
      ]),
  );
  const frozen = new Set(
    periods.filter((p) => p.closed || p.requested_by).map((p) => p.month),
  );
  const seen = new Set<string>();
  const status = b.rows.map((r) => {
    if (r.amount == null) return "Blank";
    const company = mapping[r.name];
    if (!company) return "Unmatched";
    const key =
      r.kind && r.kind !== "Revenue"
        ? "import/" + company + "/" + r.month + "/" + r.key
        : company + "/" + r.month;
    const existing = slots.get(key);
    if (existing) return existing.amount === r.amount ? "Existing" : "Occupied";
    if (frozen.has(r.month)) return "Locked";
    if (seen.has(key)) return "Repeated";
    seen.add(key);
    return r.warn && !august ? "Check month" : "Ready";
  });
  const count = (k) => status.filter((x) => x === k).length;
  const selected = b.rows.flatMap((r, i) =>
    status[i] === "Ready" && !excluded.includes(i) ? [i] : [],
  );
  const skipped = count("Existing") + count("Occupied");
  const repeated = count("Repeated");
  const warnings = Object.values<any>(b.totals).filter(
    (t) => t.difference != null && Math.abs(Number(t.difference)) >= 0.01,
  ).length;
  function companySelect(n: string) {
    return (
      <label key={n}>
        {n}{" "}
        <select
          disabled={busy}
          value={mapping[n]}
          onChange={(e) => {
            map({ ...mapping, [n]: e.target.value });
            skip([]);
          }}
        >
          <option value="">Skip company</option>
          {active.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <section className="importBox">
      <div className="companyLine">
        <strong>
          <FileSpreadsheet size={20} /> {b.filename}
        </strong>
        <button disabled={busy} onClick={() => set(null)}>
          Change file
        </button>
      </div>
      <h2>
        {count("Existing") === status.length - count("Blank") && skipped
          ? "Already imported"
          : count("Ready")
            ? "Ready to import"
            : "No new records selected"}
      </h2>
      <p>
        {names.length - unmatched.length} of {names.length} companies matched ·{" "}
        {skipped} existing · {count("Blank")} blank
      </p>
      {count("Occupied") > 0 && (
        <p>
          {count("Occupied")} existing records have different amounts or daily
          entries. They will stay unchanged.
        </p>
      )}
      {count("Locked") > 0 && (
        <p>{count("Locked")} in frozen periods skipped.</p>
      )}
      {repeated > 0 && (
        <p role="alert">
          Two names match the same record. Check company matches before
          importing.
        </p>
      )}
      {warnings > 0 && (
        <p role="alert">
          {warnings} totals differ from the workbook. Check monthly totals
          below.
        </p>
      )}
      {unmatched.length > 0 && (
        <details open>
          <summary>
            {unmatched.length} unmatched companies · choose or skip
          </summary>
          {unmatched.map(companySelect)}
        </details>
      )}
      {(count("Check month") > 0 || august) && (
        <label>
          <input
            type="checkbox"
            disabled={busy}
            checked={august}
            onChange={(e) => confirmMonth(e.target.checked)}
          />{" "}
          Include “AIG 26” as August 2026
        </label>
      )}
      <div className="importActions">
        <button
          disabled={busy || !selected.length || !!repeated}
          onClick={async () => {
            if (await change({ op: "import", mapping, selected, key: b.key })) {
              showMonth(
                selected
                  .map((i) => b.rows[i].month)
                  .sort()
                  .at(-1),
              );
              done(selected.length);
              window.scrollTo(0, 0);
            }
          }}
        >
          {busy
            ? "Submitting…"
            : selected.length
              ? "Submit " +
                selected.length +
                " new record" +
                (selected.length === 1 ? "" : "s")
              : "Submit"}
        </button>
        {!selected.length && (
          <span>
            {count("Ready")
              ? "Select rows to submit."
              : "No new records to submit."}
          </span>
        )}
        {skipped > 0 && (
          <NavLink
            onClick={() =>
              showMonth(
                b.rows
                  .filter(
                    (r, i) =>
                      status[i] === "Existing" || status[i] === "Occupied",
                  )
                  .map((r) => r.month)
                  .sort()
                  .at(-1),
              )
            }
            to="/Overview"
          >
            View overview →
          </NavLink>
        )}
      </div>
      <details>
        <summary>Company matches</summary>
        {names.filter((n) => mapping[n]).map(companySelect)}
      </details>
      <details>
        <summary>Monthly totals</summary>
        {Object.entries<any>(b.totals).map(([month, t]) => (
          <p key={month}>
            {month} · Calculated {t.sum ?? "—"} · Reported {t.reported ?? "—"} ·
            Difference {t.difference ?? "—"}
          </p>
        ))}
      </details>
      <details>
        <summary>Review individual rows · {b.rows[0].sheet}</summary>
        <table>
          <thead>
            <tr>
              {["Include", "Cell", "Company", "Month", "Amount", "Source"].map(
                (h) => (
                  <th key={h}>{h}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {b.rows.map((r, i) => (
              <tr key={i}>
                <td>
                  {status[i] === "Ready" ? (
                    <input
                      type="checkbox"
                      disabled={busy}
                      aria-label={"Include " + r.cell}
                      checked={!excluded.includes(i)}
                      onChange={(e) =>
                        skip(
                          e.target.checked
                            ? excluded.filter((x) => x !== i)
                            : [...excluded, i],
                        )
                      }
                    />
                  ) : (
                    status[i]
                  )}
                </td>
                <td>{r.cell}</td>
                <td>{r.name}</td>
                <td>
                  {r.month} {r.header} {r.reference}
                </td>
                <td>{r.amount}</td>
                <td>{String(r.raw ?? "")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
