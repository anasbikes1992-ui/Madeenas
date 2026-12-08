import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/di/app_scope.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/app_config_service.dart';
import '../../domain/auth_mode.dart';
import '../bloc/auth_bloc.dart';
import '../bloc/auth_state.dart';
import '../screens/login_screen.dart';
import '../../../customer/presentation/screens/customer_home_screen.dart';
import '../../../staff/presentation/screens/admin_shell.dart';
import 'update_required_screen.dart';

class _VersionCheck {
  const _VersionCheck({
    required this.updateRequired,
    required this.currentVersion,
    required this.minVersion,
  });

  final bool updateRequired;
  final String currentVersion;
  final String minVersion;
}

/// Routes between login and app shell based on [AuthBloc] state, after checking
/// that the server still supports this build.
class AuthGate extends StatefulWidget {
  const AuthGate({super.key});

  @override
  State<AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<AuthGate> {
  Future<_VersionCheck>? _versionCheck;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Resolve the client here, while the context is valid, rather than after an
    // await inside the check.
    _versionCheck ??= _checkVersion(AppScope.of(context));
  }

  /// Ask the server whether this build is still supported.
  ///
  /// A failure here must never block sign-in. If the config endpoint is
  /// unreachable — offline, or a server that predates the endpoint — the app
  /// carries on rather than locking staff out of a working shop.
  Future<_VersionCheck> _checkVersion(ApiClient client) async {
    final version = AppConfigService.currentVersion();
    try {
      final config = await AppConfigService(client).fetch();
      return _VersionCheck(
        updateRequired: config.updateRequired,
        currentVersion: version,
        minVersion: config.minVersion,
      );
    } on Object {
      return _VersionCheck(
        updateRequired: false,
        currentVersion: version,
        minVersion: version,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<_VersionCheck>(
      future: _versionCheck,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return const Scaffold(
            body: Center(child: CircularProgressIndicator()),
          );
        }

        final check = snapshot.data;
        if (check != null && check.updateRequired) {
          return UpdateRequiredScreen(
            currentVersion: check.currentVersion,
            minVersion: check.minVersion,
          );
        }

        return BlocBuilder<AuthBloc, AuthState>(
          builder: (context, state) {
            if (state is AuthLoading || state is AuthInitial) {
              return const Scaffold(
                body: Center(child: CircularProgressIndicator()),
              );
            }
            if (state is AuthAuthenticated) {
              if (state.mode == AuthMode.customer) {
                return const CustomerHomeScreen();
              }
              return AdminShell(user: state.user);
            }
            return const LoginScreen();
          },
        );
      },
    );
  }
}
