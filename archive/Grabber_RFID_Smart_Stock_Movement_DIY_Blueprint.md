# Grabber RFID Smart Stock Movement
## Low-cost DIY startup blueprint — Warehouse + Shops

**Purpose:** Add RFID-based stock identification, transfer, receiving, and audit workflows to the existing Grabber POS / stock / sales / customer system. This is a retrofit module—not a replacement ERP or POS.

**Lean approach:** Start with one Bluetooth UHF RFID handheld reader and sample tags. Do not invest in fixed gates until the handheld pilot proves useful and accurate.

---

## 1. Product concept

The existing software remains the inventory system of record. RFID is an additional way to identify products and record movement.

**Starter workflow:** Warehouse → Transfer scan → Dispatch → In transit → Shop receiving scan → Reconcile → Confirm → Inventory location updated.

The first pilot should use one warehouse and one shop. Expand only after testing.

## 2. Starter materials (Phase A)

| Material | Initial quantity | Purpose / notes |
|---|---:|---|
| Bluetooth UHF RFID handheld reader | 1 | Scan tagged stock; shortlist reader with Android SDK/API and documented Bluetooth integration |
| UHF EPC Gen2 sample labels | 100–200 | Tag test products; verify tag performance on real items before bulk purchase |
| Android phone already owned | 1 | Run existing app / RFID scan workflow |
| Laptop already owned | 1 | Development, testing and support |
| Transfer tote / box | 1–2 | Organize physical transfer batches |
| Location QR labels | 10–20 | Identify warehouse, shop, rack, returns and dispatch locations |
| Existing Wi-Fi/network | As available | Sync and local connectivity |
| Charger / power bank | As required | Confirm reader charging and battery needs |
| Label printer | 0 initially | Optional later; don't purchase before the pilot |

**Indicative prototype target:** LKR 90,000–120,000 for one handheld reader and sample tags, using existing phone/laptop. This is a budget target only—not a confirmed quote. Confirm model, availability, frequency, SDK, warranty, tag compatibility and regulatory requirements before purchase.

## 3. Sourcing approach

Contact local suppliers and request **hardware only**, with developer documentation and no mandatory proprietary software or installation package.

Possible local sourcing channels to check:
- eCombat Sri Lanka RFID catalogue: https://www.ecombat.lk/product-category/rfid/
- Otley Traders Chainway RFID: https://www.otleytraders.lk/chainwayrfid
- DPJ Innovations RFID solutions: https://www.dpjh.com/what-we-do/dpjh-innovations/rfid-solutions/
- ABAS RFID solutions: https://theabassolution.com/rfid-solutions.php

These are sourcing leads, not endorsements or guaranteed stock/prices. Compare multiple quotes.

### Supplier questions
1. Exact reader model and regional frequency variant?
2. Is it suitable for Sri Lanka? What type-approval / radio compliance evidence is available?
3. Android Bluetooth SDK/API? Documentation and sample app?
4. Can it provide EPC, RSSI, timestamp and scan session information?
5. Can scanning be started/stopped and power adjusted from the app?
6. Tag standards supported (EPC Gen2 / ISO 18000-63)?
7. Which tags work with garments, cartons, liquids or metal-containing items?
8. Warranty, repair, battery and spare availability?
9. Can we buy a demo/developer kit and sample tags?
10. Hardware-only pricing, shipping, taxes and lead time?

## 4. Workflow: Warehouse to shop

1. **Create transfer:** select source, destination, employee, transfer ID and expected items.
2. **Scan items:** associate RFID EPCs with product records; show scanned, expected, missing, unexpected and duplicate tags.
3. **Dispatch:** employee confirms shipment. Items move to `IN_TRANSIT`; they should not yet become available at the destination.
4. **Receive:** destination employee scans the arrival batch.
5. **Reconcile:** compare dispatched and received tags; record missing, unexpected, damaged or disputed items.
6. **Confirm:** only authorized confirmation updates destination stock/location.
7. **Audit trail:** preserve who did what, when, at which location, and any corrections.

Example: 30 items dispatched; 29 received. Show one missing item and keep the transfer unresolved until investigated or an authorized discrepancy is recorded.

## 5. Locations and movement types

Use location QR codes to reduce errors and cost. Suggested locations:
- `WH-01` Central warehouse
- `WH-RACK-A01` Warehouse rack/bin
- `SHOP-01` Shop floor
- `SHOP-01-STOCKROOM` Shop stockroom
- `RETURNS` Returns area
- `DAMAGED` Damaged stock
- `IN_TRANSIT` Transfer transit

Movement types:
- Warehouse → Shop
- Shop → Warehouse
- Shop → Shop
- Bin → Bin
- Returns → Available stock (after inspection)
- Available → Damaged / Quarantine
- Inventory audit adjustment (permission-controlled)

## 6. Software additions to existing system

Do **not** create a second inventory or POS. Add an RFID module that integrates with existing product, SKU, location, user, stock and sales records.

### Screens
1. RFID Scan: reader connection, start/stop, EPC, product, RSSI (if provided), live detection and deduplication.
2. Movement: from/to, transfer number, movement type, scan list, expected/scanned/missing/unexpected, dispatch confirmation.
3. Receiving: transfer lookup, arrival scan, reconciliation, discrepancy reason and receive confirmation.
4. Stock Audit: location selection, expected vs detected, missing/unexpected, review and completion.
5. Tag Management: assign tag, replace lost tag, retire tag, duplicate EPC detection, tag history.
6. Reader Settings: device model, connection, battery/health if available, configuration and diagnostic logs.

### Inventory integration rules
- Existing POS sales remain authoritative for sale transactions and stock decrement.
- RFID reads alone must never silently change stock.
- Confirmed transfers update location through the existing inventory movement logic.
- Keep raw RFID reads separate from confirmed inventory movement events.
- Use permissions for dispatch, receiving, discrepancy approval and adjustments.
- Make operations idempotent so retries don't create duplicate transfers or movements.
- Maintain audit logs and preserve original event data.

## 7. Data model (adapt to existing schema; avoid duplicate tables if equivalents exist)

- **RFID Tag Registry:** EPC, product/item ID, SKU, tag status, assigned date, replacement/retirement history.
- **Raw RFID Reads:** EPC, reader/device ID, scan session, timestamp, RSSI/antenna metadata when available, source location.
- **Transfer:** transfer ID, source, destination, creator, status, timestamps.
- **Transfer Lines / Items:** item/tag IDs, expected and dispatched state.
- **Receiving Reconciliation:** received items, missing, unexpected, damaged, reason, receiver.
- **Movement Events:** from/to, EPC or item ID, event type, time, user, confidence/source, linked transfer.
- **Audit Log:** actor, action, old/new state, time, reason.

Raw reads are evidence; confirmed movements are inventory business events. Don't merge them.

## 8. RFID read handling

- A tag may be read many times during one scan. Deduplicate within a scan session for display/counting, while retaining raw read records if needed for diagnostics.
- Never equate a tag detection with physical passage or movement by itself.
- Use explicit scan sessions and user-selected source/destination for handheld transfers.
- Keep uncertain, unknown and duplicate EPCs visible for review.
- Provide manual fallback if reader/app/network fails.
- Use offline queueing if the current app supports it; otherwise define a safe offline procedure and reconciliation.
- Test real tag placement, clothing/material, dense bundles, tag orientation, people and nearby tagged stock.

## 9. Pilot build steps

1. Confirm reader shortlist, SDK/API, supported tags and local regulatory compatibility.
2. Purchase one reader and 100 sample tags only.
3. Test pairing/connection and basic tag reads using supplier demo app.
4. Implement tag assignment and EPC-to-existing-product mapping.
5. Build scan session UI with start/stop, detected list and deduplication.
6. Build transfer create → scan → dispatch → in-transit workflow.
7. Build receive → reconcile → discrepancy → confirm workflow.
8. Add location QR scanning and user permissions.
9. Test with 10, then 30, then 100 tagged items.
10. Run one warehouse-to-shop pilot in parallel with manual stock procedures.
11. Measure accuracy, missed tags, duplicate events, staff usability and recovery.
12. Expand only when the pilot meets agreed acceptance criteria.

## 10. Pilot test checklist

- [ ] Reader connects and disconnects cleanly
- [ ] 1 tag read and mapped correctly
- [ ] 10 tags read and reconciled
- [ ] 30 tags in a transfer batch
- [ ] 100 tags inventory scan test
- [ ] Repeated reads do not inflate item count
- [ ] Unknown EPC is flagged—not silently mapped
- [ ] Duplicate EPC assignment is blocked or flagged
- [ ] Missing item is shown during receiving
- [ ] Unexpected item is shown during receiving
- [ ] Wrong location scan is prevented or warned
- [ ] Network interruption and recovery tested
- [ ] App/reader battery interruption tested
- [ ] User permissions tested
- [ ] Transfer retry does not create duplicate inventory movements
- [ ] Manual fallback documented and tested

Set acceptance targets from measured results. Suggested pilot goals: no duplicate confirmed movement events; all unknown EPCs logged; discrepancy workflow works; and tag-read accuracy is measured across repeated real-world tests. Do not claim perfect RFID accuracy.

## 11. Do's and don'ts

### Do
- Start with one reader and sample tags.
- Test the SDK/API before committing to hardware.
- Tag only pilot stock at first.
- Use QR for locations and RFID for item identification.
- Keep dispatch and receiving confirmation.
- Keep raw reads and confirmed movements separate.
- Test with real products, staff, bags and stock conditions.
- Keep audit trails, permissions and manual fallback.
- Verify radio frequency and type-approval requirements before importing or operating.

### Don't
- Buy four fixed readers, eight antennas or thousands of tags initially.
- Build fixed gates before handheld pilot proves value.
- Buy a reader without developer documentation.
- Assume one read equals a movement.
- Automatically adjust inventory from raw RFID reads.
- Use unverified regional frequency variants.
- Ignore missed reads, stray reads or tag orientation.
- Replace the existing POS/inventory logic with a second system.

## 12. Fixed checkpoint upgrade (Phase B—later)

Only after handheld pilot is successful, evaluate a compact fixed checkpoint:
- 1 fixed UHF reader
- 1–2 compatible antennas
- RF cables
- Photoelectric / break-beam trigger sensor (to help detect passage)
- Enclosure and mounting bracket
- Ethernet and compliant power supply
- Optional buzzer/light

A fixed checkpoint is a later investment. A handheld reader does not automatically detect movement unless staff scan it. Fixed checkpoint design and tuning need physical tests and regulatory checks.

## 13. Startup offering

### Grabber RFID Retrofit Kit
Affordable RFID stock movement for businesses that already use POS/inventory software.

**Starter:** handheld reader, tag registration, transfers, receiving, stock audits, discrepancy reports, POS integration.

**Upgrade:** fixed checkpoint, trigger sensor, automatic passage workflow, reader monitoring.

**Multi-location:** warehouse and shop movement, in-transit reconciliation, audits and analytics.

Potential customers: apparel boutiques, multi-branch retailers, warehouses, electronics, tools and spare-parts stores. Start with one vertical and prove the pilot before marketing broadly.

## 14. First milestone

Demonstrate this end-to-end:

**Create transfer → scan 30 tags → dispatch → in transit → destination scans 29 → show 1 missing → investigate → confirm → update stock location.**

That is the first proof of the product. Build and validate this before spending on fixed gates.

## 15. Personal build reminder

- [ ] Don't buy hardware before SDK/frequency/compliance checks.
- [ ] Request several hardware-only quotes.
- [ ] Buy 1 reader + 100 sample tags.
- [ ] Build RFID tag assignment into existing inventory.
- [ ] Build transfer and receiving workflows.
- [ ] Pilot warehouse + one shop.
- [ ] Measure accuracy and operational value.
- [ ] Expand tags, locations and fixed readers only after proof.

**Guiding principle:** Your existing software is the brain. RFID is an identification tool. Confirmed, audited stock movement—not raw RFID reads—should update inventory.
