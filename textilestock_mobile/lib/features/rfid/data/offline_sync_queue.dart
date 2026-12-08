import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

class OfflineSyncJob {
  final String clientUuid;
  final String method;
  final String path;
  final Map<String, dynamic> payload;
  final String idempotencyKey;
  final DateTime createdAt;

  const OfflineSyncJob({
    required this.clientUuid,
    required this.method,
    required this.path,
    required this.payload,
    required this.idempotencyKey,
    required this.createdAt,
  });

  Map<String, dynamic> toJson() => {
        'clientUuid': clientUuid,
        'method': method,
        'path': path,
        'payload': payload,
        'idempotencyKey': idempotencyKey,
        'createdAt': createdAt.toIso8601String(),
      };

  factory OfflineSyncJob.fromJson(Map<String, dynamic> json) => OfflineSyncJob(
        clientUuid: json['clientUuid'] as String,
        method: json['method'] as String,
        path: json['path'] as String,
        payload: Map<String, dynamic>.from(json['payload'] as Map),
        idempotencyKey: json['idempotencyKey'] as String,
        createdAt: DateTime.parse(json['createdAt'] as String),
      );
}

/// Persistent offline queue backed by SharedPreferences for warehouse/shop dead zones.
class OfflineSyncQueue {
  static const _storageKey = 'madeena_rfid_offline_queue_v1';

  Future<List<OfflineSyncJob>> loadAll() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_storageKey);
    if (raw == null || raw.isEmpty) return [];
    final list = jsonDecode(raw) as List<dynamic>;
    return list
        .map((e) => OfflineSyncJob.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }

  Future<void> enqueue(OfflineSyncJob job) async {
    final jobs = await loadAll();
    jobs.add(job);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_storageKey, jsonEncode(jobs.map((j) => j.toJson()).toList()));
  }

  Future<void> removeById(String clientUuid) async {
    final jobs = await loadAll();
    jobs.removeWhere((j) => j.clientUuid == clientUuid);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_storageKey, jsonEncode(jobs.map((j) => j.toJson()).toList()));
  }

  Future<int> flush(
    Future<void> Function(OfflineSyncJob job) executor,
  ) async {
    final jobs = await loadAll();
    int flushed = 0;
    for (final job in jobs) {
      try {
        await executor(job);
        await removeById(job.clientUuid);
        flushed++;
      } catch (_) {
        // Stop on first network/server error to preserve FIFO order
        break;
      }
    }
    return flushed;
  }
}
