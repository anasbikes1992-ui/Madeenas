import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:intl/intl.dart';

import '../../../../core/di/app_scope.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_state.dart';
import '../../data/cart_repository.dart';
import '../../data/orders_repository.dart';
import '../../domain/models/cart.dart';
import 'orders_list_screen.dart';

class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  CartRepository? _cartRepo;
  OrdersRepository? _ordersRepo;

  final _formKey = GlobalKey<FormState>();
  final _shippingAddressController = TextEditingController();
  final _billingAddressController = TextEditingController();
  final _phoneController = TextEditingController();
  final _noteController = TextEditingController();

  Cart? _cart;
  bool _loading = true;
  bool _submitting = false;
  bool _useSameAddress = true;

  final _currencyFormat = NumberFormat.currency(
    symbol: 'Rs. ',
    decimalDigits: 0,
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _cartRepo ??= CartRepository(AppScope.of(context));
    _ordersRepo ??= OrdersRepository(AppScope.of(context));

    if (_loading && _cart == null) {
      _loadCart();
      _prefillUserData();
    }
  }

  void _prefillUserData() {
    final authState = context.read<AuthBloc>().state;
    if (authState is AuthAuthenticated) {
      final user = authState.user;
      _phoneController.text = (user['phone'] as String?) ?? '';
    }
  }

  Future<void> _loadCart() async {
    setState(() => _loading = true);
    try {
      final cart = await _cartRepo!.getCart();
      if (!mounted) return;
      setState(() {
        _cart = cart;
        _loading = false;
      });

      if (cart.isEmpty) {
        if (!mounted) return;
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('Your cart is empty')));
        Navigator.pop(context);
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _loading = false);
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Failed to load cart: $e')));
      Navigator.pop(context);
    }
  }

  Future<void> _submitCheckout() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() => _submitting = true);
    try {
      final order = await _ordersRepo!.checkout(
        shippingAddress: _shippingAddressController.text.trim(),
        phoneNumber: _phoneController.text.trim(),
        billingAddress: _useSameAddress
            ? _shippingAddressController.text.trim()
            : _billingAddressController.text.trim(),
        note: _noteController.text.trim().isNotEmpty
            ? _noteController.text.trim()
            : null,
      );

      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Order ${order.orderNumber} placed successfully!'),
        ),
      );

      // Navigate to orders list and remove all previous routes
      Navigator.pushAndRemoveUntil(
        context,
        MaterialPageRoute(builder: (context) => const OrdersListScreen()),
        (route) => route.isFirst,
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _submitting = false);
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Checkout failed: $e')));
    }
  }

  @override
  void dispose() {
    _shippingAddressController.dispose();
    _billingAddressController.dispose();
    _phoneController.dispose();
    _noteController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF7F6F0),
      appBar: AppBar(
        title: Text(
          'Checkout',
          style: GoogleFonts.spaceGrotesk(fontWeight: FontWeight.bold),
        ),
        backgroundColor: AppColors.surface,
        foregroundColor: Colors.black,
        elevation: 0,
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _buildSectionTitle('Shipping Information'),
                    const SizedBox(height: 16),
                    _buildTextField(
                      controller: _shippingAddressController,
                      label: 'Shipping Address',
                      hint: 'Enter your complete address',
                      maxLines: 3,
                      validator: (val) => val == null || val.trim().isEmpty
                          ? 'Shipping address is required'
                          : null,
                    ),
                    const SizedBox(height: 16),
                    _buildTextField(
                      controller: _phoneController,
                      label: 'Phone Number',
                      hint: '+94 77 123 4567',
                      keyboardType: TextInputType.phone,
                      validator: (val) => val == null || val.trim().isEmpty
                          ? 'Phone number is required'
                          : null,
                    ),
                    const SizedBox(height: 24),
                    _buildSectionTitle('Billing Address'),
                    CheckboxListTile(
                      value: _useSameAddress,
                      onChanged: (val) =>
                          setState(() => _useSameAddress = val ?? true),
                      title: const Text('Same as shipping address'),
                      contentPadding: EdgeInsets.zero,
                      controlAffinity: ListTileControlAffinity.leading,
                    ),
                    if (!_useSameAddress) ...[
                      const SizedBox(height: 8),
                      _buildTextField(
                        controller: _billingAddressController,
                        label: 'Billing Address',
                        hint: 'Enter billing address',
                        maxLines: 3,
                        validator: (val) =>
                            !_useSameAddress &&
                                (val == null || val.trim().isEmpty)
                            ? 'Billing address is required'
                            : null,
                      ),
                    ],
                    const SizedBox(height: 24),
                    _buildSectionTitle('Additional Notes (Optional)'),
                    const SizedBox(height: 16),
                    _buildTextField(
                      controller: _noteController,
                      label: 'Order Notes',
                      hint: 'Any special instructions?',
                      maxLines: 3,
                    ),
                    const SizedBox(height: 32),
                    _buildOrderSummary(),
                    const SizedBox(height: 24),
                    SizedBox(
                      width: double.infinity,
                      height: 56,
                      child: ElevatedButton(
                        onPressed: _submitting ? null : _submitCheckout,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF1E7B59),
                          foregroundColor: AppColors.textOnPrimary,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(16),
                          ),
                          elevation: 2,
                          disabledBackgroundColor: AppColors.textTertiary,
                        ),
                        child: _submitting
                            ? const SizedBox(
                                height: 24,
                                width: 24,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  valueColor: AlwaysStoppedAnimation(
                                    AppColors.textOnPrimary,
                                  ),
                                ),
                              )
                            : Text(
                                'Place Order',
                                style: GoogleFonts.spaceGrotesk(
                                  fontSize: 18,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
    );
  }

  Widget _buildSectionTitle(String title) {
    return Text(
      title,
      style: GoogleFonts.spaceGrotesk(
        fontSize: 18,
        fontWeight: FontWeight.bold,
      ),
    );
  }

  Widget _buildTextField({
    required TextEditingController controller,
    required String label,
    String? hint,
    int maxLines = 1,
    TextInputType? keyboardType,
    String? Function(String?)? validator,
  }) {
    return TextFormField(
      controller: controller,
      decoration: InputDecoration(
        labelText: label,
        hintText: hint,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
        filled: true,
        fillColor: AppColors.surface,
      ),
      maxLines: maxLines,
      keyboardType: keyboardType,
      validator: validator,
    );
  }

  Widget _buildOrderSummary() {
    if (_cart == null) return const SizedBox.shrink();

    return Card(
      elevation: 2,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Order Summary',
              style: GoogleFonts.spaceGrotesk(
                fontSize: 18,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 16),
            _buildSummaryRow('Items', '${_cart!.totalItems}', isCount: true),
            const Divider(height: 24),
            _buildSummaryRow('Subtotal', _cart!.subTotal),
            const SizedBox(height: 8),
            _buildSummaryRow(
              'VAT (${_cart!.taxRate.toStringAsFixed(0)}%)',
              _cart!.taxAmount,
            ),
            const Divider(height: 24),
            _buildSummaryRow('Total', _cart!.grandTotal, isTotal: true),
          ],
        ),
      ),
    );
  }

  Widget _buildSummaryRow(
    String label,
    dynamic value, {
    bool isTotal = false,
    bool isCount = false,
  }) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          label,
          style: GoogleFonts.spaceGrotesk(
            fontSize: isTotal ? 18 : 14,
            fontWeight: isTotal ? FontWeight.bold : FontWeight.w500,
            color: isTotal ? Colors.black : AppColors.textSecondary,
          ),
        ),
        Text(
          isCount ? value.toString() : _currencyFormat.format(value),
          style: GoogleFonts.spaceGrotesk(
            fontSize: isTotal ? 22 : 16,
            fontWeight: FontWeight.bold,
            color: isTotal ? const Color(0xFF1E7B59) : Colors.black,
          ),
        ),
      ],
    );
  }
}
