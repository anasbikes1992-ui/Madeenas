import 'package:dio/dio.dart';
import '../../../core/network/api_client.dart';
import 'offline_sync_queue.dart';
import 'rfid_reader_service.dart';

class RfidRepository {
  final ApiClient apiClient;
  final OfflineSyncQueue offlineQueue;

  RfidRepository(this.apiClient, {OfflineSyncQueue? offlineQueue})
    : offlineQueue = offlineQueue ?? OfflineSyncQueue();

  static bool _isTransientNetworkError(DioException e) {
    final code = e.response?.statusCode;
    if (code != null) {
      return code >= 500 || code == 408 || code == 429;
    }
    return e.type == DioExceptionType.connectionTimeout ||
        e.type == DioExceptionType.sendTimeout ||
        e.type == DioExceptionType.receiveTimeout ||
        e.type == DioExceptionType.connectionError;
  }

  Future<List<Map<String, dynamic>>> listLocations() async {
    final res = await apiClient.dio.get('/mobile/locations');
    final data = res.data['data'];
    final list =
        (data is Map ? data['locations'] : data) as List<dynamic>? ?? [];
    return list.map((e) => Map<String, dynamic>.from(e as Map)).toList();
  }

  /// Flattens `/mobile/products/variants` (`{ data: { products: [{ name, variants }] } }`)
  /// into individual variant maps carrying `'product': {'id': ..., 'name': ...}`.
  Future<List<Map<String, dynamic>>> listVariants({String? search}) async {
    final res = await apiClient.dio.get(
      '/mobile/products/variants',
      queryParameters: {
        'limit': 100,
        if (search != null && search.isNotEmpty) 'search': search,
      },
    );
    final data = res.data['data'];
    if (data is Map && data['variants'] is List) {
      return (data['variants'] as List<dynamic>)
          .map((e) => Map<String, dynamic>.from(e as Map))
          .toList();
    }
    final products =
        (data is Map ? data['products'] : null) as List<dynamic>? ?? [];
    final flattened = <Map<String, dynamic>>[];
    for (final pRaw in products) {
      final p = Map<String, dynamic>.from(pRaw as Map);
      final variants = p['variants'] as List<dynamic>? ?? [];
      for (final vRaw in variants) {
        final v = Map<String, dynamic>.from(vRaw as Map);
        v['product'] ??= {'id': p['id'], 'name': p['name']};
        flattened.add(v);
      }
    }
    return flattened;
  }

  Future<List<Map<String, dynamic>>> listTransfers({String? status}) async {
    final res = await apiClient.dio.get(
      '/transfers',
      queryParameters: {'limit': 50, 'status': ?status},
    );
    final list = res.data['requests'] as List<dynamic>? ?? [];
    return list.map((e) => Map<String, dynamic>.from(e as Map)).toList();
  }

  Future<Map<String, dynamic>> assignTag({
    required String epc,
    required String variantId,
    String? note,
    String? batchRef,
  }) async {
    final res = await apiClient.dio.post(
      '/rfid/tags',
      data: {
        'epc': epc,
        'variantId': variantId,
        'note': ?note,
        'batchRef': ?batchRef,
      },
    );
    final data = Map<String, dynamic>.from(res.data['data'] as Map);
    return data['tag'] is Map
        ? Map<String, dynamic>.from(data['tag'] as Map)
        : data;
  }

  /// Pre-generates [qty] PENDING tag placeholders for [variantId] under
  /// [batchRef] (the GRN/packing-list reference), before any sticker exists.
  Future<Map<String, dynamic>> generateTags({
    required String variantId,
    required int qty,
    required String batchRef,
    String? note,
  }) async {
    final res = await apiClient.dio.post(
      '/rfid/generate',
      data: {
        'variantId': variantId,
        'qty': qty,
        'batchRef': batchRef,
        'note': ?note,
      },
    );
    return Map<String, dynamic>.from(res.data['data'] as Map);
  }

  /// Generated-vs-scanned tally for a batch, grouped by variant.
  Future<Map<String, dynamic>> getBatchTally(String batchRef) async {
    final res = await apiClient.dio.get(
      '/rfid/generate',
      queryParameters: {'batchRef': batchRef},
    );
    return Map<String, dynamic>.from(res.data['data'] as Map);
  }

  /// Internal checkpoint/collection summary for security or the warehouse
  /// counter — not customer-facing.
  Future<Map<String, dynamic>> getBatchCheckpoint(String batchRef) async {
    final res = await apiClient.dio.get('/rfid/batches/$batchRef/checkpoint');
    return Map<String, dynamic>.from(res.data['data'] as Map);
  }

  /// Posts the scanned quantity of a GRN batch into warehouse stock at
  /// [locationId]. Idempotent server-side per batchRef.
  Future<Map<String, dynamic>> receiveBatch({
    required String batchRef,
    required String locationId,
  }) async {
    final res = await apiClient.dio.post(
      '/rfid/batches/$batchRef/receive',
      data: {'locationId': locationId},
    );
    return Map<String, dynamic>.from(res.data['data'] as Map);
  }

  Future<Map<String, dynamic>> retireTag({
    required String tagId,
    String status = 'RETIRED',
    required String reason,
  }) async {
    final res = await apiClient.dio.patch(
      '/rfid/tags/$tagId',
      data: {'action': 'retire', 'status': status, 'reason': reason},
    );
    return Map<String, dynamic>.from(res.data['data'] as Map);
  }

  Future<Map<String, dynamic>> replaceTag({
    required String tagId,
    required String newEpc,
    required String reason,
  }) async {
    final res = await apiClient.dio.patch(
      '/rfid/tags/$tagId',
      data: {'action': 'replace', 'newEpc': newEpc, 'reason': reason},
    );
    return Map<String, dynamic>.from(res.data['data'] as Map);
  }

  Future<List<Map<String, dynamic>>> lookupTags({
    String? epc,
    List<String>? epcs,
  }) async {
    final res = await apiClient.dio.get(
      '/rfid/tags',
      queryParameters: {
        if (epc != null && epc.isNotEmpty) 'epc': epc,
        if (epcs != null && epcs.isNotEmpty) 'epcs': epcs.join(','),
      },
    );
    final list = res.data['data']['tags'] as List<dynamic>? ?? [];
    return list.map((e) => Map<String, dynamic>.from(e as Map)).toList();
  }

  Future<Map<String, dynamic>> startSession({
    required String purpose,
    required String locationId,
    String? transferId,
    String? readerDeviceId,
  }) async {
    final res = await apiClient.dio.post(
      '/rfid/sessions',
      data: {
        'purpose': purpose,
        'locationId': locationId,
        'transferId': ?transferId,
        'readerDeviceId': ?readerDeviceId,
      },
    );
    return Map<String, dynamic>.from(res.data['data']['session'] as Map);
  }

  Future<Map<String, dynamic>> ingestReads({
    required String sessionId,
    required List<RfidTagRead> reads,
  }) async {
    final res = await apiClient.dio.post(
      '/rfid/sessions/$sessionId/reads',
      data: {'reads': reads.map((r) => r.toJson()).toList()},
    );
    return Map<String, dynamic>.from(res.data['data'] as Map);
  }

  Future<void> closeSession({
    required String sessionId,
    String status = 'COMMITTED',
  }) async {
    await apiClient.dio.patch(
      '/rfid/sessions/$sessionId/reads',
      data: {'status': status},
    );
  }

  Future<Map<String, dynamic>> dispatchTransfer({
    required String transferId,
    required String idempotencyKey,
  }) async {
    final payload = {'action': 'dispatch', 'useInTransit': true};
    try {
      final res = await apiClient.dio.patch(
        '/transfers/$transferId',
        data: payload,
        options: Options(headers: {'X-Idempotency-Key': idempotencyKey}),
      );
      return Map<String, dynamic>.from(res.data as Map);
    } on DioException catch (e) {
      if (_isTransientNetworkError(e)) {
        await offlineQueue.enqueue(
          OfflineSyncJob(
            clientUuid: idempotencyKey,
            method: 'PATCH',
            path: '/transfers/$transferId',
            payload: payload,
            idempotencyKey: idempotencyKey,
            createdAt: DateTime.now(),
          ),
        );
      }
      rethrow;
    }
  }

  Future<Map<String, dynamic>> receiveTransfer({
    required String transferId,
    required List<Map<String, dynamic>> receivedItems,
    String? discrepancyNote,
    required String idempotencyKey,
  }) async {
    final payload = {
      'action': 'receive',
      'receivedItems': receivedItems,
      'discrepancyNote': ?discrepancyNote,
    };
    try {
      final res = await apiClient.dio.patch(
        '/transfers/$transferId',
        data: payload,
        options: Options(headers: {'X-Idempotency-Key': idempotencyKey}),
      );
      return Map<String, dynamic>.from(res.data as Map);
    } on DioException catch (e) {
      if (_isTransientNetworkError(e)) {
        await offlineQueue.enqueue(
          OfflineSyncJob(
            clientUuid: idempotencyKey,
            method: 'PATCH',
            path: '/transfers/$transferId',
            payload: payload,
            idempotencyKey: idempotencyKey,
            createdAt: DateTime.now(),
          ),
        );
      }
      rethrow;
    }
  }

  Future<Map<String, dynamic>> createAndSubmitStockAudit({
    required String locationId,
    String? sessionId,
    String? note,
  }) async {
    final createRes = await apiClient.dio.post(
      '/stock-audits',
      data: {'locationId': locationId, 'sessionId': ?sessionId, 'note': ?note},
    );
    final audit = Map<String, dynamic>.from(
      createRes.data['data']['audit'] as Map,
    );
    final submitRes = await apiClient.dio.patch(
      '/stock-audits/${audit['id']}',
      data: {'action': 'submit'},
    );
    return Map<String, dynamic>.from(submitRes.data['data']['audit'] as Map);
  }

  Future<int> flushOfflineQueue() async {
    return offlineQueue.flush((job) async {
      await apiClient.dio.request(
        job.path,
        data: job.payload,
        options: Options(
          method: job.method,
          headers: {'X-Idempotency-Key': job.idempotencyKey},
        ),
      );
    });
  }
}
