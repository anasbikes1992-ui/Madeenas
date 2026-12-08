import '../../../inventory/domain/models/product.dart';

/// One line in the POS cart.
///
/// Replaces the previous untyped `Map<String, dynamic>` cart, whose stringly
/// -typed keys ('price', 'quantity') were cast at every read site.
///
/// `unitPrice` is the server's price, held only for display: the server
/// re-prices every line when the sale is submitted, so this can never be the
/// source of what the customer is charged.
class CartLine {
  const CartLine({
    required this.variantId,
    required this.name,
    required this.sku,
    required this.unit,
    required this.unitPrice,
    required this.quantity,
    required this.availableStock,
  });

  final String variantId;
  final String name;
  final String sku;
  final String unit;
  final double unitPrice;
  final double quantity;

  /// Stock on hand at the selling location, used to cap quantity increases.
  final double availableStock;

  double get lineTotal => unitPrice * quantity;

  bool get canIncrement => quantity < availableStock;

  CartLine copyWith({double? quantity}) => CartLine(
    variantId: variantId,
    name: name,
    sku: sku,
    unit: unit,
    unitPrice: unitPrice,
    quantity: quantity ?? this.quantity,
    availableStock: availableStock,
  );

  factory CartLine.fromProduct(
    Product product, {
    required double availableStock,
  }) {
    return CartLine(
      variantId: product.variantId,
      name: product.displayName,
      sku: product.sku,
      unit: product.unit,
      // Guarded by Product.isSellable before a line is ever created.
      unitPrice: product.salePrice ?? 0,
      quantity: 1,
      availableStock: availableStock,
    );
  }

  /// Payload for POST /mobile/sales. Only identity and quantity are sent —
  /// the server looks up the price itself.
  Map<String, dynamic> toSalePayload() => {
    'variantId': variantId,
    'saleQty': quantity,
    'saleUnit': unit,
  };
}
