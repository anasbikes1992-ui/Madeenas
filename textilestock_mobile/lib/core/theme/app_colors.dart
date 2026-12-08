import 'package:flutter/material.dart';

/// Premium SaaS Boutique color palette (UI/UX Pro Max)
class AppColors {
  // Background & Surface
  static const Color background = Color(0xFFFAFAFA);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color surfaceMuted = Color(0xFFF1F5F9);

  // Slate / Borders
  static const Color border = Color(0xFFE2E8F0);
  static const Color borderStrong = Color(0xFFCBD5E1);
  static const Color slate50 = Color(0xFFF8FAFC);
  static const Color slate100 = Color(0xFFF1F5F9);

  // Primary Electric Blue Gradient Colors
  static const Color primary = Color(0xFF0052FF);
  static const Color primarySoft = Color(0xFF4D7CFF);
  static const Color primaryMuted = Color(0xFFE5EDFF);

  // Semantic Colors
  static const Color success = Color(0xFF10B981);
  static const Color warning = Color(0xFFF59E0B);
  static const Color error = Color(0xFFEF4444);
  static const Color info = Color(0xFF0052FF);

  // Text Colors
  static const Color textPrimary = Color(0xFF0F172A);
  static const Color textSecondary = Color(0xFF475569);
  static const Color textTertiary = Color(0xFF64748B);
  static const Color textOnPrimary = Color(0xFFFFFFFF);

  // Legacy mappings to prevent compilation errors
  static const Color navy50 = background;
  static const Color navy100 = slate100;
  static const Color navy200 = border;
  static const Color navy600 = textSecondary;
  static const Color navy900 = textPrimary;
  static const Color gold500 = primary;
  static const Color white = surface;
}

/// Premium shadow configurations
class AppShadows {
  static List<BoxShadow> premium = [
    BoxShadow(
      color: Colors.black.withValues(alpha: 0.03),
      offset: const Offset(0, 4),
      blurRadius: 10,
    ),
  ];

  static List<BoxShadow> premiumLarge = [
    BoxShadow(
      color: Colors.black.withValues(alpha: 0.05),
      offset: const Offset(0, 8),
      blurRadius: 20,
    ),
  ];

  static List<BoxShadow> primary = [
    BoxShadow(
      color: AppColors.primary.withValues(alpha: 0.25),
      offset: const Offset(0, 4),
      blurRadius: 14,
    ),
  ];

  // Legacy mappings
  static List<BoxShadow> gold = primary;
  static List<BoxShadow> goldLarge = primary;
}
