import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:dio/dio.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/storage/secure_storage.dart';
import '../../domain/auth_mode.dart';
import 'auth_event.dart';
import 'auth_state.dart';

class AuthBloc extends Bloc<AuthEvent, AuthState> {
  final ApiClient apiClient;

  AuthBloc(this.apiClient) : super(AuthInitial()) {
    on<LoginRequested>(_onLoginRequested);
    on<LogoutRequested>(_onLogoutRequested);
    on<RestoreSessionRequested>(_onRestoreSessionRequested);
  }

  static const Set<String> _staffRoles = {
    'SUPER_ADMIN',
    'ADMIN',
    'MANAGER',
    'SHOP_STAFF',
    'STORE_KEEPER',
    'FINANCE',
  };

  bool _isRoleAllowedForMode(String role, AuthMode mode) {
    final normalized = role.toUpperCase();
    if (mode == AuthMode.customer) {
      return normalized == 'CUSTOMER';
    }
    return _staffRoles.contains(normalized);
  }

  String _modeMismatchMessage(AuthMode mode, String role) {
    if (mode == AuthMode.customer) {
      return 'This account is not a customer account. Please switch to Staff Login.';
    }
    return 'This account is not a staff account. Please switch to Customer Login.';
  }

  Future<void> _clearSession() async {
    await SecureStorage.clearAuthToken();
    await SecureStorage.clearAuthMode();
  }

  Future<void> _onRestoreSessionRequested(
    RestoreSessionRequested event,
    Emitter<AuthState> emit,
  ) async {
    emit(AuthLoading());
    try {
      final token = await SecureStorage.getAuthToken();
      final storedMode = await SecureStorage.getAuthMode();
      final mode = authModeFromStorage(storedMode);
      if (token == null || token.isEmpty) {
        emit(AuthUnauthenticated());
        return;
      }

      final response = await apiClient.dio.get(
        '/mobile/me',
        queryParameters: {'mode': mode.apiValue},
      );
      if (response.statusCode == 200 && response.data['success'] == true) {
        final data = response.data['data'] as Map<String, dynamic>;
        final user = data['user'] as Map<String, dynamic>;
        final role = (user['role'] as String? ?? '').toUpperCase();
        if (!_isRoleAllowedForMode(role, mode)) {
          await _clearSession();
          emit(AuthError(_modeMismatchMessage(mode, role)));
          emit(AuthUnauthenticated());
          return;
        }
        emit(AuthAuthenticated(token, user, mode));
      } else {
        await _clearSession();
        emit(AuthUnauthenticated());
      }
    } catch (_) {
      await _clearSession();
      emit(AuthUnauthenticated());
    }
  }

  Future<void> _onLoginRequested(
    LoginRequested event,
    Emitter<AuthState> emit,
  ) async {
    emit(AuthLoading());
    try {
      final response = await apiClient.dio.post(
        '/mobile/login',
        data: {
          'email': event.email,
          'password': event.password,
          'mode': event.mode.apiValue,
        },
      );

      if (response.statusCode == 200 && response.data['success'] == true) {
        final payload = response.data['data'] as Map<String, dynamic>;
        final token = payload['token'] as String;
        final user = payload['user'] as Map<String, dynamic>;
        final role = (user['role'] as String? ?? '').toUpperCase();

        if (!_isRoleAllowedForMode(role, event.mode)) {
          await _clearSession();
          emit(AuthError(_modeMismatchMessage(event.mode, role)));
          emit(AuthUnauthenticated());
          return;
        }

        await SecureStorage.saveAuthToken(token);
        await SecureStorage.saveAuthMode(event.mode.storageValue);

        emit(AuthAuthenticated(token, user, event.mode));
      } else {
        emit(AuthError('Invalid credentials'));
      }
    } catch (e) {
      if (e is DioException) {
        final data = e.response?.data;
        if (data is Map<String, dynamic>) {
          if (data['error'] is Map<String, dynamic>) {
            final errorObject = data['error'] as Map<String, dynamic>;
            final msg = errorObject['message'] as String?;
            if (msg != null && msg.isNotEmpty) {
              emit(AuthError(msg));
              return;
            }
          }
          final msg = data['error'] as String?;
          if (msg != null && msg.isNotEmpty) {
            emit(AuthError(msg));
            return;
          }
        }
        final status = e.response?.statusCode;
        final reason = status != null
            ? 'HTTP $status (${e.response?.statusMessage ?? e.type.name})'
            : '${e.type.name}: ${e.message ?? "network error"}';
        emit(AuthError('Login failed ($reason)'));
        return;
      }
      emit(
        AuthError('Login failed. Please check your credentials and network.'),
      );
    }
  }

  Future<void> _onLogoutRequested(
    LogoutRequested event,
    Emitter<AuthState> emit,
  ) async {
    await _clearSession();
    emit(AuthUnauthenticated());
  }
}
