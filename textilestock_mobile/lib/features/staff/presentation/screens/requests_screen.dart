import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../../core/di/app_scope.dart';

class RequestsScreen extends StatefulWidget {
  const RequestsScreen({super.key});

  @override
  State<RequestsScreen> createState() => _RequestsScreenState();
}

class _RequestsScreenState extends State<RequestsScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  List<dynamic> _allRequests = [];
  List<dynamic> _myRequests = [];
  List<dynamic> _sendRequests = [];
  bool _loadingAll = true;
  bool _loadingMy = true;
  bool _loadingSend = true;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 4, vsync: this);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_loadingAll) _loadAll();
    if (_loadingMy) _loadMy();
    if (_loadingSend) _loadSend();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadAll() async {
    try {
      final client = AppScope.of(context);
      final res = await client.dio.get<Map<String, dynamic>>(
        '/mobile/stock-out',
        queryParameters: {'limit': 30},
      );
      if (!mounted) return;
      final body = res.data;
      if (body != null && body['success'] == true) {
        final data = body['data'] as Map<String, dynamic>;
        setState(() {
          _allRequests = data['requests'] as List<dynamic>? ?? [];
          _loadingAll = false;
        });
      } else {
        setState(() => _loadingAll = false);
      }
    } catch (_) {
      if (!mounted) return;
      setState(() => _loadingAll = false);
    }
  }

  Future<void> _loadMy() async {
    try {
      final client = AppScope.of(context);
      final res = await client.dio.get<Map<String, dynamic>>(
        '/mobile/stock-out',
        queryParameters: {'limit': 30, 'mine': 'true'},
      );
      if (!mounted) return;
      final body = res.data;
      if (body != null && body['success'] == true) {
        final data = body['data'] as Map<String, dynamic>;
        setState(() {
          _myRequests = data['requests'] as List<dynamic>? ?? [];
          _loadingMy = false;
        });
      } else {
        setState(() => _loadingMy = false);
      }
    } catch (_) {
      if (!mounted) return;
      setState(() => _loadingMy = false);
    }
  }

  Future<void> _loadSend() async {
    try {
      final client = AppScope.of(context);
      final res = await client.dio.get<Map<String, dynamic>>(
        '/mobile/stock-send',
        queryParameters: {'limit': 50},
      );
      if (!mounted) return;
      final body = res.data;
      if (body != null && body['success'] == true) {
        final data = body['data'] as Map<String, dynamic>;
        setState(() {
          _sendRequests = data['requests'] as List<dynamic>? ?? [];
          _loadingSend = false;
        });
      } else {
        setState(() => _loadingSend = false);
      }
    } catch (_) {
      if (!mounted) return;
      setState(() => _loadingSend = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        TabBar(
          controller: _tabController,
          labelColor: const Color(0xFF1E7B59),
          indicatorColor: const Color(0xFF1E7B59),
          tabs: const [
            Tab(text: 'All'),
            Tab(text: 'My Requests'),
            Tab(text: 'New'),
            Tab(text: 'Send'),
          ],
        ),
        Expanded(
          child: TabBarView(
            controller: _tabController,
            children: [
              _RequestList(
                requests: _allRequests,
                loading: _loadingAll,
                onRefresh: _loadAll,
              ),
              _RequestList(
                requests: _myRequests,
                loading: _loadingMy,
                onRefresh: _loadMy,
              ),
              _NewRequestForm(
                onCreated: () {
                  _loadAll();
                  _loadMy();
                  _tabController.animateTo(1);
                },
              ),
              _SendStockTab(
                requests: _sendRequests,
                loading: _loadingSend,
                onRefresh: _loadSend,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _RequestList extends StatelessWidget {
  final List<dynamic> requests;
  final bool loading;
  final Future<void> Function() onRefresh;

  const _RequestList({
    required this.requests,
    required this.loading,
    required this.onRefresh,
  });

  @override
  Widget build(BuildContext context) {
    if (loading) return const Center(child: CircularProgressIndicator());
    if (requests.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.assignment_outlined, size: 64, color: AppColors.border),
            const SizedBox(height: 12),
            Text(
              'No requests found',
              style: GoogleFonts.spaceGrotesk(
                color: AppColors.textTertiary,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
      );
    }
    return RefreshIndicator(
      color: const Color(0xFF1E7B59),
      onRefresh: onRefresh,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: requests.length,
        itemBuilder: (context, i) {
          final r = requests[i] as Map<String, dynamic>;
          // Each request is a StockTransfer with one or more line items —
          // there is no top-level product/sku/quantity, only items[].variant.
          final items = r['items'] as List<dynamic>? ?? [];
          final firstVariant =
              (items.isNotEmpty
                      ? items.first as Map<String, dynamic>
                      : const {})['variant']
                  as Map<String, dynamic>? ??
              {};
          final product =
              firstVariant['product'] as Map<String, dynamic>? ?? {};
          final extraItems = items.length - 1;
          final totalQty = items.fold<num>(
            0,
            (sum, item) =>
                sum +
                (((item as Map<String, dynamic>)['requestedQty'] as num?) ?? 0),
          );
          final fromLocation = r['fromLocation'] as Map<String, dynamic>? ?? {};
          final reqBy = r['requestedByUser'] as Map<String, dynamic>? ?? {};
          final status = r['status'] as String? ?? 'PENDING';
          return Container(
            margin: const EdgeInsets.only(bottom: 12),
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFDCD8CC)),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.03),
                  offset: const Offset(0, 4),
                  blurRadius: 10,
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        extraItems > 0
                            ? '${product['name'] ?? '-'} +$extraItems more'
                            : product['name'] as String? ?? '-',
                        style: GoogleFonts.spaceGrotesk(
                          fontWeight: FontWeight.w700,
                          fontSize: 15,
                          color: AppColors.textPrimary,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    _StatusBadge(status: status),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Text(
                      'SKU: ',
                      style: GoogleFonts.spaceGrotesk(
                        color: AppColors.textTertiary,
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    Text(
                      '${firstVariant['sku'] ?? '-'}',
                      style: GoogleFonts.firaCode(
                        color: const Color(0xFF475569),
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  'From: ${fromLocation['name'] ?? '-'}',
                  style: GoogleFonts.spaceGrotesk(
                    color: AppColors.textSecondary,
                    fontSize: 13,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                Text(
                  'To: ${(r['toLocation'] as Map<String, dynamic>?)?['name'] ?? '-'}',
                  style: GoogleFonts.spaceGrotesk(
                    color: AppColors.textSecondary,
                    fontSize: 13,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'By: ${reqBy['name'] ?? '-'}',
                  style: GoogleFonts.spaceGrotesk(
                    color: AppColors.textTertiary,
                    fontSize: 12,
                  ),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xFF1E7B59).withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(
                          color: const Color(0xFF1E7B59).withValues(alpha: 0.2),
                        ),
                      ),
                      child: Text(
                        'Qty: $totalQty',
                        style: GoogleFonts.firaCode(
                          color: const Color(0xFF1E7B59),
                          fontWeight: FontWeight.w700,
                          fontSize: 13,
                        ),
                      ),
                    ),
                    if (r['note'] != null) ...[
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'Note: ${r['note']}',
                          style: GoogleFonts.spaceGrotesk(
                            color: AppColors.textTertiary,
                            fontSize: 12,
                          ),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 12),
                _ActionRow(
                  requestId: r['id'] as String,
                  status: status,
                  onSuccess: onRefresh,
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}

class _StatusBadge extends StatelessWidget {
  final String status;
  const _StatusBadge({required this.status});

  @override
  Widget build(BuildContext context) {
    final (color, bg) = switch (status) {
      'APPROVED' => (AppColors.primary, const Color(0xFFD1FAE5)),
      'PENDING' => (const Color(0xFFF59E0B), const Color(0xFFFEF3C7)),
      'REJECTED' => (const Color(0xFFEF4444), const Color(0xFFFEE2E2)),
      'DISPATCHED' => (const Color(0xFF1E7B59), const Color(0xFFE4F5EE)),
      'IN_TRANSIT' => (const Color(0xFF1E7B59), const Color(0xFFE4F5EE)),
      'RECEIVED' => (AppColors.primary, const Color(0xFFD1FAE5)),
      _ => (AppColors.textSecondary, AppColors.surfaceMuted),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color.withValues(alpha: 0.2)),
      ),
      child: Text(
        status,
        style: GoogleFonts.firaCode(
          color: color,
          fontWeight: FontWeight.w700,
          fontSize: 10,
          letterSpacing: 0.5,
        ),
      ),
    );
  }
}

class _ActionRow extends StatefulWidget {
  final String requestId;
  final String status;
  final Future<void> Function() onSuccess;

  const _ActionRow({
    required this.requestId,
    required this.status,
    required this.onSuccess,
  });

  @override
  State<_ActionRow> createState() => _ActionRowState();
}

class _ActionRowState extends State<_ActionRow> {
  bool _working = false;

  Future<void> _runAction(String action) async {
    setState(() => _working = true);
    try {
      final client = AppScope.of(context);
      await client.dio.patch(
        '/mobile/stock-out/${widget.requestId}',
        data: {'action': action},
      );
      if (!mounted) return;
      await widget.onSuccess();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            action == 'dispatch' ? 'Transfer dispatched' : 'Transfer received',
          ),
          backgroundColor: AppColors.primary,
        ),
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Action failed. Check permissions and request status.'),
        ),
      );
    } finally {
      if (mounted) setState(() => _working = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_working) {
      return const SizedBox(
        height: 18,
        width: 18,
        child: CircularProgressIndicator(strokeWidth: 2),
      );
    }

    if (widget.status == 'PENDING' || widget.status == 'APPROVED') {
      return Align(
        alignment: Alignment.centerRight,
        child: ElevatedButton.icon(
          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.textPrimary, // Slate 900 for dispatch
            foregroundColor: AppColors.textOnPrimary,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
            ),
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
            elevation: 0,
          ),
          onPressed: () => _runAction('dispatch'),
          icon: const Icon(Icons.local_shipping_outlined, size: 16),
          label: Text(
            'Dispatch',
            style: GoogleFonts.spaceGrotesk(
              fontWeight: FontWeight.w600,
              fontSize: 13,
            ),
          ),
        ),
      );
    }

    if (widget.status == 'DISPATCHED' || widget.status == 'IN_TRANSIT') {
      return Align(
        alignment: Alignment.centerRight,
        child: ElevatedButton.icon(
          style: ElevatedButton.styleFrom(
            backgroundColor: const Color(
              0xFF0052FF,
            ), // Electric Blue for receive
            foregroundColor: AppColors.textOnPrimary,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
            ),
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
            elevation: 4,
            shadowColor: const Color(0xFF1E7B59).withValues(alpha: 0.4),
          ),
          onPressed: () => _runAction('acknowledge'),
          icon: const Icon(Icons.inventory_2_outlined, size: 16),
          label: Text(
            'Receive',
            style: GoogleFonts.spaceGrotesk(
              fontWeight: FontWeight.w600,
              fontSize: 13,
            ),
          ),
        ),
      );
    }

    return const SizedBox.shrink();
  }
}

class _NewRequestForm extends StatefulWidget {
  final VoidCallback onCreated;
  const _NewRequestForm({required this.onCreated});

  @override
  State<_NewRequestForm> createState() => _NewRequestFormState();
}

class _NewRequestFormState extends State<_NewRequestForm> {
  final _qtyCtrl = TextEditingController();
  final _noteCtrl = TextEditingController();
  final _invoiceCtrl = TextEditingController();

  List<Map<String, dynamic>> _products = [];
  List<Map<String, dynamic>> _locations = [];
  Map<String, dynamic>? _selectedProduct;
  Map<String, dynamic>? _selectedFromLocation;
  Map<String, dynamic>? _selectedToLocation;
  bool _loadingInit = true;
  bool _submitting = false;
  String? _error;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_loadingInit && _products.isEmpty) _loadData();
  }

  @override
  void dispose() {
    _qtyCtrl.dispose();
    _noteCtrl.dispose();
    _invoiceCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    try {
      final client = AppScope.of(context);
      final results = await Future.wait([
        client.dio.get<Map<String, dynamic>>(
          '/mobile/products',
          queryParameters: {'limit': 100},
        ),
        client.dio.get<Map<String, dynamic>>('/mobile/locations'),
      ]);
      if (!mounted) return;
      setState(() {
        final prodData = results[0].data;
        if (prodData != null && prodData['data'] is Map) {
          final payload = prodData['data'] as Map<String, dynamic>;
          _products = List<Map<String, dynamic>>.from(
            payload['products'] as List? ?? [],
          );
        }
        final locData = results[1].data;
        if (locData != null && locData['data'] is Map) {
          final payload = locData['data'] as Map<String, dynamic>;
          _locations = List<Map<String, dynamic>>.from(
            payload['locations'] as List? ?? [],
          );
        }
        _selectedProduct = _products.isNotEmpty ? _products.first : null;
        _selectedFromLocation = _locations.isNotEmpty ? _locations.first : null;
        _selectedToLocation = _locations.length > 1
            ? _locations[1]
            : (_locations.isNotEmpty ? _locations.first : null);
        _loadingInit = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _loadingInit = false);
    }
  }

  Future<void> _submit() async {
    final qty = double.tryParse(_qtyCtrl.text.trim());
    if (_selectedProduct == null ||
        _selectedFromLocation == null ||
        _selectedToLocation == null ||
        qty == null ||
        qty <= 0) {
      setState(() => _error = 'Please fill in all required fields.');
      return;
    }
    if (_selectedFromLocation!['id'] == _selectedToLocation!['id']) {
      setState(
        () => _error = 'Source and destination locations must be different.',
      );
      return;
    }
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      final client = AppScope.of(context);
      await client.dio.post(
        '/mobile/stock-out',
        data: {
          'productId': _selectedProduct!['id'],
          'fromLocationId': _selectedFromLocation!['id'],
          'toLocationId': _selectedToLocation!['id'],
          'quantityRequested': qty,
          if (_noteCtrl.text.isNotEmpty) 'note': _noteCtrl.text.trim(),
          if (_invoiceCtrl.text.isNotEmpty)
            'referenceInvoice': _invoiceCtrl.text.trim(),
        },
      );
      if (!mounted) return;
      setState(() {
        _submitting = false;
        _qtyCtrl.clear();
        _noteCtrl.clear();
        _invoiceCtrl.clear();
      });
      widget.onCreated();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Request submitted successfully!'),
          backgroundColor: AppColors.primary,
        ),
      );
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _submitting = false;
        _error = 'Failed to submit request. Please try again.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loadingInit) return const Center(child: CircularProgressIndicator());

    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Batch form options
          Container(
            padding: const EdgeInsets.all(16),
            margin: const EdgeInsets.only(bottom: 20),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [const Color(0xFF1E7B59), const Color(0xFF2563EB)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(
                      Icons.info_outline,
                      color: AppColors.textOnPrimary,
                      size: 20,
                    ),
                    const SizedBox(width: 8),
                    Text(
                      'Batch Operations',
                      style: GoogleFonts.spaceGrotesk(
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                        color: AppColors.textOnPrimary,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  'For multiple products, use batch forms below for faster processing',
                  style: GoogleFonts.plusJakartaSans(
                    fontSize: 13,
                    color: Colors.white.withValues(alpha: 0.9),
                  ),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: ElevatedButton.icon(
                        onPressed: () async {
                          final result = await Navigator.pushNamed(
                            context,
                            '/batch-stock-out',
                          );
                          if (result == true) widget.onCreated();
                        },
                        icon: const Icon(Icons.playlist_add, size: 18),
                        label: Text(
                          'Batch Request',
                          style: GoogleFonts.spaceGrotesk(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.surface,
                          foregroundColor: const Color(0xFF1E7B59),
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: ElevatedButton.icon(
                        onPressed: () async {
                          final result = await Navigator.pushNamed(
                            context,
                            '/batch-stock-in',
                          );
                          if (result == true) widget.onCreated();
                        },
                        icon: const Icon(Icons.inventory_outlined, size: 18),
                        label: Text(
                          'Batch Receipt',
                          style: GoogleFonts.spaceGrotesk(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.surface,
                          foregroundColor: AppColors.primary,
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),

          // Single Item Form Header
          Text(
            'Single Item Request',
            style: GoogleFonts.spaceGrotesk(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: AppColors.textPrimary,
            ),
          ),
          const SizedBox(height: 12),

          if (_error != null)
            Container(
              padding: const EdgeInsets.all(12),
              margin: const EdgeInsets.only(bottom: 16),
              decoration: BoxDecoration(
                color: Colors.red.shade50,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: Colors.red.shade200),
              ),
              child: Text(
                _error!,
                style: TextStyle(color: Colors.red.shade700),
              ),
            ),
          _label('Product *'),
          DropdownButtonFormField<Map<String, dynamic>>(
            initialValue: _selectedProduct,
            items: _products
                .map(
                  (p) => DropdownMenuItem(
                    value: p,
                    child: Text(
                      '${p['name']} (${p['sku']})',
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                )
                .toList(),
            onChanged: (p) => setState(() => _selectedProduct = p),
            decoration: _inputDecoration(),
          ),
          const SizedBox(height: 16),
          _label('From Location *'),
          DropdownButtonFormField<Map<String, dynamic>>(
            initialValue: _selectedFromLocation,
            items: _locations
                .map(
                  (l) => DropdownMenuItem(
                    value: l,
                    child: Text(l['name'] as String),
                  ),
                )
                .toList(),
            onChanged: (l) => setState(() {
              _selectedFromLocation = l;
              if (_selectedToLocation != null &&
                  _selectedToLocation!['id'] == l?['id']) {
                _selectedToLocation = _locations.firstWhere(
                  (entry) => entry['id'] != l?['id'],
                  orElse: () => l ?? _locations.first,
                );
              }
            }),
            decoration: _inputDecoration(),
          ),
          const SizedBox(height: 16),
          _label('To Location *'),
          DropdownButtonFormField<Map<String, dynamic>>(
            initialValue: _selectedToLocation,
            items: _locations
                .where((l) => l['id'] != _selectedFromLocation?['id'])
                .map(
                  (l) => DropdownMenuItem(
                    value: l,
                    child: Text(l['name'] as String),
                  ),
                )
                .toList(),
            onChanged: (l) => setState(() => _selectedToLocation = l),
            decoration: _inputDecoration(),
          ),
          const SizedBox(height: 16),
          _label('Quantity Requested *'),
          TextField(
            controller: _qtyCtrl,
            keyboardType: TextInputType.number,
            decoration: _inputDecoration(hint: 'Enter quantity'),
          ),
          const SizedBox(height: 16),
          _label('Reference Invoice (optional)'),
          TextField(
            controller: _invoiceCtrl,
            decoration: _inputDecoration(hint: 'e.g. INV-2026-001'),
          ),
          const SizedBox(height: 16),
          _label('Note (optional)'),
          TextField(
            controller: _noteCtrl,
            maxLines: 3,
            decoration: _inputDecoration(hint: 'Any remarks...'),
          ),
          const SizedBox(height: 24),
          SizedBox(
            height: 52,
            child: ElevatedButton(
              onPressed: _submitting ? null : _submit,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF1E7B59),
                foregroundColor: AppColors.textOnPrimary,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
              child: _submitting
                  ? const SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(
                        color: AppColors.textOnPrimary,
                        strokeWidth: 2,
                      ),
                    )
                  : Text(
                      'Submit Request',
                      style: GoogleFonts.spaceGrotesk(
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _label(String text) => Padding(
    padding: const EdgeInsets.only(bottom: 6),
    child: Text(
      text,
      style: GoogleFonts.plusJakartaSans(
        fontSize: 13,
        fontWeight: FontWeight.w600,
        color: const Color(0xFF374151),
      ),
    ),
  );

  InputDecoration _inputDecoration({String? hint}) => InputDecoration(
    hintText: hint,
    filled: true,
    fillColor: AppColors.surfaceMuted,
    border: OutlineInputBorder(
      borderRadius: BorderRadius.circular(12),
      borderSide: BorderSide(color: AppColors.border),
    ),
    enabledBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(12),
      borderSide: BorderSide(color: AppColors.border),
    ),
    focusedBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(12),
      borderSide: const BorderSide(color: Color(0xFF1E7B59), width: 2),
    ),
    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
  );
}

class _SendStockTab extends StatefulWidget {
  final List<dynamic> requests;
  final bool loading;
  final Future<void> Function() onRefresh;

  const _SendStockTab({
    required this.requests,
    required this.loading,
    required this.onRefresh,
  });

  @override
  State<_SendStockTab> createState() => _SendStockTabState();
}

class _SendStockTabState extends State<_SendStockTab> {
  List<Map<String, dynamic>> _products = [];
  List<Map<String, dynamic>> _locations = [];
  bool _loadingMeta = true;
  bool _sending = false;

  String? _myLocationId;
  String _myRole = '';

  String? _fromLocationId;
  String? _toLocationId;
  final _noteCtrl = TextEditingController();
  final _invoiceCtrl = TextEditingController();
  List<_SendLineInput> _lines = [_SendLineInput(productId: '', qty: '')];

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_loadingMeta) _loadMeta();
  }

  @override
  void dispose() {
    _noteCtrl.dispose();
    _invoiceCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadMeta() async {
    try {
      final client = AppScope.of(context);
      final responses = await Future.wait([
        client.dio.get<Map<String, dynamic>>(
          '/mobile/products',
          queryParameters: {'limit': 200},
        ),
        client.dio.get<Map<String, dynamic>>('/mobile/locations'),
        client.dio.get<Map<String, dynamic>>(
          '/mobile/me',
          queryParameters: {'mode': 'staff'},
        ),
      ]);
      if (!mounted) return;
      final productsData = responses[0].data?['data'] as Map<String, dynamic>?;
      final locationsData = responses[1].data?['data'] as Map<String, dynamic>?;
      final meData = responses[2].data?['data'] as Map<String, dynamic>?;
      final meUser = meData?['user'] as Map<String, dynamic>?;
      setState(() {
        _products = List<Map<String, dynamic>>.from(
          productsData?['products'] as List? ?? [],
        );
        _locations = List<Map<String, dynamic>>.from(
          locationsData?['locations'] as List? ?? [],
        );
        _myLocationId = meUser?['locationId'] as String?;
        _myRole = (meUser?['role'] as String? ?? '').toUpperCase();
        _fromLocationId = _locations.isNotEmpty
            ? _locations.first['id'] as String
            : null;
        _toLocationId = _locations.length > 1
            ? _locations[1]['id'] as String
            : null;
        _loadingMeta = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _loadingMeta = false);
    }
  }

  void _addLine() {
    setState(() => _lines.add(_SendLineInput(productId: '', qty: '')));
  }

  void _removeLine(int index) {
    if (_lines.length == 1) return;
    setState(() => _lines.removeAt(index));
  }

  Future<void> _submitSend() async {
    if (_fromLocationId == null || _toLocationId == null) {
      _show('Select source and destination locations', isError: true);
      return;
    }
    if (_fromLocationId == _toLocationId) {
      _show('Source and destination must be different', isError: true);
      return;
    }

    final items = _lines
        .where((line) => line.productId.isNotEmpty && line.qty.isNotEmpty)
        .map(
          (line) => {
            'productId': line.productId,
            'quantityDispatched': double.tryParse(line.qty) ?? 0,
          },
        )
        .where((item) => (item['quantityDispatched'] as double) > 0)
        .toList();

    if (items.isEmpty) {
      _show('Add at least one valid send line', isError: true);
      return;
    }

    final uniqueCount = items.map((item) => item['productId']).toSet().length;
    if (uniqueCount != items.length) {
      _show('Duplicate product lines are not allowed', isError: true);
      return;
    }

    setState(() => _sending = true);
    try {
      final client = AppScope.of(context);
      await client.dio.post(
        '/mobile/stock-send',
        data: {
          'fromLocationId': _fromLocationId,
          'toLocationId': _toLocationId,
          if (_noteCtrl.text.trim().isNotEmpty) 'note': _noteCtrl.text.trim(),
          if (_invoiceCtrl.text.trim().isNotEmpty)
            'referenceInvoice': _invoiceCtrl.text.trim(),
          'items': items,
        },
      );
      if (!mounted) return;
      _show('Direct send created successfully');
      setState(() {
        _lines = [_SendLineInput(productId: '', qty: '')];
        _noteCtrl.clear();
        _invoiceCtrl.clear();
      });
      await widget.onRefresh();
    } catch (_) {
      _show('Failed to create direct send', isError: true);
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _acknowledge(Map<String, dynamic> row) async {
    final id = row['id'] as String;
    final dispatched =
        double.tryParse(
          (row['quantityDispatched'] ??
                  row['quantityApproved'] ??
                  row['quantityRequested'] ??
                  0)
              .toString(),
        ) ??
        0.0;
    final qtyCtrl = TextEditingController(text: dispatched.toStringAsFixed(2));
    final reasonCtrl = TextEditingController();
    final noteCtrl = TextEditingController();

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) {
        return AlertDialog(
          title: const Text('Acknowledge Send'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: qtyCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'Quantity Received',
                ),
              ),
              TextField(
                controller: reasonCtrl,
                decoration: const InputDecoration(
                  labelText: 'Discrepancy Reason (if partial)',
                ),
              ),
              TextField(
                controller: noteCtrl,
                decoration: const InputDecoration(
                  labelText: 'Acknowledge Note (optional)',
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: const Text('Confirm'),
            ),
          ],
        );
      },
    );

    if (confirmed != true) return;
    if (!mounted) return;

    final qty = double.tryParse(qtyCtrl.text.trim()) ?? 0;
    if (qty <= 0) {
      _show('Quantity received must be greater than zero', isError: true);
      return;
    }
    if (qty < dispatched && reasonCtrl.text.trim().isEmpty) {
      _show(
        'Discrepancy reason is required for partial receipt',
        isError: true,
      );
      return;
    }

    try {
      final client = AppScope.of(context);
      await client.dio.patch(
        '/mobile/stock-send/$id',
        data: {
          'action': 'acknowledge',
          'quantityReceived': qty,
          'discrepancyReason': reasonCtrl.text.trim().isEmpty
              ? null
              : reasonCtrl.text.trim(),
          'acknowledgeNote': noteCtrl.text.trim().isEmpty
              ? null
              : noteCtrl.text.trim(),
        },
      );
      if (!mounted) return;
      _show('Send acknowledged');
      await widget.onRefresh();
    } catch (_) {
      _show('Acknowledge failed', isError: true);
    }
  }

  void _show(String msg, {bool isError = false}) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg),
        backgroundColor: isError ? const Color(0xFFEF4444) : AppColors.primary,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (widget.loading || _loadingMeta) {
      return const Center(child: CircularProgressIndicator());
    }

    return RefreshIndicator(
      onRefresh: widget.onRefresh,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Create Direct Send',
                  style: GoogleFonts.spaceGrotesk(
                    fontWeight: FontWeight.w700,
                    fontSize: 16,
                  ),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: _fromLocationId,
                  decoration: const InputDecoration(labelText: 'From Location'),
                  items: _locations
                      .map(
                        (l) => DropdownMenuItem<String>(
                          value: l['id'] as String,
                          child: Text(l['name'] as String),
                        ),
                      )
                      .toList(),
                  onChanged: (value) => setState(() => _fromLocationId = value),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: _toLocationId,
                  decoration: const InputDecoration(labelText: 'To Location'),
                  items: _locations
                      .where((l) => l['id'] != _fromLocationId)
                      .map(
                        (l) => DropdownMenuItem<String>(
                          value: l['id'] as String,
                          child: Text(l['name'] as String),
                        ),
                      )
                      .toList(),
                  onChanged: (value) => setState(() => _toLocationId = value),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _invoiceCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Reference Invoice (optional)',
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _noteCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Note (optional)',
                  ),
                ),
                const SizedBox(height: 12),
                ...List.generate(_lines.length, (index) {
                  final line = _lines[index];
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Row(
                      children: [
                        Expanded(
                          flex: 6,
                          child: DropdownButtonFormField<String>(
                            initialValue: line.productId.isEmpty
                                ? null
                                : line.productId,
                            isExpanded: true,
                            decoration: const InputDecoration(
                              labelText: 'Product',
                            ),
                            items: _products
                                .map(
                                  (p) => DropdownMenuItem<String>(
                                    value: p['id'] as String,
                                    child: Text(
                                      '${p['name']} (${p['sku']})',
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                                )
                                .toList(),
                            onChanged: (value) => setState(
                              () => _lines[index] = line.copyWith(
                                productId: value ?? '',
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          flex: 3,
                          child: TextFormField(
                            key: ObjectKey(line),
                            initialValue: line.qty,
                            keyboardType: TextInputType.number,
                            decoration: const InputDecoration(labelText: 'Qty'),
                            onChanged: (value) =>
                                _lines[index] = line.copyWith(qty: value),
                          ),
                        ),
                        IconButton(
                          onPressed: () => _removeLine(index),
                          icon: const Icon(Icons.delete_outline),
                        ),
                      ],
                    ),
                  );
                }),
                Row(
                  children: [
                    TextButton.icon(
                      onPressed: _addLine,
                      icon: const Icon(Icons.add),
                      label: const Text('Add Line'),
                    ),
                    const Spacer(),
                    FilledButton.icon(
                      onPressed: _sending ? null : _submitSend,
                      icon: const Icon(Icons.local_shipping_outlined),
                      label: Text(_sending ? 'Sending...' : 'Send Now'),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          Text(
            'Direct Send History',
            style: GoogleFonts.spaceGrotesk(
              fontWeight: FontWeight.w700,
              fontSize: 16,
            ),
          ),
          const SizedBox(height: 8),
          if (widget.requests.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 24),
              child: Center(
                child: Text(
                  'No direct sends yet',
                  style: GoogleFonts.plusJakartaSans(
                    color: AppColors.textSecondary,
                  ),
                ),
              ),
            )
          else
            ...widget.requests.map((item) {
              final row = item as Map<String, dynamic>;
              // A StockTransfer carries its product/sku/qty inside items[],
              // not as top-level fields — same shape as the "All" tab.
              final items = row['items'] as List<dynamic>? ?? [];
              final firstVariant =
                  (items.isNotEmpty
                          ? items.first as Map<String, dynamic>
                          : const {})['variant']
                      as Map<String, dynamic>? ??
                  {};
              final product =
                  firstVariant['product'] as Map<String, dynamic>? ?? {};
              final extraItems = items.length - 1;
              final from = row['fromLocation'] as Map<String, dynamic>? ?? {};
              final to = row['toLocation'] as Map<String, dynamic>? ?? {};
              final status = row['status'] as String? ?? 'IN_TRANSIT';
              final qty = items.fold<num>(
                0,
                (sum, i) =>
                    sum +
                    (((i as Map<String, dynamic>)['requestedQty'] as num?) ??
                        0),
              );
              final toLocationId = row['toLocationId'] as String?;
              final isElevated =
                  _myRole == 'SUPER_ADMIN' ||
                  _myRole == 'ADMIN' ||
                  _myRole == 'MANAGER';
              final isDestination =
                  _myLocationId != null && toLocationId == _myLocationId;
              final canAck =
                  (status == 'IN_TRANSIT' || status == 'DISPATCHED') &&
                  (isElevated || isDestination);

              return Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            extraItems > 0
                                ? '${product['name'] ?? '-'} (${firstVariant['sku'] ?? '-'}) +$extraItems more'
                                : '${product['name'] ?? '-'} (${firstVariant['sku'] ?? '-'})',
                            style: GoogleFonts.plusJakartaSans(
                              fontWeight: FontWeight.w600,
                            ),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        _StatusBadge(status: status),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Transfer: ${row['transferNo'] ?? row['id']}',
                      style: GoogleFonts.plusJakartaSans(
                        fontSize: 12,
                        color: AppColors.textSecondary,
                      ),
                    ),
                    Text(
                      'From: ${from['name'] ?? '-'}  ->  To: ${to['name'] ?? '-'}',
                      style: GoogleFonts.plusJakartaSans(
                        fontSize: 12,
                        color: AppColors.textSecondary,
                      ),
                    ),
                    Text(
                      'Dispatched: $qty ${firstVariant['stockUnit'] ?? ''}',
                      style: GoogleFonts.plusJakartaSans(
                        fontSize: 12,
                        color: AppColors.textSecondary,
                      ),
                    ),
                    if (row['quantityReceived'] != null)
                      Text(
                        'Received: ${row['quantityReceived']} ${firstVariant['stockUnit'] ?? ''}',
                        style: GoogleFonts.plusJakartaSans(
                          fontSize: 12,
                          color: AppColors.textSecondary,
                        ),
                      ),
                    if (row['discrepancyQty'] != null &&
                        (row['discrepancyQty'] as num) > 0)
                      Text(
                        'Discrepancy: ${row['discrepancyQty']} (${row['discrepancyReason'] ?? 'No reason'})',
                        style: GoogleFonts.plusJakartaSans(
                          fontSize: 12,
                          color: const Color(0xFFB45309),
                        ),
                      ),
                    if (canAck)
                      Align(
                        alignment: Alignment.centerRight,
                        child: TextButton.icon(
                          onPressed: () => _acknowledge(row),
                          icon: const Icon(
                            Icons.inventory_2_outlined,
                            size: 18,
                          ),
                          label: const Text('Acknowledge'),
                        ),
                      ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }
}

class _SendLineInput {
  final String productId;
  final String qty;

  const _SendLineInput({required this.productId, required this.qty});

  _SendLineInput copyWith({String? productId, String? qty}) {
    return _SendLineInput(
      productId: productId ?? this.productId,
      qty: qty ?? this.qty,
    );
  }
}
