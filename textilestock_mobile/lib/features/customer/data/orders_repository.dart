import '../../../core/network/api_client.dart';
import '../domain/models/customer_order.dart';

class OrdersRepository {
  final ApiClient _client;

  OrdersRepository(this._client);

  Future<List<CustomerOrder>> getOrders({String? status}) async {
    final params = <String, dynamic>{};
    if (status != null && status.isNotEmpty) {
      params['status'] = status;
    }

    final res = await _client.dio.get<Map<String, dynamic>>(
      '/orders',
      queryParameters: params,
    );
    if (res.data == null || res.data!['success'] != true) {
      throw Exception('Failed to load orders');
    }

    final dataList = res.data!['data'] as List;
    return dataList
        .map((e) => CustomerOrder.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<CustomerOrder> getOrderById(String orderId) async {
    final res = await _client.dio.get<Map<String, dynamic>>('/orders/$orderId');
    if (res.data == null || res.data!['success'] != true) {
      throw Exception('Failed to load order');
    }
    return CustomerOrder.fromJson(res.data!['data'] as Map<String, dynamic>);
  }

  Future<CustomerOrder> checkout({
    required String shippingAddress,
    required String phoneNumber,
    String? billingAddress,
    String? note,
  }) async {
    final res = await _client.dio.post<Map<String, dynamic>>(
      '/checkout',
      data: {
        'shippingAddress': shippingAddress,
        'phoneNumber': phoneNumber,
        'billingAddress': billingAddress ?? shippingAddress,
        if (note != null && note.isNotEmpty) 'note': note,
      },
    );
    if (res.data == null || res.data!['success'] != true) {
      final errorMsg = res.data?['error'] as String? ?? 'Checkout failed';
      throw Exception(errorMsg);
    }
    return CustomerOrder.fromJson(res.data!['data'] as Map<String, dynamic>);
  }

  Future<CustomerOrder> cancelOrder(String orderId, String reason) async {
    final res = await _client.dio.post<Map<String, dynamic>>(
      '/orders/$orderId/cancel',
      data: {'reason': reason},
    );
    if (res.data == null || res.data!['success'] != true) {
      throw Exception('Failed to cancel order');
    }
    return CustomerOrder.fromJson(res.data!['data'] as Map<String, dynamic>);
  }
}
