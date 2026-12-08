# Madeenas Textile Management - Mobile App

**Cross-platform Flutter mobile app for Madeenas textile management system.**

## 🎯 Overview

The mobile app provides a complete mobile experience for both customers and staff members with full feature parity to the web application. Built with Flutter for iOS and Android with Material 3 design.

---

## ✨ Features

### 👥 For Customers
- **Product Catalog** - Browse products with search and filter
- **Shopping Cart** - Multi-product cart with real-time updates
- **VAT Breakdown** - Complete tax calculations shown at all stages
- **Checkout** - Full checkout flow with shipping/billing addresses
- **Order Tracking** - View order history with status updates
- **Order Management** - Cancel pending orders, view detailed order info

### 💼 For Staff (POS)
- **Point of Sale** - Complete POS system with VAT calculations
- **Cart Management** - Add products, adjust quantities, remove items
- **VAT Integration** - Adjustable tax rate (default 18%), real-time calculations
- **Payment Modes** - Cash, Card, Bank Transfer, Cheque, Credit
- **Customer Info** - Optional customer name and phone
- **Credit Eligibility** - Mark customers as credit-eligible

---

## 🛠 Tech Stack

- **Flutter** - Cross-platform mobile framework
- **Dart** - Programming language
- **BLoC** - State management with flutter_bloc
- **Dio** - HTTP client for API communication
- **Google Fonts** - Inter and Outfit fonts
- **Material 3** - Modern Material Design
- **flutter_animate** - Smooth animations
- **intl** - Currency and date formatting

---

## 📱 App Structure

```
lib/
├── core/
│   ├── api/          # API client setup (Dio)
│   ├── auth/         # Authentication BLoC
│   └── theme/        # App theme configuration
├── features/
│   ├── customer/
│   │   ├── domain/
│   │   │   └── models/
│   │   │       ├── cart.dart           # Cart, CartItem models
│   │   │       └── customer_order.dart # CustomerOrder, OrderItem models
│   │   ├── data/
│   │   │   ├── cart_repository.dart    # Cart API operations
│   │   │   └── orders_repository.dart  # Orders API operations
│   │   └── presentation/
│   │       └── screens/
│   │           ├── customer_home_screen.dart  # Product catalog with cart
│   │           ├── cart_screen.dart           # Shopping cart management
│   │           ├── checkout_screen.dart       # Checkout flow
│   │           ├── orders_list_screen.dart    # Order history
│   │           └── order_detail_screen.dart   # Order details
│   ├── sales/
│   │   └── presentation/
│   │       └── screens/
│   │           └── pos_screen.dart     # POS system with VAT
│   └── auth/
│       └── presentation/
│           └── screens/
│               └── login_screen.dart   # Authentication
└── main.dart                           # App entry point
```

---

## 🚀 Getting Started

### Prerequisites
- Flutter SDK (latest stable)
- Dart SDK
- Android Studio / Xcode
- API backend running

### Installation

1. **Clone and navigate:**
   ```bash
   cd textilestock_mobile
   ```

2. **Install dependencies:**
   ```bash
   flutter pub get
   ```

3. **Run the app:**

   **Local Development:**
   ```bash
   flutter run --dart-define=API_URL=http://10.0.2.2:3000/api
   ```
   
   **Production:**
   ```bash
   flutter run --dart-define=API_URL=https://madeenas.vercel.app/api
   ```

4. **Build for release:**
   
   **Android:**
   ```bash
   flutter build apk --release --dart-define=API_URL=https://madeenas.vercel.app/api
   ```
   
   **iOS:**
   ```bash
   flutter build ios --release --dart-define=API_URL=https://madeenas.vercel.app/api
   ```

---

## 🔌 API Integration

The app uses Dio HTTP client to communicate with the backend API:

### Customer Endpoints
- `GET /customer/catalog` - Product catalog
- `GET /cart` - Get customer cart
- `POST /cart` - Add item to cart
- `PUT /cart/items/{id}` - Update cart item quantity
- `DELETE /cart/items/{id}` - Remove cart item
- `DELETE /cart` - Clear cart
- `POST /cart/validate` - Validate cart before checkout
- `POST /checkout` - Create order from cart
- `GET /orders` - List customer orders
- `GET /orders/{id}` - Get order details
- `POST /orders/{id}/cancel` - Cancel pending order

### POS Endpoints
- `GET /catalog` - Product catalog for staff
- `POST /sales` - Create sale with VAT

---

## 📊 Features by Screen

### Customer Home Screen
- Product catalog with search
- "Add to Cart" buttons on each product
- Cart badge showing item count
- Navigation to cart and orders
- ETB currency formatting
- Smooth animations on product cards

### Cart Screen
- Cart items list with product details
- Quantity adjustment (+/-)
- Remove individual items
- Clear cart (with confirmation)
- VAT breakdown:
  * Subtotal
  * Tax rate (default 18%)
  * Tax amount
  * Grand total
- Proceed to checkout button
- Empty state with "Browse Products" link

### Checkout Screen
- Form validation
- Shipping address (required, multiline)
- Phone number (required, pre-filled from session)
- "Same as shipping" checkbox for billing
- Billing address (conditional required)
- Order notes (optional)
- Order summary card:
  * Item count
  * Subtotal
  * VAT breakdown
  * Grand total
- Place order button
- Success navigation to orders list

### Orders List Screen
- Orders list with cards showing:
  * Order number
  * Color-coded status badge
  * Date and time
  * Item count
  * Grand total
- Status filter dropdown (All, Pending, Approved, etc.)
- Pull-to-refresh
- Empty state with filter clear option
- Tap to view order detail

### Order Detail Screen
- Order header:
  * Order number
  * Status badge
  * Placed date/time
- Shipping info card (address, phone)
- Order items list:
  * Product name
  * SKU
  * Quantity × unit price
  * Total per item
- Order summary card:
  * Subtotal
  * VAT % and amount
  * Grand total
  * Optional notes
- Cancel order button (only for PENDING status)
- Confirmation dialog for cancellation
- Color-coded status throughout

### POS Screen
- Product catalog
- Add to cart with quantity
- Cart item list with quantity adjustment
- VAT breakdown in checkout modal:
  * Subtotal
  * VAT rate input (editable, default 18%)
  * VAT amount (calculated)
  * Grand total
- Customer info (name, phone - optional)
- Payment mode dropdown (Cash, Card, etc.)
- Credit eligibility checkbox
- Complete sale button
- ETB currency formatting

---

## 🎨 Design System

### Colors
- Primary: `#3B82F6` (Blue)
- Background: `#0F172A` (Dark slate)
- Surface: `#FFFFFF` (White)
- Text: `#0F172A` (Dark)
- Secondary text: `#64748B` (Slate)

### Typography
- **Display:** Outfit font (bold headers)
- **Body:** Inter font (regular text)

### Status Colors
- Pending: Orange
- Approved: Blue
- Processing: Cyan
- Shipped: Purple
- Delivered: Green
- Cancelled: Red

---

## 🧪 Testing

Run tests:
```bash
flutter test
```

Run integration tests:
```bash
flutter test integration_test/
```

---

## 📦 Build & Deployment

### Android APK
```bash
flutter build apk --release --dart-define=API_URL=https://your-api-url.com/api
```

### Android App Bundle (for Play Store)
```bash
flutter build appbundle --release --dart-define=API_URL=https://your-api-url.com/api
```

### iOS
```bash
flutter build ios --release --dart-define=API_URL=https://your-api-url.com/api
```

---

## 🔄 Recent Updates (v2.0)

### Customer Portal
- ✅ Complete shopping cart with multi-product support
- ✅ VAT integration at all stages (cart, checkout, orders)
- ✅ Checkout flow with shipping/billing addresses
- ✅ Order tracking with status updates
- ✅ Cancel pending orders
- ✅ Cart badge with item count

### POS System
- ✅ VAT calculations with adjustable tax rate
- ✅ Real-time VAT breakdown (subtotal, tax, total)
- ✅ ETB currency formatting
- ✅ Sends taxRate to backend instead of totalAmount

### Models & API
- ✅ Updated models to match new backend schema
- ✅ Cart and CartItem models with VAT fields
- ✅ CustomerOrder with OrderItem[] array
- ✅ New repositories for cart and orders
- ✅ Integration with all new API endpoints

---

## 📄 License

Copyright © 2025 Madeenas Textiles

---

## 🤝 Contributing

1. Create feature branch
2. Make changes
3. Test thoroughly
4. Submit pull request

---

## 📞 Support

For issues or questions, contact the development team.
