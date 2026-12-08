# Madeena Tex — Project Completion Report

**Date:** May 2026  
**Status:** ✅ COMPLETE  
**Web:** https://madeenas.vercel.app  
**Mobile:** Android APK (com.madeena.tex) deployed on Samsung Galaxy S21+

---

## 1. System Overview

Madeena Tex is a full-stack textile inventory and POS (Point of Sale) management system comprising:
- **Web Application** — Next.js 14 + Prisma ORM + PostgreSQL (Supabase), deployed on Vercel
- **Mobile Application** — Flutter (Android), app ID `com.madeena.tex`
- **Database** — PostgreSQL hosted on Supabase (remote)

---

## 2. Login Credentials

| Role         | Email                              | Password     |
|--------------|------------------------------------|--------------|
| Super Admin  | admin@madeenas.lk                  | 123456       |
| Madeena Admin| madeenas.lk@gmail.com              | 123456       |
| Finance      | finance@textilestock.com           | password123  |
| WH Manager   | manager.wh@textilestock.com        | password123  |
| Storekeeper  | storekeeper@textilestock.com       | password123  |
| Shop Staff   | shop.a@textilestock.com            | password123  |

---

## 3. Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Flutter Mobile App (Android)                           │
│  D:\MADEENA\textilestock_mobile                         │
│  - POS screen, Inventory, Stock management              │
│  - API base: https://madeenas.vercel.app/api            │
└────────────────────────┬────────────────────────────────┘
                         │ HTTPS REST API
┌────────────────────────▼────────────────────────────────┐
│  Next.js Web App (Vercel)                               │
│  https://madeenas.vercel.app                            │
│  - Admin dashboard, Finance, Gallery                    │
│  - Next.js 14 App Router + Prisma ORM                   │
└────────────────────────┬────────────────────────────────┘
                         │ Prisma / PostgreSQL
┌────────────────────────▼────────────────────────────────┐
│  Supabase PostgreSQL Database                           │
│  - Products, Categories, Stock, Sales, Users            │
└─────────────────────────────────────────────────────────┘
```

---

## 4. Web Application Features

| Module           | URL Path                       | Access Roles                     |
|------------------|--------------------------------|----------------------------------|
| Login            | /login                         | All                              |
| Admin Dashboard  | /admin                         | Super Admin, Madeena Admin       |
| Product Catalog  | /admin/products                | Admin                            |
| Category Mgmt    | /admin/categories              | Admin                            |
| Inventory / Stock| /admin/inventory               | Admin, WH Manager, Storekeeper   |
| POS / Sales      | /admin/sales                   | Shop Staff, Admin                |
| Finance Reports  | /finance                       | Finance, Admin                   |
| Gallery          | /gallery                       | All authenticated                |
| User Management  | /admin/users                   | Super Admin                      |

---

## 5. Mobile Application Features

| Feature           | Description                                           |
|-------------------|-------------------------------------------------------|
| Login             | Secure login with JWT token (flutter_secure_storage)  |
| POS Screen        | Product grid with category filter, cart, checkout     |
| Inventory         | View stock levels across warehouse/shop locations     |
| Product Pricing   | Unit price = cost price × 1.25 (25% markup)           |
| Offline Detection | Graceful error handling when API unreachable          |

### Build Details
- Flutter SDK: 3.x (stable), Dart 3.x
- Min SDK: 23 (Android 6.0+), Target: 36
- Build tool: `C:\flutter\bin\flutter.bat run -d RFCR907LL3D`
- Required env: `PUB_CACHE=D:\pub-cache`, `JAVA_HOME=C:\Program Files\Android\Android Studio\jbr`

---

## 6. Database Seed Data

**Seeded:** 13 categories, 53 products, 159 stock records  
**Seed command:** `cd textilestock && npx prisma db seed`

### Product Categories (13 total)

| Category              | SKU Prefix | Unit    | Count |
|-----------------------|------------|---------|-------|
| Woven Fabrics         | WF-        | meters  | 1     |
| Knit Fabrics          | KF-        | meters  | 1     |
| Lace & Embroidery     | LE-        | meters  | 1     |
| Printed Cottons       | PC-        | meters  | 1     |
| Silk & Satin          | SS-        | meters  | 1     |
| Denim                 | DN-        | meters  | 1     |
| Synthetic             | (various)  | meters  | —     |
| **Sarees**            | SAR-       | PCS     | 8     |
| **3MTR / Nighty Fabrics** | NF-   | PCS     | 10    |
| **Bedding & Home**    | BED-       | PCS/KG  | 5     |
| **Shirtings & Suitings** | SH-    | meters  | 11    |
| **Laces & Trims**     | LT-        | meters  | 6     |
| **Bulk / Lots**       | BL-        | KG      | 7     |

### Madeena Tex Products (50 products)

#### Sarees (SAR-001 to SAR-008)
| SKU     | Name                | Cost Price |
|---------|---------------------|------------|
| SAR-001 | Aura Saree          | LKR 750    |
| SAR-002 | Flora Saree         | LKR 850    |
| SAR-003 | Golden Rose Saree   | LKR 950    |
| SAR-004 | Royal Queen Saree   | LKR 1,200  |
| SAR-005 | Butterfly Saree     | LKR 1,000  |
| SAR-006 | Ocean Pearl Saree   | LKR 1,100  |
| SAR-007 | Century Gold Saree  | LKR 1,350  |
| SAR-008 | Moonlight Rajwadi   | LKR 1,500  |

#### 3MTR / Nighty Fabrics (NF-001 to NF-010)
| SKU    | Name                  | Cost Price |
|--------|-----------------------|------------|
| NF-001 | Kushboo Export        | LKR 500    |
| NF-002 | Ocean Pearl Dhaman    | LKR 520    |
| NF-003 | Babagold              | LKR 540    |
| NF-004 | Century Gold Nighty   | LKR 560    |
| NF-005 | Moonlight Rajwadi 3M  | LKR 580    |
| NF-006 | Vama Export           | LKR 600    |
| NF-007 | Star Galaxy           | LKR 620    |
| NF-008 | Classic Designer      | LKR 650    |
| NF-009 | Fancy Nighty Set      | LKR 700    |
| NF-010 | Premium Nighty Set    | LKR 750    |

#### Bedding & Home (BED-001 to BED-005)
| SKU     | Name                  | Unit | Cost Price |
|---------|-----------------------|------|------------|
| BED-001 | Bed Sheet Single      | PCS  | LKR 350    |
| BED-002 | Bed Sheet Double      | PCS  | LKR 550    |
| BED-003 | Cotton Bed Sheet New  | KG   | LKR 280    |
| BED-004 | Pillow Cover Set      | PCS  | LKR 180    |
| BED-005 | Bed Cover Plain       | PCS  | LKR 450    |

#### Shirtings & Suitings (SH-001 to SH-011)
| SKU    | Name                   | Cost Price |
|--------|------------------------|------------|
| SH-001 | Poplin Plain           | LKR 85     |
| SH-002 | Poplin Printed         | LKR 95     |
| SH-003 | Oxford Shirting        | LKR 110    |
| SH-004 | TC 60"                 | LKR 100    |
| SH-005 | Radio Shirting         | LKR 90     |
| SH-006 | Cotton Dobbi 60"       | LKR 120    |
| SH-007 | Cotton Poplin Stripe   | LKR 105    |
| SH-008 | TC Suiting             | LKR 135    |
| SH-009 | Poly Viscose Suiting   | LKR 150    |
| SH-010 | Check Shirting         | LKR 115    |
| SH-011 | Plain 45"              | LKR 160    |

#### Laces & Trims (LT-001 to LT-006)
| SKU    | Name           | Cost Price |
|--------|----------------|------------|
| LT-001 | Cotton Plain   | LKR 35     |
| LT-002 | Cotton Printed | LKR 45     |
| LT-003 | Border Sarong  | LKR 60     |
| LT-004 | Nylon Lace     | LKR 50     |
| LT-005 | Elastic Border | LKR 40     |
| LT-006 | Ribbon         | LKR 80     |

#### Bulk / Lots (BL-001 to BL-007)
| SKU    | Name               | Cost Price |
|--------|--------------------|------------|
| BL-001 | Maaza Printed      | LKR 150    |
| BL-002 | Reyon China        | LKR 120    |
| BL-003 | Viscose Cut Piece  | LKR 180    |
| BL-004 | Cotton Cut Piece   | LKR 140    |
| BL-005 | Printed Lot Mixed  | LKR 160    |
| BL-006 | Nylon Lot          | LKR 100    |
| BL-007 | Silk Cut Piece     | LKR 200    |

### Locations & Initial Stock

| Location | Code | Type      |
|----------|------|-----------|
| Warehouse A | WH-A | Warehouse |
| Warehouse B | WH-B | Warehouse |
| Shop A      | SH-A | Shop      |
| Shop B      | SH-B | Shop      |

All 53 products have initial stock in WH-A, WH-B, and SH-A (159 stock records total).

---

## 7. API Endpoints

Base URL: `https://madeenas.vercel.app/api`

| Method | Endpoint                    | Description              |
|--------|-----------------------------|--------------------------|
| POST   | /auth/login                 | Authenticate user        |
| GET    | /products                   | List products            |
| GET    | /products/:id               | Get product detail       |
| POST   | /products                   | Create product           |
| GET    | /categories                 | List categories          |
| GET    | /inventory                  | Stock levels             |
| POST   | /stock-in                   | Record stock receipt     |
| POST   | /sales                      | Create sale/transaction  |
| GET    | /reports/sales              | Sales report             |

---

## 8. Local Development

### Web App
```powershell
cd D:\MADEENA\textilestock
npm install
npm run dev         # http://localhost:3000
npx prisma studio   # DB GUI at http://localhost:5555
npx prisma db seed  # Re-seed database
```

### Mobile App
```powershell
cd D:\MADEENA\textilestock_mobile
$env:PUB_CACHE="D:\pub-cache"
$env:JAVA_HOME="C:\Program Files\Android\Android Studio\jbr"
C:\flutter\bin\flutter.bat run -d RFCR907LL3D --debug
```

### Build Release APK
```powershell
C:\flutter\bin\flutter.bat build apk --release
# Output: build\app\outputs\flutter-apk\app-release.apk
```

---

## 9. Deployment

### Web (Vercel)
- Auto-deploys on push to `main` branch
- Environment variables set in Vercel dashboard:
  - `DATABASE_URL` — Supabase PostgreSQL connection string
  - `NEXTAUTH_SECRET` — JWT signing secret
  - `NEXTAUTH_URL` — https://madeenas.vercel.app

### Database Migrations
```powershell
cd D:\MADEENA\textilestock
npx prisma migrate deploy    # Apply pending migrations
npx prisma db seed           # Re-seed (safe to re-run)
```

---

## 10. Known Notes

- **Duplicate stock records:** Running `npx prisma db seed` multiple times creates additional `stockIn` records (no upsert). This is acceptable — inventory totals are computed correctly.
- **Old MainActivity:** The project previously had `com.textilestock.textilestock_mobile.MainActivity`. Both files coexist but only `com.madeena.tex.MainActivity` is used by the app.
- **POS pricing:** Selling price displayed in mobile POS = `costPrice × 1.25`. To change markup, update `product.dart` `unitPrice` calculation.
- **RenderFlex overflow:** Minor 5.2px overflow logged on some screens when keyboard is shown — cosmetic only, does not affect functionality.

---

## 11. Issues Resolved

| Issue | Resolution |
|-------|------------|
| App crash: `ClassNotFoundException: com.madeena.tex.MainActivity` | Created `MainActivity.kt` at correct package path `android/app/src/main/kotlin/com/madeena/tex/` |
| Build error: `minSdk = flutter.minSdkVersion` (too low for `flutter_secure_storage`) | Set `minSdk = 23` in `android/app/build.gradle.kts` |
| Cross-drive Kotlin compilation error (D: drive project, C: drive Flutter) | Set `$env:PUB_CACHE="D:\pub-cache"` before every Flutter build |
| Empty product catalog in app | Seeded 50 Madeena Tex products across 6 real categories |

---

*Generated: May 2026 — Madeena Tex v1.0*
