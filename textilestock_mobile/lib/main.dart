import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'core/network/api_client.dart';
import 'core/di/app_scope.dart';
import 'core/theme/app_theme.dart';
import 'features/auth/presentation/bloc/auth_bloc.dart';
import 'features/auth/presentation/bloc/auth_event.dart';
import 'features/auth/presentation/widgets/auth_gate.dart';
import 'features/customer/presentation/screens/customer_home_screen.dart';
import 'features/customer/presentation/screens/customer_profile_screen.dart';
import 'features/customer/presentation/screens/customer_support_screen.dart';
import 'features/inventory/presentation/screens/inventory_screen.dart';
import 'features/inventory/presentation/screens/batch_stock_out_form.dart';
import 'features/inventory/presentation/screens/batch_stock_in_form.dart';
import 'features/sales/presentation/screens/pos_screen.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const NexusApp());
}

class NexusApp extends StatefulWidget {
  const NexusApp({super.key});

  @override
  State<NexusApp> createState() => _NexusAppState();
}

class _NexusAppState extends State<NexusApp> {
  late final ApiClient _apiClient;
  late final AuthBloc _authBloc;

  /// Holds a reference so the 401 callback can dispatch LogoutRequested
  /// even though ApiClient is created before AuthBloc.
  AuthBloc? _authBlocRef;

  /// Lets the 401 handler surface a message from outside the widget tree.
  final GlobalKey<ScaffoldMessengerState> _messengerKey =
      GlobalKey<ScaffoldMessengerState>();

  @override
  void initState() {
    super.initState();

    // Create ApiClient with a 401 callback that lazily references the bloc.
    // Both are set synchronously in initState, so _authBlocRef is always
    // non-null before any API call can trigger a 401.
    _apiClient = ApiClient(
      onUnauthorized: () async {
        _authBlocRef?.add(LogoutRequested());
        // Explain the bounce. Being dropped to the login screen with no
        // explanation looks like a crash to the user.
        _messengerKey.currentState
          ?..hideCurrentSnackBar()
          ..showSnackBar(
            const SnackBar(
              content: Text('Your session expired. Please sign in again.'),
              duration: Duration(seconds: 5),
            ),
          );
      },
    );

    _authBloc = AuthBloc(_apiClient)..add(RestoreSessionRequested());
    _authBlocRef = _authBloc;
  }

  @override
  void dispose() {
    _authBloc.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AppScope(
      apiClient: _apiClient,
      child: BlocProvider.value(
        value: _authBloc,
        child: MaterialApp(
          title: 'Madeena Textiles',
          debugShowCheckedModeBanner: false,
          scaffoldMessengerKey: _messengerKey,
          theme: AppTheme.lightTheme(),
          darkTheme: AppTheme.darkTheme(),
          themeMode: ThemeMode.system,
          home: const AuthGate(),
          routes: {
            '/customer-home': (context) => const CustomerHomeScreen(),
            '/customer-profile': (context) => const CustomerProfileScreen(),
            '/customer-support': (context) => const CustomerSupportScreen(),
            '/inventory': (context) => const InventoryScreen(),
            '/pos': (context) => const POSScreen(),
            '/batch-stock-out': (context) => const BatchStockOutForm(),
            '/batch-stock-in': (context) => const BatchStockInForm(),
          },
        ),
      ),
    );
  }
}
