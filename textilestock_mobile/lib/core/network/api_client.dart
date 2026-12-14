import 'package:dio/dio.dart';
import '../storage/secure_storage.dart';
import 'app_config_service.dart';

/// Called by ApiClient when a 401 response is received, so the app
/// can clear state and navigate to the login screen.
typedef OnUnauthorized = Future<void> Function();

class ApiClient {
  late Dio dio;
  static const String _defaultApiUrl = 'https://madeenas.grabberpoz.com/api';
  static const String _envApiUrl = String.fromEnvironment(
    'API_URL',
    defaultValue: _defaultApiUrl,
  );

  final String baseUrl;

  /// Optional callback invoked on any 401 response.
  /// Wire this up in AppScope / main.dart to trigger auth logout.
  final OnUnauthorized? onUnauthorized;

  ApiClient({String? baseUrl, this.onUnauthorized})
    : baseUrl = baseUrl ?? _envApiUrl {
    final environment = const String.fromEnvironment(
      'ENV',
      defaultValue: 'development',
    );
    if (environment == 'production' && !this.baseUrl.startsWith('https://')) {
      throw ArgumentError('Production API_URL must use HTTPS.');
    }

    dio = Dio(
      BaseOptions(
        baseUrl: this.baseUrl,
        connectTimeout: const Duration(seconds: 30),
        receiveTimeout: const Duration(seconds: 30),
      ),
    );

    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await SecureStorage.getAuthToken();
          if (token != null) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          // Identify the client build on every request so the server can
          // detect and reject app versions it no longer supports.
          options.headers['X-App-Version'] ??=
              AppConfigService.currentVersion();
          return handler.next(options);
        },
        onError: (error, handler) async {
          // Optional local-dev USB (127.0.0.1:3001) -> LAN failover when explicitly
          // configured via --dart-define=LAN_FALLBACK_HOST=<host:port>.
          const lanFallbackHost = String.fromEnvironment(
            'LAN_FALLBACK_HOST',
            defaultValue: '',
          );
          final isNetworkRefused =
              error.type == DioExceptionType.connectionError ||
              error.type == DioExceptionType.connectionTimeout;
          final alreadyRetried =
              error.requestOptions.extra['lan_failover_retried'] == true;
          if (lanFallbackHost.isNotEmpty &&
              isNetworkRefused &&
              !alreadyRetried &&
              error.requestOptions.baseUrl.contains('127.0.0.1:3001')) {
            final retryOpts = error.requestOptions;
            retryOpts.baseUrl = retryOpts.baseUrl.replaceFirst(
              '127.0.0.1:3001',
              lanFallbackHost,
            );
            retryOpts.extra['lan_failover_retried'] = true;
            try {
              final retryRes = await dio.fetch(retryOpts);
              dio.options.baseUrl = retryOpts.baseUrl;
              return handler.resolve(retryRes);
            } catch (_) {
              // Fall through to normal error handling
            }
          }

          // A 401 from the login call itself means bad credentials, not an
          // expired session — it must not trigger the session-expired flow.
          final isAuthAttempt = error.requestOptions.path.contains('/login');
          if (error.response?.statusCode == 401 && !isAuthAttempt) {
            // Token expired or invalid — clear stored credentials
            await SecureStorage.clearAuthToken();
            await SecureStorage.clearAuthMode();
            // Notify the app so it can explain and redirect to login
            if (onUnauthorized != null) {
              await onUnauthorized!();
            }
          }
          return handler.next(error);
        },
      ),
    );
  }
}
