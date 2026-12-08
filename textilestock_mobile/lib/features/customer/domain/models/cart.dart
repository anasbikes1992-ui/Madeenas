class Cart {
  final String id;
  final String customerId;
  final List<CartItem> items;
  final DateTime createdAt;
  final DateTime updatedAt;
  final double subTotal;
  final double taxRate;
  final double taxAmount;
  final double grandTotal;

  Cart({
    required this.id,
    required this.customerId,
    required this.items,
    required this.createdAt,
    required this.updatedAt,
    required this.subTotal,
    required this.taxRate,
    required this.taxAmount,
    required this.grandTotal,
  });

  factory Cart.fromJson(Map<String, dynamic> json) {
    final itemsList =
        (json['items'] as List?)
            ?.map((e) => CartItem.fromJson(e as Map<String, dynamic>))
            .toList() ??
        [];

    return Cart(
      id: json['id'] as String,
      customerId: json['customerId'] as String,
      items: itemsList,
      createdAt: DateTime.parse(json['createdAt'] as String),
      updatedAt: DateTime.parse(json['updatedAt'] as String),
      subTotal: (json['subTotal'] as num?)?.toDouble() ?? 0.0,
      taxRate: (json['taxRate'] as num?)?.toDouble() ?? 18.0,
      taxAmount: (json['taxAmount'] as num?)?.toDouble() ?? 0.0,
      grandTotal: (json['grandTotal'] as num?)?.toDouble() ?? 0.0,
    );
  }

  bool get isEmpty => items.isEmpty;
  int get totalItems => items.fold(0, (sum, item) => sum + item.quantity);
}

class CartItem {
  final String id;
  final String cartId;
  final String productId;
  final int quantity;
  final double unitPrice;
  final ProductInfo product;

  CartItem({
    required this.id,
    required this.cartId,
    required this.productId,
    required this.quantity,
    required this.unitPrice,
    required this.product,
  });

  factory CartItem.fromJson(Map<String, dynamic> json) {
    return CartItem(
      id: json['id'] as String,
      cartId: json['cartId'] as String,
      productId: json['productId'] as String,
      quantity: (json['quantity'] as num).toInt(),
      unitPrice: (json['unitPrice'] as num).toDouble(),
      product: ProductInfo.fromJson(json['product'] as Map<String, dynamic>),
    );
  }

  double get lineTotal => quantity * unitPrice;
}

class ProductInfo {
  final String id;
  final String name;
  final String sku;
  final String unit;
  final String? color;

  ProductInfo({
    required this.id,
    required this.name,
    required this.sku,
    required this.unit,
    this.color,
  });

  factory ProductInfo.fromJson(Map<String, dynamic> json) {
    return ProductInfo(
      id: json['id'] as String,
      name: json['name'] as String,
      sku: json['sku'] as String,
      unit: json['unit'] as String? ?? 'units',
      color: json['color'] as String?,
    );
  }
}
