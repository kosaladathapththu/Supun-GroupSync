# Revenue import

Store originals outside the repository in Downloads. Verify without importing from backend with

~~~powershell
php tests/read.php "$env:USERPROFILE\Downloads\Revenue Report -Jan 25 - Dec 2025.xlsx" "$env:USERPROFILE\Downloads\GROUP REVENUE REPORT OCT 2026.xlsx"
~~~

As admin or CFO, choose an .xlsx file and click Submit. The preview automatically matches exact active company names and selects new rows. Existing records and blanks are skipped. If the screen says Already imported, no action is needed. Confirm ambiguous names and the AIG 26 month separately. Expand the company, monthly totals or row details only when needed. Submit adds selected records directly to reports. No separate approval or publication is needed.

For new files use a GroupSync worksheet with headers Company, Month, Revenue in A1:C1. Use text YYYY-MM, a unique company/month, blank for unknown or a numeric value with up to four decimal places. No formulas. Maximum 2,000 rows and 4 MB. No reported total is supplied in this format.

Previews expire after 30 minutes. Confirmation archives the workbook privately and preserves preview data. A separate manager can roll back an active batch with a reason. Closed or pending periods block the entire operation. Published entries are reversed and remaining active entries cancelled. Older imports may lack a batch link and original. Independently recalculate trusted files before importing.

## Financial lines

For budgets and P&L, use a GroupSync sheet with Company, Month, Amount, Kind, Category, Version, Reference on row 1. Change column order freely or enter the exact worksheet name and letter mapping before uploading. The named Kind column must contain a supported type on every row. Omitting Kind treats all rows as Revenue. Use one distinct Reference per non-revenue line per month, entity, kind and version.

Supported lines include Revenue, Net sales, Cost of sales, Expense, Budget, Discounts, Sales returns, Sales tax, Operating income, Finance income, Finance costs, Income tax and Capital expenditure. Budget requires Version and a Category matching Revenue, Expense, Net profit, Payment, Capital expenditure, Cash in or Cash out. Use distinct account references for multiple lines. Check for existing manual entries before importing to avoid duplicating them. Totals group like metrics and versions.
