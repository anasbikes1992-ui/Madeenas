import '../../../core/network/api_client.dart';
import '../domain/models/cart.dart';

class CartRepository {
  final ApiClient _client;

  CartRepository(this._client);

  Future<Cart> getCart() async {
    final res = await _client.dio.get<Map<String, dynamic>>('/cart');
    if (res.data == null || res.data!['success'] != true) {
      throw Exception('Failed to load cart');
    }
    return Cart.fromJson(res.data!['data'] as Map<String, dynamic>);
  }

  /// Add a variant to the cart.
  ///
  /// No price is sent: the server prices the line itself from the variant's
  /// cost and the configured retail markup. The client previously posted
  /// `productId` and a locally computed `unitPrice`, neither of which the API
  /// accepts.
  Future<Cart> addToCart({
    required String variantId,
    required int quantity,
  }) async {
    final res = await _client.dio.post<Map<String, dynamic>>(
      '/cart',
      data: {'variantId': variantId, 'quantity': quantity},
    );
    if (res.data == null || res.data!['success'] != true) {
      throw Exception('Failed to add to cart');
    }
    return Cart.fromJson(res.data!['data'] as Map<String, dynamic>);
  }

  Future<Cart> updateCartItem({
    required String itemId,
    required int quantity,
  }) async {
    final res = await _client.dio.put<Map<String, dynamic>>(
      '/cart/items/$itemId',
      data: {'quantity': quantity},
    );
    if (res.data == null || res.data!['success'] != true) {
      throw Exception('Failed to update cart item');
    }
    return Cart.fromJson(res.data!['data'] as Map<String, dynamic>);
  }

  Future<Cart> removeFromCart(String itemId) async {
    final res = await _client.dio.delete<Map<String, dynamic>>(
      '/cart/items/$itemId',
    );
    if (res.data == null || res.data!['success'] != true) {
      throw Exception('Failed to remove from cart');
    }
    return Cart.fromJson(res.data!['data'] as Map<String, dynamic>);
  }

  Future<Cart> clearCart() async {
    final res = await _client.dio.delete<Map<String, dynamic>>('/cart');
    if (res.data == null || res.data!['success'] != true) {
      throw Exception('Failed to clear cart');
    }
    return Cart.fromJson(res.data!['data'] as Map<String, dynamic>);
  }

  Future<Map<String, dynamic>> validateCart(String locationId) async {
    final res = await _client.dio.post<Map<String, dynamic>>(
      '/cart/validate',
      data: {'locationId': locationId},
    );
    if (res.data == null || res.data!['success'] != true) {
      throw Exception('Failed to validate cart');
    }
    return res.data!['data'] as Map<String, dynamic>;
  }
}
