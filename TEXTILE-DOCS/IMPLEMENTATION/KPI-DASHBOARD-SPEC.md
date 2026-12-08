# KPI dashboard specification (v1)

Canonical events (emit from `textilestock` when instrumented):  
`order_created`, `order_paid`, `order_fulfilled`, `inventory_adjusted`, `stock_transfered`, `reorder_triggered`, `customer_acquired`.

Required fields per event: `ts`, `sku_id` (nullable for non-SKU events), `location_id`, `channel`, `qty`, `price`, `cost`, `actor_id`.

## Dashboards

1. **Ops** — Stockout rate, DOH, reorder backlog, fulfillment SLA.  
2. **Commercial** — Revenue by channel/SKU, AOV, promotion lift.  
3. **Finance** — Gross margin %, cash conversion, B2B aging.  
4. **Growth** — CAC, ROAS, cohort retention (once ad + CRM feeds exist).

## Cadence

- Daily standup: Ops tiles only.  
- Weekly: Commercial + Finance.  
- Monthly: Growth + forecast vs actual (MAPE on top movers).

Source of numeric truth: [EXECUTION-BASELINE-V2.md](./EXECUTION-BASELINE-V2.md).
