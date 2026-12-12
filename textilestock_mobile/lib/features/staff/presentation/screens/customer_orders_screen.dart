import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../../core/di/app_scope.dart';

const _statuses = [
  'ALL',
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'READY',
  'DELIVERED',
  'CANCELLED',
];

class CustomerOrdersScreen extends StatefulWidget {
  const CustomerOrdersScreen({super.key});

  @override
  State<CustomerOrdersScreen> createState() => _CustomerOrdersScreenState();
}

class _CustomerOrdersScreenState extends State<CustomerOrdersScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  final Map<String, List<dynamic>> _cache = {};
  final Map<String, bool> _loading = {};

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: _statuses.length, vsync: this);
    _tabController.addListener(() {
      if (!_tabController.indexIsChanging) {
        final status = _statuses[_tabController.index];
        if (!_cache.containsKey(status)) _loadOrders(status);
      }
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_cache.containsKey('ALL')) _loadOrders('ALL');
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadOrders(String status) async {
    setState(() => _loading[status] = true);
    try {
      final client = AppScope.of(context);
      final Map<String, dynamic> params = {'limit': 30};
      if (status != 'ALL') params['status'] = status;
      final res = await client.dio.get<Map<String, dynamic>>(
        '/mobile/customer-orders',
        queryParameters: params,
      );
      if (!mounted) return;
      final body = res.data;
      if (body != null && body['success'] == true) {
        final data = body['data'] as Map<String, dynamic>;
        setState(() {
          _cache[status] = data['orders'] as List<dynamic>? ?? [];
          _loading[status] = false;
        });
      } else {
        setState(() => _loading[status] = false);
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading[status] = false;
        _cache[status] = [];
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        TabBar(
          controller: _tabController,
          isScrollable: true,
          labelColor: const Color(0xFF1E7B59),
          indicatorColor: const Color(0xFF1E7B59),
          tabs: _statuses.map((s) => Tab(text: s)).toList(),
        ),
        Expanded(
          child: TabBarView(
            controller: _tabController,
            children: _statuses.map((status) {
              final orders = _cache[status] ?? [];
              final loading = _loading[status] ?? true;
              return _OrderList(
                orders: orders,
                loading: loading,
                onRefresh: () => _loadOrders(status),
              );
            }).toList(),
          ),
        ),
      ],
    );
  }
}

class _OrderList extends StatelessWidget {
  final List<dynamic> orders;
  final bool loading;
  final Future<void> Function() onRefresh;

  const _OrderList({
    required this.orders,
    required this.loading,
    required this.onRefresh,
  });

  @override
  Widget build(BuildContext context) {
    if (loading) return const Center(child: CircularProgressIndicator());
    if (orders.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              Icons.shopping_bag_outlined,
              size: 64,
              color: AppColors.borderStrong,
            ),
            const SizedBox(height: 12),
            Text(
              'No orders found',
              style: GoogleFonts.plusJakartaSans(
                color: AppColors.textSecondary,
              ),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: onRefresh,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: orders.length,
        itemBuilder: (context, i) {
          final o = orders[i] as Map<String, dynamic>;
          return _OrderCard(order: o);
        },
      ),
    );
  }
}

class _OrderCard extends StatelessWidget {
  final Map<String, dynamic> order;
  const _OrderCard({required this.order});

  @override
  Widget build(BuildContext context) {
    final o = order;
    final customer = o['customer'] as Map<String, dynamic>? ?? {};
    final items = o['items'] as List<dynamic>? ?? [];
    final status = o['status'] as String? ?? 'PENDING';
    final total = (o['totalAmount'] as num?)?.toDouble() ?? 0;
    final orderNo = o['orderNumber'] as String? ?? 'Order';

    final (statusColor, statusBg) = switch (status) {
      'CONFIRMED' ||
      'PROCESSING' ||
      'READY' => (const Color(0xFF1E7B59), const Color(0xFFDBEAFE)),
      'DELIVERED' => (AppColors.primary, const Color(0xFFD1FAE5)),
      'CANCELLED' => (const Color(0xFFEF4444), const Color(0xFFFEE2E2)),
      _ => (const Color(0xFFF59E0B), const Color(0xFFFEF3C7)),
    };

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.border),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 6,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Theme(
        data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
        child: ExpansionTile(
          tilePadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
          childrenPadding: const EdgeInsets.fromLTRB(14, 0, 14, 14),
          leading: Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              color: statusBg,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(
              Icons.shopping_bag_outlined,
              color: statusColor,
              size: 22,
            ),
          ),
          title: Text(
            orderNo,
            style: GoogleFonts.plusJakartaSans(
              fontWeight: FontWeight.w600,
              fontSize: 14,
            ),
          ),
          subtitle: Text(
            customer['name'] as String? ?? 'Unknown Customer',
            style: GoogleFonts.plusJakartaSans(
              color: AppColors.textSecondary,
              fontSize: 12,
            ),
          ),
          trailing: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: statusBg,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  status,
                  style: GoogleFonts.plusJakartaSans(
                    color: statusColor,
                    fontWeight: FontWeight.w600,
                    fontSize: 10,
                  ),
                ),
              ),
              const SizedBox(height: 2),
              Text(
                'Rs. ${total.toStringAsFixed(0)}',
                style: GoogleFonts.spaceGrotesk(
                  fontWeight: FontWeight.w700,
                  fontSize: 13,
                  color: AppColors.textPrimary,
                ),
              ),
            ],
          ),
          children: [
            Divider(height: 1, color: AppColors.surfaceMuted),
            const SizedBox(height: 10),
            ...items.map((item) {
              final it = item as Map<String, dynamic>;
              final product = it['product'] as Map<String, dynamic>? ?? {};
              return Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        product['name'] as String? ?? '-',
                        style: GoogleFonts.plusJakartaSans(fontSize: 13),
                      ),
                    ),
                    Text(
                      'x${it['quantity']}',
                      style: GoogleFonts.plusJakartaSans(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Text(
                      'Rs. ${(it['totalPrice'] as num?)?.toStringAsFixed(0) ?? '-'}',
                      style: GoogleFonts.spaceGrotesk(
                        fontWeight: FontWeight.w600,
                        fontSize: 13,
                      ),
                    ),
                  ],
                ),
              );
            }),
            if (o['notes'] != null) ...[
              const SizedBox(height: 8),
              Text(
                'Note: ${o['notes']}',
                style: GoogleFonts.plusJakartaSans(
                  color: AppColors.textTertiary,
                  fontSize: 12,
                ),
              ),
            ],
            const SizedBox(height: 8),
            Align(
              alignment: Alignment.centerRight,
              child: Text(
                'Total: Rs. ${total.toStringAsFixed(0)}',
                style: GoogleFonts.spaceGrotesk(
                  fontWeight: FontWeight.w700,
                  fontSize: 14,
                  color: const Color(0xFF1E7B59),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
