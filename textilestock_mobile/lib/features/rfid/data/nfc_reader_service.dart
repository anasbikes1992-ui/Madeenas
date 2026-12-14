import 'dart:async';
import 'dart:convert';
import 'dart:math';
import 'dart:typed_data';
import 'package:ndef_record/ndef_record.dart';
import 'package:nfc_manager/nfc_manager.dart';
import 'package:nfc_manager/nfc_manager_android.dart';

import 'rfid_reader_service.dart';

/// Built-in Phone NFC tap-to-scan reader implementing [RfidReaderService].
///
/// Reads NTAG213/215/216 and ISO-14443/15693/18092 tags using the device's
/// onboard NFC chip. If an NDEF text record is present, its payload is used as
/// the EPC; if the sticker is blank (either NDEF-formatted or factory-blank
/// NdefFormatable), a stable `NFC-<HEX>` token is written once and reused on
/// every subsequent scan; otherwise falls back to the hardware UID.
class NfcRfidReaderService implements RfidReaderService {
  final _controller = StreamController<RfidTagRead>.broadcast();
  bool _connected = false;
  bool _scanning = false;
  bool _handlingTag = false;
  int _power = 26;
  String? _lastEpc;
  DateTime? _lastEmitAt;

  @override
  Stream<RfidTagRead> get tagStream => _controller.stream;

  @override
  bool get isConnected => _connected;

  @override
  bool get isScanning => _scanning;

  @override
  int get powerDbm => _power;

  @override
  String? get connectedAddress => _connected ? 'PHONE-NFC' : null;

  @override
  Future<List<PairedReaderDevice>> listPairedReaders() async {
    final availability = await NfcManager.instance.checkAvailability();
    if (availability == NfcAvailability.unsupported) {
      return const [];
    }
    return [
      PairedReaderDevice(
        name: availability == NfcAvailability.enabled
            ? 'Built-in Phone NFC (Ready)'
            : 'Built-in Phone NFC (Disabled in Settings)',
        address: 'PHONE-NFC',
      ),
    ];
  }

  @override
  Future<void> connect(String address) async {
    final availability = await NfcManager.instance.checkAvailability();
    if (availability == NfcAvailability.unsupported) {
      throw StateError('This device does not support NFC.');
    }
    if (availability == NfcAvailability.disabled) {
      throw StateError('NFC is turned off. Enable NFC in device settings.');
    }
    _connected = true;
  }

  @override
  Future<void> disconnect() async {
    await stopInventory();
    _connected = false;
  }

  @override
  Future<void> startInventory() async {
    if (!_connected) {
      await connect('PHONE-NFC');
    }
    if (_scanning) return;
    _scanning = true;

    await NfcManager.instance.startSession(
      pollingOptions: {
        NfcPollingOption.iso14443,
        NfcPollingOption.iso15693,
        NfcPollingOption.iso18092,
      },
      alertMessageIos: 'Hold fabric NFC tag near the top of your device',
      invalidateAfterFirstReadIos: false,
      onDiscovered: (NfcTag tag) async {
        // Prevent concurrent NDEF write races when holding a sticker against the antenna.
        if (_handlingTag) return;
        _handlingTag = true;
        try {
          final epc = await _resolveStableIdentifier(tag);
          if (epc == null || epc.isEmpty) return;

          final now = DateTime.now();
          if (_lastEpc == epc &&
              _lastEmitAt != null &&
              now.difference(_lastEmitAt!) < const Duration(milliseconds: 1400)) {
            return;
          }
          _lastEpc = epc;
          _lastEmitAt = now;

          _controller.add(RfidTagRead(epc: epc, rssi: -35, timestamp: now));
        } finally {
          _handlingTag = false;
        }
      },
    );
  }

  @override
  Future<void> stopInventory() async {
    if (!_scanning) return;
    _scanning = false;
    _handlingTag = false;
    try {
      await NfcManager.instance.stopSession();
    } catch (_) {
      // Ignore if session was already invalidated by OS.
    }
  }

  @override
  Future<void> setPower(int dbm) async {
    _power = dbm.clamp(5, 30);
  }

  /// Resolves a stable identifier across scans:
  /// 1. Existing NDEF text record (fresh read or cached)
  /// 2. Write a new `NFC-<HEX>` NDEF text record (supporting both already-NDEF
  ///    and factory-blank NdefFormatable stickers)
  /// 3. Fallback to hardware UID (`NFC-<UID>`)
  Future<String?> _resolveStableIdentifier(NfcTag tag) async {
    final existingText = await _readNdefText(tag);
    if (existingText != null) return existingText;

    final written = await _writeStableToken(tag);
    if (written != null) return written;

    return _hardwareUid(tag);
  }

  Future<String?> _readNdefText(NfcTag tag) async {
    try {
      final ndef = NdefAndroid.from(tag);
      if (ndef == null) return null;
      NdefMessage? msg = ndef.cachedNdefMessage;
      if (msg == null || msg.records.isEmpty) {
        try {
          msg = await ndef.getNdefMessage();
        } catch (_) {
          // Blank tag or read unsupported — continue to write path.
        }
      }
      if (msg == null) return null;
      for (final record in msg.records) {
        if (record.payload.isEmpty) continue;
        final isText = record.type.length == 1 && record.type.first == 0x54;
        final bytes = isText && record.payload.length > 1
            ? record.payload.sublist(1 + (record.payload.first & 0x3F))
            : record.payload;
        final decoded = utf8.decode(bytes, allowMalformed: true).trim();
        if (decoded.isNotEmpty) return decoded.toUpperCase();
      }
    } catch (_) {
      // Fall back below.
    }
    return null;
  }

  NdefMessage _buildTextMessage(String token) {
    final lang = utf8.encode('en');
    final text = utf8.encode(token);
    final payload = Uint8List.fromList([lang.length, ...lang, ...text]);
    final record = NdefRecord(
      typeNameFormat: TypeNameFormat.wellKnown,
      type: Uint8List.fromList([0x54]), // 'T'
      identifier: Uint8List(0),
      payload: payload,
    );
    return NdefMessage(records: [record]);
  }

  Future<String?> _writeStableToken(NfcTag tag) async {
    final token = 'NFC-${_randomHex(10)}';
    final message = _buildTextMessage(token);

    // Path A: Tag is already NDEF-formatted and writable.
    try {
      final ndef = NdefAndroid.from(tag);
      if (ndef != null && ndef.isWritable) {
        if (message.byteLength <= ndef.maxSize) {
          await ndef.writeNdefMessage(message);
          return token;
        }
      }
    } catch (_) {
      // Try NdefFormatable below.
    }

    // Path B: Factory-blank sticker that needs initial NDEF formatting.
    try {
      final formatable = NdefFormatableAndroid.from(tag);
      if (formatable != null) {
        await formatable.format(message);
        return token;
      }
    } catch (_) {
      // Tag is read-only or incompatible — fall back to hardware UID.
    }

    return null;
  }

  String? _hardwareUid(NfcTag tag) {
    try {
      final androidTag = NfcTagAndroid.from(tag);
      if (androidTag != null && androidTag.id.isNotEmpty) {
        final hex = androidTag.id
            .map((b) => b.toRadixString(16).padLeft(2, '0'))
            .join()
            .toUpperCase();
        return 'NFC-$hex';
      }
    } catch (_) {
      // Ignore non-Android tag objects.
    }
    return null;
  }

  static final Random _rng = Random.secure();

  String _randomHex(int bytes) {
    return List.generate(
      bytes,
      (_) => _rng.nextInt(256).toRadixString(16).padLeft(2, '0'),
    ).join().toUpperCase();
  }
}
