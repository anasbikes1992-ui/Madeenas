import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/theme/app_colors.dart';

class _Location {
  final String id;
  final String name;
  final String type;

  const _Location({required this.id, required this.name, required this.type});

  factory _Location.fromJson(Map<String, dynamic> j) => _Location(
    id: j['id'] as String,
    name: j['name'] as String,
    type: (j['type'] as String? ?? ''),
  );
}

class StockOutForm extends StatefulWidget {
  final String productId;
  final String productName;
  final String sku;
  final double availableQty;

  const StockOutForm({
    super.key,
    required this.productId,
    required this.productName,
    required this.sku,
    this.availableQty = 0,
  });

  @override
  State<StockOutForm> createState() => _StockOutFormState();
}

class _StockOutFormState extends State<StockOutForm> {
  final _quantityController = TextEditingController();
  final _noteController = TextEditingController();
  final _invoiceController = TextEditingController();

  List<_Location> _locations = [];
  _Location? _selectedFromLocation;
  _Location? _selectedToLocation;
  bool _loadingLocations = true;
  bool _submitting = false;
  String? _error;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_loadingLocations && _locations.isEmpty) {
      _loadLocations();
    }
  }

  Future<void> _loadLocations() async {
    try {
      final client = AppScope.of(context);
      final res = await client.dio.get<Map<String, dynamic>>(
        '/mobile/locations',
      );
      final body = res.data;
      if (body != null && body['data'] is Map) {
        final payload = body['data'] as Map<String, dynamic>;
        final list = (payload['locations'] as List<dynamic>? ?? [])
            .map((e) => _Location.fromJson(e as Map<String, dynamic>))
            .toList();
        if (!mounted) return;
        setState(() {
          _locations = list;
          _selectedFromLocation = list.isNotEmpty ? list.first : null;
          _selectedToLocation = list.length > 1
              ? list[1]
              : (list.isNotEmpty ? list.first : null);
          _loadingLocations = false;
        });
      } else {
        if (!mounted) return;
        setState(() => _loadingLocations = false);
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loadingLocations = false;
        _error = 'Could not load locations.';
      });
    }
  }

  Future<void> _handleSubmit() async {
    final qty = double.tryParse(_quantityController.text.trim());
    if (qty == null || qty <= 0) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('Enter a valid quantity')));
      return;
    }
    if (_selectedFromLocation == null || _selectedToLocation == null) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('Select a location')));
      return;
    }
    if (_selectedFromLocation!.id == _selectedToLocation!.id) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Source and destination must be different'),
        ),
      );
      return;
    }

    setState(() => _submitting = true);
    try {
      final client = AppScope.of(context);
      final res = await client.dio.post<Map<String, dynamic>>(
        '/mobile/stock-out',
        data: {
          'productId': widget.productId,
          'fromLocationId': _selectedFromLocation!.id,
          'toLocationId': _selectedToLocation!.id,
          'quantityRequested': qty,
          if (_noteController.text.trim().isNotEmpty)
            'note': _noteController.text.trim(),
          if (_invoiceController.text.trim().isNotEmpty)
            'referenceInvoice': _invoiceController.text.trim(),
        },
      );
      if (!mounted) return;
      final ok = res.statusCode == 201;
      if (ok) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Stock transfer created — dispatch may proceed directly based on policy',
            ),
            backgroundColor: Colors.green,
          ),
        );
        Navigator.pop(context, true);
      } else {
        final msg =
            (res.data?['error'] as Map?)?['message'] ?? 'Submission failed';
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(msg.toString())));
      }
    } on DioException catch (e) {
      if (!mounted) return;
      final data = e.response?.data;
      String msg = 'Request failed';
      if (data is Map<String, dynamic>) {
        final err = data['error'];
        if (err is Map) msg = (err['message'] as String?) ?? msg;
        if (err is String) msg = err;
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  void dispose() {
    _quantityController.dispose();
    _noteController.dispose();
    _invoiceController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.surface,
      appBar: AppBar(
        title: Text(
          'New Stock Request',
          style: GoogleFonts.spaceGrotesk(fontWeight: FontWeight.bold),
        ),
        backgroundColor: AppColors.surface,
        elevation: 0,
        foregroundColor: const Color(0xFF1E293B),
      ),
      body: _loadingLocations
          ? const Center(child: CircularProgressIndicator())
          : _error != null && _locations.isEmpty
          ? Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(_error!, style: const TextStyle(color: Colors.red)),
                  TextButton(
                    onPressed: _loadLocations,
                    child: const Text('Retry'),
                  ),
                ],
              ),
            )
          : SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _buildProductInfo(),
                  const SizedBox(height: 32),
                  _buildLabel('From Location'),
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    decoration: BoxDecoration(
                      border: Border.all(color: Colors.blueGrey.shade200),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: DropdownButtonHideUnderline(
                      child: DropdownButton<_Location>(
                        value: _selectedFromLocation,
                        isExpanded: true,
                        items: _locations
                            .map(
                              (loc) => DropdownMenuItem(
                                value: loc,
                                child: Text('${loc.name} (${loc.type})'),
                              ),
                            )
                            .toList(),
                        onChanged: (val) => setState(() {
                          _selectedFromLocation = val;
                          if (_selectedToLocation?.id == val?.id) {
                            _selectedToLocation = _locations.firstWhere(
                              (entry) => entry.id != val?.id,
                              orElse: () => val ?? _locations.first,
                            );
                          }
                        }),
                      ),
                    ),
                  ),
                  const SizedBox(height: 20),
                  _buildLabel('To Location'),
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    decoration: BoxDecoration(
                      border: Border.all(color: Colors.blueGrey.shade200),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: DropdownButtonHideUnderline(
                      child: DropdownButton<_Location>(
                        value: _selectedToLocation,
                        isExpanded: true,
                        items: _locations
                            .where((loc) => loc.id != _selectedFromLocation?.id)
                            .map(
                              (loc) => DropdownMenuItem(
                                value: loc,
                                child: Text('${loc.name} (${loc.type})'),
                              ),
                            )
                            .toList(),
                        onChanged: (val) =>
                            setState(() => _selectedToLocation = val),
                      ),
                    ),
                  ),
                  const SizedBox(height: 20),
                  _buildLabel('Quantity'),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _quantityController,
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                    decoration: _inputDecoration(
                      hint: 'e.g. 25',
                      suffix: widget.availableQty > 0
                          ? 'Available: ${widget.availableQty.toStringAsFixed(1)}'
                          : null,
                    ),
                  ),
                  const SizedBox(height: 20),
                  _buildLabel('Reference Invoice (optional)'),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _invoiceController,
                    decoration: _inputDecoration(hint: 'INV-001'),
                  ),
                  const SizedBox(height: 20),
                  _buildLabel('Note / Reason (optional)'),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _noteController,
                    maxLines: 3,
                    decoration: _inputDecoration(
                      hint: 'Purpose of this request…',
                    ),
                  ),
                  const SizedBox(height: 40),
                  SizedBox(
                    width: double.infinity,
                    height: 56,
                    child: ElevatedButton(
                      onPressed: _submitting ? null : _handleSubmit,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF1E7B59),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                        elevation: 0,
                      ),
                      child: _submitting
                          ? const SizedBox(
                              width: 24,
                              height: 24,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: AppColors.textOnPrimary,
                              ),
                            )
                          : Text(
                              'Submit Dispatch Request',
                              style: GoogleFonts.plusJakartaSans(
                                fontWeight: FontWeight.bold,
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

  Widget _buildLabel(String label) => Text(
    label,
    style: GoogleFonts.plusJakartaSans(
      fontWeight: FontWeight.w600,
      color: const Color(0xFF475569),
    ),
  );

  InputDecoration _inputDecoration({String? hint, String? suffix}) =>
      InputDecoration(
        hintText: hint,
        suffixText: suffix,
        suffixStyle: GoogleFonts.plusJakartaSans(
          fontSize: 12,
          color: Colors.blueGrey.shade500,
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: Colors.blueGrey.shade200),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: Colors.blueGrey.shade200),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: Color(0xFF1E7B59)),
        ),
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16,
          vertical: 12,
        ),
      );

  Widget _buildProductInfo() => Container(
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: const Color(0xFFF1F5F9),
      borderRadius: BorderRadius.circular(16),
    ),
    child: Row(
      children: [
        const Icon(Icons.inventory_2, color: Color(0xFF1E7B59), size: 32),
        const SizedBox(width: 16),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                widget.productName,
                style: GoogleFonts.spaceGrotesk(
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                ),
                overflow: TextOverflow.ellipsis,
              ),
              Text(
                'SKU: ${widget.sku}',
                style: GoogleFonts.plusJakartaSans(
                  fontSize: 12,
                  color: Colors.blueGrey.shade500,
                ),
              ),
            ],
          ),
        ),
      ],
    ),
  );
}
