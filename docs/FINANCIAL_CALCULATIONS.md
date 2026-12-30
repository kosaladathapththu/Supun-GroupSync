# Financial calculations

New financial tables use integer ten-thousandths and server settlements use BCMath. Charts and legacy cash tables use JavaScript numbers. Percentages truncate to two decimals. Zero and missing denominators return unavailable.

- Net revenue uses explicit Net sales if present. Otherwise subtract Discounts, Sales returns and Sales tax from Revenue. Supply all components, including explicit zeroes. Confirm those deductions have not already been applied.
- Gross profit subtracts Cost of sales. Operating profit adds Operating income and deducts Expense. Before tax adds Finance income and deducts Finance costs. Net profit deducts Income tax. Missing required components propagate. Margin divides profit by net revenue.
- Explorer compares equal month counts. Matched mode uses positions present in both periods. Check coverage for partial daily reporting. Budget variance is actual less budget per version.
- Open balance equals posted amount less published payments dated through the as-of date. Recorded reversals remove items on the reversal date. Older records and director views may omit reversed history. Plans use newest published reschedule ID.
- Forecast uses latest balances per company and account plus the scenario adjustment, inflows and negative outflows. Missing company balances block closing cash. Overdue items enter on day one. Select None for calendar items already represented by obligations. Internal invoices cancel when both entities are selected.
- Consolidation deducts approved manual eliminations by group and account. No tax policy or statutory consolidated net result is inferred.

Open invoices include published debit notes less credit notes. Use Reconciliation for buyer confirmation and independent manager reconciliation. A published monthly Consolidation policy requires CFO approval and captures group membership. A changed scope blocks results. Reconciled invoices mode deducts matching internal net amounts from sales and cost only if the policy explicitly allows this and trade lines are reconciled. It withholds conflicting adjustments and periods with notes. Manual adjustments require individual approval. Internal open balances cancel in pairs only when reconciled. Review inventory adjustments separately. This remains provisional.
