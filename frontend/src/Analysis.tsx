import { useState, useEffect, useRef } from "react";
import * as chart from "echarts";
import { decimal, fmt, metadata, profit, ratio, total, today } from "./finance";
export function Analysis({ rows, labels, onSelect = (_name: string) => {} }) {
  const [shape, set] = useState("Bar"),
    [scale, mode] = useState("LKR");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = chart.init(ref.current!);
    const horizontal = shape === "Ranking",
      pie = ["Doughnut", "Treemap"].includes(shape);
    const names = rows.map((r) => r[0]);
    const series = labels.map((name, j) => {
      const sum = rows.reduce((n, r) => n + (r[j + 1] ?? 0n), 0n);
      const data = rows.map((r) => {
        const n = r[j + 1];
        return n == null
          ? null
          : scale === "LKR"
            ? Number(decimal(n))
            : !sum
              ? null
              : Number((n * 10000n) / sum) / 100;
      });
      if (pie)
        return {
          name,
          type: shape === "Doughnut" ? "pie" : "treemap",
          radius: ["44%", "72%"],
          data: names
            .map((name, i) => ({ name, value: data[i] }))
            .filter((d) => d.value > 0),
        };
      return {
        name,
        type: ["Line", "Area"].includes(shape) ? "line" : "bar",
        areaStyle: shape === "Area" ? {} : undefined,
        stack: shape === "Stacked" ? "values" : undefined,
        data,
      };
    });
    const cat = {
        type: "category",
        data: names,
        axisLabel: { width: 150, overflow: "truncate" },
      },
      value = { type: "value" };
    c.setOption({
      color: ["#2563eb", "#f59e0b", "#16a34a"],
      tooltip: { trigger: pie ? "item" : "axis", renderMode: "richText" },
      legend: { show: !pie },
      grid: { left: 12, right: 18, bottom: 52, containLabel: true },
      ...(!pie
        ? {
            xAxis: horizontal ? value : cat,
            yAxis: horizontal ? cat : value,
            dataZoom: [
              { type: "inside" },
              horizontal
                ? { type: "slider", yAxisIndex: 0 }
                : { type: "slider" },
            ],
          }
        : {}),
      series: pie ? series.slice(0, 1) : series,
    });
    c.on("click", (p) => onSelect(p.name));
    const observer = new ResizeObserver(() => c.resize());
    observer.observe(ref.current!);
    return () => {
      observer.disconnect();
      c.dispose();
    };
  }, [shape, scale, rows, labels, onSelect]);
  return (
    <>
      <select
        aria-label="Chart"
        value={shape}
        onChange={(e) => set(e.target.value)}
      >
        {[
          "Bar",
          "Ranking",
          "Line",
          "Area",
          "Stacked",
          "Doughnut",
          "Treemap",
        ].map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
      <select
        aria-label="Unit"
        value={scale}
        onChange={(e) => mode(e.target.value)}
      >
        <option>LKR</option>
        <option>Contribution %</option>
      </select>
      {["Doughnut", "Treemap"].includes(shape) && (
        <p>Positive values for {labels[0]} only</p>
      )}
      <div ref={ref} style={{ height: 340 }} />
    </>
  );
}
export function Overview({ current, companies, debts, entries, company }) {
  const ids = companies
    .filter((c) =>
      company
        ? c.id == company
        : c.active && c.category !== "Stock destination",
    )
    .map((c) => c.id);
  const complete = (key) => {
    const values = ids.map(
      (id) => profit(current.filter((r) => r.company === id))[key],
    );
    return !ids.length || values.includes(null)
      ? null
      : values.reduce((a, b) => a + b, 0n);
  };
  const net = complete("Net revenue"),
    gross = complete("Gross profit"),
    result = complete("Net profit");
  const open = (k, late = false) => {
    const rows = debts.filter((r) => r.kind === k);
    return rows.length
      ? rows.reduce(
          (n, r) => n + (!late || r.due < today() ? r.outstanding : 0n),
          0n,
        )
      : null;
  };
  const cards = {
    "Reported revenue": total(current, "Revenue"),
    "Original revenue budget": total(
      current.filter(
        (r) =>
          !metadata(r).version &&
          (!metadata(r).category || metadata(r).category === "Revenue"),
      ),
      "Budget",
    ),
    "Cost of sales": total(current, "Cost of sales"),
    Expense: total(current, "Expense"),
    "Net revenue": net,
    "Gross profit": gross,
    "Gross margin": ratio(gross, net),
    "Operating profit": complete("Operating profit"),
    "Net profit": result,
    "Net margin": ratio(result, net),
    "External receivables": open("Receivable"),
    "Overdue receivables": open("Receivable", true),
    "External payables": open("Payable"),
    "Tax outstanding": open("Tax"),
    "Pending review": String(
      entries.filter(
        (r) =>
          (!company || r.company == company) &&
          ["Submitted", "Review"].includes(r.state),
      ).length,
    ),
  };
  return (
    <>
      <p>
        Only recorded figures are shown. Profit needs revenue, costs and
        expenses for every selected company. Open balances are as of {today()}.
      </p>
      <div className="cards">
        {Object.entries(cards)
          .filter(
            ([name, value]) =>
              value != null &&
              value !== "Not available" &&
              !(name === "Pending review" && value === "0"),
          )
          .map(([name, value]) => (
            <section key={name}>
              {name}
              <h2>{typeof value === "string" ? value : fmt(value)}</h2>
            </section>
          ))}
      </div>
    </>
  );
}
