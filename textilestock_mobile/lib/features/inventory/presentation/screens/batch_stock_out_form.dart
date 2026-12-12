import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../../core/di/app_scope.dart';

/// Batch Stock-Out Request Form (3+ products)
/// Matches web /admin/new-request functionality
class BatchStockOutForm extends StatefulWidget {
  const BatchStockOutForm({super.key});

  @override
  State<BatchStockOutForm> createState() => _BatchStockOutFormState();
}

class _BatchStockOutFormState extends State<BatchStockOutForm> {
  final _invoiceController = TextEditingController();
  final _noteController = TextEditingController();
  final _formKey = GlobalKey<FormState>();

  List<Map<String, dynamic>> _products = [];
  List<Map<String, dynamic>> _locations = [];
  String? _fromLocationId;
  String? _toLocationId;
  DateTime? _invoiceDate;

  final List<_ItemRow> _items = [
    _ItemRow(productId: '', quantity: ''),
    _ItemRow(productId: '', quantity: ''),
    _ItemRow(productId: '', quantity: ''),
  ];

  bool _loadingData = true;
  bool _submitting = false;
  String? _error;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_loadingData && _products.isEmpty) {
      _loadData();
    }
  }

  Future<void> _loadData() async {
    try {
      final client = AppScope.of(context);

      // Load products and locations in parallel
      final results = await Future.wait([
        client.dio.get<Map<String, dynamic>>('/mobile/products'),
        client.dio.get<Map<String, dynamic>>('/mobile/locations'),
      ]);

      final productsData = results[0].data;
      final locationsData = results[1].data;

      if (!mounted) return;

      setState(() {
        _products = List<Map<String, dynamic>>.from(
          (productsData?['data']?['products'] as List?) ?? [],
        );
        _locations = List<Map<String, dynamic>>.from(
          (locationsData?['data']?['locations'] as List?) ?? [],
        );
        _loadingData = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loadingData = false;
        _error = 'Failed to load data: ${e.toString()}';
      });
    }
  }

  void _addItem() {
    setState(() {
      _items.add(_ItemRow(productId: '', quantity: ''));
    });
  }

  void _removeItem(int index) {
    if (_items.length > 1) {
      setState(() {
        _items.removeAt(index);
      });
    }
  }

  int get _filledItemsCount {
    return _items
        .where((item) => item.productId.isNotEmpty && item.quantity.isNotEmpty)
        .length;
  }

  Set<String> get _duplicateProductIds {
    final Map<String, int> counts = {};
    for (final item in _items) {
      if (item.productId.isNotEmpty) {
        counts[item.productId] = (counts[item.productId] ?? 0) + 1;
      }
    }
    return counts.entries
        .where((entry) => entry.value > 1)
        .map((entry) => entry.key)
        .toSet();
  }

  Future<void> _handleSubmit() async {
    if (!_formKey.currentState!.validate()) return;

    // Validation
    if (_fromLocationId == null || _toLocationId == null) {
      _showError('Please select both source and destination locations');
      return;
    }

    if (_fromLocationId == _toLocationId) {
      _showError('Source and destination must be different');
      return;
    }

    if (_filledItemsCount == 0) {
      _showError('Please fill at least 1 item.');
      return;
    }

    if (_duplicateProductIds.isNotEmpty) {
      _showError(
        'Duplicate products detected. Each item must be a different product.',
      );
      return;
    }

    setState(() => _submitting = true);

    try {
      final client = AppScope.of(context);

      final cleanedItems = _items
          .where(
            (item) => item.productId.isNotEmpty && item.quantity.isNotEmpty,
          )
          .map((item) {
            final parsedQty = double.tryParse(item.quantity.trim());
            if (parsedQty == null || parsedQty <= 0) {
              throw const FormatException(
                'Invalid quantity value in one or more items.',
              );
            }
            return {
              'productId': item.productId,
              'quantityRequested': parsedQty,
            };
          })
          .toList();

      final payload = {
        'fromLocationId': _fromLocationId,
        'toLocationId': _toLocationId,
        'referenceInvoice': _invoiceController.text.trim(),
        if (_invoiceDate != null)
          'invoiceDate': _invoiceDate!.toIso8601String().split('T')[0],
        if (_noteController.text.trim().isNotEmpty)
          'note': _noteController.text.trim(),
        'items': cleanedItems,
      };

      final res = await client.dio.post('/mobile/stock-out', data: payload);

      if (!mounted) return;

      if (res.statusCode == 201 || res.statusCode == 200) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('✅ Batch request submitted successfully!'),
            backgroundColor: Colors.green,
          ),
        );
        Navigator.pop(context, true);
      } else {
        _showError('Submission failed');
      }
    } on FormatException catch (e) {
      if (!mounted) return;
      _showError(e.message);
    } on DioException catch (e) {
      if (!mounted) return;
      final data = e.response?.data;
      String msg = 'Request failed';
      if (data is Map<String, dynamic>) {
        final err = data['error'];
        if (err is Map) msg = (err['message'] as String?) ?? msg;
        if (err is String) msg = err;
      }
      _showError(msg);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  void _showError(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message), backgroundColor: Colors.red),
    );
  }

  @override
  void dispose() {
    _invoiceController.dispose();
    _noteController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_loadingData) {
      return Scaffold(
        appBar: AppBar(title: const Text('Batch Stock Request')),
        body: const Center(child: CircularProgressIndicator()),
      );
    }

    if (_error != null && _products.isEmpty) {
      return Scaffold(
        appBar: AppBar(title: const Text('Batch Stock Request')),
        body: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(_error!, style: const TextStyle(color: Colors.red)),
              TextButton(onPressed: _loadData, child: const Text('Retry')),
            ],
          ),
        ),
      );
    }

    final warehouses = _locations
        .where((l) => l['type'] == 'WAREHOUSE')
        .toList();
    final shops = _locations.where((l) => l['type'] == 'SHOP').toList();

    return Scaffold(
      backgroundColor: AppColors.surfaceMuted,
      appBar: AppBar(
        title: Text(
          'Batch Stock Request',
          style: GoogleFonts.spaceGrotesk(fontWeight: FontWeight.bold),
        ),
        backgroundColor: AppColors.surface,
        elevation: 0,
        foregroundColor: const Color(0xFF1E293B),
      ),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            // Info Card
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.blue[50],
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: Colors.blue[200]!),
              ),
              child: Row(
                children: [
                  Icon(Icons.info_outline, color: Colors.blue[700]),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Create a batch request with multiple distinct products',
                      style: TextStyle(
                        fontSize: 13,
                        color: Colors.blue[900],
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),

            // From Location
            Text(
              'From Location (Source) *',
              style: GoogleFonts.spaceGrotesk(
                fontWeight: FontWeight.w600,
                fontSize: 14,
              ),
            ),
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(
              initialValue: _fromLocationId,
              decoration: InputDecoration(
                filled: true,
                fillColor: AppColors.surface,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide(color: AppColors.border!),
                ),
              ),
              validator: (value) => value == null ? 'Required' : null,
              hint: const Text('Select source location'),
              items: [
                if (warehouses.isNotEmpty)
                  const DropdownMenuItem<String>(
                    value: '__hdr_warehouses__',
                    enabled: false,
                    child: Text(
                      '— Warehouses —',
                      style: TextStyle(fontWeight: FontWeight.bold),
                    ),
                  ),
                ...warehouses.map(
                  (l) => DropdownMenuItem<String>(
                    value: l['id'] as String,
                    child: Text('${l['name']}'),
                  ),
                ),
                if (shops.isNotEmpty)
                  const DropdownMenuItem<String>(
                    value: '__hdr_shops__',
                    enabled: false,
                    child: Text(
                      '— Shops —',
                      style: TextStyle(fontWeight: FontWeight.bold),
                    ),
                  ),
                ...shops.map(
                  (l) => DropdownMenuItem<String>(
                    value: l['id'] as String,
                    child: Text('${l['name']}'),
                  ),
                ),
              ],
              onChanged: (value) => setState(() => _fromLocationId = value),
            ),
            const SizedBox(height: 16),

            // To Location
            Text(
              'To Location (Destination) *',
              style: GoogleFonts.spaceGrotesk(
                fontWeight: FontWeight.w600,
                fontSize: 14,
              ),
            ),
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(
              initialValue: _toLocationId,
              decoration: InputDecoration(
                filled: true,
                fillColor: AppColors.surface,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide(color: AppColors.border!),
                ),
              ),
              validator: (value) => value == null ? 'Required' : null,
              hint: const Text('Select destination location'),
              items: _locations
                  .where((l) => l['id'] != _fromLocationId)
                  .map(
                    (l) => DropdownMenuItem<String>(
                      value: l['id'] as String,
                      child: Text('[${l['type']}] ${l['name']}'),
                    ),
                  )
                  .toList(),
              onChanged: (value) => setState(() => _toLocationId = value),
            ),
            const SizedBox(height: 16),

            // Invoice Reference
            Text(
              'Invoice Reference *',
              style: GoogleFonts.spaceGrotesk(
                fontWeight: FontWeight.w600,
                fontSize: 14,
              ),
            ),
            const SizedBox(height: 8),
            TextFormField(
              controller: _invoiceController,
              decoration: InputDecoration(
                filled: true,
                fillColor: AppColors.surface,
                hintText: 'e.g. INV-2024-00123',
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide(color: AppColors.border!),
                ),
              ),
              validator: (value) =>
                  value == null || value.trim().isEmpty ? 'Required' : null,
            ),
            const SizedBox(height: 16),

            // Invoice Date
            Text(
              'Invoice Date',
              style: GoogleFonts.spaceGrotesk(
                fontWeight: FontWeight.w600,
                fontSize: 14,
              ),
            ),
            const SizedBox(height: 8),
            InkWell(
              onTap: () async {
                final date = await showDatePicker(
                  context: context,
                  initialDate: _invoiceDate ?? DateTime.now(),
                  firstDate: DateTime(2020),
                  lastDate: DateTime(2030),
                );
                if (date != null) {
                  setState(() => _invoiceDate = date);
                }
              },
              child: Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.border!),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      _invoiceDate != null
                          ? '${_invoiceDate!.year}-${_invoiceDate!.month.toString().padLeft(2, '0')}-${_invoiceDate!.day.toString().padLeft(2, '0')}'
                          : 'Select date',
                      style: TextStyle(
                        color: _invoiceDate != null
                            ? Colors.black
                            : AppColors.textSecondary,
                      ),
                    ),
                    Icon(Icons.calendar_today, color: AppColors.textSecondary),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),

            // Notes
            Text(
              'Notes',
              style: GoogleFonts.spaceGrotesk(
                fontWeight: FontWeight.w600,
                fontSize: 14,
              ),
            ),
            const SizedBox(height: 8),
            TextFormField(
              controller: _noteController,
              decoration: InputDecoration(
                filled: true,
                fillColor: AppColors.surface,
                hintText: 'Optional notes...',
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide(color: AppColors.border!),
                ),
              ),
              maxLines: 3,
            ),
            const SizedBox(height: 24),

            // Items Section
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AppColors.surfaceMuted,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.border!),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Product Lines',
                            style: GoogleFonts.spaceGrotesk(
                              fontWeight: FontWeight.bold,
                              fontSize: 16,
                            ),
                          ),
                          Text(
                            'Filled: $_filledItemsCount/${_items.length}',
                            style: TextStyle(
                              fontSize: 12,
                              color: AppColors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                      ElevatedButton.icon(
                        onPressed: _addItem,
                        icon: const Icon(Icons.add, size: 16),
                        label: const Text('Add'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.surface,
                          foregroundColor: Colors.indigo,
                          elevation: 0,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),

                  // Product Items
                  ..._items.asMap().entries.map((entry) {
                    final index = entry.key;
                    final item = entry.value;
                    final isDuplicate = _duplicateProductIds.contains(
                      item.productId,
                    );

                    return Container(
                      key: ObjectKey(item),
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: AppColors.surface,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: isDuplicate
                              ? Colors.orange[300]!
                              : AppColors.border!,
                          width: isDuplicate ? 2 : 1,
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                'Item ${index + 1}',
                                style: GoogleFonts.spaceGrotesk(
                                  fontWeight: FontWeight.w600,
                                  fontSize: 13,
                                ),
                              ),
                              if (_items.length > 1)
                                IconButton(
                                  onPressed: () => _removeItem(index),
                                  icon: const Icon(Icons.close, size: 20),
                                  tooltip: 'Remove item',
                                  constraints: const BoxConstraints(
                                    minWidth: 48,
                                    minHeight: 48,
                                  ),
                                ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          DropdownButtonFormField<String>(
                            initialValue: item.productId.isEmpty
                                ? null
                                : item.productId,
                            decoration: InputDecoration(
                              filled: true,
                              fillColor: isDuplicate
                                  ? Colors.orange[50]
                                  : AppColors.surfaceMuted,
                              hintText: 'Select product',
                              contentPadding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 8,
                              ),
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(8),
                                borderSide: BorderSide.none,
                              ),
                            ),
                            items: _products.map((p) {
                              return DropdownMenuItem<String>(
                                value: p['id'] as String,
                                child: Text(
                                  '${p['name']} — ${p['sku']}',
                                  style: const TextStyle(fontSize: 13),
                                  overflow: TextOverflow.ellipsis,
                                ),
                              );
                            }).toList(),
                            onChanged: (value) {
                              setState(() => item.productId = value ?? '');
                            },
                          ),
                          const SizedBox(height: 8),
                          TextFormField(
                            initialValue: item.quantity,
                            decoration: InputDecoration(
                              filled: true,
                              fillColor: AppColors.surfaceMuted,
                              hintText: 'Quantity',
                              contentPadding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 8,
                              ),
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(8),
                                borderSide: BorderSide.none,
                              ),
                            ),
                            keyboardType: TextInputType.number,
                            onChanged: (value) {
                              setState(() => item.quantity = value);
                            },
                          ),
                          if (isDuplicate)
                            Padding(
                              padding: const EdgeInsets.only(top: 8),
                              child: Text(
                                '⚠️ Duplicate product — use distinct products',
                                style: TextStyle(
                                  fontSize: 11,
                                  color: Colors.orange[700],
                                  fontWeight: FontWeight.w500,
                                ),
                              ),
                            ),
                        ],
                      ),
                    );
                  }),
                ],
              ),
            ),
            const SizedBox(height: 24),

            // Submit Button
            ElevatedButton(
              onPressed: _submitting ? null : _handleSubmit,
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.indigo,
                foregroundColor: AppColors.textOnPrimary,
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                elevation: 0,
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
                      '📤 Submit Batch Request',
                      style: GoogleFonts.spaceGrotesk(
                        fontWeight: FontWeight.bold,
                        fontSize: 16,
                      ),
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ItemRow {
  String productId;
  String quantity;

  _ItemRow({required this.productId, required this.quantity});
}
