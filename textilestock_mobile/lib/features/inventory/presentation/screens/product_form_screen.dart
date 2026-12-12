import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../../core/di/app_scope.dart';
import '../../data/inventory_repository.dart';
import '../../domain/models/category.dart';
import '../../domain/models/product.dart';
import 'scanner_screen.dart';

/// Add / Edit product form for the mobile app.
/// Mirrors the web `/admin/products` create & edit capability.
class ProductFormScreen extends StatefulWidget {
  const ProductFormScreen({super.key, this.product});

  /// When non-null the form runs in edit mode and pre-fills values.
  final Product? product;

  bool get isEditing => product != null;

  @override
  State<ProductFormScreen> createState() => _ProductFormScreenState();
}

class _ProductFormScreenState extends State<ProductFormScreen> {
  final _formKey = GlobalKey<FormState>();
  InventoryRepository? _repo;

  final _nameController = TextEditingController();
  final _skuController = TextEditingController();
  final _colorController = TextEditingController();
  final _colorHexController = TextEditingController(text: '#3730A3');
  final _lowStockController = TextEditingController(text: '10');
  final _costPriceController = TextEditingController();
  final _salePriceController = TextEditingController();
  final _descriptionController = TextEditingController();

  static const List<String> _units = [
    'meters',
    'yards',
    'bale',
    'kg',
    'rolls',
    'pieces',
    'bundles',
  ];

  String _unit = 'meters';
  String? _categoryId;
  List<Category> _categories = [];

  bool _loadingCategories = true;
  bool _submitting = false;
  String? _loadError;

  @override
  void initState() {
    super.initState();
    final p = widget.product;
    if (p != null) {
      _nameController.text = p.name;
      _skuController.text = p.sku;
      _colorController.text = p.colorName ?? '';
      _colorHexController.text = p.colorHex;
      _lowStockController.text = p.lowStockAt.toStringAsFixed(0);
      _costPriceController.text = p.costPrice?.toString() ?? '';
      _salePriceController.text = p.salePrice?.toString() ?? '';
      _descriptionController.text = p.description ?? '';
      _unit = _units.contains(p.unit) ? p.unit : 'meters';
      _categoryId = p.categoryId;
    } else {
      _skuController.text = _generateSku();
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _repo ??= InventoryRepository(AppScope.of(context));
    if (_loadingCategories && _categories.isEmpty && _loadError == null) {
      _loadCategories();
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _skuController.dispose();
    _colorController.dispose();
    _colorHexController.dispose();
    _lowStockController.dispose();
    _costPriceController.dispose();
    _salePriceController.dispose();
    _descriptionController.dispose();
    super.dispose();
  }

  String _generateSku() {
    final suffix = DateTime.now().millisecondsSinceEpoch
        .toRadixString(36)
        .toUpperCase();
    return 'TXT-${suffix.substring(suffix.length - 6)}';
  }

  Future<void> _loadCategories() async {
    try {
      final categories = await _repo!.fetchCategories();
      if (!mounted) return;
      setState(() {
        _categories = categories;
        final stillValid =
            _categoryId != null && categories.any((c) => c.id == _categoryId);
        if (!stillValid) _categoryId = null;
        _loadingCategories = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loadingCategories = false;
        _loadError = 'Could not load categories. Pull to retry.';
      });
    }
  }

  /// Product-level fields, plus the variant that carries SKU, colour, unit,
  /// and prices. The API creates both together — a product without a variant
  /// has no SKU or price and cannot be sold.
  Map<String, dynamic> _buildPayload() {
    final cost = double.tryParse(_costPriceController.text.trim());
    final sale = double.tryParse(_salePriceController.text.trim());
    return {
      'name': _nameController.text.trim(),
      'categoryId': _categoryId,
      if (_descriptionController.text.trim().isNotEmpty)
        'description': _descriptionController.text.trim(),
      'variant': {
        'sku': _skuController.text.trim(),
        'colorName': _colorController.text.trim(),
        'colorHex': _colorHexController.text.trim(),
        'unit': _unit,
        'lowStockAt': double.tryParse(_lowStockController.text.trim()) ?? 10,
        'costPrice': ?cost,
        'salePrice': ?sale,
      },
    };
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    if (_categoryId == null) {
      _showError('Please select a category.');
      return;
    }

    setState(() => _submitting = true);
    try {
      final payload = _buildPayload();
      if (widget.isEditing) {
        await _repo!.updateProduct(widget.product!.id, payload);
      } else {
        await _repo!.createProduct(payload);
      }
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            widget.isEditing ? 'Product updated.' : 'Product created.',
          ),
          backgroundColor: AppColors.primary,
        ),
      );
      Navigator.pop(context, true);
    } on DioException catch (e) {
      final msg = e.response?.data is Map
          ? ((e.response?.data['error']?['message'] as String?) ??
                'Request failed')
          : 'Network error. Please try again.';
      _showError(msg);
    } catch (_) {
      _showError('Something went wrong. Please try again.');
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  void _showError(String message) {
    if (!mounted) return;
    setState(() => _submitting = false);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: const Color(0xFFEF4444),
      ),
    );
  }

  Color _parseHex(String hex) {
    final cleaned = hex.replaceAll('#', '').trim();
    if (cleaned.length != 6) return const Color(0xFF3730A3);
    final value = int.tryParse('FF$cleaned', radix: 16);
    return value == null ? const Color(0xFF3730A3) : Color(value);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF7F6F0),
      appBar: AppBar(
        backgroundColor: const Color(0xFF1A237E),
        foregroundColor: AppColors.textOnPrimary,
        title: Text(
          widget.isEditing ? 'Edit Product' : 'Add Product',
          style: GoogleFonts.spaceGrotesk(
            fontWeight: FontWeight.bold,
            color: AppColors.textOnPrimary,
          ),
        ),
      ),
      body: _loadingCategories
          ? const Center(child: CircularProgressIndicator())
          : Form(
              key: _formKey,
              child: ListView(
                padding: const EdgeInsets.all(20),
                children: [
                  if (_loadError != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: Text(
                        _loadError!,
                        style: const TextStyle(color: Color(0xFFEF4444)),
                      ),
                    ),
                  _textField(
                    controller: _nameController,
                    label: 'Product name *',
                    hint: 'e.g. Premium Cotton Voile',
                    validator: (v) => (v == null || v.trim().length < 2)
                        ? 'Name is required'
                        : null,
                  ),
                  _textField(
                    controller: _skuController,
                    label: 'SKU / Barcode *',
                    hint: 'TXT-XXXXXX',
                    suffixIcon: IconButton(
                      icon: const Icon(
                        Icons.qr_code_scanner,
                        color: Color(0xFF1A237E),
                      ),
                      tooltip: 'Scan Barcode',
                      onPressed: () async {
                        final code = await Navigator.push<String>(
                          context,
                          MaterialPageRoute(
                            builder: (_) =>
                                const ScannerScreen(returnResult: true),
                          ),
                        );
                        if (code != null && code.isNotEmpty && mounted) {
                          setState(() => _skuController.text = code);
                        }
                      },
                    ),
                    validator: (v) => (v == null || v.trim().length < 3)
                        ? 'SKU is required'
                        : null,
                  ),
                  _textField(
                    controller: _colorController,
                    label: 'Color name *',
                    hint: 'e.g. Ivory White',
                    validator: (v) => (v == null || v.trim().isEmpty)
                        ? 'Color name is required'
                        : null,
                  ),
                  _colorHexField(),
                  _categoryDropdown(),
                  _unitDropdown(),
                  _textField(
                    controller: _lowStockController,
                    label: 'Low stock threshold',
                    hint: '10',
                    keyboardType: TextInputType.number,
                  ),
                  _textField(
                    controller: _costPriceController,
                    label: 'Cost price (optional)',
                    hint: '0.00',
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                  ),
                  _textField(
                    controller: _salePriceController,
                    label: 'Sale price (POS)',
                    hint: '0.00',
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                  ),
                  _textField(
                    controller: _descriptionController,
                    label: 'Description (optional)',
                    hint: 'Product description…',
                    maxLines: 3,
                  ),
                  const SizedBox(height: 24),
                  SizedBox(
                    height: 52,
                    child: FilledButton(
                      onPressed: _submitting ? null : _submit,
                      style: FilledButton.styleFrom(
                        backgroundColor: const Color(0xFF1A237E),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                        ),
                      ),
                      child: _submitting
                          ? const SizedBox(
                              width: 22,
                              height: 22,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: AppColors.textOnPrimary,
                              ),
                            )
                          : Text(
                              widget.isEditing
                                  ? 'Update Product'
                                  : 'Create Product',
                              style: GoogleFonts.plusJakartaSans(
                                fontWeight: FontWeight.w600,
                                color: AppColors.textOnPrimary,
                              ),
                            ),
                    ),
                  ),
                ],
              ),
            ),
    );
  }

  Widget _textField({
    required TextEditingController controller,
    required String label,
    String? hint,
    String? Function(String?)? validator,
    TextInputType? keyboardType,
    int maxLines = 1,
    Widget? suffixIcon,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: GoogleFonts.plusJakartaSans(
              fontWeight: FontWeight.w600,
              fontSize: 13,
              color: const Color(0xFF334155),
            ),
          ),
          const SizedBox(height: 6),
          TextFormField(
            controller: controller,
            validator: validator,
            keyboardType: keyboardType,
            maxLines: maxLines,
            decoration: _inputDecoration(hint).copyWith(suffixIcon: suffixIcon),
          ),
        ],
      ),
    );
  }

  Widget _colorHexField() {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Color (hex)',
            style: GoogleFonts.plusJakartaSans(
              fontWeight: FontWeight.w600,
              fontSize: 13,
              color: const Color(0xFF334155),
            ),
          ),
          const SizedBox(height: 6),
          Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: _parseHex(_colorHexController.text),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: const Color(0xFFDCD8CC)),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: TextFormField(
                  controller: _colorHexController,
                  onChanged: (_) => setState(() {}),
                  decoration: _inputDecoration('#3730A3'),
                  validator: (v) {
                    final value = (v ?? '').trim();
                    final ok = RegExp(r'^#[0-9A-Fa-f]{6}$').hasMatch(value);
                    return ok ? null : 'Use #RRGGBB format';
                  },
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _categoryDropdown() {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Category *',
            style: GoogleFonts.plusJakartaSans(
              fontWeight: FontWeight.w600,
              fontSize: 13,
              color: const Color(0xFF334155),
            ),
          ),
          const SizedBox(height: 6),
          DropdownButtonFormField<String>(
            initialValue: _categoryId,
            decoration: _inputDecoration('Select category'),
            items: _categories
                .map((c) => DropdownMenuItem(value: c.id, child: Text(c.name)))
                .toList(),
            onChanged: (value) => setState(() => _categoryId = value),
            validator: (v) => v == null ? 'Category is required' : null,
          ),
        ],
      ),
    );
  }

  Widget _unitDropdown() {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Unit',
            style: GoogleFonts.plusJakartaSans(
              fontWeight: FontWeight.w600,
              fontSize: 13,
              color: const Color(0xFF334155),
            ),
          ),
          const SizedBox(height: 6),
          DropdownButtonFormField<String>(
            initialValue: _unit,
            decoration: _inputDecoration(null),
            items: _units
                .map((u) => DropdownMenuItem(value: u, child: Text(u)))
                .toList(),
            onChanged: (value) => setState(() => _unit = value ?? 'meters'),
          ),
        ],
      ),
    );
  }

  InputDecoration _inputDecoration(String? hint) {
    return InputDecoration(
      hintText: hint,
      filled: true,
      fillColor: AppColors.surface,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: Color(0xFFDCD8CC)),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: Color(0xFFDCD8CC)),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: Color(0xFF1A237E), width: 1.5),
      ),
    );
  }
}
