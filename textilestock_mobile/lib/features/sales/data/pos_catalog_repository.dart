import '../../../core/network/api_client.dart';
import '../../inventory/domain/models/product.dart';

/// Catalogue plus the server's tax rate.
///
/// The tax rate travels with the catalogue so the app never hardcodes VAT.
class PosCatalog {
  const PosCatalog({required this.products, required this.taxRate});

  final List<Product> products;
  final double taxRate;
}

/// Product list for POS — calls the mobile-JWT-authenticated endpoint.
class PosCatalogRepository {
  PosCatalogRepository(this._client);

  final ApiClient _client;

  Future<PosCatalog> fetchCatalog({int limit = 100, String search = ''}) async {
    final res = await _client.dio.get<Map<String, dynamic>>(
      '/mobile/products',
      queryParameters: {
        'page': 1,
        'limit': limit,
        if (search.isNotEmpty) 'search': search,
      },
    );
    final body = res.data;
    if (body == null || body['data'] is! Map) {
      return const PosCatalog(products: [], taxRate: 0);
    }
    final payload = body['data'] as Map<String, dynamic>;
    final list = payload['products'];
    return PosCatalog(
      products: list is List
          ? list
                .whereType<Map<String, dynamic>>()
                .map(Product.fromJson)
                .toList()
          : const [],
      taxRate: (payload['taxRate'] as num?)?.toDouble() ?? 0,
    );
  }
}
