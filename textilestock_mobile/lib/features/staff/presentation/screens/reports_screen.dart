import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../../core/di/app_scope.dart';

class ReportsScreen extends StatefulWidget {
  const ReportsScreen({super.key});

  @override
  State<ReportsScreen> createState() => _ReportsScreenState();
}

class _ReportsScreenState extends State<ReportsScreen> {
  Map<String, dynamic>? _data;
  bool _loading = true;
  String? _error;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_loading && _data == null) _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final client = AppScope.of(context);
      final res = await client.dio.get<Map<String, dynamic>>('/mobile/reports');
      if (!mounted) return;
      final body = res.data;
      if (body != null && body['success'] == true) {
        setState(() {
          _data = body['data'] as Map<String, dynamic>?;
          _loading = false;
        });
      } else {
        setState(() => _loading = false);
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load reports.';
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline, color: AppColors.error, size: 48),
            const SizedBox(height: 12),
            Text(
              _error!,
              style: GoogleFonts.plusJakartaSans(
                color: AppColors.textSecondary,
              ),
            ),
            ElevatedButton(onPressed: _load, child: const Text('Retry')),
          ],
        ),
      );
    }
    final d = _data ?? {};
    final thisMonth = d['thisMonth'] as Map<String, dynamic>? ?? {};
    final lastMonth = d['lastMonth'] as Map<String, dynamic>? ?? {};
    final topProducts = d['topProducts'] as List<dynamic>? ?? [];
    final salesByLocation = d['salesByLocation'] as List<dynamic>? ?? [];

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _buildPeriodComparison(thisMonth, lastMonth),
          const SizedBox(height: 24),
          _buildTopProducts(topProducts),
          const SizedBox(height: 24),
          _buildSalesByLocation(salesByLocation),
        ],
      ),
    );
  }

  Widget _buildPeriodComparison(
    Map<String, dynamic> thisM,
    Map<String, dynamic> lastM,
  ) {
    final thisRev = (thisM['revenue'] as num?)?.toDouble() ?? 0;
    final lastRev = (lastM['revenue'] as num?)?.toDouble() ?? 0;
    final thisSales =
        (thisM['salesCount'] as int?) ?? (thisM['count'] as int?) ?? 0;
    final lastSales =
        (lastM['salesCount'] as int?) ?? (lastM['count'] as int?) ?? 0;
    final revChange = lastRev > 0 ? ((thisRev - lastRev) / lastRev * 100) : 0;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Monthly Comparison',
          style: GoogleFonts.spaceGrotesk(
            fontSize: 18,
            fontWeight: FontWeight.w700,
            color: AppColors.textPrimary,
          ),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.surfaceMuted),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.04),
                blurRadius: 8,
                offset: const Offset(0, 2),
              ),
            ],
          ),
          child: Column(
            children: [
              Row(
                children: [
                  Expanded(
                    child: _PeriodCol(
                      label: 'This Month',
                      revenue: thisRev,
                      salesCount: thisSales,
                      highlight: true,
                    ),
                  ),
                  Container(width: 1, height: 60, color: AppColors.border),
                  Expanded(
                    child: _PeriodCol(
                      label: 'Last Month',
                      revenue: lastRev,
                      salesCount: lastSales,
                      highlight: false,
                    ),
                  ),
                ],
              ),
              if (revChange != 0) ...[
                const SizedBox(height: 12),
                Divider(height: 1, color: AppColors.surfaceMuted),
                const SizedBox(height: 12),
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      revChange > 0 ? Icons.trending_up : Icons.trending_down,
                      color: revChange > 0
                          ? AppColors.primary
                          : const Color(0xFFEF4444),
                    ),
                    const SizedBox(width: 6),
                    Text(
                      '${revChange.abs().toStringAsFixed(1)}% vs last month',
                      style: GoogleFonts.plusJakartaSans(
                        color: revChange > 0
                            ? AppColors.primary
                            : const Color(0xFFEF4444),
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildTopProducts(List<dynamic> products) {
    if (products.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Top 5 Products',
          style: GoogleFonts.spaceGrotesk(
            fontSize: 18,
            fontWeight: FontWeight.w700,
            color: AppColors.textPrimary,
          ),
        ),
        const SizedBox(height: 12),
        ...products.asMap().entries.map((entry) {
          final i = entry.key;
          final p = entry.value as Map<String, dynamic>;
          final product = p['product'] as Map<String, dynamic>? ?? {};
          final sums = p['_sum'] as Map<String, dynamic>? ?? {};
          final revenue =
              ((p['revenue'] as num?) ?? (sums['subTotal'] as num?))
                  ?.toDouble() ??
              0;
          final qty =
              ((p['totalSold'] as num?) ??
                      (sums['saleQty'] as num?) ??
                      (sums['quantity'] as num?))
                  ?.toInt() ??
              0;
          return Container(
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.border),
            ),
            child: Row(
              children: [
                Container(
                  width: 30,
                  height: 30,
                  decoration: BoxDecoration(
                    color: _rankColor(i).withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Center(
                    child: Text(
                      '${i + 1}',
                      style: GoogleFonts.spaceGrotesk(
                        color: _rankColor(i),
                        fontWeight: FontWeight.w800,
                        fontSize: 14,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        product['name'] as String? ?? '-',
                        style: GoogleFonts.plusJakartaSans(
                          fontWeight: FontWeight.w600,
                          fontSize: 13,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                      Text(
                        '$qty units sold',
                        style: GoogleFonts.plusJakartaSans(
                          color: AppColors.textTertiary,
                          fontSize: 11,
                        ),
                      ),
                    ],
                  ),
                ),
                Text(
                  'Rs. ${_fmt(revenue)}',
                  style: GoogleFonts.spaceGrotesk(
                    fontWeight: FontWeight.w700,
                    fontSize: 14,
                    color: const Color(0xFF1E7B59),
                  ),
                ),
              ],
            ),
          );
        }),
      ],
    );
  }

  Widget _buildSalesByLocation(List<dynamic> locations) {
    if (locations.isEmpty) return const SizedBox.shrink();
    double locRev(dynamic l) {
      final map = l as Map<String, dynamic>;
      final sums = map['_sum'] as Map<String, dynamic>? ?? {};
      return ((map['revenue'] as num?) ?? (sums['grandTotal'] as num?))
              ?.toDouble() ??
          0;
    }

    final total = locations.fold<double>(0, (sum, l) => sum + locRev(l));

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Sales by Location',
          style: GoogleFonts.spaceGrotesk(
            fontSize: 18,
            fontWeight: FontWeight.w700,
            color: AppColors.textPrimary,
          ),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.surfaceMuted),
          ),
          child: Column(
            children: locations.map((l) {
              final loc = l as Map<String, dynamic>;
              final sums = loc['_sum'] as Map<String, dynamic>? ?? {};
              final rev =
                  ((loc['revenue'] as num?) ?? (sums['grandTotal'] as num?))
                      ?.toDouble() ??
                  0;
              final pct = total > 0 ? rev / total : 0;
              final locationRaw = loc['location'];
              final locationName = locationRaw is Map<String, dynamic>
                  ? (locationRaw['name'] as String? ?? '-')
                  : (locationRaw as String? ?? '-');
              return Padding(
                padding: const EdgeInsets.symmetric(vertical: 6),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            locationName,
                            style: GoogleFonts.plusJakartaSans(
                              fontWeight: FontWeight.w500,
                              fontSize: 13,
                            ),
                          ),
                        ),
                        Text(
                          'Rs. ${_fmt(rev)}',
                          style: GoogleFonts.spaceGrotesk(
                            fontWeight: FontWeight.w600,
                            fontSize: 13,
                            color: const Color(0xFF1E7B59),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Text(
                          '${(pct * 100).toStringAsFixed(0)}%',
                          style: GoogleFonts.plusJakartaSans(
                            color: AppColors.textTertiary,
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(4),
                      child: LinearProgressIndicator(
                        value: pct.toDouble(),
                        minHeight: 6,
                        backgroundColor: AppColors.surfaceMuted,
                        valueColor: const AlwaysStoppedAnimation(
                          Color(0xFF1E7B59),
                        ),
                      ),
                    ),
                  ],
                ),
              );
            }).toList(),
          ),
        ),
      ],
    );
  }

  Color _rankColor(int i) => switch (i) {
    0 => const Color(0xFFF59E0B),
    1 => const Color(0xFF94A3B8),
    2 => const Color(0xFFB45309),
    _ => const Color(0xFF1E7B59),
  };

  String _fmt(double val) {
    if (val >= 1000000) return '${(val / 1000000).toStringAsFixed(1)}M';
    if (val >= 1000) return '${(val / 1000).toStringAsFixed(1)}K';
    return val.toStringAsFixed(0);
  }
}

class _PeriodCol extends StatelessWidget {
  final String label;
  final double revenue;
  final int salesCount;
  final bool highlight;

  const _PeriodCol({
    required this.label,
    required this.revenue,
    required this.salesCount,
    required this.highlight,
  });

  @override
  Widget build(BuildContext context) {
    String fmtRev(double val) {
      if (val >= 1000000) return 'Rs. ${(val / 1000000).toStringAsFixed(1)}M';
      if (val >= 1000) return 'Rs. ${(val / 1000).toStringAsFixed(1)}K';
      return 'Rs. ${val.toStringAsFixed(0)}';
    }

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 12),
      child: Column(
        children: [
          Text(
            label,
            style: GoogleFonts.plusJakartaSans(
              color: AppColors.textTertiary,
              fontSize: 12,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            fmtRev(revenue),
            style: GoogleFonts.spaceGrotesk(
              fontSize: 18,
              fontWeight: FontWeight.w800,
              color: highlight ? AppColors.primary : const Color(0xFF64748B),
            ),
          ),
          Text(
            '$salesCount sales',
            style: GoogleFonts.plusJakartaSans(
              color: AppColors.textTertiary,
              fontSize: 11,
            ),
          ),
        ],
      ),
    );
  }
}
