# 04 · Flutter Mobile App Guide (`textilestock_mobile`)

The Madeena Mobile app brings **Kinetic Atelier v4.0** to Android & iOS for warehouse teams, shop-floor POS operators, and retail/wholesale customers.

---

## 1. Architecture & State Management

- **Pattern:** Feature-first clean structure (`lib/core/` + `lib/features/{auth,customer,inventory,rfid,sales,staff}/`).
- **Auth State:** `flutter_bloc` (`AuthBloc`, `AuthEvent`, `AuthState`) driving `AuthGate`, which switches seamlessly between `LoginScreen`, `AdminShell` (staff/management), and `CustomerHomeScreen` (buyers).
- **Networking:** `Dio`-based `ApiClient` (`lib/core/network/api_client.dart`) with JWT bearer injection from `FlutterSecureStorage`, structured `ApiError` handling, and remote version/config check (`AppConfigService` + `UpdateRequiredScreen`).
- **Theming:** `AppTheme.lightTheme()` and `AppTheme.darkTheme()` in `lib/core/theme/app_theme.dart` using `Space Grotesk`, `Plus Jakarta Sans`, `JetBrains Mono`, and the Botanical/Acid Lime/Raw Paper/Graphite tokens from `app_colors.dart`.

---

## 2. Core Feature Modules

| Module | Key Screens | Capabilities |
|---|---|---|
| **Auth** | `login_screen.dart`, `auth_gate.dart` | Staff & Customer mode switcher, secure token persistence, remote config check |
| **Staff Shell** | `admin_shell.dart`, `dashboard_screen.dart`, `finance_screen.dart`, `reports_screen.dart`, `notifications_screen.dart` | Role-filtered navigation (`SUPER_ADMIN`, `ADMIN`, `MANAGER`, `STORE_KEEPER`, `SHOP_STAFF`, `FINANCE`), live KPIs, approvals |
| **Inventory & Scanner** | `inventory_screen.dart`, `product_form_screen.dart`, `stock_in_screen.dart`, `batch_stock_in_form.dart`, `batch_stock_out_form.dart`, `scanner_screen.dart` | Product/variant management, optical barcode & location-QR scanning, batch stock movements |
| **UHF RFID & Phone NFC Hub** | `rfid_hub_screen.dart`, `rfid_reader_service.dart`, `nfc_reader_service.dart`, `offline_sync_queue.dart` | 4-tab RFID/NFC Operations Center (`Scan & Tag`, `Transfer`, `Audit`, `Settings`) with 3-mode hardware selector (**Phone NFC** via `nfc_manager` v4, **UHF Bluetooth Sled**, or **Pilot Simulator**) and **offline-first sync queue** for basement godowns |
| **Touch POS** | `pos_screen.dart`, `sales_history_screen.dart` | Fast shop-floor cart, unit selection, 18% VAT calculation, cash/card/credit checkout |
| **Customer App** | `customer_home_screen.dart`, `cart_screen.dart`, `checkout_screen.dart`, `orders_list_screen.dart`, `order_detail_screen.dart`, `customer_profile_screen.dart`, `customer_support_screen.dart` | Self-service fabric browsing, cart, checkout, live order tracking |

---

## 3. Development & Build Commands

```bash
cd textilestock_mobile

# Install dependencies
flutter pub get

# Static analysis (must report 0 issues)
flutter analyze

# Run unit & widget tests
flutter test

# Build release Android APK
flutter build apk --release
```

> **Network Security:** For local LAN testing against a development Next.js backend, verify `android/app/src/main/res/xml/network_security_config.xml` and keep cleartext restricted to debug/local targets in production.
