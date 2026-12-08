# Delivery governance

## Owner matrix (template)

| Workstream | DRI (name) | Backup | Weekly artifact |
|------------|------------|--------|------------------|
| Inventory / WMS | | | Stock health + variance |
| Retail POS | | | Sales vs plan |
| Wholesale | | | Pipeline + fill rate |
| E-commerce | | | Funnel + payment success |
| Finance | | | Margin + receivables |
| Engineering | | | Release notes + incident log |

## Phase exit gates

- **Inventory truth:** Physical count signed off; top-SKU variance under agreed threshold.
- **Channel launch:** Auth, stock deduction, and rollback path verified in staging.
- **Finance close:** Revenue events reconciled to gateway / POS for the pilot window.

## Backlog hygiene

- Every story links to **EXECUTION-BASELINE-V2** version when it touches targets or KPIs.
- Contradictory numbers are resolved in baseline doc first, then propagated to dashboards.

## References

- [EXECUTION-BASELINE-V2.md](./EXECUTION-BASELINE-V2.md)
