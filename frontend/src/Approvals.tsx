import { useState } from "react";
import { Link } from "react-router-dom";
import { fmt, total } from "./finance";

const stages = {
  Submitted: "Review",
  Review: "Approved",
  Approved: "Published",
};
const actions = {
  Submitted: "Start review",
  Review: "Approve",
  Approved: "Publish",
};
export function Approvals({
  entries,
  company,
  month,
  user,
  name,
  change,
  busy,
  periods,
  summary = false,
  page = "",
  canReview = false,
  canWrite = false,
}) {
  const [stage, setStage] = useState("Submitted"),
    [allMonths, expand] = useState(false),
    [ids, select] = useState<number[]>([]);
  const pending = entries.filter(
    (r) =>
      r.kind === "Revenue" &&
      Object.hasOwn(stages, r.state) &&
      (!company || r.company == company),
  );
  const current = pending.filter((r) => r.date.startsWith(month));
  if (summary) {
    const cash =
      page === "Cash flow" &&
      !entries.some(
        (r) =>
          (!company || r.company == company) &&
          r.date.startsWith(month.slice(0, 4)) &&
          r.state === "Published" &&
          ["Cash in", "Cash out"].includes(r.kind),
      );
    if (!cash && !pending.length) return null;
    return (
      <section style={{ borderLeft: "4px solid #d97706" }}>
        {cash && (
          <>
            <h2>No published cash movements for {month.slice(0, 4)}</h2>
            <p>
              Revenue records show sales. Cash flow needs separate Cash in and
              Cash out entries for money actually received or paid.
            </p>
            {canWrite && (
              <Link className="text-blue-600 underline" to="/New entry">
                Record a cash movement
              </Link>
            )}
          </>
        )}
        {!!pending.length && (
          <>
            <h2>Unpublished revenue · {month}</h2>
            <p>
              {current.length
                ? current.length +
                  " records · LKR " +
                  fmt(total(current, "Revenue"))
                : "No pending revenue this month"}{" "}
              · {pending.length} awaiting publication across all months for this
              selection.
            </p>
            <p>
              Preview only. Published totals exclude these amounts. Profit also
              requires cost and expense records.
            </p>
            <Link
              className="text-blue-600 underline"
              to={canReview ? "/Approval Centre" : "/Register"}
            >
              {canReview ? "Open Approval Centre" : "Open Register"}
            </Link>
          </>
        )}
      </section>
    );
  }
  const rows = (allMonths ? pending : current).filter((r) => r.state === stage);
  const reason = (r) =>
    r.author === user.id
      ? "Separate reviewer required"
      : periods.some(
            (p) =>
              p.month === r.date.slice(0, 7) && (p.closed || p.requested_by),
          )
        ? "Period frozen"
        : "";
  const eligible = rows.filter((r) => !reason(r));
  const selected = eligible.filter((r) => ids.includes(r.id));
  async function advance() {
    const comment = prompt(
      actions[stage] +
        " for " +
        selected.length +
        " revenue records totalling LKR " +
        fmt(total(selected, "Revenue")) +
        "? Enter a comment or press OK to confirm.",
    );
    if (comment === null) return;
    if (
      await change({
        op: "bulk",
        ids: selected.map((r) => r.id),
        target: stages[stage],
        comment,
      })
    ) {
      select([]);
      if (stage !== "Approved") setStage(stages[stage]);
      else alert("Published. Open Overview and choose a published month.");
    }
  }
  return (
    <section>
      <h2>Revenue awaiting publication</h2>
      <p>
        {company ? name(company) : "All accessible entities"} · {pending.length}{" "}
        pending across all months. Check amounts and sources before each step.
      </p>
      <label>
        <input
          type="checkbox"
          checked={allMonths}
          onChange={(e) => {
            expand(e.target.checked);
            select([]);
          }}
        />{" "}
        All months (otherwise {month})
      </label>
      {Object.keys(stages).map((k) => (
        <button
          key={k}
          style={{ background: k === stage ? "#2563eb" : "#475569" }}
          onClick={() => {
            setStage(k);
            select([]);
          }}
        >
          {k} (
          {(allMonths ? pending : current).filter((r) => r.state === k).length})
        </button>
      ))}
      <p>
        {rows.length} records · LKR {fmt(total(rows, "Revenue"))} ·{" "}
        {selected.length} selected
      </p>
      <button
        disabled={busy || !eligible.length}
        onClick={() => select(eligible.slice(0, 500).map((r) => r.id))}
      >
        Select eligible
      </button>
      <button disabled={busy} onClick={() => select([])}>
        Clear
      </button>
      <button disabled={busy || !selected.length} onClick={advance}>
        {actions[stage]} selected ({selected.length})
      </button>
      {!rows.length ? (
        <p>
          No matching records. Try All months, another stage or All accessible
          entities.
        </p>
      ) : (
        <table>
          <thead>
            <tr>
              {[
                "Select",
                "Company",
                "Month",
                "Revenue (LKR)",
                "Reference",
                "Source",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>
                  {reason(r) || (
                    <input
                      type="checkbox"
                      aria-label={"Entry " + r.id}
                      checked={ids.includes(r.id)}
                      disabled={
                        busy || (!ids.includes(r.id) && ids.length >= 500)
                      }
                      onChange={(e) =>
                        select(
                          e.target.checked
                            ? [...ids, r.id]
                            : ids.filter((i) => i !== r.id),
                        )
                      }
                    />
                  )}
                </td>
                <td>{name(r.company)}</td>
                <td>{r.date.slice(0, 7)}</td>
                <td>{r.amount}</td>
                <td>{r.reference}</td>
                <td>
                  {r.source ? (
                    <details>
                      <summary>Excel</summary>
                      {r.source}
                    </details>
                  ) : (
                    "Manual"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
