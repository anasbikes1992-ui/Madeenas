# Madeena Textiles — End-to-End Test Plan

Target: `http://ldoswtsf07srqczx2nqn2ou2.109.123.246.84.sslip.io` (Coolify production, deploying from `Grabberlk/Madeena`)
Scope: Web admin app (Next.js), customer storefront, and mobile app (Flutter), including RFID/NFC flows.

## 1. Auth & Access
| # | Case | Steps | Expected |
|---|---|---|---|
| A1 | Admin login | Sign in as SUPER_ADMIN | Redirects to `/admin/dashboard` |
| A2 | Invalid credentials | Wrong password | "Invalid email or password", no crash |
| A3 | Customer login/signup | `/customer/login`, `/customer/signup` | Account created / signed in, routed to customer dashboard |
| A4 | Role-based routing | Login as each role (admin, staff, finance, sales, customer) | Routed to correct workspace, no access to others' routes |
| A5 | Session persistence | Reload an admin page | Stays logged in |
| A6 | 2FA setup (if enabled) | `/api/auth/2fa/setup` | Flow completes |

## 2. Catalog & Products
| # | Case | Expected |
|---|---|---|
| P1 | `/admin/products` list loads | Table renders, no console errors |
| P2 | Create product `/admin/products/new` | Saves, appears in list |
| P3 | Edit product `/admin/products/[id]/edit` | Changes persist |
| P4 | Pricing page `/admin/pricing` | Loads, pricing rules editable |
| P5 | Public gallery `/gallery` | Products visible to anonymous visitor |
| P6 | Bulk import `/api/admin/products/bulk-import` | Accepts a valid file, rejects malformed one |

## 3. Inventory & Stock Movements
| # | Case | Expected |
|---|---|---|
| I1 | `/admin/inventory` loads | Stock levels shown |
| I2 | Stock-in `/admin/stock-in` | Creates stock-in record, inventory increases |
| I3 | Stock-out `/admin/stock-out` | Creates stock-out record, inventory decreases |
| I4 | Stock adjustments `/admin/stock-adjustments` | Adjustment recorded with reason |
| I5 | Stock journal `/admin/stock-journal` | Shows full movement history |
| I6 | Transfers `/admin/transfers`, `/admin/transfers/new`, `/admin/transfers/[id]` | 2-phase transfer: create → dispatch → receive |
| I7 | Send stock `/admin/send-stock`, new/my requests `/admin/new-request`, `/admin/my-requests` | Inter-location request flow works |

## 4. Sales & POS
| # | Case | Expected |
|---|---|---|
| S1 | `/admin/pos` and `/sales` | Can ring up a sale, 18% VAT applied, receipt generated |
| S2 | `/admin/sales` history | Lists completed sales |
| S3 | Returns `/admin/returns`, `/customer/returns`, `/customer/returns/new` | Return recorded, stock/credit adjusted |
| S4 | Customer orders `/admin/customer-orders` | Orders from storefront visible to admin |
| S5 | Customer cart/checkout `/customer/cart`, `/customer/checkout` | Order placed successfully |

## 5. Finance
| # | Case | Expected |
|---|---|---|
| F1 | `/admin/finance/dashboard`, `/finance/dashboard` | KPIs render |
| F2 | Credit `/admin/finance/credit` | Credit accounts, payments recorded |
| F3 | Tax report `/admin/reports/tax` | Correct VAT totals |

## 6. Reports & Analytics
| # | Case | Expected |
|---|---|---|
| R1 | `/admin/reports` | Report list loads |
| R2 | Audit logs `/admin/reports/audit-logs` | Shows user actions (e.g. this test session's logins) |
| R3 | Analytics `/admin/analytics`, `/admin/kpi-dashboard` | Charts render without error |

## 7. RFID / NFC (critical — physical hardware)
| # | Case | Expected |
|---|---|---|
| RF1 | `/admin/rfid` web dashboard loads | Tag/session list renders |
| RF2 | Mobile RFID Hub — Phone NFC mode | Tag read via phone NFC reflects in app |
| RF3 | Mobile RFID Hub — UHF Bluetooth bridge | Real reads only (no fake/simulated data per prior fix) |
| RF4 | Assign NFC sticker to product | Scan sticker → bind to product → verify via `/api/rfid/tags` |
| RF5 | Scan RFID card at stock-out | Stock movement recorded, linked to tag |
| RF6 | Cross-check web `/admin/rfid` after mobile scan | New session/read appears on web within expected time |

## 8. Settings & Admin
| # | Case | Expected |
|---|---|---|
| ST1 | Users `/admin/settings/users` | Create/edit staff user, role assignment |
| ST2 | Categories/Units/Locations/Suppliers | CRUD works for each |
| ST3 | Backup `/admin/settings/backup` | Backup triggers without error |
| ST4 | Notifications `/admin/notifications` | Notification center loads |

## 9. Mobile App (Flutter)
| # | Case | Expected |
|---|---|---|
| M1 | Login screen | Authenticates against same API, role-based home screen |
| M2 | Staff dashboard / admin shell | Navigation between modules works |
| M3 | POS screen | Sale flow completes, matches web |
| M4 | Inventory screen, scanner, stock-in/out forms | Barcode/NFC scan populates fields correctly |
| M5 | Customer app: home, products, cart, checkout, orders, support | Full customer purchase flow |
| M6 | RFID Hub screen | Phone NFC + UHF Bluetooth bridge both functional, no mock data |
| M7 | Reports/finance/requests screens | Data matches web admin |

## 10. Cross-cutting
| # | Case | Expected |
|---|---|---|
| X1 | Console/network errors | No uncaught JS errors or failed API calls across all pages |
| X2 | Mobile ↔ Web data consistency | Action on one surface reflects on the other |
| X3 | Permissions | Non-admin roles cannot reach admin-only routes/API |

---
**Execution log is appended below as tests are run.**
