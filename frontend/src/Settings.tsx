export const profileFields = {
  registered: "Registered name",
  registration: "Registration number",
  tin: "TIN",
  vat: "VAT number",
  address: "Address",
  contact: "Contact",
  logo: "Logo URL (HTTPS)",
  tax_types: "Applicable taxes (comma-separated)",
};
export function Settings({ data, change }) {
  return (
    <>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await change({
              ...Object.fromEntries(new FormData(e.currentTarget)),
              op: "settings",
            })
          )
            alert("Settings saved");
        }}
      >
        <h2>Group settings</h2>
        {Object.entries({
          name: "Group name",
          days: "Reminder intervals in days (comma-separated)",
          tax_types: "Tax types",
          expenses: "Expense categories",
        }).map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              style={{ width: "100%" }}
              required
              name={key}
              defaultValue={data.settings[key]}
            />
          </label>
        ))}
        <button>Save settings</button>
      </form>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            d = new FormData(form);
          if (
            await change({
              ...Object.fromEntries(d),
              permissions: d.getAll("permissions"),
              op: "profile",
            })
          )
            form.reset();
        }}
      >
        <h2>Custom roles</h2>
        <p>
          Base role determines company reach and maximum authority. Select the
          actions to retain. CFO and director grant group visibility.
        </p>
        <input name="name" placeholder="Role name" required />
        <select name="role">
          {[
            "assistant",
            "accountant",
            "warehouse",
            "auditor",
            "director",
            "cfo",
          ].map((role) => (
            <option key={role}>{role}</option>
          ))}
        </select>
        {data.permissions.map((key) => (
          <label key={key}>
            <input name="permissions" value={key} type="checkbox" />
            {key}
          </label>
        ))}
        <button>Create role</button>
        {data.profiles.map((p) => (
          <p key={p.id}>
            {p.name} · {p.role} ·{" "}
            {JSON.parse(p.permissions).join(", ") || "View only"}
          </p>
        ))}
      </form>
      <section>
        <h2>Database backups</h2>
        <p>
          Daily schedule · {data.backup_time || "Off"}. Server operators can run
          php artisan group:backup. Keep private files and the application key
          separately.
        </p>
        {data.backups.length ? (
          data.backups
            .slice()
            .reverse()
            .map((f) => <p key={f}>{f}</p>)
        ) : (
          <p>No verified database backups on this host.</p>
        )}
      </section>
    </>
  );
}
