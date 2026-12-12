import 'package:flutter/material.dart';

/// Madeena Textiles — Kinetic Atelier Design System v4.0 Color Tokens
/// Light: #F7F6F0 Raw Paper | #111111 Jet Black | #1E7B59 Botanical | #D9F27E Acid Lime
/// Dark:  #101110 Graphite  | #F5F5F0 Off-White | #34D399 Mint Pulse | #B8E635 Volt
class AppColors {
  // Light Theme Surfaces (60%)
  static const Color background = Color(0xFFF7F6F0); // Raw Paper
  static const Color surface = Color(0xFFFFFFFF); // Atelier White
  static const Color surfaceMuted = Color(0xFFEFECE3); // Woven Stone

  // Light Theme Borders & Hairlines
  static const Color border = Color(0xFFDCD8CC);
  static const Color borderStrong = Color(0xFFB8B3A4);
  static const Color borderInk = Color(0xFF111111);
  static const Color slate50 = Color(0xFFF2F0E8);
  static const Color slate100 = Color(0xFFEFECE3);

  // Primary Botanical Emerald (10%)
  static const Color primary = Color(0xFF1E7B59); // Botanical
  static const Color primaryStrong = Color(0xFF155E43);
  static const Color primarySoft = Color(0xFF26936B);
  static const Color primaryMuted = Color(0xFFE4F5EE);

  // Kinetic Highlights (5%)
  static const Color highlight = Color(0xFFD9F27E); // Acid Lime
  static const Color highlightDark = Color(0xFFB8E635); // Volt Highlight

  // Dark Theme Surfaces & Accents
  static const Color darkBg = Color(0xFF101110); // Graphite
  static const Color darkSurface = Color(0xFF181A18); // Carbon Card
  static const Color darkSurfaceElevated = Color(0xFF222522);
  static const Color darkBorder = Color(0xFF2A2D2A);
  static const Color darkBorderStrong = Color(0xFF3E423E);
  static const Color darkPrimary = Color(0xFF34D399); // Mint Pulse
  static const Color darkTextPrimary = Color(0xFFF5F5F0); // Off-White
  static const Color darkTextSecondary = Color(0xFFB8B8B0);

  // Semantic Status Colors
  static const Color success = Color(0xFF1E7B59);
  static const Color warning = Color(0xFFB45309);
  static const Color error = Color(0xFFC8322B);
  static const Color info = Color(0xFF1E7B59);

  // Text Ink (25%)
  static const Color textPrimary = Color(0xFF111111); // Jet Black
  static const Color textSecondary = Color(0xFF4A4A46);
  static const Color textTertiary = Color(0xFF6E6E68);
  static const Color textOnPrimary = Color(0xFFFFFFFF);
  static const Color textOnHighlight = Color(0xFF111111);

  // Legacy compatibility aliases (zero breaking changes across screens)
  static const Color navy50 = background;
  static const Color navy100 = slate100;
  static const Color navy200 = border;
  static const Color navy600 = textSecondary;
  static const Color navy900 = textPrimary;
  static const Color gold500 = highlight;
  static const Color white = surface;
}

/// Neo-Brutalist Atelier shadow configurations
class AppShadows {
  static List<BoxShadow> brutal = const [
    BoxShadow(
      color: AppColors.borderInk,
      offset: Offset(3, 3),
      blurRadius: 0,
    ),
  ];

  static List<BoxShadow> brutalSmall = const [
    BoxShadow(
      color: AppColors.borderInk,
      offset: Offset(2, 2),
      blurRadius: 0,
    ),
  ];

  static List<BoxShadow> premium = [
    BoxShadow(
      color: const Color(0xFF111111).withValues(alpha: 0.05),
      offset: const Offset(0, 4),
      blurRadius: 12,
    ),
  ];

  static List<BoxShadow> premiumLarge = [
    BoxShadow(
      color: const Color(0xFF111111).withValues(alpha: 0.08),
      offset: const Offset(0, 10),
      blurRadius: 24,
    ),
  ];

  static List<BoxShadow> primary = [
    BoxShadow(
      color: AppColors.primary.withValues(alpha: 0.24),
      offset: const Offset(0, 4),
      blurRadius: 14,
    ),
  ];

  // Legacy aliases
  static List<BoxShadow> gold = primary;
  static List<BoxShadow> goldLarge = primary;
}
