# Execution baseline v2 (single source of truth)

This document replaces conflicting figures across older strategy drafts. Treat all other numeric targets as **historical** unless reconciled here.

## Purpose

- One approved baseline for **targets**, **budget envelope**, **milestones**, and **KPI definitions** so engineering, ops, and finance plan from the same numbers.
- Technical work in `textilestock` / `textilestock_mobile` should trace to epics derived from this file.

## Financial envelope (annual)

| Line | Amount (INR) | Notes |
|------|----------------|-------|
| **Operating + growth envelope** | **15,00,000 – 20,00,000** | Aligns summed line-item planning (~₹15.5L) with a rounded **₹1.5–2 Cr** narrative where “Cr” refers to **multi-year or inclusive buffer** — for **Year 1 ops**, use **₹15L–20L** as the actionable annual envelope unless board approves otherwise. |
| Revenue target (Year 1, conservative) | **TBD by leadership** | Previous docs cited ₹260–345L annual vs ₹622.3L monthly roadmap total — **do not use mixed figures**. Set one number in the next governance review. |

**Rule:** Any dashboard or deck must state which baseline version (v2) it uses.

## Milestones (90 days, outcome-based)

1. **Day 14 — Inventory truth:** Full physical count; top SKUs reconciled; variance policy documented.
2. **Day 30 — Core ops:** POS/stock deduction reliable; wholesale order path pilot live.
3. **Day 60 — Digital:** E-commerce MVP with payment + fulfillment states; media for priority SKUs.
4. **Day 90 — Measured loop:** Weekly channel review from system data; forecast vs actual for top movers.

## KPI definitions (instrumentation contract)

Each KPI must specify: **owner**, **formula**, **grain** (daily/SKU/location/channel), **source event**, **refresh SLA**.

| KPI | Formula (concept) | Source events |
|-----|-------------------|-----------------|
| Stockout rate | Stockouts ÷ SKU-location-days (or demand days) | `inventory_adjusted`, `order_fulfilled`, reorder signals |
| Gross margin % | (Net sales − COGS) ÷ net sales | `order_paid`, cost from product master |
| Fill rate | Qty fulfilled ÷ qty ordered | `order_created`, `order_fulfilled` |
| Inventory DOH | Avg inventory ÷ COGS (period) | stock snapshots + sales |
| CAC | Acquisition spend ÷ new customers | marketing spend + `customer_acquired` |

## Product data hygiene

- Canonical spelling: **GOLD COLOUR** (not GOLF) in master data; maintain alias table if both appear in legacy data.
- SKU = single system id across POS, wholesale, e-commerce, and mobile.

## Governance

- **Change control:** Update this file with date + approver when targets or envelope change.
- **Exit gates:** No major channel launch without inventory truth milestone for affected SKUs.

---
*Version: 2.0 — Created to resolve cross-document contradictions; align revenue to a single leadership-approved figure in the next review.*
