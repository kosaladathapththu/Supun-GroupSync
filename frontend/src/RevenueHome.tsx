import { Link } from "react-router-dom";
import { fmt, total, ratio } from "./finance";

export function RevenueHome({
  rows,
  month,
  name,
  review,
  period,
  Trend,
  canWrite,
  selectCompany,
}) {
  const year = Number(month.slice(0, 4));
  const selected = rows.filter((r) => r.date.startsWith(month));
  const prior = rows.filter((r) =>
    r.date.startsWith(year - 1 + month.slice(4)),
  );
  const revenue = total(selected, "Revenue"),
    before = total(prior, "Revenue");
  const pending = rows.filter((r) => r.state !== "Published");
  const preview = rows.some(
    (r) =>
      r.state !== "Published" &&
      [year, year - 1].includes(Number(r.date.slice(0, 4))),
  );
  const label = new Date(month + "-01T12:00:00").toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
  const latest = rows
    .map((r) => r.date.slice(0, 7))
    .sort()
    .at(-1);
  const ranked = Array.from(new Set<number>(selected.map((r) => r.company)))
    .map((id) => ({
      id,
      value: total(
        selected.filter((r) => r.company === id),
        "Revenue",
      )!,
    }))
    .sort((a, b) => (a.value === b.value ? 0 : a.value > b.value ? -1 : 1));
  return (
    <>
      {preview && (
        <div className="previewLine">
          <span>
            <strong>Preview</strong> Includes unpublished revenue.
          </span>
          {review && <Link to="/Approval Centre">Review & publish →</Link>}
        </div>
      )}
      {revenue === null ? (
        <section>
          <h2>No revenue for {label}</h2>
          {latest ? (
            <button onClick={() => period(latest)}>Go to {latest}</button>
          ) : (
            <Link to={canWrite ? "/New entry" : "/Register"}>
              {canWrite ? "Add revenue" : "View register"}
            </Link>
          )}
        </section>
      ) : (
        <div className="quickStats">
          <section>
            <span>Reported revenue · {label}</span>
            <h2>LKR {fmt(revenue)}</h2>
          </section>
          <section>
            <span>Same month last year</span>
            <h2>{before === null ? "No records" : "LKR " + fmt(before)}</h2>
          </section>
          <section>
            <span>Year-on-year change</span>
            <h2>{before ? ratio(revenue - before, before) : "—"}</h2>
          </section>
        </div>
      )}
      {rows.length > 0 && (
        <div className="homeSplit">
          <section>
            <h2>Monthly revenue</h2>
            {rows.some(
              (r) =>
                r.date.startsWith(String(year)) ||
                r.date.startsWith(String(year - 1)),
            ) ? (
              <Trend rows={rows} year={year} />
            ) : (
              <p>No records in these years.</p>
            )}
          </section>
          {ranked.length > 0 && (
            <section>
              <h2>Revenue by company</h2>
              <p>
                {ranked.length} reporting · {label}
              </p>
              {ranked.map((r) => (
                <div className="companyLine" key={r.id}>
                  {ranked.length > 1 ? (
                    <button
                      className="companyLink"
                      onClick={() => selectCompany(r.id)}
                    >
                      {name(r.id)}
                    </button>
                  ) : (
                    <span>{name(r.id)}</span>
                  )}
                  <strong>{fmt(r.value)}</strong>
                </div>
              ))}
            </section>
          )}
        </div>
      )}
      {!preview && pending.length > 0 && review && (
        <Link to="/Approval Centre">Review pending revenue →</Link>
      )}
    </>
  );
}
