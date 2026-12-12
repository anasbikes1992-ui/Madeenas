import 'dart:async';
import 'dart:math';
import 'package:flutter/services.dart';

class RfidTagRead {
  final String epc;
  final int? rssi;
  final DateTime timestamp;

  const RfidTagRead({required this.epc, this.rssi, required this.timestamp});

  Map<String, dynamic> toJson() => {'epc': epc, if (rssi != null) 'rssi': rssi};
}

class PairedReaderDevice {
  final String name;
  final String address;

  const PairedReaderDevice({required this.name, required this.address});
}

abstract class RfidReaderService {
  Stream<RfidTagRead> get tagStream;
  bool get isConnected;
  bool get isScanning;
  int get powerDbm;
  String? get connectedAddress;

  Future<List<PairedReaderDevice>> listPairedReaders();
  Future<void> connect(String address);
  Future<void> disconnect();
  Future<void> startInventory();
  Future<void> stopInventory();
  Future<void> setPower(int dbm);
}

/// Native Android MethodChannel/EventChannel reader service.
class AndroidRfidReaderService implements RfidReaderService {
  static const _cmd = MethodChannel('com.madeena.tex/rfid_cmd');
  static const _stream = EventChannel('com.madeena.tex/rfid_stream');

  final _controller = StreamController<RfidTagRead>.broadcast();
  StreamSubscription? _nativeSub;
  bool _connected = false;
  bool _scanning = false;
  int _power = 26;
  String? _address;

  @override
  Stream<RfidTagRead> get tagStream => _controller.stream;
  @override
  bool get isConnected => _connected;
  @override
  bool get isScanning => _scanning;
  @override
  int get powerDbm => _power;
  @override
  String? get connectedAddress => _address;

  @override
  Future<List<PairedReaderDevice>> listPairedReaders() async {
    final res = await _cmd.invokeListMethod<dynamic>('listPairedReaders');
    return (res ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .map(
          (m) => PairedReaderDevice(
            name: m['name'] as String? ?? 'Reader',
            address: m['address'] as String? ?? '',
          ),
        )
        .toList();
  }

  @override
  Future<void> connect(String address) async {
    await _cmd.invokeMethod('connect', {'address': address});
    _connected = true;
    _address = address;
    _nativeSub ??= _stream.receiveBroadcastStream().listen((event) {
      if (event is Map) {
        final epc = (event['epc'] as String? ?? '').trim().toUpperCase();
        if (epc.isNotEmpty) {
          _controller.add(
            RfidTagRead(
              epc: epc,
              rssi: event['rssi'] as int?,
              timestamp: DateTime.now(),
            ),
          );
        }
      }
    });
  }

  @override
  Future<void> disconnect() async {
    await _cmd.invokeMethod('disconnect');
    _scanning = false;
    _connected = false;
    _address = null;
  }

  @override
  Future<void> startInventory() async {
    await _cmd.invokeMethod('startInventory');
    _scanning = true;
  }

  @override
  Future<void> stopInventory() async {
    await _cmd.invokeMethod('stopInventory');
    _scanning = false;
  }

  @override
  Future<void> setPower(int dbm) async {
    final updated = await _cmd.invokeMethod<int>('setPower', {'powerDbm': dbm});
    _power = updated ?? dbm;
  }
}

/// Deterministic mock reader for pilot UI & workflow testing without hardware.
class MockRfidReaderService implements RfidReaderService {
  final _controller = StreamController<RfidTagRead>.broadcast();
  final _rng = Random();
  Timer? _timer;
  bool _connected = false;
  bool _scanning = false;
  int _power = 26;
  String? _address;

  static final List<String> _sampleEpcs = List.generate(
    30,
    (i) => 'E2801160600002049B32${(i + 1).toString().padLeft(4, '0')}',
  );

  @override
  Stream<RfidTagRead> get tagStream => _controller.stream;
  @override
  bool get isConnected => _connected;
  @override
  bool get isScanning => _scanning;
  @override
  int get powerDbm => _power;
  @override
  String? get connectedAddress => _address;

  @override
  Future<List<PairedReaderDevice>> listPairedReaders() async => const [
    PairedReaderDevice(
      name: 'Mock UHF Handheld (Pilot Simulator)',
      address: '00:11:22:33:44:55',
    ),
  ];

  @override
  Future<void> connect(String address) async {
    _connected = true;
    _address = address;
  }

  @override
  Future<void> disconnect() async {
    await stopInventory();
    _connected = false;
    _address = null;
  }

  @override
  Future<void> startInventory() async {
    if (!_connected) {
      await connect('00:11:22:33:44:55');
    }
    _scanning = true;
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(milliseconds: 220), (_) {
      if (!_scanning) return;
      final epc = _sampleEpcs[_rng.nextInt(_sampleEpcs.length)];
      _controller.add(
        RfidTagRead(
          epc: epc,
          rssi: -45 - _rng.nextInt(30),
          timestamp: DateTime.now(),
        ),
      );
    });
  }

  @override
  Future<void> stopInventory() async {
    _scanning = false;
    _timer?.cancel();
    _timer = null;
  }

  @override
  Future<void> setPower(int dbm) async {
    _power = dbm.clamp(5, 30);
  }
}
