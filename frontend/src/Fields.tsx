import { internal } from "./finance";
export function Fields({ kind, options }) {
  const field = (name, label, required = true, type = "text") => (
    <label key={name}>
      {label}
      <input {...{ name, required, type }} />
    </label>
  );
  const select = (name, label, values) => (
    <label>
      {label}
      <select name={name} required>
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
  if (internal.includes(kind))
    return (
      <>
        <label>
          Buyer
          <select required name="buyer">
            {options}
          </select>
        </label>
        {field("due_date", "Due date", true, "date")}
        {field("tax", "Included tax")}
        {field("description", "Description")}
      </>
    );
  switch (kind) {
    case "Revenue":
      return (
        <>
          {select("frequency", "Source", ["Monthly", "Daily"])}
          {field("category", "Category", false)}
          {field("branch", "Branch", false)}
          {select("channel", "Sales channel", [
            "Mixed",
            "External",
            "Internal",
          ])}
        </>
      );
    case "Payable":
    case "Receivable":
      return field(
        "due_date",
        "Due date (defaults to posting date)",
        false,
        "date",
      );
    case "Tax":
      return (
        <>
          <label>
            Tax type
            <input name="tax_type" required list="taxes" />
          </label>
          {field("tax_period", "Tax period")}
          {field("planned", "Planned payment", false, "date")}
          {field("return_due", "Return deadline", false, "date")}
          {field("owner", "Responsible employee")}
          {field("notes", "Notes", false)}
        </>
      );
    case "Payment":
      return (
        <>
          {field("method", "Method")}
          {field("bank", "Bank / account", false)}
          {field("notes", "Notes", false)}
        </>
      );
    case "Calendar event":
      return (
        <>
          {field("category", "Event category")}
          {field("owner", "Responsible person")}
          {select(
            "direction",
            "Cash flow (use None for existing obligations)",
            ["None", "In", "Out"],
          )}
          {select(
            "repeat",
            "Repeat every N months (0 for once)",
            [0, 1, 3, 12],
          )}
          <label>
            Occurrences
            <input
              required
              type="number"
              min="1"
              max="60"
              name="occurrences"
              defaultValue="1"
            />
          </label>
        </>
      );
    case "Budget":
      return (
        <>
          {select("category", "Budget for", [
            "Revenue",
            "Expense",
            "Net profit",
            "Payment",
            "Capital expenditure",
            "Cash in",
            "Cash out",
          ])}
          {field("version", "Version")}
        </>
      );
    case "Consolidation policy":
      return (
        <>
          {field("group", "Reporting group")}
          {field("policy", "Monthly scope and accounting rationale")}
          {select("basis", "Sales and cost elimination basis", [
            "Manual",
            "Reconciled invoices",
          ])}
          <p>
            Use reconciled invoices only if both companies recognized the same
            net amount this month. Requires an independent CFO.
          </p>
        </>
      );
    case "Elimination":
      return (
        <>
          {field("group", "Reporting group")}
          {select("target", "Deduct from", [
            "Net sales",
            "Cost of sales",
            "Expense",
            "Operating income",
            "Inventory profit",
          ])}
        </>
      );
    case "Expense":
      return (
        <label>
          Expense account
          <input required name="category" list="accounts" />
        </label>
      );
    case "Bank balance":
      return field("category", "Bank account");
    case "Stock transfer":
      return (
        <>
          {select("movement", "Movement", ["Internal", "Sale", "Non-sale"])}
          <label>
            Destination
            <select required name="destination">
              {options}
            </select>
          </label>
          {field("warehouse", "Source warehouse")}
          {field("receiving", "Receiving warehouse")}
          {field("item", "Product")}
          {field("quantity", "Quantity")}
          {field("unit", "Unit")}
          {field("cost", "Unit cost")}
          {field("transport", "Transport", false)}
        </>
      );
    case "Stock receipt":
      return field("quantity", "Quantity received");
    default:
      return null;
  }
}
