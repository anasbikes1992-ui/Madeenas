# 07 · Operations, Deployment & Testing Guide

---

## 1. Environment Variables (`textilestock/.env.local`)

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL / Supabase pooled connection string |
| `DIRECT_URL` | Yes (migrations) | Direct PostgreSQL connection string for Prisma migrations |
| `NEXTAUTH_SECRET` / `AUTH_SECRET` | Yes | NextAuth v5 JWT signing secret |
| `NEXTAUTH_URL` | Yes | Canonical web app URL (e.g., `http://localhost:3000` or production domain) |
| `MOBILE_JWT_SECRET` | Yes (mobile) | Signing secret for `/api/mobile/*` JWT tokens |
| `UPSTASH_REDIS_REST_URL` & `TOKEN` | Recommended (prod) | Distributed rate limiting |
| `RESEND_API_KEY` | Optional | Transactional email notifications & backup reports |
| `TWILIO_ACCOUNT_SID`, `AUTH_TOKEN`, `WHATSAPP_FROM` | Optional | SMS & WhatsApp receipt delivery |
| `FIREBASE_SERVICE_ACCOUNT` | Optional | Mobile push notifications |

---

## 2. Automated Verification Commands

### Web (`d:\Codebases\MADEENA\textilestock`)
```bash
# TypeScript static typecheck
npm run typecheck

# ESLint code quality check
npm run lint

# Fast unit tests (auth, money rounding, Zod validations — 39 tests)
npm run test:unit

# Full test suite including live DB integration tests (85+ tests)
npm test

# Production build (Next.js 16 Turbopack)
npm run build
# Note: if a local dev server holds a Windows lock on Prisma's query engine DLL,
# run `npx next build` directly after prisma generate has already run.
```

### Mobile (`d:\Codebases\MADEENA\textilestock_mobile`)
```bash
flutter analyze
flutter test
flutter build apk --release
```

---

## 3. Backup & Disaster Recovery Scripts

```bash
cd textilestock
npm run backup:create        # Export snapshot to backups/
npm run backup:verify        # Verify checksum & schema completeness
npm run backup:test-restore  # Dry-run restore verification
npm run backup:prune         # Prune expired backup archives
```

---

## 4. Production Deployment Checklist

1. Confirm `NEXTAUTH_URL` matches the exact deployed HTTPS origin (prevents cross-origin prefetch CSP warnings).
2. Configure Upstash Redis credentials so serverless rate limiting does not fall back to in-memory mode.
3. Run `npx prisma migrate deploy` against the production database before promoting the new build.
4. Verify `/api/health` returns `200 OK` and test sign-in across Admin, Finance, Shop Staff, and Customer roles.
5. Sign the release Android APK with your production keystore before distributing to warehouse/shop devices.
