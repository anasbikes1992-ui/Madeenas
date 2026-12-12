import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../../core/di/app_scope.dart';

class _Location {
  final String id;
  final String name;
  const _Location({required this.id, required this.name});
  factory _Location.fromJson(Map<String, dynamic> j) =>
      _Location(id: j['id'] as String, name: j['name'] as String);
}

class _Product {
  final String id;
  final String name;
  final String sku;
  final String unit;
  const _Product({
    required this.id,
    required this.name,
    required this.sku,
    required this.unit,
  });
  factory _Product.fromJson(Map<String, dynamic> j) => _Product(
    id: j['id'] as String,
    name: j['name'] as String,
    sku: j['sku'] as String,
    unit: j['unit'] as String? ?? 'pcs',
  );
}

class StockInScreen extends StatefulWidget {
  const StockInScreen({super.key});

  @override
  State<StockInScreen> createState() => _StockInScreenState();
}

class _StockInScreenState extends State<StockInScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  List<dynamic> _recentRecords = [];
  bool _loadingRecords = true;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_loadingRecords && _recentRecords.isEmpty) {
      _loadRecords();
    }
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadRecords() async {
    try {
      final client = AppScope.of(context);
      final res = await client.dio.get<Map<String, dynamic>>(
        '/mobile/stock-in',
        queryParameters: {'limit': 20},
      );
      final body = res.data;
      if (body != null && body['success'] == true) {
        final data = body['data'] as Map<String, dynamic>;
        if (!mounted) return;
        setState(() {
          _recentRecords = data['records'] as List<dynamic>? ?? [];
          _loadingRecords = false;
        });
      }
    } catch (_) {
      if (!mounted) return;
      setState(() => _loadingRecords = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        TabBar(
          controller: _tabController,
          labelColor: const Color(0xFF1E7B59),
          indicatorColor: const Color(0xFF1E7B59),
          tabs: const [
            Tab(text: 'Add Stock'),
            Tab(text: 'History'),
          ],
        ),
        Expanded(
          child: TabBarView(
            controller: _tabController,
            children: [
              _StockInForm(onStockAdded: _loadRecords),
              _StockInHistory(
                records: _recentRecords,
                loading: _loadingRecords,
                onRefresh: _loadRecords,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _StockInForm extends StatefulWidget {
  final VoidCallback? onStockAdded;
  const _StockInForm({this.onStockAdded});

  @override
  State<_StockInForm> createState() => _StockInFormState();
}

class _StockInFormState extends State<_StockInForm> {
  final _qtyCtrl = TextEditingController();
  final _batchCtrl = TextEditingController();
  final _noteCtrl = TextEditingController();
  final _costCtrl = TextEditingController();

  List<_Product> _products = [];
  List<_Location> _locations = [];
  _Product? _selectedProduct;
  _Location? _selectedLocation;
  bool _loadingInit = true;
  bool _submitting = false;
  String? _error;
  String? _success;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_loadingInit && _products.isEmpty) _loadData();
  }

  @override
  void dispose() {
    _qtyCtrl.dispose();
    _batchCtrl.dispose();
    _noteCtrl.dispose();
    _costCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    try {
      final client = AppScope.of(context);
      final results = await Future.wait([
        client.dio.get<Map<String, dynamic>>(
          '/mobile/products',
          queryParameters: {'limit': 100},
        ),
        client.dio.get<Map<String, dynamic>>('/mobile/locations'),
      ]);
      final prodBody = results[0].data;
      final locBody = results[1].data;

      if (!mounted) return;
      setState(() {
        if (prodBody != null && prodBody['data'] is Map) {
          final payload = prodBody['data'] as Map<String, dynamic>;
          _products = (payload['products'] as List<dynamic>? ?? [])
              .map((e) => _Product.fromJson(e as Map<String, dynamic>))
              .toList();
        }
        if (locBody != null && locBody['data'] is Map) {
          final payload = locBody['data'] as Map<String, dynamic>;
          _locations = (payload['locations'] as List<dynamic>? ?? [])
              .map((e) => _Location.fromJson(e as Map<String, dynamic>))
              .toList();
        }
        _selectedProduct = _products.isNotEmpty ? _products.first : null;
        _selectedLocation = _locations.isNotEmpty ? _locations.first : null;
        _loadingInit = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loadingInit = false;
        _error = 'Could not load products/locations.';
      });
    }
  }

  Future<void> _submit() async {
    final qty = double.tryParse(_qtyCtrl.text.trim());
    if (_selectedProduct == null ||
        _selectedLocation == null ||
        qty == null ||
        qty <= 0) {
      setState(() => _error = 'Please fill in all required fields correctly.');
      return;
    }
    setState(() {
      _submitting = true;
      _error = null;
      _success = null;
    });
    try {
      final client = AppScope.of(context);
      await client.dio.post(
        '/mobile/stock-in',
        data: {
          'productId': _selectedProduct!.id,
          'locationId': _selectedLocation!.id,
          'quantity': qty,
          if (_batchCtrl.text.isNotEmpty) 'batchNumber': _batchCtrl.text.trim(),
          if (_noteCtrl.text.isNotEmpty) 'note': _noteCtrl.text.trim(),
          if (_costCtrl.text.isNotEmpty)
            'costPrice': double.tryParse(_costCtrl.text.trim()),
        },
      );
      if (!mounted) return;
      setState(() {
        _submitting = false;
        _success = 'Stock added successfully!';
        _qtyCtrl.clear();
        _batchCtrl.clear();
        _noteCtrl.clear();
        _costCtrl.clear();
      });
      widget.onStockAdded?.call();
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _submitting = false;
        _error = 'Failed to add stock. Please try again.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loadingInit) return const Center(child: CircularProgressIndicator());

    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (_error != null)
            Container(
              padding: const EdgeInsets.all(12),
              margin: const EdgeInsets.only(bottom: 16),
              decoration: BoxDecoration(
                color: Colors.red.shade50,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: Colors.red.shade200),
              ),
              child: Text(
                _error!,
                style: TextStyle(color: Colors.red.shade700),
              ),
            ),
          if (_success != null)
            Container(
              padding: const EdgeInsets.all(12),
              margin: const EdgeInsets.only(bottom: 16),
              decoration: BoxDecoration(
                color: Colors.green.shade50,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: Colors.green.shade200),
              ),
              child: Text(
                _success!,
                style: TextStyle(color: Colors.green.shade700),
              ),
            ),
          _label('Product *'),
          _dropdown<_Product>(
            value: _selectedProduct,
            items: _products,
            itemLabel: (p) => '${p.name} (${p.sku})',
            onChanged: (p) => setState(() => _selectedProduct = p),
          ),
          const SizedBox(height: 16),
          _label('Location *'),
          _dropdown<_Location>(
            value: _selectedLocation,
            items: _locations,
            itemLabel: (l) => l.name,
            onChanged: (l) => setState(() => _selectedLocation = l),
          ),
          const SizedBox(height: 16),
          _label('Quantity *'),
          _input(
            _qtyCtrl,
            'Enter quantity',
            keyboardType: TextInputType.number,
          ),
          const SizedBox(height: 16),
          _label('Cost Price (optional)'),
          _input(
            _costCtrl,
            'Enter cost price per unit',
            keyboardType: TextInputType.number,
          ),
          const SizedBox(height: 16),
          _label('Batch Number (optional)'),
          _input(_batchCtrl, 'e.g. BATCH-2026-001'),
          const SizedBox(height: 16),
          _label('Note (optional)'),
          _input(_noteCtrl, 'Any remarks...', maxLines: 3),
          const SizedBox(height: 24),
          SizedBox(
            height: 52,
            child: ElevatedButton(
              onPressed: _submitting ? null : _submit,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF1E7B59),
                foregroundColor: AppColors.textOnPrimary,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
              child: _submitting
                  ? const SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(
                        color: AppColors.textOnPrimary,
                        strokeWidth: 2,
                      ),
                    )
                  : Text(
                      'Add Stock',
                      style: GoogleFonts.spaceGrotesk(
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _label(String text) => Padding(
    padding: const EdgeInsets.only(bottom: 6),
    child: Text(
      text,
      style: GoogleFonts.plusJakartaSans(
        fontSize: 13,
        fontWeight: FontWeight.w600,
        color: const Color(0xFF374151),
      ),
    ),
  );

  Widget _input(
    TextEditingController ctrl,
    String hint, {
    TextInputType? keyboardType,
    int maxLines = 1,
  }) {
    return TextField(
      controller: ctrl,
      keyboardType: keyboardType,
      maxLines: maxLines,
      decoration: InputDecoration(
        hintText: hint,
        filled: true,
        fillColor: AppColors.surfaceMuted,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: AppColors.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: AppColors.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: Color(0xFF1E7B59), width: 2),
        ),
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 14,
          vertical: 14,
        ),
      ),
    );
  }

  Widget _dropdown<T>({
    required T? value,
    required List<T> items,
    required String Function(T) itemLabel,
    required void Function(T?) onChanged,
  }) {
    return DropdownButtonFormField<T>(
      initialValue: value,
      items: items
          .map(
            (e) => DropdownMenuItem<T>(
              value: e,
              child: Text(itemLabel(e), overflow: TextOverflow.ellipsis),
            ),
          )
          .toList(),
      onChanged: onChanged,
      decoration: InputDecoration(
        filled: true,
        fillColor: AppColors.surfaceMuted,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: AppColors.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: AppColors.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: Color(0xFF1E7B59), width: 2),
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
      ),
    );
  }
}

class _StockInHistory extends StatelessWidget {
  final List<dynamic> records;
  final bool loading;
  final Future<void> Function() onRefresh;

  const _StockInHistory({
    required this.records,
    required this.loading,
    required this.onRefresh,
  });

  @override
  Widget build(BuildContext context) {
    if (loading) return const Center(child: CircularProgressIndicator());
    if (records.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.inbox_outlined, size: 64, color: AppColors.borderStrong),
            const SizedBox(height: 12),
            Text(
              'No stock-in records yet',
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
        itemCount: records.length,
        itemBuilder: (context, i) {
          final r = records[i] as Map<String, dynamic>;
          final product = r['product'] as Map<String, dynamic>? ?? {};
          final location = r['location'] as Map<String, dynamic>? ?? {};
          final user = r['user'] as Map<String, dynamic>? ?? {};
          return Container(
            margin: const EdgeInsets.only(bottom: 10),
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.border),
            ),
            child: Row(
              children: [
                Container(
                  width: 42,
                  height: 42,
                  decoration: BoxDecoration(
                    color: AppColors.primary.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Icon(
                    Icons.add_box_outlined,
                    color: AppColors.primary,
                    size: 22,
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
                          fontSize: 14,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                      Text(
                        '${location['name'] ?? '-'} · ${user['name'] ?? '-'}',
                        style: GoogleFonts.plusJakartaSans(
                          color: AppColors.textSecondary,
                          fontSize: 12,
                        ),
                      ),
                      if (r['batchNumber'] != null)
                        Text(
                          'Batch: ${r['batchNumber']}',
                          style: GoogleFonts.plusJakartaSans(
                            color: AppColors.textTertiary,
                            fontSize: 11,
                          ),
                        ),
                    ],
                  ),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.primary.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: Text(
                        '+${r['quantity']}',
                        style: GoogleFonts.spaceGrotesk(
                          color: AppColors.primary,
                          fontWeight: FontWeight.w700,
                          fontSize: 14,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
