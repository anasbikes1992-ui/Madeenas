# Flutter Mobile App Testing Guide 🚀

## Navy Blue & Gold Premium Theme Applied ✅

The Flutter app now features a complete premium theme matching the web application:

### Theme Components Created:
- `lib/core/theme/app_colors.dart` - Complete Navy/Gold color palette
- `lib/core/theme/app_theme.dart` - Material 3 theme configuration
- `lib/main.dart` - Updated to use `AppTheme.lightTheme()`

---

## Testing on Physical Devices

### Android Testing

#### 1. **Enable Developer Options**
```bash
# On your Android device:
Settings → About Phone → Tap "Build Number" 7 times
Settings → Developer Options → Enable "USB Debugging"
```

#### 2. **Connect Device & Verify**
```bash
cd d:\MADEENA\textilestock_mobile

# List connected devices
flutter devices

# Expected output:
# Android SDK built for x86 (mobile) • emulator-5554 • android-x86
# SM G960F (mobile) • XXXXXXXXXX • android-arm64 • Android 10 (API 29)
```

#### 3. **Run on Device**
```bash
# Run on connected device
flutter run

# Or specify device
flutter run -d <device-id>

# Release mode for performance testing
flutter run --release
```

#### 4. **Build APK for Installation**
```bash
# Build debug APK
flutter build apk --debug

# Build release APK (requires signing)
flutter build apk --release

# Install directly
flutter install
```

**APK Location:** `build/app/outputs/flutter-apk/app-debug.apk`

---

### iOS Testing (Requires macOS)

#### 1. **Prerequisites**
```bash
# Install Xcode from App Store
# Install CocoaPods
sudo gem install cocoapods

cd ios
pod install
```

#### 2. **Connect iPhone & Trust Computer**
- Settings → General → Device Management → Trust Developer

#### 3. **Run on iPhone**
```bash
flutter run -d <iphone-device-id>

# Or open in Xcode
open ios/Runner.xcworkspace
```

---

## Theme Verification Checklist

### ✅ Visual Checks:

1. **App Bar**
   - [ ] Navy blue background (#1A237E)
   - [ ] Gold icon color (#F59E0B)
   - [ ] White text with Montserrat font

2. **Buttons**
   - [ ] Elevated buttons: Gold background, navy text
   - [ ] Outlined buttons: Navy border and text
   - [ ] Text buttons: Navy text

3. **Cards**
   - [ ] White background with navy border
   - [ ] Premium shadow effect
   - [ ] Rounded 16px corners

4. **Bottom Navigation**
   - [ ] Gold for selected items
   - [ ] Navy for unselected items

5. **Forms**
   - [ ] Navy border on inputs
   - [ ] Gold border when focused

6. **Typography**
   - [ ] Display: Playfair Display (headings)
   - [ ] Headline: Montserrat (sections)
   - [ ] Body: Inter (content)

---

## Hot Reload Testing

```bash
# Start app in debug mode with hot reload
flutter run

# While app is running:
# Press 'r' to hot reload
# Press 'R' to hot restart
# Press 'h' for help
# Press 'q' to quit
```

Make a small change to test hot reload:
```dart
// Change text in any screen
Text('Test Premium Theme') 
// Press 'r' to see changes instantly
```

---

## Performance Testing

### Check Performance Overlay
```bash
# Run with performance overlay
flutter run --profile

# In app, press 'P' to toggle performance overlay
```

### Performance Metrics to Check:
- [ ] Frame rendering < 16ms (60 FPS)
- [ ] No janky animations
- [ ] Smooth scrolling on lists
- [ ] Fast screen transitions

---

## Screen-by-Screen Testing

### 1. **Login Screen**
- [ ] Navy logo displays
- [ ] Gold login button
- [ ] Premium input styling
- [ ] Error states show correctly

### 2. **Admin Shell**
- [ ] Bottom navigation with gold selection
- [ ] Navy app bar with gold icons
- [ ] FAB button in gold

### 3. **POS Screen**
- [ ] Product cards use premium styling
- [ ] Gold "Add to Cart" buttons
- [ ] Navy summary card

### 4. **Inventory Screen**
- [ ] Stock level indicators use theme colors
- [ ] Premium cards for product items
- [ ] Filter chips styled correctly

### 5. **Customer Home**
- [ ] Hero section with navy/gold gradient
- [ ] Category cards with premium shadows
- [ ] Product grid with consistent theme

---

## Common Issues & Fixes

### Issue: Colors not updating
```bash
# Full clean rebuild
flutter clean
flutter pub get
flutter run
```

### Issue: Fonts not loading
```dart
// Check pubspec.yaml has google_fonts
dependencies:
  google_fonts: ^6.1.0

// Run
flutter pub get
```

### Issue: Theme not applied to all widgets
```dart
// Ensure MaterialApp uses the theme
MaterialApp(
  theme: AppTheme.lightTheme(), // ✓ Correct
  // NOT: theme: ThemeData(...) // ✗ Wrong
)
```

### Issue: Hot reload not working
```bash
# Hot restart instead
# Press 'R' (capital R) in terminal
# Or restart the app
```

---

## Testing Matrix

| Device | OS | Screen Size | Status |
|--------|-----|-------------|--------|
| Samsung Galaxy S20 | Android 12 | 6.2" | ⬜ Not Tested |
| Google Pixel 6 | Android 13 | 6.4" | ⬜ Not Tested |
| Xiaomi Redmi Note | Android 11 | 6.5" | ⬜ Not Tested |
| iPhone 13 | iOS 16 | 6.1" | ⬜ Not Tested |
| iPhone 12 Mini | iOS 15 | 5.4" | ⬜ Not Tested |
| iPad Pro | iPadOS 16 | 12.9" | ⬜ Not Tested |

---

## Screenshot Testing

Capture screenshots for documentation:

### Android
```bash
# Take screenshot
adb shell screencap -p /sdcard/screenshot.png
adb pull /sdcard/screenshot.png

# Or use Flutter DevTools
flutter pub global activate devtools
flutter pub global run devtools
```

### iOS
```bash
# Use Xcode simulator
# Or physical device: Cmd + Shift + 4
```

---

## Automated Testing Commands

```bash
# Run unit tests
flutter test

# Run integration tests
flutter drive --target=test_driver/app.dart

# Test on multiple devices simultaneously
flutter run -d all
```

---

## Final Checklist Before Launch

- [ ] All screens tested on real devices
- [ ] Navy/Gold theme consistent across all screens
- [ ] Performance: 60 FPS on all screens
- [ ] No visual glitches or layout issues
- [ ] Fonts load correctly (Playfair, Montserrat, Inter)
- [ ] Buttons have proper hover/press states
- [ ] Navigation transitions smooth
- [ ] Dark mode support (if implemented)
- [ ] Different screen sizes tested (small, medium, large)
- [ ] Orientation changes handled (portrait/landscape)

---

## Next Steps

1. ✅ **Theme Applied** - Navy/Gold theme fully configured
2. ⬜ **Device Testing** - Test on physical Android/iOS devices
3. ⬜ **User Feedback** - Get feedback on premium feel
4. ⬜ **Performance Tuning** - Optimize if needed
5. ⬜ **Screenshots** - Capture for app stores

---

## Support & Documentation

- **Flutter Docs:** https://docs.flutter.dev
- **Material 3:** https://m3.material.io
- **Google Fonts:** https://fonts.google.com

**Happy Testing! 🎨✨**
