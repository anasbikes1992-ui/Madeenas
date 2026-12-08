import 'package:flutter_test/flutter_test.dart';
import 'package:madeena_tex/features/inventory/domain/models/product.dart';
import 'package:madeena_tex/features/sales/domain/pos_cart.dart';

Product buildProduct({
  String variantId = 'v1',
  String sku = 'SKU-1',
  double? salePrice = 100,
  double stock = 10,
  String locationId = 'loc-1',
}) {
  return Product(
    id: variantId,
    variantId: variantId,
    productId: 'p1',
    name: 'Cotton Voile',
    sku: sku,
    colorName: 'Ivory',
    category: 'Cotton',
    unit: 'metres',
    totalStock: stock,
    locationStocks: {locationId: stock},
    salePrice: salePrice,
  );
}

void main() {
  group('Product', () {
    test('is not sellable without a price', () {
      expect(buildProduct(salePrice: null).isSellable, isFalse);
      expect(buildProduct(salePrice: 0).isSellable, isFalse);
      expect(buildProduct(salePrice: 100).isSellable, isTrue);
    });

    test('parses a priced variant from the server payload', () {
      final product = Product.fromJson({
        'variantId': 'v9',
        'productId': 'p9',
        'name': 'Silk',
        'sku': 'SLK-1',
        'colorName': 'Red',
        'unit': 'metres',
        'salePrice': 250.5,
        'retailPrice': 240,
        'totalStock': 12,
        'stocks': [
          {
            'quantity': 12,
            'location': {'id': 'loc-1'},
          },
        ],
      });

      expect(product.variantId, 'v9');
      expect(product.salePrice, 250.5);
      expect(product.retailPrice, 240);
      expect(product.stockForLocation('loc-1'), 12);
      expect(product.displayName, 'Silk — Red');
    });

    test('leaves price null when the server sends none', () {
      // Previously this fell back to 1.0, offering unpriced stock at LKR 1.
      final product = Product.fromJson({
        'variantId': 'v9',
        'name': 'Silk',
        'sku': 'SLK-1',
        'unit': 'metres',
        'stocks': [],
      });

      expect(product.salePrice, isNull);
      expect(product.isSellable, isFalse);
    });
  });

  group('PosCart', () {
    test('starts empty with no totals', () {
      final cart = PosCart(taxRate: 18);
      expect(cart.isEmpty, isTrue);
      expect(cart.subTotal, 0);
      expect(cart.grandTotal, 0);
    });

    test('adds a line and computes totals with the server tax rate', () {
      final cart = PosCart(taxRate: 18);
      final result = cart.add(buildProduct(), locationId: 'loc-1');

      expect(result, CartResult.ok);
      expect(cart.lineCount, 1);
      expect(cart.subTotal, 100);
      expect(cart.taxAmount, 18);
      expect(cart.grandTotal, 118);
    });

    test('refuses an unpriced product', () {
      final cart = PosCart(taxRate: 18);
      final result = cart.add(
        buildProduct(salePrice: null),
        locationId: 'loc-1',
      );

      expect(result, CartResult.notSellable);
      expect(cart.isEmpty, isTrue);
    });

    test('refuses a product with no stock at the location', () {
      final cart = PosCart(taxRate: 18);
      final result = cart.add(buildProduct(stock: 0), locationId: 'loc-1');

      expect(result, CartResult.outOfStock);
      expect(cart.isEmpty, isTrue);
    });

    test('adding the same product twice increments the line', () {
      final cart = PosCart(taxRate: 18);
      cart.add(buildProduct(), locationId: 'loc-1');
      cart.add(buildProduct(), locationId: 'loc-1');

      expect(cart.lineCount, 1);
      expect(cart.lines.first.quantity, 2);
      expect(cart.subTotal, 200);
    });

    test('cannot increment beyond available stock', () {
      final cart = PosCart(taxRate: 18);
      cart.add(buildProduct(stock: 2), locationId: 'loc-1');

      expect(cart.increment('v1'), CartResult.ok);
      expect(cart.lines.first.quantity, 2);

      // The old POS let the cashier exceed stock and only failed at the server.
      expect(cart.increment('v1'), CartResult.stockLimitReached);
      expect(cart.lines.first.quantity, 2);
    });

    test('decrement removes the line at zero', () {
      final cart = PosCart(taxRate: 18);
      cart.add(buildProduct(), locationId: 'loc-1');

      cart.decrement('v1');
      expect(cart.isEmpty, isTrue);
    });

    test('totals across several lines', () {
      final cart = PosCart(taxRate: 18);
      cart.add(
        buildProduct(variantId: 'v1', salePrice: 100),
        locationId: 'loc-1',
      );
      cart.add(
        buildProduct(variantId: 'v2', sku: 'SKU-2', salePrice: 250),
        locationId: 'loc-1',
      );
      cart.increment('v2');

      // 100 + (250 x 2) = 600
      expect(cart.subTotal, 600);
      expect(cart.taxAmount, closeTo(108, 0.001));
      expect(cart.grandTotal, closeTo(708, 0.001));
    });

    test('a zero tax rate leaves the total at subtotal', () {
      final cart = PosCart(taxRate: 0);
      cart.add(buildProduct(), locationId: 'loc-1');

      expect(cart.taxAmount, 0);
      expect(cart.grandTotal, 100);
    });

    test('sale payload carries identity and quantity only, never prices', () {
      final cart = PosCart(taxRate: 18);
      cart.add(buildProduct(), locationId: 'loc-1');

      final items = cart.toSaleItems();
      expect(items, hasLength(1));
      expect(items.first['variantId'], 'v1');
      expect(items.first['saleQty'], 1);
      // The server prices every line; a client-sent price must not be trusted.
      expect(items.first.containsKey('unitPrice'), isFalse);
      expect(items.first.containsKey('subTotal'), isFalse);
    });

    test('clear empties the cart', () {
      final cart = PosCart(taxRate: 18);
      cart.add(buildProduct(), locationId: 'loc-1');
      cart.clear();

      expect(cart.isEmpty, isTrue);
      expect(cart.grandTotal, 0);
    });
  });
}
