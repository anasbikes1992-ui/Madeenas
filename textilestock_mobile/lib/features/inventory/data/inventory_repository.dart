import '../../../core/network/api_client.dart';
import '../domain/models/product.dart';
import '../domain/models/category.dart';

class InventoryRepository {
  InventoryRepository(this._client);

  final ApiClient _client;

  Future<List<Product>> fetchProducts({
    int page = 1,
    int limit = 50,
    String search = '',
  }) async {
    final res = await _client.dio.get<Map<String, dynamic>>(
      '/mobile/products',
      queryParameters: {
        'page': page,
        'limit': limit,
        if (search.isNotEmpty) 'search': search,
      },
    );
    final body = res.data;
    if (body == null || body['data'] is! Map) return [];
    final payload = body['data'] as Map<String, dynamic>;
    if (payload['products'] is! List) return [];
    return (payload['products'] as List<dynamic>)
        .map((e) => Product.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<List<Category>> fetchCategories() async {
    final res = await _client.dio.get<Map<String, dynamic>>(
      '/mobile/categories',
    );
    final body = res.data;
    if (body == null || body['data'] is! Map) return [];
    final payload = body['data'] as Map<String, dynamic>;
    if (payload['categories'] is! List) return [];
    return (payload['categories'] as List<dynamic>)
        .map((e) => Category.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// Creates a product. Returns the created product id.
  Future<String> createProduct(Map<String, dynamic> data) async {
    final res = await _client.dio.post<Map<String, dynamic>>(
      '/mobile/products',
      data: data,
    );
    final product = res.data?['data']?['product'] as Map<String, dynamic>?;
    return (product?['id'] as String?) ?? '';
  }

  Future<void> updateProduct(String id, Map<String, dynamic> data) async {
    await _client.dio.put<Map<String, dynamic>>(
      '/mobile/products/$id',
      data: data,
    );
  }

  /// Soft-deletes (archives) a product.
  Future<void> deleteProduct(String id) async {
    await _client.dio.delete<Map<String, dynamic>>('/mobile/products/$id');
  }
}
