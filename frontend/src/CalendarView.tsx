import Calendar from "@fullcalendar/react";
import dayGrid from "@fullcalendar/daygrid";
import list from "@fullcalendar/list";
import timeGrid from "@fullcalendar/timegrid";
import { useState } from "react";
import { fmt, today, metadata, units } from "./finance";

export function CalendarView({ all, month, debts, name, exportable }) {
  const [filter, search] = useState(""),
    [type, category] = useState(""),
    [owner, assign] = useState(""),
    [state, status] = useState(""),
    [details, show] = useState<any>(null);
  function event(r, start, kind, closed = false, planned = false) {
    const m = metadata(r);
    const label = closed
      ? "Complete"
      : start < today()
        ? planned
          ? "Plan elapsed"
          : "Overdue"
        : planned
          ? "Planned"
          : "Open";
    return {
      start,
      title: name(r.company) + " · " + kind + " · " + r.reference,
      color: closed
        ? "#64748b"
        : label === "Overdue"
          ? "#dc2626"
          : planned
            ? "#d97706"
            : kind === "Return"
              ? "#9333ea"
              : kind === "Receivable"
                ? "#15803d"
                : "#2563eb",
      extendedProps: {
        kind,
        label,
        owner: m.owner || "Unassigned",
        id: r.id,
        amount: fmt(r.outstanding ?? units(r.amount)),
        notes: m.notes || "",
      },
    };
  }
  const events = [
    ...debts.flatMap((r) => [
      event(r, r.due, r.kind, r.outstanding === 0n),
      ...(r.kind === "Tax" && r.plan !== r.due && r.outstanding > 0n
        ? [event(r, r.plan, "Payment plan", false, true)]
        : []),
      ...(r.kind === "Tax" && metadata(r).return_due
        ? [event(r, metadata(r).return_due, "Return", r.filed)]
        : []),
    ]),
    ...all
      .filter((r) => r.kind === "Calendar event")
      .map((r) => event(r, r.date, metadata(r).category)),
  ];
  const choices = (key: string) =>
    Array.from(new Set<string>(events.map((e) => e.extendedProps[key])))
      .sort()
      .map((x) => <option key={x}>{x}</option>);
  const matches = events.filter(
    ({ extendedProps: p, title }) =>
      (!type || p.kind === type) &&
      (!owner || p.owner === owner) &&
      (state ? state === p.label || state === "All" : p.label !== "Complete") &&
      (title + " " + p.owner).toLowerCase().includes(filter.toLowerCase()),
  );
  return (
    <section>
      <input
        placeholder="Search calendar"
        value={filter}
        onChange={(e) => search(e.target.value)}
      />
      <select
        aria-label="Category"
        value={type}
        onChange={(e) => category(e.target.value)}
      >
        <option value="">All categories</option>
        {choices("kind")}
      </select>
      <select
        aria-label="Owner"
        value={owner}
        onChange={(e) => assign(e.target.value)}
      >
        <option value="">All owners</option>
        {choices("owner")}
      </select>
      <select
        aria-label="Status"
        value={state}
        onChange={(e) => status(e.target.value)}
      >
        <option value="">Outstanding</option>
        <option value="All">All statuses</option>
        {choices("label")}
      </select>
      {exportable && (
        <button onClick={() => window.print()}>Print / PDF</button>
      )}
      {details && (
        <section>
          <h2>{details.title}</h2>
          {details.startStr} · {details.extendedProps.label} ·{" "}
          {details.extendedProps.owner} · LKR {details.extendedProps.amount}
          <p>{details.extendedProps.notes}</p>
          <button onClick={() => show(null)}>Close</button>
        </section>
      )}
      <Calendar
        key={month}
        initialDate={month + "-01"}
        plugins={[dayGrid, list, timeGrid]}
        headerToolbar={{
          left: "prev,next today",
          center: "title",
          right: "dayGridMonth,dayGridWeek,timeGridWeek,listMonth",
        }}
        buttonText={{ month: "Month", week: "Week", list: "List" }}
        views={{ timeGridWeek: { buttonText: "Agenda" } }}
        events={matches}
        eventClick={(e) => show(e.event)}
        height="auto"
      />
    </section>
  );
}
