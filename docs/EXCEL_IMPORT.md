# Revenue import

Store originals outside the repository in Downloads. Verify without importing from backend with

~~~powershell
php tests/read.php "$env:USERPROFILE\Downloads\Revenue Report -Jan 25 - Dec 2025.xlsx" "$env:USERPROFILE\Downloads\GROUP REVENUE REPORT OCT 2026.xlsx"
~~~

Use Excel import as admin or CFO. Load 2025 first. Check source ranges in README, monthly reconciliation and mappings. Confirm ambiguous names and AIG 26 manually. Select eligible positions. An independent reviewer publishes. Check overlapping months before processing the second file.

For new files use a GroupSync worksheet with headers Company, Month, Revenue in A1:C1. Use text YYYY-MM, a unique company/month, blank for unknown or a numeric value with up to four decimal places. No formulas. Maximum 2,000 rows and 4 MB. No reported total is supplied in this format.

Previews expire after 30 minutes. Confirmation archives the workbook privately and preserves preview data. A separate manager can roll back an active batch with a reason. Closed or pending periods block the entire operation. Published entries are reversed and remaining active entries cancelled. Older imports may lack a batch link and original. Independently recalculate trusted files before publication.

## Financial lines

For budgets and P&L, use a GroupSync sheet with Company, Month, Amount, Kind, Category, Version, Reference on row 1. Change column order freely or enter the exact worksheet name and letter mapping before uploading. The named Kind column must contain a supported type on every row. Omitting Kind treats all rows as Revenue. Use one distinct Reference per non-revenue line per month, entity, kind and version.

Supported lines include Revenue, Net sales, Cost of sales, Expense, Budget, Discounts, Sales returns, Sales tax, Operating income, Finance income, Finance costs, Income tax and Capital expenditure. Budget requires Version and a Category matching Revenue, Expense, Net profit, Payment, Capital expenditure, Cash in or Cash out. Use distinct account references for multiple lines. Check for existing manual entries before importing to avoid duplicating them. Totals group like metrics and versions.
