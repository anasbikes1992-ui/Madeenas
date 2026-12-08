import '../../../core/network/api_client.dart';
import '../../inventory/domain/models/product.dart';

class CustomerCatalogRepository {
  CustomerCatalogRepository(this._client);

  final ApiClient _client;

  /// Customer-facing catalogue.
  ///
  /// `flat=1` returns one entry per variant with a server-computed
  /// `retailPrice`; cost prices are never sent to customers.
  Future<List<Product>> fetchProducts({int page = 1, int limit = 40}) async {
    final res = await _client.dio.get<Map<String, dynamic>>(
      '/gallery',
      queryParameters: {'page': page, 'limit': limit, 'flat': 1},
    );
    final data = res.data;
    if (data == null || data['products'] is! List) return [];
    return (data['products'] as List<dynamic>)
        .whereType<Map<String, dynamic>>()
        .map(Product.fromJson)
        .toList();
  }

  /// Submit an order request for a specific variant (a colour of a product).
  Future<void> submitOrder({
    required String variantId,
    required String customerName,
    required String customerEmail,
    required double quantity,
    String? customerPhone,
    String? colorPreference,
    String? note,
  }) async {
    await _client.dio.post<Map<String, dynamic>>(
      '/gallery',
      data: {
        'variantId': variantId,
        'customerName': customerName,
        'customerEmail': customerEmail,
        'customerPhone': customerPhone,
        'quantity': quantity,
        'colorPreference': colorPreference,
        'note': note,
      },
    );
  }
}
