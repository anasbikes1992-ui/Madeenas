import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/network/api_error.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_state.dart';
import '../../../inventory/domain/models/product.dart';
import '../../data/pos_catalog_repository.dart';
import '../../domain/pos_cart.dart';

class POSScreen extends StatefulWidget {
  const POSScreen({super.key});

  @override
  State<POSScreen> createState() => _POSScreenState();
}

class _POSScreenState extends State<POSScreen> {
  final PosCart _cart = PosCart();
  String _paymentMode = 'CASH';
  bool _isCreditEligible = false;
  final TextEditingController _phoneController = TextEditingController();
  final TextEditingController _customerNameController = TextEditingController();

  PosCatalogRepository? _catalog;
  List<Product> _products = [];
  bool _loadingCatalog = true;
  bool _submitting = false;
  String? _catalogError;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _catalog ??= PosCatalogRepository(AppScope.of(context));
    if (_loadingCatalog && _products.isEmpty) {
      _loadCatalog();
    }
  }

  String? get _locationId {
    final auth = context.read<AuthBloc>().state;
    if (auth is! AuthAuthenticated) return null;
    return auth.user['locationId'] as String?;
  }

  Future<void> _loadCatalog() async {
    setState(() {
      _loadingCatalog = true;
      _catalogError = null;
    });
    try {
      final catalog = await _catalog!.fetchCatalog();
      if (!mounted) return;
      setState(() {
        _products = catalog.products;
        // VAT comes from the server, never hardcoded in the app.
        _cart.taxRate = catalog.taxRate;
        _loadingCatalog = false;
      });
    } on Object catch (error) {
      if (!mounted) return;
      // Surface the failure instead of silently showing an empty catalogue,
      // which is how a broken catalogue went unnoticed.
      setState(() {
        _products = [];
        _catalogError = describeApiError(error);
        _loadingCatalog = false;
      });
    }
  }

  void _addToCart(Product p) {
    final result = _cart.add(p, locationId: _locationId);
    setState(() {});

    final message = switch (result) {
      CartResult.ok => null,
      CartResult.notSellable =>
        '${p.displayName} has no price set and cannot be sold.',
      CartResult.outOfStock =>
        'No stock available for ${p.sku} at your location.',
      CartResult.stockLimitReached =>
        'Only ${p.stockForLocation(_locationId).toStringAsFixed(0)} ${p.unit} of ${p.sku} in stock.',
    };
    if (message != null) {
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(message)));
    }
  }

  // Display totals. The server recomputes every figure on submit.
  double get _subTotal => _cart.subTotal;
  double get _taxRate => _cart.taxRate;
  double get _taxAmount => _cart.taxAmount;
  double get _grandTotal => _cart.grandTotal;

  Future<bool> _submitSale() async {
    final auth = context.read<AuthBloc>().state;
    if (auth is! AuthAuthenticated) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('Not signed in')));
      return false;
    }
    final locationId = auth.user['locationId'] as String?;
    if (locationId == null || locationId.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'No shop location on your account — POS requires a location.',
          ),
        ),
      );
      return false;
    }

    setState(() => _submitting = true);
    try {
      final client = AppScope.of(context);

      // POST to the mobile endpoint (Bearer auth) — the web /sales route
      // authenticates by session cookie and rejects this client.
      //
      // Only identity and quantity are sent. The server looks up prices,
      // computes tax, and returns the authoritative totals.
      final res = await client.dio.post<Map<String, dynamic>>(
        '/mobile/sales',
        data: {
          'locationId': locationId,
          'items': _cart.toSaleItems(),
          // Detects a stale catalogue: the server rejects with 409 if its own
          // total differs from what the cashier was shown.
          'expectedGrandTotal': double.parse(_grandTotal.toStringAsFixed(2)),
          'paymentMode': _paymentMode,
          'customerName': _customerNameController.text.trim().isEmpty
              ? null
              : _customerNameController.text.trim(),
          'customerPhone': _phoneController.text.trim().isEmpty
              ? null
              : _phoneController.text.trim(),
          'isCreditEligible': _isCreditEligible,
        },
      );

      if (!mounted) return false;
      if (res.statusCode == 201) {
        final receiptNo =
            (res.data?['data'] as Map<String, dynamic>?)?['receiptNo']
                as String?;
        setState(() {
          _cart.clear();
          _phoneController.clear();
          _customerNameController.clear();
          _paymentMode = 'CASH';
          _isCreditEligible = false;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              receiptNo == null
                  ? 'Sale recorded successfully'
                  : 'Sale recorded — receipt $receiptNo',
            ),
          ),
        );
        await _loadCatalog();
        return true;
      }
      return false;
    } on Object catch (error) {
      if (!mounted) return false;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(describeApiError(error))));
      // A price or stock conflict means our catalogue is stale — refresh it so
      // the cashier sees current figures before retrying.
      if (error is DioException &&
          (error.response?.statusCode == 409 ||
              error.response?.statusCode == 422)) {
        await _loadCatalog();
      }
      return false;
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  void _showCheckout() {
    // Checked here, not only in _submitSale, because that guard's SnackBar
    // shows on this screen's Scaffold — invisible once the modal sheet
    // below covers it. Without this, "Complete Sale" looks like it does
    // nothing instead of explaining why it can't proceed.
    if (_locationId == null || _locationId!.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'No shop location on your account — POS requires a location.',
          ),
        ),
      );
      return;
    }
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetContext) => StatefulBuilder(
        builder: (context, setModalState) {
          return Container(
            constraints: BoxConstraints(
              maxHeight: MediaQuery.of(context).size.height * 0.9,
            ),
            decoration: const BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.vertical(top: Radius.circular(32)),
            ),
            // SafeArea keeps the submit button above the system nav bar —
            // without it, a long cart/fields section could push the button
            // past the viewport's bottom edge where it paints but can't be
            // tapped.
            child: SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Checkout',
                      style: GoogleFonts.spaceGrotesk(
                        fontSize: 24,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 24),
                    Flexible(
                      child: SingleChildScrollView(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            ListView.builder(
                              shrinkWrap: true,
                              physics: const NeverScrollableScrollPhysics(),
                              itemCount: _cart.lineCount,
                              itemBuilder: (context, index) {
                                final item = _cart.lines[index];
                                final qty = item.quantity;
                                final price = item.unitPrice;
                                final line = item.lineTotal;
                                return Container(
                                  margin: const EdgeInsets.only(bottom: 8),
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 12,
                                    vertical: 10,
                                  ),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFF7F6F0),
                                    borderRadius: BorderRadius.circular(12),
                                    border: Border.all(
                                      color: const Color(0xFFDCD8CC),
                                    ),
                                  ),
                                  child: Row(
                                    children: [
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              item.name,
                                              style:
                                                  GoogleFonts.plusJakartaSans(
                                                    fontWeight: FontWeight.w600,
                                                    fontSize: 13,
                                                  ),
                                              overflow: TextOverflow.ellipsis,
                                            ),
                                            Text(
                                              'Rs. ${price.toStringAsFixed(0)} each',
                                              style:
                                                  GoogleFonts.plusJakartaSans(
                                                    color:
                                                        AppColors.textTertiary,
                                                    fontSize: 11,
                                                  ),
                                            ),
                                          ],
                                        ),
                                      ),
                                      Row(
                                        children: [
                                          InkWell(
                                            onTap: () {
                                              setModalState(
                                                () => _cart.decrement(
                                                  item.variantId,
                                                ),
                                              );
                                              setState(() {});
                                            },
                                            borderRadius: BorderRadius.circular(
                                              8,
                                            ),
                                            child: Container(
                                              width: 30,
                                              height: 30,
                                              decoration: BoxDecoration(
                                                color: AppColors.border,
                                                borderRadius:
                                                    BorderRadius.circular(8),
                                              ),
                                              child: const Icon(
                                                Icons.remove,
                                                size: 16,
                                              ),
                                            ),
                                          ),
                                          Container(
                                            width: 36,
                                            alignment: Alignment.center,
                                            child: Text(
                                              qty.toStringAsFixed(0),
                                              style: GoogleFonts.spaceGrotesk(
                                                fontWeight: FontWeight.w700,
                                                fontSize: 15,
                                              ),
                                            ),
                                          ),
                                          InkWell(
                                            onTap: () {
                                              // Refuses to exceed stock on hand rather
                                              // than letting the server reject the sale.
                                              final result = _cart.increment(
                                                item.variantId,
                                              );
                                              setModalState(() {});
                                              setState(() {});
                                              if (result ==
                                                  CartResult
                                                      .stockLimitReached) {
                                                ScaffoldMessenger.of(context)
                                                  ..hideCurrentSnackBar()
                                                  ..showSnackBar(
                                                    SnackBar(
                                                      content: Text(
                                                        'Only ${item.availableStock.toStringAsFixed(0)} ${item.unit} of ${item.sku} in stock.',
                                                      ),
                                                    ),
                                                  );
                                              }
                                            },
                                            borderRadius: BorderRadius.circular(
                                              8,
                                            ),
                                            child: Container(
                                              width: 30,
                                              height: 30,
                                              decoration: BoxDecoration(
                                                color: const Color(
                                                  0xFF0052FF,
                                                ).withValues(alpha: 0.1),
                                                borderRadius:
                                                    BorderRadius.circular(8),
                                              ),
                                              child: const Icon(
                                                Icons.add,
                                                size: 16,
                                                color: Color(0xFF1E7B59),
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                      const SizedBox(width: 10),
                                      SizedBox(
                                        width: 72,
                                        child: Text(
                                          'Rs. ${line.toStringAsFixed(0)}',
                                          style: GoogleFonts.spaceGrotesk(
                                            fontWeight: FontWeight.w700,
                                            fontSize: 13,
                                          ),
                                          textAlign: TextAlign.right,
                                        ),
                                      ),
                                    ],
                                  ),
                                );
                              },
                            ),
                            const Divider(),
                            // VAT Breakdown
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  'Subtotal',
                                  style: GoogleFonts.spaceGrotesk(fontSize: 14),
                                ),
                                Text(
                                  'Rs. ${_subTotal.toStringAsFixed(0)}',
                                  style: GoogleFonts.spaceGrotesk(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                // The VAT rate is set centrally and applied by the server.
                                // It was previously an editable field, which only changed
                                // the displayed total — never what the customer was charged.
                                Text(
                                  'VAT (${_taxRate.toStringAsFixed(_taxRate % 1 == 0 ? 0 : 1)}%)',
                                  style: GoogleFonts.spaceGrotesk(fontSize: 14),
                                ),
                                Text(
                                  'Rs. ${_taxAmount.toStringAsFixed(0)}',
                                  style: GoogleFonts.spaceGrotesk(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 12),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  'Grand Total',
                                  style: GoogleFonts.spaceGrotesk(
                                    fontSize: 18,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                Text(
                                  'Rs. ${_grandTotal.toStringAsFixed(0)}',
                                  style: GoogleFonts.spaceGrotesk(
                                    fontSize: 24,
                                    fontWeight: FontWeight.bold,
                                    color: const Color(0xFF1E7B59),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 16),
                            TextField(
                              controller: _customerNameController,
                              decoration: InputDecoration(
                                labelText: 'Customer name (optional)',
                                border: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                              ),
                              onChanged: (_) => setModalState(() {}),
                            ),
                            const SizedBox(height: 12),
                            TextField(
                              controller: _phoneController,
                              decoration: InputDecoration(
                                labelText: 'Customer Phone',
                                border: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                prefixIcon: const Icon(Icons.phone),
                              ),
                              onChanged: (_) => setModalState(() {}),
                            ),
                            const SizedBox(height: 16),
                            DropdownButtonFormField<String>(
                              initialValue: _paymentMode,
                              decoration: InputDecoration(
                                labelText: 'Payment Mode',
                                border: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                              ),
                              items: const [
                                DropdownMenuItem(
                                  value: 'CASH',
                                  child: Text('Cash'),
                                ),
                                DropdownMenuItem(
                                  value: 'CARD',
                                  child: Text('Card'),
                                ),
                                DropdownMenuItem(
                                  value: 'BANK_TRANSFER',
                                  child: Text('Bank Transfer'),
                                ),
                                DropdownMenuItem(
                                  value: 'CHEQUE',
                                  child: Text('Cheque'),
                                ),
                                DropdownMenuItem(
                                  value: 'CREDIT',
                                  child: Text('Credit'),
                                ),
                              ],
                              onChanged: (v) =>
                                  setModalState(() => _paymentMode = v!),
                            ),
                            const SizedBox(height: 16),
                            if (_phoneController.text.isNotEmpty)
                              CheckboxListTile(
                                title: const Text(
                                  'Customer is eligible for Credit',
                                ),
                                value: _isCreditEligible,
                                onChanged: (v) => setModalState(
                                  () => _isCreditEligible = v ?? false,
                                ),
                                controlAffinity:
                                    ListTileControlAffinity.leading,
                                contentPadding: EdgeInsets.zero,
                                activeColor: const Color(0xFF1E7B59),
                              ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 24),
                    SizedBox(
                      width: double.infinity,
                      height: 56,
                      child: ElevatedButton(
                        onPressed: _cart.isEmpty || _submitting
                            ? null
                            : () async {
                                final ok = await _submitSale();
                                if (ok && sheetContext.mounted) {
                                  Navigator.of(sheetContext).pop();
                                }
                              },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF1E7B59),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(16),
                          ),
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
                                'Complete Sale',
                                style: GoogleFonts.spaceGrotesk(
                                  fontSize: 18,
                                  fontWeight: FontWeight.bold,
                                  color: AppColors.textOnPrimary,
                                ),
                              ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  @override
  void dispose() {
    _phoneController.dispose();
    _customerNameController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.darkBg,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        title: Text(
          'Textile POS',
          style: GoogleFonts.spaceGrotesk(
            fontWeight: FontWeight.bold,
            color: AppColors.textOnPrimary,
          ),
        ),
        actions: [
          IconButton(
            onPressed: _loadCatalog,
            icon: const Icon(Icons.refresh, color: AppColors.textOnPrimary),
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
              padding: const EdgeInsets.fromLTRB(24, 24, 24, 16),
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
                            'Products',
                            style: GoogleFonts.plusJakartaSans(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: const Color(0xFF2563EB),
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '${_products.length}',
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
                            'Cart',
                            style: GoogleFonts.plusJakartaSans(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: Colors.blueGrey.shade600,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '${_cart.lineCount} items',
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
                ],
              ),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
                child: _loadingCatalog
                    ? const Center(child: CircularProgressIndicator())
                    // A failure and a genuinely empty catalogue are different
                    // things and must not look the same to the cashier.
                    : _catalogError != null
                    ? Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(
                              Icons.cloud_off,
                              size: 40,
                              color: Colors.blueGrey.shade300,
                            ),
                            const SizedBox(height: 12),
                            Text(
                              _catalogError!,
                              textAlign: TextAlign.center,
                              style: GoogleFonts.plusJakartaSans(
                                color: Colors.blueGrey.shade600,
                              ),
                            ),
                            const SizedBox(height: 16),
                            FilledButton.icon(
                              onPressed: _loadCatalog,
                              icon: const Icon(Icons.refresh),
                              label: const Text('Retry'),
                            ),
                          ],
                        ),
                      )
                    : _products.isEmpty
                    ? Center(
                        child: Text(
                          'No products available.',
                          textAlign: TextAlign.center,
                          style: GoogleFonts.plusJakartaSans(
                            color: Colors.blueGrey.shade600,
                          ),
                        ),
                      )
                    : GridView.builder(
                        gridDelegate:
                            const SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: 2,
                              // 0.85 overflowed by ~2px once a 2-line
                              // product name pushed the price text past
                              // the cell bottom; 0.78 gives enough slack.
                              childAspectRatio: 0.78,
                              crossAxisSpacing: 16,
                              mainAxisSpacing: 16,
                            ),
                        itemCount: _products.length,
                        itemBuilder: (context, index) {
                          final p = _products[index];
                          return InkWell(
                            onTap: () => _addToCart(p),
                            borderRadius: BorderRadius.circular(20),
                            child: Container(
                              padding: const EdgeInsets.all(16),
                              decoration: BoxDecoration(
                                color: AppColors.surface,
                                borderRadius: BorderRadius.circular(20),
                                border: Border.all(
                                  color: Colors.blueGrey.shade100,
                                ),
                                boxShadow: [
                                  BoxShadow(
                                    color: Colors.black.withValues(alpha: 0.04),
                                    blurRadius: 16,
                                    offset: const Offset(0, 8),
                                  ),
                                ],
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Container(
                                    width: 48,
                                    height: 48,
                                    decoration: BoxDecoration(
                                      color: const Color(
                                        0xFF0052FF,
                                      ).withValues(alpha: 0.1),
                                      borderRadius: BorderRadius.circular(12),
                                    ),
                                    child: const Icon(
                                      Icons.shopping_bag_outlined,
                                      color: Color(0xFF1E7B59),
                                    ),
                                  ),
                                  const Spacer(),
                                  Text(
                                    p.name,
                                    style: GoogleFonts.plusJakartaSans(
                                      fontWeight: FontWeight.bold,
                                      color: const Color(0xFF1E293B),
                                    ),
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                  Text(
                                    p.sku,
                                    style: GoogleFonts.plusJakartaSans(
                                      fontSize: 12,
                                      color: Colors.blueGrey.shade500,
                                    ),
                                  ),
                                  const SizedBox(height: 8),
                                  Text(
                                    p.isSellable
                                        ? 'Rs. ${p.salePrice!.toStringAsFixed(0)}'
                                        : 'No price set',
                                    style: GoogleFonts.spaceGrotesk(
                                      fontWeight: FontWeight.bold,
                                      color: p.isSellable
                                          ? const Color(0xFF1E7B59)
                                          : AppColors.textTertiary,
                                      fontSize: p.isSellable ? 18 : 13,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ).animate().fadeIn(delay: (index * 40).ms).scale();
                        },
                      ),
              ),
            ),
          ],
        ),
      ),
      floatingActionButton: !_cart.isEmpty
          ? FloatingActionButton.extended(
              onPressed: _showCheckout,
              backgroundColor: AppColors.primary,
              icon: const Icon(
                Icons.shopping_cart,
                color: AppColors.textOnPrimary,
              ),
              label: Text(
                'Checkout (${_cart.lineCount}) · Rs. ${_grandTotal.toStringAsFixed(0)}',
                style: const TextStyle(
                  color: AppColors.textOnPrimary,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ).animate().slideY(begin: 1)
          : null,
    );
  }
}
