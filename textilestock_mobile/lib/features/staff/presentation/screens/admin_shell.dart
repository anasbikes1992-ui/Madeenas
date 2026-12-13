import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_event.dart';
import '../../../inventory/presentation/screens/inventory_screen.dart';
import '../../../rfid/presentation/screens/rfid_hub_screen.dart';
import '../../../sales/presentation/screens/pos_screen.dart';
import 'dashboard_screen.dart';
import 'stock_in_screen.dart';
import 'requests_screen.dart';
import 'sales_history_screen.dart';
import 'notifications_screen.dart';
import 'finance_screen.dart';
import 'reports_screen.dart';
import 'customer_orders_screen.dart';

class _NavItem {
  final String label;
  final IconData icon;
  final IconData activeIcon;
  final Set<String> roles;
  final Widget Function() builder;

  const _NavItem({
    required this.label,
    required this.icon,
    required this.activeIcon,
    required this.roles,
    required this.builder,
  });
}

const _allRoles = {
  'SUPER_ADMIN',
  'ADMIN',
  'MANAGER',
  'STORE_KEEPER',
  'SHOP_STAFF',
  'FINANCE',
};
const _managementRoles = {'SUPER_ADMIN', 'ADMIN', 'MANAGER'};
const _posRoles = {'SUPER_ADMIN', 'ADMIN', 'SHOP_STAFF'};
const _inventoryRoles = {'SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STORE_KEEPER'};
const _financeRoles = {'SUPER_ADMIN', 'ADMIN', 'FINANCE'};
const _reportsRoles = {'SUPER_ADMIN', 'ADMIN', 'MANAGER', 'FINANCE'};
const _salesViewRoles = {
  'SUPER_ADMIN',
  'ADMIN',
  'MANAGER',
  'FINANCE',
  'SHOP_STAFF',
};

final _allNavItems = <_NavItem>[
  _NavItem(
    label: 'Dashboard',
    icon: Icons.dashboard_outlined,
    activeIcon: Icons.dashboard,
    roles: {'SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STORE_KEEPER', 'SHOP_STAFF'},
    builder: () => const DashboardScreen(),
  ),
  _NavItem(
    label: 'POS',
    icon: Icons.point_of_sale_outlined,
    activeIcon: Icons.point_of_sale,
    roles: _posRoles,
    builder: () => const POSScreen(),
  ),
  _NavItem(
    label: 'Inventory',
    icon: Icons.inventory_2_outlined,
    activeIcon: Icons.inventory_2,
    roles: _inventoryRoles,
    builder: () => const InventoryScreen(),
  ),
  _NavItem(
    label: 'Stock In',
    icon: Icons.add_box_outlined,
    activeIcon: Icons.add_box,
    roles: _inventoryRoles,
    builder: () => const StockInScreen(),
  ),
  _NavItem(
    label: 'Requests',
    icon: Icons.assignment_outlined,
    activeIcon: Icons.assignment,
    roles: _allRoles,
    builder: () => const RequestsScreen(),
  ),
  _NavItem(
    label: 'RFID & Audit',
    icon: Icons.sensors_outlined,
    activeIcon: Icons.sensors,
    roles: {'SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STORE_KEEPER', 'SHOP_STAFF'},
    builder: () => const RfidHubScreen(),
  ),
  _NavItem(
    label: 'Sales',
    icon: Icons.receipt_long_outlined,
    activeIcon: Icons.receipt_long,
    roles: _salesViewRoles,
    builder: () => const SalesHistoryScreen(),
  ),
  _NavItem(
    label: 'Customer Orders',
    icon: Icons.shopping_bag_outlined,
    activeIcon: Icons.shopping_bag,
    roles: _managementRoles,
    builder: () => const CustomerOrdersScreen(),
  ),
  _NavItem(
    label: 'Finance',
    icon: Icons.account_balance_wallet_outlined,
    activeIcon: Icons.account_balance_wallet,
    roles: _financeRoles,
    builder: () => const FinanceScreen(),
  ),
  _NavItem(
    label: 'Reports',
    icon: Icons.bar_chart_outlined,
    activeIcon: Icons.bar_chart,
    roles: _reportsRoles,
    builder: () => const ReportsScreen(),
  ),
  _NavItem(
    label: 'Notifications',
    icon: Icons.notifications_outlined,
    activeIcon: Icons.notifications,
    roles: _allRoles,
    builder: () => const NotificationsScreen(),
  ),
];

class AdminShell extends StatefulWidget {
  final Map<String, dynamic> user;

  const AdminShell({super.key, required this.user});

  @override
  State<AdminShell> createState() => _AdminShellState();
}

class _AdminShellState extends State<AdminShell> {
  int _selectedIndex = 0;
  late final List<_NavItem> _navItems;
  late final Map<int, Widget> _cache;

  @override
  void initState() {
    super.initState();
    final role = (widget.user['role'] as String? ?? '').toUpperCase();
    _navItems = _allNavItems
        .where((item) => item.roles.contains(role))
        .toList();
    _cache = {};
  }

  String get _role => (widget.user['role'] as String? ?? '').toUpperCase();
  String get _userName => widget.user['name'] as String? ?? 'User';

  Widget _buildScreen(int index) {
    return _cache.putIfAbsent(index, () => _navItems[index].builder());
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    if (_navItems.isEmpty) {
      return Scaffold(
        body: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.lock_outline, size: 48),
              const SizedBox(height: 12),
              Text(
                'No screens assigned for role $_role',
                style: GoogleFonts.spaceGrotesk(fontSize: 16),
              ),
              const SizedBox(height: 12),
              ElevatedButton(
                onPressed: () =>
                    context.read<AuthBloc>().add(LogoutRequested()),
                child: const Text('Logout'),
              ),
            ],
          ),
        ),
      );
    }

    final safeIndex = _selectedIndex.clamp(0, _navItems.length - 1);
    final item = _navItems[safeIndex];

    return Scaffold(
      backgroundColor: theme.scaffoldBackgroundColor,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        foregroundColor: AppColors.textOnPrimary,
        flexibleSpace: Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [AppColors.darkBg, Color(0xFF17241D)],
            ),
          ),
        ),
        title: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: AppColors.primary.withValues(alpha: 0.22),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: AppColors.highlight, width: 1),
              ),
              child: Center(
                child: Text(
                  _userName.isNotEmpty ? _userName[0].toUpperCase() : '?',
                  style: GoogleFonts.spaceGrotesk(
                    color: AppColors.highlight,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    item.label,
                    style: GoogleFonts.spaceGrotesk(
                      fontWeight: FontWeight.w700,
                      fontSize: 17,
                      color: AppColors.textOnPrimary,
                    ),
                  ),
                  Text(
                    _roleLabel(_role),
                    style: GoogleFonts.plusJakartaSans(
                      fontSize: 11,
                      color: AppColors.highlight.withValues(alpha: 0.85),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(
              Icons.notifications_outlined,
              color: AppColors.textOnPrimary,
            ),
            tooltip: 'Notifications',
            onPressed: () => setState(() {
              final idx = _navItems.indexWhere(
                (n) => n.label == 'Notifications',
              );
              if (idx >= 0) _selectedIndex = idx;
            }),
          ),
        ],
      ),
      drawer: _buildDrawer(theme),
      // Lazy-mount each tab only on first visit to avoid firing 11 concurrent
      // network requests at login, with a smooth Silk cross-fade on switch.
      body: AnimatedSwitcher(
        duration: const Duration(milliseconds: 200),
        switchInCurve: Curves.easeOutCubic,
        child: KeyedSubtree(
          key: ValueKey<int>(safeIndex),
          child: _buildScreen(safeIndex),
        ),
      ),
    );
  }

  Drawer _buildDrawer(ThemeData theme) {
    return Drawer(
      backgroundColor: AppColors.darkBg,
      child: SafeArea(
        child: Column(
          children: [
            // Header
            Container(
              padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
              child: Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: const Color(0xFF1E7B59),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Icon(
                      Icons.storefront,
                      color: AppColors.textOnPrimary,
                      size: 22,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _userName,
                          style: GoogleFonts.spaceGrotesk(
                            color: AppColors.textOnPrimary,
                            fontSize: 16,
                            fontWeight: FontWeight.w600,
                          ),
                          overflow: TextOverflow.ellipsis,
                        ),
                        Text(
                          _roleLabel(_role),
                          style: GoogleFonts.plusJakartaSans(
                            color: Colors.blueGrey.shade400,
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            Divider(color: Colors.white.withValues(alpha: 0.1), height: 1),
            const SizedBox(height: 8),
            // Nav items
            Expanded(
              child: ListView.builder(
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 4,
                ),
                itemCount: _navItems.length,
                itemBuilder: (context, index) {
                  final navItem = _navItems[index];
                  final active = _selectedIndex == index;
                  return InkWell(
                    onTap: () {
                      setState(() => _selectedIndex = index);
                      Navigator.pop(context);
                    },
                    borderRadius: BorderRadius.circular(12),
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 180),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 13,
                      ),
                      margin: const EdgeInsets.only(bottom: 2),
                      decoration: BoxDecoration(
                        color: active
                            ? const Color(0xFF1E7B59).withValues(alpha: 0.15)
                            : Colors.transparent,
                        borderRadius: BorderRadius.circular(12),
                        border: active
                            ? Border.all(
                                color: const Color(
                                  0xFF0052FF,
                                ).withValues(alpha: 0.3),
                              )
                            : null,
                      ),
                      child: Row(
                        children: [
                          Icon(
                            active ? navItem.activeIcon : navItem.icon,
                            color: active
                                ? const Color(0xFF1E7B59)
                                : Colors.blueGrey.shade400,
                            size: 22,
                          ),
                          const SizedBox(width: 14),
                          Text(
                            navItem.label,
                            style: GoogleFonts.plusJakartaSans(
                              color: active
                                  ? AppColors.textOnPrimary
                                  : Colors.blueGrey.shade300,
                              fontWeight: active
                                  ? FontWeight.w600
                                  : FontWeight.w400,
                              fontSize: 15,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
            Divider(color: Colors.white.withValues(alpha: 0.1), height: 1),
            // Logout
            ListTile(
              leading: const Icon(Icons.logout, color: AppColors.error),
              title: Text(
                'Logout',
                style: GoogleFonts.plusJakartaSans(
                  color: AppColors.error,
                  fontWeight: FontWeight.w500,
                ),
              ),
              onTap: () => context.read<AuthBloc>().add(LogoutRequested()),
            ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }

  String _roleLabel(String role) {
    return switch (role) {
      'SUPER_ADMIN' => 'Super Admin',
      'ADMIN' => 'Admin',
      'MANAGER' => 'Manager',
      'STORE_KEEPER' => 'Store Keeper',
      'SHOP_STAFF' => 'Shop Staff',
      'FINANCE' => 'Finance',
      _ => role,
    };
  }
}
