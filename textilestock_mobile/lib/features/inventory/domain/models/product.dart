/// A sellable product variant (a colour/shade of a product).
///
/// The POS sells variants, not products: SKU, price, and stock all live on the
/// variant. Prices come from the server — the app must never apply its own
/// markup, which is how the app came to charge cost x1.25 while the web cart
/// charged x1.20 for the same item.
class Product {
  final String id;

  /// Variant id — what a sale is actually placed against.
  final String variantId;
  final String productId;
  final String name;
  final String sku;
  final String? colorName;
  final String category;
  final String? categoryId;
  final String colorHex;
  final String unit;
  final double totalStock;
  final Map<String, double> locationStocks;
  final double lowStockAt;
  final String? description;

  /// Authoritative POS line price from the server.
  /// `null` means the variant has no price configured and cannot be sold.
  final double? salePrice;

  /// Customer-facing retail price from the server (cost x markup), or `null`
  /// when the variant has no cost price.
  final double? retailPrice;

  /// Purchase cost. Only present on staff endpoints — the customer-facing
  /// catalogue never returns it.
  final double? costPrice;

  const Product({
    required this.id,
    required this.variantId,
    required this.productId,
    required this.name,
    required this.sku,
    this.colorName,
    required this.category,
    this.categoryId,
    this.colorHex = '#000000',
    required this.unit,
    required this.totalStock,
    required this.locationStocks,
    this.lowStockAt = 10,
    this.description,
    this.salePrice,
    this.retailPrice,
    this.costPrice,
  });

  /// Whether this variant can be added to a sale.
  bool get isSellable => salePrice != null && salePrice! > 0;

  /// Display label combining the product name and its colour.
  String get displayName =>
      colorName == null || colorName!.isEmpty ? name : '$name — $colorName';

  factory Product.fromJson(Map<String, dynamic> json) {
    final stocks = json['stocks'];
    double total = 0;
    final locationStockMap = <String, double>{};
    if (stocks is List) {
      for (final s in stocks) {
        if (s is Map && s['quantity'] != null) {
          final qty = (s['quantity'] as num).toDouble();
          total += qty;

          final location = s['location'];
          if (location is Map && location['id'] is String) {
            final locationId = location['id'] as String;
            locationStockMap[locationId] =
                (locationStockMap[locationId] ?? 0) + qty;
          }
        }
      }
    }

    final variantId = (json['variantId'] ?? json['id']) as String;

    return Product(
      id: variantId,
      variantId: variantId,
      productId: json['productId'] as String? ?? variantId,
      name: json['name'] as String? ?? 'Unnamed',
      sku: json['sku'] as String? ?? '',
      colorName: json['colorName'] as String?,
      category: (json['category'] is Map)
          ? (json['category'] as Map)['name'] as String? ?? 'Uncategorized'
          : 'Uncategorized',
      categoryId: (json['category'] is Map)
          ? (json['category'] as Map)['id'] as String?
          : json['categoryId'] as String?,
      colorHex: json['colorHex'] as String? ?? '#000000',
      unit: json['unit'] as String? ?? 'units',
      totalStock: (json['totalStock'] as num?)?.toDouble() ?? total,
      locationStocks: locationStockMap,
      lowStockAt: (json['lowStockAt'] as num?)?.toDouble() ?? 10,
      description: json['description'] as String?,
      // No fallback price. An unpriced item must be visibly unsellable rather
      // than silently offered at LKR 1.00, as it was before.
      salePrice: (json['salePrice'] as num?)?.toDouble(),
      retailPrice: (json['retailPrice'] as num?)?.toDouble(),
      costPrice: (json['costPrice'] as num?)?.toDouble(),
    );
  }

  double stockForLocation(String? locationId) {
    if (locationId == null || locationId.isEmpty) {
      return totalStock;
    }
    return locationStocks[locationId] ?? 0;
  }
}
