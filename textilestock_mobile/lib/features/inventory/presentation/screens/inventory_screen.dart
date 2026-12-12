import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../../core/di/app_scope.dart';
import '../../data/inventory_repository.dart';
import '../../domain/models/product.dart';
import 'product_form_screen.dart';
import 'scanner_screen.dart';
import 'stock_out_form.dart';

class InventoryScreen extends StatefulWidget {
  const InventoryScreen({super.key});

  @override
  State<InventoryScreen> createState() => _InventoryScreenState();
}

class _InventoryScreenState extends State<InventoryScreen> {
  InventoryRepository? _repo;
  final TextEditingController _searchController = TextEditingController();
  List<Product> _products = [];
  List<Map<String, dynamic>> _locations = [];
  String _locationType = 'ALL';
  String? _selectedLocationId;
  String _searchQuery = '';
  bool _loading = true;
  String? _error;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _repo ??= InventoryRepository(AppScope.of(context));
    if (_loading && _products.isEmpty && _error == null) {
      _load();
    }
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final client = AppScope.of(context);
      final results = await Future.wait([
        _repo!.fetchProducts(),
        client.dio.get<Map<String, dynamic>>('/mobile/locations'),
      ]);
      final list = results[0] as List<Product>;
      final locationsResponse = results[1] as dynamic;

      final locationsPayload = locationsResponse.data;
      final locations = List<Map<String, dynamic>>.from(
        (locationsPayload?['data']?['locations'] as List?) ?? [],
      );

      if (!mounted) return;
      setState(() {
        _products = list;
        _locations = locations;
        final locationExists =
            _selectedLocationId != null &&
            locations.any((l) => l['id'] == _selectedLocationId);
        if (!locationExists) {
          _selectedLocationId = null;
        }
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load inventory. Pull to retry.';
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final productsForView = _filteredProducts;
    final lowCount = productsForView.where((p) => _stockValue(p) <= 0).length;

    return Scaffold(
      backgroundColor: AppColors.darkBg,
      body: RefreshIndicator(
        onRefresh: _load,
        child: CustomScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          slivers: [
            SliverAppBar(
              backgroundColor: const Color(0xFF1A237E),
              elevation: 0,
              floating: true,
              snap: true,
              pinned: false,
              titleSpacing: 16,
              title: Text(
                'Inventory',
                style: GoogleFonts.spaceGrotesk(
                  fontWeight: FontWeight.bold,
                  color: AppColors.textOnPrimary,
                ),
              ),
              actions: [
                IconButton(
                  onPressed: () async {
                    final scanned = await Navigator.push<String>(
                      context,
                      MaterialPageRoute(
                        builder: (_) => const ScannerScreen(returnResult: true),
                      ),
                    );
                    if (scanned != null && scanned.isNotEmpty && mounted) {
                      _searchController.text = scanned;
                      setState(() => _searchQuery = scanned);
                    }
                  },
                  icon: const Icon(
                    Icons.qr_code_scanner,
                    color: AppColors.textOnPrimary,
                  ),
                  tooltip: 'Scan SKU / Barcode',
                ),
                IconButton(
                  onPressed: _load,
                  icon: const Icon(
                    Icons.refresh,
                    color: AppColors.textOnPrimary,
                  ),
                  tooltip: 'Refresh',
                ),
                IconButton(
                  onPressed: () => Navigator.pushNamed(context, '/pos'),
                  icon: const Icon(
                    Icons.point_of_sale,
                    color: AppColors.textOnPrimary,
                  ),
                  tooltip: 'Point of Sale',
                ),
              ],
              bottom: PreferredSize(
                preferredSize: const Size.fromHeight(64),
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                  child: _buildSearchBar(),
                ),
              ),
            ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.only(top: 8),
                child: _buildSummaryCards(
                  totalSkus: productsForView.length,
                  lowStock: lowCount,
                ),
              ),
            ),
            SliverToBoxAdapter(child: _buildFilters()),
            SliverToBoxAdapter(child: const SizedBox(height: 20)),
            _buildProductSliver(productsForView),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _openAddProduct,
        backgroundColor: const Color(0xFFF59E0B),
        icon: const Icon(Icons.add, color: Color(0xFF1A237E)),
        label: Text(
          'Add Product',
          style: GoogleFonts.plusJakartaSans(
            color: const Color(0xFF1A237E),
            fontWeight: FontWeight.w700,
          ),
        ),
      ).animate().scale(delay: 400.ms),
    );
  }

  Widget _buildSearchBar() {
    return TextField(
      controller: _searchController,
      onChanged: (value) => setState(() => _searchQuery = value),
      textInputAction: TextInputAction.search,
      style: GoogleFonts.plusJakartaSans(color: const Color(0xFF1E293B)),
      decoration: InputDecoration(
        isDense: true,
        hintText: 'Search by name, SKU or design…',
        hintStyle: GoogleFonts.plusJakartaSans(
          fontSize: 13,
          color: Colors.blueGrey.shade400,
        ),
        prefixIcon: const Icon(Icons.search, color: Color(0xFF1A237E)),
        suffixIcon: _searchQuery.isNotEmpty
            ? IconButton(
                icon: const Icon(Icons.close, color: Color(0xFF64748B)),
                onPressed: () {
                  _searchController.clear();
                  setState(() => _searchQuery = '');
                },
              )
            : null,
        filled: true,
        fillColor: AppColors.surface,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 12,
          vertical: 12,
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide.none,
        ),
      ),
    );
  }

  Widget _buildProductSliver(List<Product> productsForView) {
    if (_loading) {
      return const SliverToBoxAdapter(
        child: SizedBox(
          height: 240,
          child: Center(
            child: CircularProgressIndicator(color: AppColors.textOnPrimary),
          ),
        ),
      );
    }

    if (_error != null) {
      return SliverToBoxAdapter(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            children: [
              Text(
                _error!,
                textAlign: TextAlign.center,
                style: GoogleFonts.plusJakartaSans(color: Colors.white70),
              ),
              const SizedBox(height: 16),
              FilledButton(onPressed: _load, child: const Text('Retry')),
            ],
          ),
        ),
      );
    }

    if (productsForView.isEmpty) {
      return SliverToBoxAdapter(
        child: Padding(
          padding: const EdgeInsets.all(40),
          child: Column(
            children: [
              const Icon(
                Icons.inventory_2_outlined,
                size: 48,
                color: Colors.white38,
              ),
              const SizedBox(height: 12),
              Text(
                _searchQuery.isNotEmpty
                    ? 'No products match "$_searchQuery".'
                    : 'No products yet. Tap "Add Product" to create one.',
                textAlign: TextAlign.center,
                style: GoogleFonts.plusJakartaSans(color: Colors.white70),
              ),
            ],
          ),
        ),
      );
    }

    return SliverPadding(
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 96),
      sliver: SliverList(
        delegate: SliverChildBuilderDelegate(
          (context, index) => _buildProductItem(productsForView[index], index),
          childCount: productsForView.length,
        ),
      ),
    );
  }

  Future<void> _openAddProduct() async {
    final created = await Navigator.push<bool>(
      context,
      MaterialPageRoute(builder: (_) => const ProductFormScreen()),
    );
    if (created == true) _load();
  }

  Future<void> _openEditProduct(Product product) async {
    final updated = await Navigator.push<bool>(
      context,
      MaterialPageRoute(builder: (_) => ProductFormScreen(product: product)),
    );
    if (updated == true) _load();
  }

  Future<void> _confirmDelete(Product product) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Remove product?'),
        content: Text(
          '"${product.name}" will be deactivated and hidden from listings. '
          'This can be reversed from the web admin.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: const Color(0xFFEF4444),
            ),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Remove'),
          ),
        ],
      ),
    );

    if (confirmed != true) return;
    try {
      await _repo!.deleteProduct(product.id);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Product removed.'),
          backgroundColor: AppColors.primary,
        ),
      );
      _load();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Could not remove product. You may lack permission.'),
          backgroundColor: Color(0xFFEF4444),
        ),
      );
    }
  }

  List<Product> get _filteredProducts {
    var list = _products;

    if (_selectedLocationId != null && _selectedLocationId!.isNotEmpty) {
      list = list
          .where((p) => p.stockForLocation(_selectedLocationId) > 0)
          .toList();
    }

    final query = _searchQuery.trim().toLowerCase();
    if (query.isNotEmpty) {
      list = list.where((p) {
        return p.name.toLowerCase().contains(query) ||
            p.sku.toLowerCase().contains(query) ||
            (p.colorName ?? '').toLowerCase().contains(query);
      }).toList();
    }

    return list;
  }

  List<Map<String, dynamic>> get _visibleLocations {
    if (_locationType == 'ALL') {
      return _locations;
    }
    return _locations
        .where((l) => (l['type'] as String?) == _locationType)
        .toList();
  }

  double _stockValue(Product product) {
    if (_selectedLocationId == null || _selectedLocationId!.isEmpty) {
      return product.totalStock;
    }
    return product.stockForLocation(_selectedLocationId);
  }

  Widget _buildFilters() {
    final typeOptions = const [
      {'value': 'ALL', 'label': 'All'},
      {'value': 'WAREHOUSE', 'label': 'Store'},
      {'value': 'SHOP', 'label': 'Shop'},
    ];

    final visibleLocations = _visibleLocations;
    final selectedStillValid =
        _selectedLocationId != null &&
        visibleLocations.any((l) => l['id'] == _selectedLocationId);

    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 14, 24, 0),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: Colors.white.withValues(alpha: 0.2)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Inventory View',
              style: GoogleFonts.plusJakartaSans(
                color: AppColors.textOnPrimary,
                fontWeight: FontWeight.w600,
                fontSize: 13,
              ),
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              children: typeOptions.map((opt) {
                final value = opt['value']!;
                final selected = _locationType == value;
                return ChoiceChip(
                  selected: selected,
                  onSelected: (_) {
                    setState(() {
                      _locationType = value;
                      _selectedLocationId = null;
                    });
                  },
                  label: Text(opt['label']!),
                  labelStyle: GoogleFonts.plusJakartaSans(
                    color: selected
                        ? AppColors.textOnPrimary
                        : Colors.blueGrey.shade700,
                    fontWeight: FontWeight.w600,
                    fontSize: 12,
                  ),
                  selectedColor: const Color(0xFF1E7B59),
                  backgroundColor: AppColors.surface,
                  side: BorderSide(
                    color: selected
                        ? const Color(0xFF1E7B59)
                        : Colors.blueGrey.shade100,
                  ),
                );
              }).toList(),
            ),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              initialValue: selectedStillValid ? _selectedLocationId : null,
              dropdownColor: AppColors.surface,
              decoration: InputDecoration(
                hintText: 'Select location to see its inventory',
                hintStyle: GoogleFonts.plusJakartaSans(fontSize: 12),
                filled: true,
                fillColor: AppColors.surface,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 10,
                ),
              ),
              items: [
                const DropdownMenuItem<String>(
                  value: '',
                  child: Text('All locations'),
                ),
                ...visibleLocations.map(
                  (l) => DropdownMenuItem<String>(
                    value: l['id'] as String,
                    child: Text('${l['name']} (${l['type'] ?? '-'})'),
                  ),
                ),
              ],
              onChanged: (value) {
                setState(() {
                  _selectedLocationId = value == null || value.isEmpty
                      ? null
                      : value;
                });
              },
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSummaryCards({required int totalSkus, required int lowStock}) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24.0),
      child: Row(
        children: [
          Expanded(
            child: _buildCard(
              title: 'SKUs',
              value: '$totalSkus',
              color: const Color(0xFF1E7B59),
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: _buildCard(
              title: 'Zero stock',
              value: '$lowStock',
              color: const Color(0xFFEF4444),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCard({
    required String title,
    required String value,
    required Color color,
  }) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color.withValues(alpha: 0.2)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: GoogleFonts.plusJakartaSans(
              fontSize: 12,
              color: Colors.blueGrey.shade400,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: GoogleFonts.spaceGrotesk(
              fontSize: 20,
              fontWeight: FontWeight.bold,
              color: AppColors.textOnPrimary,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildProductItem(Product p, int index) {
    final currentStock = _stockValue(p);
    final isOut = currentStock <= 0;
    final status = isOut ? 'Out of stock' : 'In stock';
    final statusColor = isOut ? Colors.red.shade700 : Colors.green.shade700;
    final statusBg = isOut ? Colors.red.shade50 : Colors.green.shade50;

    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.blueGrey.shade50,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(
                  Icons.inventory_2_outlined,
                  color: Color(0xFF1E7B59),
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      p.name,
                      style: GoogleFonts.plusJakartaSans(
                        fontWeight: FontWeight.bold,
                        color: const Color(0xFF1E293B),
                      ),
                    ),
                    Text(
                      'SKU: ${p.sku}',
                      style: GoogleFonts.plusJakartaSans(
                        fontSize: 12,
                        color: Colors.blueGrey.shade500,
                      ),
                    ),
                  ],
                ),
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    '${currentStock.toStringAsFixed(0)} ${p.unit}',
                    style: GoogleFonts.spaceGrotesk(
                      fontWeight: FontWeight.bold,
                      color: const Color(0xFF1E293B),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: statusBg,
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      status,
                      style: TextStyle(fontSize: 10, color: statusColor),
                    ),
                  ),
                ],
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: isOut
                      ? null
                      : () async {
                          final refreshed = await Navigator.push<bool>(
                            context,
                            MaterialPageRoute(
                              builder: (_) => StockOutForm(
                                productId: p.id,
                                productName: p.name,
                                sku: p.sku,
                                availableQty: currentStock,
                              ),
                            ),
                          );
                          if (refreshed == true) _load();
                        },
                  icon: const Icon(Icons.output, size: 16),
                  label: Text(
                    'Request Stock Out',
                    style: GoogleFonts.plusJakartaSans(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: const Color(0xFF1E7B59),
                    side: BorderSide(color: Colors.blueGrey.shade200),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                    padding: const EdgeInsets.symmetric(vertical: 10),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              _squareIconButton(
                icon: Icons.edit_outlined,
                color: const Color(0xFF1A237E),
                tooltip: 'Edit product',
                onPressed: () => _openEditProduct(p),
              ),
              const SizedBox(width: 8),
              _squareIconButton(
                icon: Icons.delete_outline,
                color: const Color(0xFFEF4444),
                tooltip: 'Remove product',
                onPressed: () => _confirmDelete(p),
              ),
            ],
          ),
        ],
      ),
    ).animate().fadeIn(delay: (index * 50).ms).slideX(begin: 0.05);
  }

  Widget _squareIconButton({
    required IconData icon,
    required Color color,
    required String tooltip,
    required VoidCallback onPressed,
  }) {
    return Tooltip(
      message: tooltip,
      child: SizedBox(
        width: 44,
        height: 44,
        child: OutlinedButton(
          onPressed: onPressed,
          style: OutlinedButton.styleFrom(
            foregroundColor: color,
            side: BorderSide(color: color.withValues(alpha: 0.4)),
            padding: EdgeInsets.zero,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
            ),
          ),
          child: Icon(icon, size: 18, color: color),
        ),
      ),
    );
  }
}
