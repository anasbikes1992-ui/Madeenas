import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:intl/intl.dart';

import '../../../../core/di/app_scope.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_event.dart';
import '../../../auth/presentation/bloc/auth_state.dart';
import '../../../inventory/domain/models/product.dart';
import '../../data/cart_repository.dart';
import '../../data/customer_catalog_repository.dart';
import 'cart_screen.dart';
import 'orders_list_screen.dart';
import 'customer_profile_screen.dart';
import 'customer_support_screen.dart';

class CustomerHomeScreen extends StatefulWidget {
  const CustomerHomeScreen({super.key});

  @override
  State<CustomerHomeScreen> createState() => _CustomerHomeScreenState();
}

class _CustomerHomeScreenState extends State<CustomerHomeScreen> {
  CustomerCatalogRepository? _repo;
  CartRepository? _cartRepo;
  bool _loading = true;
  List<Product> _products = [];
  String? _error;
  int _cartItemCount = 0;
  final Set<String> _cartUpdatesInFlight = <String>{};
  // productId → {cartItemId, quantity}
  final Map<String, Map<String, dynamic>> _productCartMap = {};

  final _currencyFormat = NumberFormat.currency(
    symbol: 'Rs. ',
    decimalDigits: 0,
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _repo ??= CustomerCatalogRepository(AppScope.of(context));
    _cartRepo ??= CartRepository(AppScope.of(context));
    if (_loading && _products.isEmpty) {
      _loadProducts();
      _loadCartCount();
    }
  }

  Future<void> _loadProducts() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = await _repo!.fetchProducts();
      if (!mounted) return;
      setState(() {
        _products = list;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load catalog. Please try again.';
      });
    }
  }

  Future<void> _loadCartCount() async {
    try {
      final cart = await _cartRepo!.getCart();
      if (!mounted) return;
      final map = <String, Map<String, dynamic>>{};
      for (final item in cart.items) {
        map[item.product.id] = {'itemId': item.id, 'quantity': item.quantity};
      }
      setState(() {
        _cartItemCount = cart.totalItems;
        _productCartMap
          ..clear()
          ..addAll(map);
      });
    } catch (_) {
      // Ignore errors when loading cart count
    }
  }

  Future<void> _addToCart(Product product) async {
    if (_cartUpdatesInFlight.contains(product.id)) return;
    _cartUpdatesInFlight.add(product.id);
    try {
      await _cartRepo!.addToCart(variantId: product.variantId, quantity: 1);
      if (!mounted) return;
      await _loadCartCount();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Failed to add to cart: $e')));
    } finally {
      _cartUpdatesInFlight.remove(product.id);
    }
  }

  Future<void> _incrementCart(Product product) async {
    if (_cartUpdatesInFlight.contains(product.id)) return;
    final entry = _productCartMap[product.id];
    if (entry == null) {
      await _addToCart(product);
      return;
    }
    _cartUpdatesInFlight.add(product.id);
    try {
      final newQty = (entry['quantity'] as int) + 1;
      await _cartRepo!.updateCartItem(
        itemId: entry['itemId'] as String,
        quantity: newQty,
      );
      if (!mounted) return;
      await _loadCartCount();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Failed: $e')));
    } finally {
      _cartUpdatesInFlight.remove(product.id);
    }
  }

  Future<void> _decrementCart(Product product) async {
    if (_cartUpdatesInFlight.contains(product.id)) return;
    final entry = _productCartMap[product.id];
    if (entry == null) return;
    _cartUpdatesInFlight.add(product.id);
    try {
      final currentQty = entry['quantity'] as int;
      if (currentQty <= 1) {
        await _cartRepo!.removeFromCart(entry['itemId'] as String);
      } else {
        await _cartRepo!.updateCartItem(
          itemId: entry['itemId'] as String,
          quantity: currentQty - 1,
        );
      }
      if (!mounted) return;
      await _loadCartCount();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Failed: $e')));
    } finally {
      _cartUpdatesInFlight.remove(product.id);
    }
  }

  void _goToCart() {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (context) => const CartScreen()),
    ).then((_) => _loadCartCount());
  }

  void _goToOrders() {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (context) => const OrdersListScreen()),
    );
  }

  void _goToProfile() {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (context) => const CustomerProfileScreen()),
    );
  }

  void _goToSupport() {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (context) => const CustomerSupportScreen()),
    );
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthBloc>().state;
    final user = auth is AuthAuthenticated ? auth.user : <String, dynamic>{};
    final catalogCount = _products.length;

    return Scaffold(
      backgroundColor: AppColors.darkBg,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        title: Text(
          'Products',
          style: GoogleFonts.spaceGrotesk(
            fontWeight: FontWeight.bold,
            color: AppColors.textOnPrimary,
          ),
        ),
        actions: [
          Stack(
            children: [
              IconButton(
                onPressed: _goToCart,
                icon: const Icon(
                  Icons.shopping_cart_outlined,
                  color: AppColors.textOnPrimary,
                ),
                tooltip: 'Cart',
              ),
              if (_cartItemCount > 0)
                Positioned(
                  right: 8,
                  top: 8,
                  child: Container(
                    padding: const EdgeInsets.all(4),
                    decoration: const BoxDecoration(
                      color: Colors.red,
                      shape: BoxShape.circle,
                    ),
                    constraints: const BoxConstraints(
                      minWidth: 16,
                      minHeight: 16,
                    ),
                    child: Text(
                      '$_cartItemCount',
                      style: const TextStyle(
                        color: AppColors.textOnPrimary,
                        fontSize: 10,
                        fontWeight: FontWeight.bold,
                      ),
                      textAlign: TextAlign.center,
                    ),
                  ),
                ),
            ],
          ),
          IconButton(
            onPressed: _goToOrders,
            icon: const Icon(
              Icons.receipt_long_outlined,
              color: AppColors.textOnPrimary,
            ),
            tooltip: 'My Orders',
          ),
          IconButton(
            onPressed: _goToSupport,
            icon: const Icon(
              Icons.support_agent_outlined,
              color: AppColors.textOnPrimary,
            ),
            tooltip: 'Help & Support',
          ),
          IconButton(
            onPressed: _goToProfile,
            icon: const Icon(
              Icons.person_outline,
              color: AppColors.textOnPrimary,
            ),
            tooltip: 'My Profile',
          ),
          IconButton(
            onPressed: () => context.read<AuthBloc>().add(LogoutRequested()),
            icon: const Icon(Icons.logout, color: AppColors.textOnPrimary),
            tooltip: 'Logout',
          ),
        ],
      ),
      body: Container(
        margin: const EdgeInsets.only(top: 20),
        decoration: const BoxDecoration(
          color: AppColors.surface,
          borderRadius: BorderRadius.vertical(top: Radius.circular(32)),
        ),
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 20, 20, 12),
              child: Row(
                children: [
                  Expanded(
                    child: Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: const Color(0xFFEFF6FF),
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: Colors.blueGrey.shade100),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Available',
                            style: GoogleFonts.plusJakartaSans(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: const Color(0xFF2563EB),
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '$catalogCount products',
                            style: GoogleFonts.spaceGrotesk(
                              fontSize: 22,
                              fontWeight: FontWeight.w800,
                              color: AppColors.textPrimary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: Colors.blueGrey.shade50,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: Colors.blueGrey.shade100),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Hello',
                            style: GoogleFonts.plusJakartaSans(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: Colors.blueGrey.shade600,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            user['name'] as String? ?? 'Customer',
                            style: GoogleFonts.spaceGrotesk(
                              fontSize: 18,
                              fontWeight: FontWeight.w800,
                              color: AppColors.textPrimary,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: _loading
                    ? const Center(child: CircularProgressIndicator())
                    : _error != null
                    ? Center(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(_error!, textAlign: TextAlign.center),
                            const SizedBox(height: 12),
                            FilledButton(
                              onPressed: _loadProducts,
                              child: const Text('Retry'),
                            ),
                          ],
                        ),
                      )
                    : ListView.separated(
                        itemCount: _products.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 12),
                        itemBuilder: (context, index) {
                          final p = _products[index];
                          return Card(
                                elevation: 2,
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(16),
                                ),
                                child: Padding(
                                  padding: const EdgeInsets.all(16),
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        children: [
                                          Container(
                                            width: 60,
                                            height: 60,
                                            decoration: BoxDecoration(
                                              color: const Color(0xFFEFF6FF),
                                              borderRadius:
                                                  BorderRadius.circular(12),
                                            ),
                                            child: const Icon(
                                              Icons.inventory_2_outlined,
                                              color: Color(0xFF1E7B59),
                                              size: 32,
                                            ),
                                          ),
                                          const SizedBox(width: 16),
                                          Expanded(
                                            child: Column(
                                              crossAxisAlignment:
                                                  CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  p.name,
                                                  style:
                                                      GoogleFonts.spaceGrotesk(
                                                        fontSize: 16,
                                                        fontWeight:
                                                            FontWeight.bold,
                                                      ),
                                                  maxLines: 2,
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                ),
                                                const SizedBox(height: 4),
                                                Text(
                                                  'SKU: ${p.sku}',
                                                  style: TextStyle(
                                                    fontSize: 12,
                                                    color:
                                                        AppColors.textSecondary,
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                        ],
                                      ),
                                      const SizedBox(height: 12),
                                      Row(
                                        mainAxisAlignment:
                                            MainAxisAlignment.spaceBetween,
                                        children: [
                                          Column(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.start,
                                            children: [
                                              Text(
                                                p.category,
                                                style: TextStyle(
                                                  fontSize: 12,
                                                  color:
                                                      AppColors.textSecondary,
                                                ),
                                              ),
                                              const SizedBox(height: 4),
                                              Text(
                                                p.retailPrice == null
                                                    ? 'Price on request'
                                                    : _currencyFormat.format(
                                                        p.retailPrice,
                                                      ),
                                                style: GoogleFonts.spaceGrotesk(
                                                  fontSize: 18,
                                                  fontWeight: FontWeight.bold,
                                                  color: const Color(
                                                    0xFF0052FF,
                                                  ),
                                                ),
                                              ),
                                            ],
                                          ),
                                          Builder(
                                            builder: (context) {
                                              final entry =
                                                  _productCartMap[p.id];
                                              final qty = entry != null
                                                  ? entry['quantity'] as int
                                                  : 0;
                                              if (qty > 0) {
                                                return Container(
                                                  decoration: BoxDecoration(
                                                    color: const Color(
                                                      0xFFEFF6FF,
                                                    ),
                                                    borderRadius:
                                                        BorderRadius.circular(
                                                          12,
                                                        ),
                                                    border: Border.all(
                                                      color: const Color(
                                                        0xFF0052FF,
                                                      ).withValues(alpha: 0.4),
                                                    ),
                                                  ),
                                                  child: Row(
                                                    mainAxisSize:
                                                        MainAxisSize.min,
                                                    children: [
                                                      IconButton(
                                                        icon: const Icon(
                                                          Icons.remove,
                                                          size: 18,
                                                        ),
                                                        color: const Color(
                                                          0xFF0052FF,
                                                        ),
                                                        onPressed: () =>
                                                            _decrementCart(p),
                                                        padding:
                                                            const EdgeInsets.all(
                                                              8,
                                                            ),
                                                        constraints:
                                                            const BoxConstraints(
                                                              minWidth: 36,
                                                              minHeight: 36,
                                                            ),
                                                      ),
                                                      Text(
                                                        '$qty',
                                                        style:
                                                            GoogleFonts.spaceGrotesk(
                                                              fontSize: 16,
                                                              fontWeight:
                                                                  FontWeight
                                                                      .w700,
                                                              color:
                                                                  const Color(
                                                                    0xFF0F172A,
                                                                  ),
                                                            ),
                                                      ),
                                                      IconButton(
                                                        icon: const Icon(
                                                          Icons.add,
                                                          size: 18,
                                                        ),
                                                        color: const Color(
                                                          0xFF0052FF,
                                                        ),
                                                        onPressed: () =>
                                                            _incrementCart(p),
                                                        padding:
                                                            const EdgeInsets.all(
                                                              8,
                                                            ),
                                                        constraints:
                                                            const BoxConstraints(
                                                              minWidth: 36,
                                                              minHeight: 36,
                                                            ),
                                                      ),
                                                    ],
                                                  ),
                                                );
                                              }
                                              return ElevatedButton.icon(
                                                onPressed: () => _addToCart(p),
                                                icon: const Icon(
                                                  Icons.add_shopping_cart,
                                                  size: 18,
                                                ),
                                                label: const Text(
                                                  'Add to Cart',
                                                ),
                                                style: ElevatedButton.styleFrom(
                                                  backgroundColor: const Color(
                                                    0xFF0052FF,
                                                  ),
                                                  foregroundColor:
                                                      AppColors.textOnPrimary,
                                                  shape: RoundedRectangleBorder(
                                                    borderRadius:
                                                        BorderRadius.circular(
                                                          12,
                                                        ),
                                                  ),
                                                ),
                                              );
                                            },
                                          ),
                                        ],
                                      ),
                                    ],
                                  ),
                                ),
                              )
                              .animate()
                              .fadeIn(duration: 300.ms)
                              .slideY(begin: 0.2, end: 0);
                        },
                      ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
