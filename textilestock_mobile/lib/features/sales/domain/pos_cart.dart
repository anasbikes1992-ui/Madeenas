import '../../inventory/domain/models/product.dart';
import 'models/cart_line.dart';

/// Outcome of attempting to change the cart, so the UI can explain a refusal
/// instead of silently doing nothing.
enum CartResult { ok, outOfStock, notSellable, stockLimitReached }

/// The POS cart: line management and display totals.
///
/// Pure Dart and free of Flutter, so the money-adjacent logic is unit
/// testable. The totals here are for DISPLAY ONLY — the server recomputes
/// every figure when the sale is submitted, and the tax rate is supplied by
/// the server rather than hardcoded (the app previously hardcoded 18%).
class PosCart {
  PosCart({this.taxRate = 0});

  final List<CartLine> _lines = [];

  /// VAT percentage, supplied by the server with the catalogue.
  double taxRate;

  List<CartLine> get lines => List.unmodifiable(_lines);
  bool get isEmpty => _lines.isEmpty;
  int get lineCount => _lines.length;

  double get subTotal =>
      _lines.fold<double>(0, (sum, line) => sum + line.lineTotal);

  double get taxAmount => subTotal * taxRate / 100;

  double get grandTotal => subTotal + taxAmount;

  /// Add one unit of [product], or increment it if already in the cart.
  ///
  /// Refuses to exceed available stock: the old POS checked stock only when an
  /// item was first added, so the '+' button could build a cart larger than
  /// the shop held and the sale would only fail at the server.
  CartResult add(Product product, {required String? locationId}) {
    if (!product.isSellable) return CartResult.notSellable;

    final available = product.stockForLocation(locationId);
    if (available <= 0) return CartResult.outOfStock;

    final index = _lines.indexWhere((l) => l.variantId == product.variantId);
    if (index >= 0) {
      return increment(product.variantId);
    }

    _lines.add(CartLine.fromProduct(product, availableStock: available));
    return CartResult.ok;
  }

  CartResult increment(String variantId) {
    final index = _lines.indexWhere((l) => l.variantId == variantId);
    if (index < 0) return CartResult.outOfStock;

    final line = _lines[index];
    if (!line.canIncrement) return CartResult.stockLimitReached;

    _lines[index] = line.copyWith(quantity: line.quantity + 1);
    return CartResult.ok;
  }

  /// Decrement a line, removing it when the quantity reaches zero.
  void decrement(String variantId) {
    final index = _lines.indexWhere((l) => l.variantId == variantId);
    if (index < 0) return;

    final line = _lines[index];
    if (line.quantity <= 1) {
      _lines.removeAt(index);
    } else {
      _lines[index] = line.copyWith(quantity: line.quantity - 1);
    }
  }

  void remove(String variantId) =>
      _lines.removeWhere((l) => l.variantId == variantId);

  void clear() => _lines.clear();

  /// Line payloads for POST /mobile/sales.
  List<Map<String, dynamic>> toSaleItems() =>
      _lines.map((l) => l.toSalePayload()).toList();
}
