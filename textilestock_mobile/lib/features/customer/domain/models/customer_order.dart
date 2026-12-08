class CustomerOrder {
  final String id;
  final String orderNumber;
  final String customerId;
  final String status;
  final List<OrderItem> items;
  final double subTotal;
  final double taxRate;
  final double taxAmount;
  final double grandTotal;
  final String shippingAddress;
  final String billingAddress;
  final String phoneNumber;
  final String? note;
  final DateTime createdAt;
  final DateTime updatedAt;
  final String? approvedBy;
  final DateTime? approvedAt;
  final String? fulfilledBy;
  final DateTime? fulfilledAt;

  CustomerOrder({
    required this.id,
    required this.orderNumber,
    required this.customerId,
    required this.status,
    required this.items,
    required this.subTotal,
    required this.taxRate,
    required this.taxAmount,
    required this.grandTotal,
    required this.shippingAddress,
    required this.billingAddress,
    required this.phoneNumber,
    this.note,
    required this.createdAt,
    required this.updatedAt,
    this.approvedBy,
    this.approvedAt,
    this.fulfilledBy,
    this.fulfilledAt,
  });

  factory CustomerOrder.fromJson(Map<String, dynamic> json) {
    final itemsList =
        (json['items'] as List?)
            ?.map((e) => OrderItem.fromJson(e as Map<String, dynamic>))
            .toList() ??
        [];

    return CustomerOrder(
      id: json['id'] as String,
      orderNumber: json['orderNumber'] as String,
      customerId: json['customerId'] as String,
      status: json['status'] as String,
      items: itemsList,
      subTotal: (json['subTotal'] as num).toDouble(),
      taxRate: (json['taxRate'] as num).toDouble(),
      taxAmount: (json['taxAmount'] as num).toDouble(),
      grandTotal: (json['grandTotal'] as num).toDouble(),
      shippingAddress: json['shippingAddress'] as String,
      billingAddress: json['billingAddress'] as String,
      phoneNumber: json['phoneNumber'] as String,
      note: json['note'] as String?,
      createdAt: DateTime.parse(json['createdAt'] as String),
      updatedAt: DateTime.parse(json['updatedAt'] as String),
      approvedBy: json['approvedBy'] as String?,
      approvedAt: json['approvedAt'] != null
          ? DateTime.parse(json['approvedAt'] as String)
          : null,
      fulfilledBy: json['fulfilledBy'] as String?,
      fulfilledAt: json['fulfilledAt'] != null
          ? DateTime.parse(json['fulfilledAt'] as String)
          : null,
    );
  }

  bool get isPending => status == 'PENDING';
  bool get canCancel => status == 'PENDING';

  String get statusDisplay {
    switch (status) {
      case 'PENDING':
        return 'Pending';
      case 'APPROVED':
        return 'Approved';
      case 'PROCESSING':
        return 'Processing';
      case 'SHIPPED':
        return 'Shipped';
      case 'DELIVERED':
        return 'Delivered';
      case 'CANCELLED':
        return 'Cancelled';
      case 'REFUNDED':
        return 'Refunded';
      default:
        return status;
    }
  }
}

class OrderItem {
  final String id;
  final String orderId;
  final String productId;
  final int quantity;
  final double unitPrice;
  final double subTotal;
  final double taxAmount;
  final double total;
  final OrderProductInfo product;

  OrderItem({
    required this.id,
    required this.orderId,
    required this.productId,
    required this.quantity,
    required this.unitPrice,
    required this.subTotal,
    required this.taxAmount,
    required this.total,
    required this.product,
  });

  factory OrderItem.fromJson(Map<String, dynamic> json) {
    return OrderItem(
      id: json['id'] as String,
      orderId: json['orderId'] as String,
      productId: json['productId'] as String,
      quantity: (json['quantity'] as num).toInt(),
      unitPrice: (json['unitPrice'] as num).toDouble(),
      subTotal: (json['subTotal'] as num).toDouble(),
      taxAmount: (json['taxAmount'] as num).toDouble(),
      total: (json['total'] as num).toDouble(),
      product: OrderProductInfo.fromJson(
        json['product'] as Map<String, dynamic>,
      ),
    );
  }
}

class OrderProductInfo {
  final String name;
  final String sku;
  final String unit;

  OrderProductInfo({required this.name, required this.sku, required this.unit});

  factory OrderProductInfo.fromJson(Map<String, dynamic> json) {
    return OrderProductInfo(
      name: json['name'] as String,
      sku: json['sku'] as String,
      unit: json['unit'] as String? ?? 'units',
    );
  }
}
