import 'dart:async';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show PlatformException;
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/theme/app_colors.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../../core/di/app_scope.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_state.dart';
import '../../../inventory/presentation/screens/scanner_screen.dart';
import '../../data/nfc_reader_service.dart';
import '../../data/rfid_reader_service.dart';
import '../../data/rfid_repository.dart';

enum _ReaderMode { mock, nfc, uhfBluetooth }

class RfidHubScreen extends StatefulWidget {
  const RfidHubScreen({super.key});

  @override
  State<RfidHubScreen> createState() => _RfidHubScreenState();
}

class _RfidHubScreenState extends State<RfidHubScreen> {
  RfidReaderService? _readerInstance;
  _ReaderMode _readerMode = _ReaderMode.mock;
  bool _isScanning = false;
  bool _isConnected = false;
  int _powerDbm = 26;
  String? _locationCode;
  String? _selectedLocationId;
  String? _statusMsg;
  int _pendingOffline = 0;

  List<Map<String, dynamic>> _locations = [];
  List<Map<String, dynamic>> _transfers = [];
  Map<String, dynamic>? _activeTransfer;
  Map<String, Map<String, dynamic>> _resolvedTags = {};

  // Active GRN tag-generation batch: once set, every newly-detected
  // unassigned EPC is auto-bound to this variant/batch (no per-tag dialog).
  String? _activeBatchRef;
  String? _activeBatchVariantId;
  String? _activeBatchSku;
  Map<String, dynamic>? _batchTally;
  final Set<String> _autoBindingEpcs = {};

  final Map<String, _DetectedTag> _detected = {};
  StreamSubscription<RfidTagRead>? _sub;

  RfidReaderService get _reader => _readerInstance!;
  RfidRepository get _repo => RfidRepository(AppScope.of(context));

  String? get _myLocationId {
    final auth = context.read<AuthBloc>().state;
    if (auth is! AuthAuthenticated) return null;
    return auth.user['locationId'] as String?;
  }

  @override
  void initState() {
    super.initState();
    _attachReader(_ReaderMode.mock, updateUi: false);
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadInitialData());
  }

  Future<void> _attachReader(_ReaderMode mode, {bool updateUi = true}) async {
    await _sub?.cancel();
    await _readerInstance?.disconnect();

    final RfidReaderService next = switch (mode) {
      _ReaderMode.mock => MockRfidReaderService(),
      _ReaderMode.nfc => NfcRfidReaderService(),
      _ReaderMode.uhfBluetooth => AndroidRfidReaderService(),
    };
    _readerInstance = next;
    _sub = next.tagStream.listen((read) {
      if (!mounted) return;
      setState(() {
        final prev = _detected[read.epc];
        _detected[read.epc] = _DetectedTag(
          epc: read.epc,
          rssi: read.rssi,
          count: (prev?.count ?? 0) + 1,
          lastSeen: read.timestamp,
        );
      });
      // Always attempt auto-bind while a GRN batch is active and this EPC
      // hasn't been resolved yet — even if the sticker was tapped earlier.
      if (_activeBatchRef != null &&
          !_resolvedTags.containsKey(read.epc) &&
          !_autoBindingEpcs.contains(read.epc)) {
        unawaited(_autoBindToActiveBatch(read.epc));
      } else if (_activeBatchRef == null &&
          !_resolvedTags.containsKey(read.epc)) {
        unawaited(_resolveDetectedEpcs());
      }
    });

    _readerMode = mode;
    _isConnected = next.isConnected;
    _isScanning = next.isScanning;
    if (updateUi && mounted) {
      setState(() {
        _statusMsg = switch (mode) {
          _ReaderMode.mock => 'Pilot Simulator active',
          _ReaderMode.nfc => 'Phone NFC mode selected — tap Connect & Scan',
          _ReaderMode.uhfBluetooth =>
            'UHF Bluetooth Handheld — hardware not yet integrated (no reader purchased; native bridge is a placeholder)',
        };
      });
    }
  }

  Future<void> _loadInitialData() async {
    await _refreshOfflineCount();
    try {
      final results = await Future.wait([
        _repo.listLocations(),
        _repo.listTransfers(status: 'APPROVED,DISPATCHED,IN_TRANSIT'),
      ]);
      if (!mounted) return;
      setState(() {
        _locations = results[0];
        _transfers = results[1];
        if (_locations.isNotEmpty && _selectedLocationId == null) {
          final myLocationId = _myLocationId;
          final mine = myLocationId == null
              ? null
              : _locations.where((l) => l['id'] == myLocationId).firstOrNull;
          final defaultLocation = mine ?? _locations.first;
          _selectedLocationId = defaultLocation['id'] as String?;
          _locationCode = defaultLocation['code'] as String?;
        }
        if (_activeTransfer != null) {
          final updated = _transfers
              .where((t) => t['id'] == _activeTransfer!['id'])
              .firstOrNull;
          _activeTransfer = updated;
        }
      });
    } catch (_) {
      if (mounted) {
        setState(
          () => _statusMsg = 'Offline mode — using local reader & queue',
        );
      }
    }
  }

  Future<void> _refreshOfflineCount() async {
    if (!mounted) return;
    final jobs = await _repo.offlineQueue.loadAll();
    if (mounted) setState(() => _pendingOffline = jobs.length);
  }

  Future<void> _toggleConnect() async {
    if (_isConnected) {
      await _reader.disconnect();
      if (mounted) {
        setState(() {
          _isConnected = false;
          _isScanning = false;
          _statusMsg = 'Reader disconnected';
        });
      }
      return;
    }

    final devices = await _reader.listPairedReaders();
    if (!mounted) return;
    if (devices.isEmpty) {
      setState(() => _statusMsg = 'No paired Bluetooth RFID readers found');
      return;
    }

    try {
      await _reader.connect(devices.first.address);
      if (mounted) {
        setState(() {
          _isConnected = _reader.isConnected;
          _statusMsg = 'Connected: ${devices.first.name}';
        });
      }
    } catch (e) {
      if (mounted) setState(() => _statusMsg = _readerErrorMessage(e));
    }
  }

  Future<void> _toggleScan() async {
    if (_isScanning) {
      await _reader.stopInventory();
      if (mounted) setState(() => _isScanning = false);
      await _resolveDetectedEpcs();
      return;
    }

    if (!_reader.isConnected) {
      await _toggleConnect();
    }
    if (!_reader.isConnected) return;

    try {
      await _reader.startInventory();
      if (mounted) setState(() => _isScanning = true);
    } catch (e) {
      if (mounted) setState(() => _statusMsg = _readerErrorMessage(e));
    }
  }

  /// Surfaces a native PlatformException's message as-is (e.g. "UHF
  /// Bluetooth hardware integration is not yet implemented"); falls back to
  /// a generic message for anything else so a raw exception is never shown.
  String _readerErrorMessage(Object e) {
    debugPrint('RFID reader error: $e');
    if (e is PlatformException) {
      return e.message ?? 'Reader error: ${e.code}';
    }
    return 'Reader error: $e';
  }

  Future<void> _resolveDetectedEpcs() async {
    if (_detected.isEmpty) return;
    try {
      final tags = await _repo.lookupTags(epcs: _detected.keys.toList());
      if (!mounted) return;
      setState(() {
        _resolvedTags = {for (final t in tags) (t['epc'] as String): t};
        _statusMsg = 'Resolved ${tags.length}/${_detected.length} EPCs';
      });
    } catch (_) {
      // Keep raw EPCs visible if offline
    }
  }

  Future<void> _scanLocationQr() async {
    final code = await Navigator.push<String>(
      context,
      MaterialPageRoute(
        builder: (_) => const ScannerScreen(returnResult: true),
      ),
    );
    if (code != null && mounted) {
      final match = _locations
          .where(
            (l) => (l['code'] as String?)?.toUpperCase() == code.toUpperCase(),
          )
          .firstOrNull;
      setState(() {
        _locationCode = code;
        if (match != null) _selectedLocationId = match['id'] as String?;
        _statusMsg = 'Active Location QR: $code';
      });
    }
  }

  /// Auto-captures a freshly-scanned EPC as the token for the active GRN
  /// batch's variant — no manual SKU picker, matching "just scan and it
  /// auto captures the sticker as the token for that product/variant".
  Future<void> _autoBindToActiveBatch(String epc) async {
    final variantId = _activeBatchVariantId;
    final batchRef = _activeBatchRef;
    if (variantId == null || batchRef == null) return;
    if (_resolvedTags.containsKey(epc) || _autoBindingEpcs.contains(epc)) {
      return;
    }
    _autoBindingEpcs.add(epc);
    try {
      await _repo.assignTag(epc: epc, variantId: variantId, batchRef: batchRef);
      await _resolveDetectedEpcs();
      await _refreshBatchTally();
      if (mounted) {
        final skuLabel = _activeBatchSku ?? 'variant';
        setState(() => _statusMsg = 'Bound $epc → $skuLabel ($batchRef)');
      }
    } on DioException catch (e) {
      final serverMsg =
          (e.response?.data is Map ? e.response?.data['error'] : null);
      final readable = serverMsg is Map
          ? (serverMsg['message']?.toString() ?? e.message ?? 'Bind failed')
          : (serverMsg?.toString() ?? e.message ?? 'Bind failed');
      if (mounted) setState(() => _statusMsg = 'Auto-capture: $readable');
    } catch (e) {
      if (mounted) setState(() => _statusMsg = 'Auto-capture failed: $e');
    } finally {
      _autoBindingEpcs.remove(epc);
    }
  }

  Future<void> _refreshBatchTally() async {
    final batchRef = _activeBatchRef;
    if (batchRef == null) return;
    try {
      final tally = await _repo.getBatchTally(batchRef);
      if (mounted) setState(() => _batchTally = tally);
    } catch (_) {
      // Keep last-known tally if offline
    }
  }

  Future<void> _openGenerateBatchDialog() async {
    List<Map<String, dynamic>> variants = [];
    try {
      variants = await _repo.listVariants();
    } catch (_) {
      if (mounted) {
        setState(
          () => _statusMsg = 'Connect to network to load SKUs for tagging',
        );
      }
      return;
    }
    if (!mounted || variants.isEmpty) return;

    String selectedVariantId = variants.first['id'] as String;
    final batchCtrl = TextEditingController(text: _activeBatchRef ?? '');
    final qtyCtrl = TextEditingController(text: '1');

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Generate Tags for GRN Batch'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              TextField(
                controller: batchCtrl,
                decoration: const InputDecoration(
                  labelText: 'Packing list / batch ref',
                ),
              ),
              const SizedBox(height: 8),
              DropdownButtonFormField<String>(
                initialValue: selectedVariantId,
                isExpanded: true,
                items: variants.map((v) {
                  final prod = (v['product'] as Map?)?['name'] ?? '';
                  return DropdownMenuItem(
                    value: v['id'] as String,
                    child: Text(
                      '${v['sku']} · $prod (${v['colorName']})',
                      overflow: TextOverflow.ellipsis,
                    ),
                  );
                }).toList(),
                onChanged: (val) => setDialogState(
                  () => selectedVariantId = val ?? selectedVariantId,
                ),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: qtyCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'Quantity of stickers to generate',
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Generate'),
            ),
          ],
        ),
      ),
    );

    final qty = int.tryParse(qtyCtrl.text.trim()) ?? 0;
    final batchRef = batchCtrl.text.trim();
    if (confirmed != true || qty < 1 || batchRef.isEmpty) return;

    final skuLabel =
        variants.firstWhere((v) => v['id'] == selectedVariantId)['sku']
            as String?;
    try {
      await _repo.generateTags(
        variantId: selectedVariantId,
        qty: qty,
        batchRef: batchRef,
      );
      if (!mounted) return;
      setState(() {
        _activeBatchRef = batchRef;
        _activeBatchVariantId = selectedVariantId;
        _activeBatchSku = skuLabel;
        _statusMsg = 'Generated $qty tag(s) for batch $batchRef — scan now';
      });
      await _refreshBatchTally();
    } catch (e) {
      if (mounted) setState(() => _statusMsg = 'Generate failed: $e');
    }
  }

  /// Re-attaches to a GRN batch that was already generated in a previous
  /// session (e.g. after navigating away and back) without creating
  /// duplicate PENDING tags the way re-running Generate would.
  Future<void> _openResumeBatchDialog() async {
    final batchCtrl = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Resume GRN Batch'),
        content: TextField(
          controller: batchCtrl,
          decoration: const InputDecoration(
            labelText: 'Packing list / batch ref',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Resume'),
          ),
        ],
      ),
    );

    final batchRef = batchCtrl.text.trim();
    if (confirmed != true || batchRef.isEmpty) return;

    try {
      final tally = await _repo.getBatchTally(batchRef);
      final variants =
          (tally['variants'] as List?)?.cast<Map<String, dynamic>>() ?? [];
      if (variants.isEmpty) {
        if (mounted) {
          setState(() => _statusMsg = 'No tags found for batch $batchRef');
        }
        return;
      }
      final first = variants.first;
      if (!mounted) return;
      setState(() {
        _activeBatchRef = batchRef;
        _activeBatchVariantId = first['variantId'] as String?;
        _activeBatchSku = first['sku'] as String?;
        _batchTally = tally;
        _statusMsg = 'Resumed batch $batchRef';
      });
    } catch (e) {
      if (mounted) setState(() => _statusMsg = 'Resume failed: $e');
    }
  }

  Future<void> _openCheckpointReceipt() async {
    final batchRef = _activeBatchRef;
    if (batchRef == null) return;
    try {
      final receipt = await _repo.getBatchCheckpoint(batchRef);
      if (!mounted) return;
      final variants = (receipt['variants'] as List<dynamic>? ?? [])
          .map((e) => Map<String, dynamic>.from(e as Map))
          .toList();
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text('Checkpoint — Batch $batchRef'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  receipt['fullyTallied'] == true
                      ? 'Tallied ✓ ${receipt['totalScanned']}/${receipt['totalGenerated']}'
                      : 'NOT fully tallied: ${receipt['totalScanned']}/${receipt['totalGenerated']}',
                  style: TextStyle(
                    fontWeight: FontWeight.bold,
                    color: receipt['fullyTallied'] == true
                        ? Colors.green.shade700
                        : Colors.red.shade700,
                  ),
                ),
                const SizedBox(height: 8),
                ...variants.map(
                  (v) => Text(
                    '${v['sku']} (${v['productName']}): ${v['scanned']}/${v['generated']}',
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  'Staff: ${(receipt['staff'] as List?)?.join(', ') ?? '-'}',
                ),
                const Text(
                  '\nFor internal security/counter checkpoint only — not for customers.',
                  style: TextStyle(fontSize: 11, color: Colors.grey),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Close'),
            ),
          ],
        ),
      );
    } catch (e) {
      if (mounted) setState(() => _statusMsg = 'Checkpoint load failed: $e');
    }
  }

  /// Posts the scanned (ACTIVE) count of the active GRN batch into warehouse
  /// stock at the selected location. RFID generate/scan only tags assets —
  /// this is the step that actually adds quantity, mirroring a Stock In.
  Future<void> _receiveBatchToStock() async {
    final batchRef = _activeBatchRef;
    final locationId = _selectedLocationId;
    if (batchRef == null) return;
    if (locationId == null) {
      setState(() => _statusMsg = 'Select a location before receiving stock');
      return;
    }

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Receive into Stock'),
        content: Text(
          'Add the scanned quantity of batch $batchRef to ${_locationCode ?? 'this location'}? '
          'This cannot be undone.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Receive'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    try {
      await _repo.receiveBatch(batchRef: batchRef, locationId: locationId);
      if (!mounted) return;
      setState(() {
        _statusMsg =
            'Batch $batchRef received into stock at ${_locationCode ?? locationId}';
        _activeBatchRef = null;
        _activeBatchVariantId = null;
        _activeBatchSku = null;
        _batchTally = null;
      });
    } catch (e) {
      if (mounted) setState(() => _statusMsg = 'Receive failed: $e');
    }
  }

  Future<void> _openAssignDialog(String epc) async {
    List<Map<String, dynamic>> variants = [];
    try {
      variants = await _repo.listVariants();
    } catch (_) {
      if (mounted) {
        setState(
          () => _statusMsg = 'Connect to network to load SKUs for tagging',
        );
      }
      return;
    }
    if (!mounted) return;
    if (variants.isEmpty) {
      setState(() => _statusMsg = 'No active product variants found to bind');
      return;
    }

    String selectedVariantId = variants.first['id'] as String;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Assign RFID EPC to SKU'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'EPC: $epc',
                style: const TextStyle(fontFamily: 'monospace', fontSize: 12),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: selectedVariantId,
                isExpanded: true,
                items: variants.map((v) {
                  final prod = (v['product'] as Map?)?['name'] ?? '';
                  return DropdownMenuItem(
                    value: v['id'] as String,
                    child: Text(
                      '${v['sku']} · $prod (${v['colorName']})',
                      overflow: TextOverflow.ellipsis,
                    ),
                  );
                }).toList(),
                onChanged: (val) => setDialogState(
                  () => selectedVariantId = val ?? selectedVariantId,
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Assign'),
            ),
          ],
        ),
      ),
    );

    if (confirmed == true) {
      try {
        await _repo.assignTag(epc: epc, variantId: selectedVariantId);
        await _resolveDetectedEpcs();
        if (mounted) setState(() => _statusMsg = 'Assigned $epc');
      } catch (e) {
        if (mounted) setState(() => _statusMsg = 'Assign failed: $e');
      }
    }
  }

  Future<void> _openManageTagDialog(Map<String, dynamic> tag) async {
    final tagId = tag['id'] as String;
    final epc = tag['epc'] as String;
    String action = 'retire';
    String retireStatus = 'RETIRED';
    final reasonCtrl = TextEditingController(text: 'Tag damaged / replaced');
    final newEpcCtrl = TextEditingController();

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Manage RFID Tag'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'EPC: $epc',
                  style: const TextStyle(fontFamily: 'monospace', fontSize: 12),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: action,
                  decoration: const InputDecoration(labelText: 'Action'),
                  items: const [
                    DropdownMenuItem(
                      value: 'retire',
                      child: Text('Retire / Lost / Damaged'),
                    ),
                    DropdownMenuItem(
                      value: 'replace',
                      child: Text('Replace with New EPC'),
                    ),
                  ],
                  onChanged: (v) =>
                      setDialogState(() => action = v ?? 'retire'),
                ),
                const SizedBox(height: 8),
                if (action == 'retire')
                  DropdownButtonFormField<String>(
                    initialValue: retireStatus,
                    decoration: const InputDecoration(labelText: 'Tag Status'),
                    items: const [
                      DropdownMenuItem(
                        value: 'RETIRED',
                        child: Text('RETIRED'),
                      ),
                      DropdownMenuItem(value: 'LOST', child: Text('LOST')),
                      DropdownMenuItem(
                        value: 'DAMAGED',
                        child: Text('DAMAGED'),
                      ),
                    ],
                    onChanged: (v) =>
                        setDialogState(() => retireStatus = v ?? 'RETIRED'),
                  )
                else
                  TextField(
                    controller: newEpcCtrl,
                    decoration: const InputDecoration(
                      labelText: 'New Replacement EPC',
                    ),
                  ),
                const SizedBox(height: 8),
                TextField(
                  controller: reasonCtrl,
                  decoration: const InputDecoration(labelText: 'Reason'),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );

    if (confirmed != true) {
      reasonCtrl.dispose();
      newEpcCtrl.dispose();
      return;
    }
    final trimmedReason = reasonCtrl.text.trim();
    final trimmedNewEpc = newEpcCtrl.text.trim();
    reasonCtrl.dispose();
    newEpcCtrl.dispose();

    if (action == 'replace' && trimmedNewEpc.isEmpty) {
      if (mounted) {
        setState(() => _statusMsg = 'Replacement EPC cannot be empty');
      }
      return;
    }

    try {
      if (action == 'retire') {
        await _repo.retireTag(
          tagId: tagId,
          status: retireStatus,
          reason: trimmedReason,
        );
      } else {
        await _repo.replaceTag(
          tagId: tagId,
          newEpc: trimmedNewEpc,
          reason: trimmedReason,
        );
      }
      await _resolveDetectedEpcs();
      if (mounted) setState(() => _statusMsg = 'Updated tag $epc');
    } catch (e) {
      if (mounted) setState(() => _statusMsg = 'Tag update failed: $e');
    }
  }

  Future<void> _recordTransferScanSession({
    required String purpose,
    required String locationId,
    required String transferId,
  }) async {
    if (_detected.isEmpty) return;
    try {
      final session = await _repo.startSession(
        purpose: purpose,
        locationId: locationId,
        transferId: transferId,
        readerDeviceId: _reader.connectedAddress,
      );
      final sessionId = session['id'] as String;
      await _repo.ingestReads(
        sessionId: sessionId,
        reads: _detected.values
            .map(
              (t) =>
                  RfidTagRead(epc: t.epc, rssi: t.rssi, timestamp: t.lastSeen),
            )
            .toList(),
      );
      await _repo.closeSession(sessionId: sessionId, status: 'COMMITTED');
    } catch (_) {
      // Non-blocking if offline; transfer mutation itself handles offline queue
    }
  }

  Future<void> _handleTransferAction() async {
    final transfer = _activeTransfer;
    if (transfer == null) return;
    final status = (transfer['status'] as String? ?? '').toUpperCase();
    final transferId = transfer['id'] as String;
    final idemKey = 'mob-$transferId-${DateTime.now().millisecondsSinceEpoch}';

    if (status == 'APPROVED') {
      final fromLocId = transfer['fromLocationId'] as String?;
      if (fromLocId != null) {
        await _recordTransferScanSession(
          purpose: 'DISPATCH',
          locationId: fromLocId,
          transferId: transferId,
        );
      }
      try {
        await _repo.dispatchTransfer(
          transferId: transferId,
          idempotencyKey: idemKey,
        );
        if (mounted) {
          setState(
            () => _statusMsg =
                'Transfer ${transfer['transferNo']} dispatched (IN_TRANSIT)',
          );
        }
        await _loadInitialData();
      } on DioException catch (e) {
        await _refreshOfflineCount();
        final msg = e.response?.data is Map
            ? (e.response!.data['error']?.toString() ?? e.message)
            : 'Queued offline dispatch for ${transfer['transferNo']}';
        if (mounted) setState(() => _statusMsg = msg);
      }
      return;
    }

    final items = (transfer['items'] as List<dynamic>? ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
    final detectedByVariant = <String, int>{};
    for (final epc in _detected.keys) {
      final tag = _resolvedTags[epc];
      if (tag != null && tag['status'] == 'ACTIVE') {
        final vId = tag['variantId'] as String?;
        if (vId != null) {
          detectedByVariant[vId] = (detectedByVariant[vId] ?? 0) + 1;
        }
      }
    }

    String? discrepancyNote;
    bool hasShortage = false;
    final receivedItems = items.map((item) {
      final vId = item['variantId'] as String;
      final expected = ((item['dispatchedQty'] ?? item['requestedQty']) as num)
          .toInt();
      final scanned = detectedByVariant[vId] ?? 0;
      final received = scanned > expected ? expected : scanned;
      if (received < expected) hasShortage = true;
      return <String, dynamic>{
        'itemId': item['id'],
        'receivedQty': received,
        if (received < expected)
          'discrepancyNote': 'RFID arrival scan $received/$expected',
      };
    }).toList();

    if (hasShortage && mounted) {
      final ctrl = TextEditingController(
        text: 'Shortage detected during RFID receiving scan',
      );
      final ok = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Discrepancy Detected'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'Scanned count is less than dispatched. Transfer will be marked DISPUTED for review.',
              ),
              const SizedBox(height: 12),
              TextField(
                controller: ctrl,
                decoration: const InputDecoration(
                  labelText: 'Discrepancy Reason',
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Confirm Discrepancy'),
            ),
          ],
        ),
      );
      if (ok != true) return;
      discrepancyNote = ctrl.text.trim();
    }

    final toLocId = transfer['toLocationId'] as String?;
    if (toLocId != null) {
      await _recordTransferScanSession(
        purpose: 'RECEIVE',
        locationId: toLocId,
        transferId: transferId,
      );
    }

    try {
      await _repo.receiveTransfer(
        transferId: transferId,
        receivedItems: receivedItems,
        discrepancyNote: discrepancyNote,
        idempotencyKey: idemKey,
      );
      if (mounted) {
        setState(() {
          _statusMsg = hasShortage
              ? 'Transfer ${transfer['transferNo']} marked DISPUTED'
              : 'Transfer ${transfer['transferNo']} RECEIVED';
        });
      }
      await _loadInitialData();
    } on DioException catch (e) {
      await _refreshOfflineCount();
      final msg = e.response?.data is Map
          ? (e.response!.data['error']?.toString() ?? e.message)
          : 'Queued offline receive for ${transfer['transferNo']}';
      if (mounted) setState(() => _statusMsg = msg);
    }
  }

  Future<void> _submitStockAudit() async {
    if (_selectedLocationId == null) {
      setState(() => _statusMsg = 'Select or scan a Location QR first');
      return;
    }
    try {
      final session = await _repo.startSession(
        purpose: 'AUDIT',
        locationId: _selectedLocationId!,
        readerDeviceId: _reader.connectedAddress,
      );
      final sessionId = session['id'] as String;
      if (_detected.isNotEmpty) {
        await _repo.ingestReads(
          sessionId: sessionId,
          reads: _detected.values
              .map(
                (t) => RfidTagRead(
                  epc: t.epc,
                  rssi: t.rssi,
                  timestamp: t.lastSeen,
                ),
              )
              .toList(),
        );
      }
      await _repo.closeSession(sessionId: sessionId, status: 'COMMITTED');
      final audit = await _repo.createAndSubmitStockAudit(
        locationId: _selectedLocationId!,
        sessionId: sessionId,
        note: 'Mobile RFID sweep (${_detected.length} unique EPCs)',
      );
      if (mounted) {
        setState(() {
          _detected.clear();
          _resolvedTags.clear();
          _statusMsg =
              'Submitted Audit ${audit['auditNo']} for manager approval';
        });
      }
    } catch (e) {
      if (mounted) setState(() => _statusMsg = 'Audit failed: $e');
    }
  }

  Future<void> _flushOffline() async {
    try {
      final flushed = await _repo.flushOfflineQueue();
      await _refreshOfflineCount();
      if (mounted) {
        setState(
          () => _statusMsg = 'Synced $flushed queued offline operation(s)',
        );
      }
    } catch (e) {
      if (mounted) {
        setState(() => _statusMsg = 'Offline sync failed: $e');
      }
    }
  }

  @override
  void dispose() {
    _sub?.cancel();
    _readerInstance?.stopInventory();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final tags = _detected.values.toList()
      ..sort((a, b) => b.lastSeen.compareTo(a.lastSeen));

    return DefaultTabController(
      length: 4,
      child: Scaffold(
        body: Column(
          children: [
            Container(
              color: AppColors.textPrimary,
              child: const TabBar(
                isScrollable: true,
                labelColor: AppColors.textOnPrimary,
                unselectedLabelColor: Colors.white60,
                indicatorColor: Color(0xFF1E7B59),
                tabs: [
                  Tab(text: 'Scan & Tag'),
                  Tab(text: 'Transfer'),
                  Tab(text: 'Audit'),
                  Tab(text: 'Settings'),
                ],
              ),
            ),
            if (_statusMsg != null)
              Container(
                width: double.infinity,
                color: Colors.blue.shade50,
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 8,
                ),
                child: Text(
                  _statusMsg!,
                  style: TextStyle(fontSize: 12, color: Colors.blue.shade900),
                ),
              ),
            Expanded(
              child: TabBarView(
                children: [
                  _buildScanTab(tags),
                  _buildTransferTab(),
                  _buildAuditTab(),
                  _buildSettingsTab(),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildScanTab(List<_DetectedTag> tags) {
    final tally = _batchTally;
    final totalGenerated = tally?['totalGenerated'] as int? ?? 0;
    final totalScanned = tally?['totalScanned'] as int? ?? 0;
    final fullyTallied = tally?['fullyTallied'] == true;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          color: _activeBatchRef == null
              ? null
              : (fullyTallied
                    ? Colors.green.withValues(alpha: 0.08)
                    : AppColors.highlight.withValues(alpha: 0.08)),
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        _activeBatchRef == null
                            ? 'No active GRN batch'
                            : 'Batch $_activeBatchRef · $_activeBatchSku · Scanned $totalScanned/$totalGenerated',
                        style: GoogleFonts.spaceGrotesk(
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    if (_activeBatchRef == null)
                      TextButton(
                        onPressed: _openResumeBatchDialog,
                        child: const Text('Resume'),
                      ),
                    TextButton(
                      onPressed: _openGenerateBatchDialog,
                      child: const Text('Generate Tags'),
                    ),
                  ],
                ),
                if (_activeBatchRef != null)
                  Align(
                    alignment: Alignment.centerRight,
                    child: Wrap(
                      spacing: 4,
                      children: [
                        TextButton.icon(
                          onPressed: _openCheckpointReceipt,
                          icon: const Icon(Icons.verified_outlined, size: 16),
                          label: const Text('Checkpoint Receipt'),
                        ),
                        if (fullyTallied)
                          FilledButton.icon(
                            onPressed: _receiveBatchToStock,
                            icon: const Icon(
                              Icons.inventory_2_outlined,
                              size: 16,
                            ),
                            label: const Text('Receive to Stock'),
                          ),
                      ],
                    ),
                  ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            ActionChip(
              avatar: const Icon(Icons.qr_code_scanner, size: 18),
              label: Text(_locationCode ?? 'Scan Location QR'),
              onPressed: _scanLocationQr,
            ),
            ElevatedButton.icon(
              onPressed: _toggleScan,
              style: ElevatedButton.styleFrom(
                backgroundColor: _isScanning
                    ? Colors.red.shade700
                    : const Color(0xFF1E7B59),
                foregroundColor: AppColors.textOnPrimary,
              ),
              icon: Icon(_isScanning ? Icons.stop : Icons.sensors),
              label: Text(_isScanning ? 'Stop Scan' : 'Start RFID Scan'),
            ),
            if (tags.isNotEmpty)
              TextButton(
                onPressed: () => setState(() {
                  _detected.clear();
                  _resolvedTags.clear();
                }),
                child: const Text('Clear'),
              ),
          ],
        ),
        const SizedBox(height: 12),
        Text(
          'Unique EPCs (${tags.length})',
          style: GoogleFonts.spaceGrotesk(
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 8),
        if (tags.isEmpty)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(20),
              child: Text(
                'Tap Start RFID Scan to capture tags. Tap any unassigned EPC to bind it to a SKU, or tap a registered tag to retire/replace it.',
              ),
            ),
          )
        else
          ...tags.map((t) {
            final resolved = _resolvedTags[t.epc];
            final variant = resolved?['variant'] as Map?;
            final prodName = (variant?['product'] as Map?)?['name'] as String?;
            final sku = variant?['sku'] as String?;
            final tagStatus = resolved?['status'] as String? ?? 'UNASSIGNED';
            final isActive = tagStatus == 'ACTIVE';

            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                leading: Icon(
                  Icons.nfc,
                  color: resolved == null
                      ? Colors.orange
                      : (isActive ? Colors.green : AppColors.textTertiary),
                ),
                title: Text(
                  prodName != null
                      ? '$prodName ($sku) [$tagStatus]'
                      : 'Unassigned EPC',
                  style: const TextStyle(
                    fontWeight: FontWeight.w600,
                    fontSize: 14,
                  ),
                ),
                subtitle: Text(
                  '${t.epc}\nReads: ${t.count} · RSSI: ${t.rssi ?? "--"} dBm',
                ),
                isThreeLine: true,
                trailing: resolved == null
                    ? TextButton(
                        onPressed: () => _openAssignDialog(t.epc),
                        child: const Text('Assign'),
                      )
                    : IconButton(
                        icon: const Icon(
                          Icons.edit_note,
                          color: Color(0xFF1E3A5F),
                        ),
                        tooltip: 'Retire / Replace Tag',
                        onPressed: () => _openManageTagDialog(resolved),
                      ),
              ),
            );
          }),
      ],
    );
  }

  Widget _buildTransferTab() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        DropdownButtonFormField<String>(
          initialValue: _activeTransfer?['id'] as String?,
          isExpanded: true,
          decoration: const InputDecoration(
            labelText: 'Select Active Transfer',
            border: OutlineInputBorder(),
          ),
          items: _transfers.map((t) {
            final from = (t['fromLocation'] as Map?)?['code'] ?? '';
            final to = (t['toLocation'] as Map?)?['code'] ?? '';
            return DropdownMenuItem(
              value: t['id'] as String,
              child: Text(
                '${t['transferNo']} · $from → $to [${t['status']}]',
                overflow: TextOverflow.ellipsis,
              ),
            );
          }).toList(),
          onChanged: (id) {
            setState(() {
              _activeTransfer = id == null
                  ? null
                  : _transfers.where((t) => t['id'] == id).firstOrNull;
            });
          },
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: ElevatedButton.icon(
                onPressed: _toggleScan,
                icon: Icon(_isScanning ? Icons.stop : Icons.sensors),
                label: Text(_isScanning ? 'Stop Sweep' : 'Sweep Batch Tags'),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: ElevatedButton.icon(
                onPressed: _activeTransfer == null
                    ? null
                    : _handleTransferAction,
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.green.shade700,
                  foregroundColor: AppColors.textOnPrimary,
                ),
                icon: const Icon(Icons.check_circle_outline),
                label: Text(
                  (_activeTransfer?['status'] == 'APPROVED')
                      ? 'Dispatch'
                      : 'Reconcile & Receive',
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        if (_activeTransfer != null)
          ...((_activeTransfer!['items'] as List<dynamic>? ?? []).map((item) {
            final m = Map<String, dynamic>.from(item as Map);
            final vId = m['variantId'] as String;
            final sku = (m['variant'] as Map?)?['sku'] ?? vId;
            final expected = ((m['dispatchedQty'] ?? m['requestedQty']) as num)
                .toInt();
            final scanned = _detected.keys
                .where(
                  (epc) =>
                      _resolvedTags[epc]?['variantId'] == vId &&
                      _resolvedTags[epc]?['status'] == 'ACTIVE',
                )
                .length;
            final ok = scanned >= expected;
            return Card(
              child: ListTile(
                leading: Icon(
                  ok ? Icons.check_circle : Icons.warning_amber,
                  color: ok ? Colors.green : Colors.red,
                ),
                title: Text('SKU: $sku'),
                subtitle: Text('Expected: $expected · Scanned: $scanned'),
              ),
            );
          })),
      ],
    );
  }

  Widget _buildAuditTab() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        DropdownButtonFormField<String>(
          initialValue: _selectedLocationId,
          isExpanded: true,
          decoration: const InputDecoration(
            labelText: 'Audit Location',
            border: OutlineInputBorder(),
          ),
          items: _locations
              .map(
                (l) => DropdownMenuItem(
                  value: l['id'] as String,
                  child: Text('${l['code']} · ${l['name']}'),
                ),
              )
              .toList(),
          onChanged: (v) => setState(() => _selectedLocationId = v),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: _scanLocationQr,
                icon: const Icon(Icons.qr_code_scanner),
                label: const Text('Scan Location QR'),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: ElevatedButton.icon(
                onPressed: _toggleScan,
                icon: Icon(_isScanning ? Icons.stop : Icons.sensors),
                label: Text(_isScanning ? 'Stop Sweep' : 'Sweep Shelf'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        ElevatedButton.icon(
          onPressed: _submitStockAudit,
          style: ElevatedButton.styleFrom(
            backgroundColor: const Color(0xFF1E7B59),
            foregroundColor: AppColors.textOnPrimary,
          ),
          icon: const Icon(Icons.fact_check),
          label: Text('Submit Audit (${_detected.length} unique EPCs)'),
        ),
      ],
    );
  }

  Widget _buildSettingsTab() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(
          'Hardware Reader Mode',
          style: Theme.of(context).textTheme.titleMedium,
        ),
        const SizedBox(height: 8),
        SegmentedButton<_ReaderMode>(
          segments: const [
            ButtonSegment(
              value: _ReaderMode.nfc,
              icon: Icon(Icons.nfc),
              label: Text('Phone NFC'),
            ),
            ButtonSegment(
              value: _ReaderMode.uhfBluetooth,
              icon: Icon(Icons.bluetooth_connected),
              label: Text('UHF Sled (not integrated)'),
            ),
            ButtonSegment(
              value: _ReaderMode.mock,
              icon: Icon(Icons.science_outlined),
              label: Text('Simulator'),
            ),
          ],
          selected: {_readerMode},
          onSelectionChanged: (selection) => _attachReader(selection.first),
        ),
        const SizedBox(height: 8),
        Text(switch (_readerMode) {
          _ReaderMode.nfc =>
            'Tap NTAG213/215/216 or ISO-14443 NFC fabric tags directly against your phone.',
          _ReaderMode.uhfBluetooth =>
            'Bulk multi-tag rack sweeps via a Bluetooth UHF handheld reader. '
                'Not yet available — no reader has been purchased and the '
                'native bridge has no vendor SDK wired in. Connecting will '
                'show a clear error rather than a fake scan.',
          _ReaderMode.mock =>
            'Use simulated 30-tag UHF stream for training & offline demos.',
        }, style: Theme.of(context).textTheme.bodySmall),
        const SizedBox(height: 16),
        ListTile(
          title: Text('TX Power: $_powerDbm dBm'),
          subtitle: Slider(
            value: _powerDbm.toDouble(),
            min: 5,
            max: 30,
            divisions: 25,
            onChanged: (v) async {
              final dbm = v.round();
              setState(() => _powerDbm = dbm);
              try {
                await _reader.setPower(dbm);
              } catch (e) {
                if (mounted) {
                  setState(() => _statusMsg = _readerErrorMessage(e));
                }
              }
            },
          ),
        ),
        const Divider(),
        ListTile(
          leading: const Icon(Icons.cloud_off),
          title: Text('Offline Sync Queue ($_pendingOffline pending)'),
          trailing: ElevatedButton(
            onPressed: _pendingOffline > 0 ? _flushOffline : null,
            child: const Text('Flush Now'),
          ),
        ),
      ],
    );
  }
}

class _DetectedTag {
  final String epc;
  final int? rssi;
  final int count;
  final DateTime lastSeen;

  const _DetectedTag({
    required this.epc,
    required this.rssi,
    required this.count,
    required this.lastSeen,
  });
}
