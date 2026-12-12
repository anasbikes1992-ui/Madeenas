import 'package:dio/dio.dart';

import '../app_version.dart';
import 'api_client.dart';

/// Server-supplied configuration and app-compatibility check.
class AppConfig {
  const AppConfig({
    required this.minVersion,
    required this.updateRequired,
    required this.vatRate,
    required this.currency,
  });

  final String minVersion;

  /// True when this build is older than the minimum the server supports.
  final bool updateRequired;
  final double vatRate;
  final String currency;
}

/// Fetches `/mobile/config`, sending this build's version so the server can
/// say whether the app is too old to talk to it.
///
/// Without this gate a breaking API change silently breaks older installs:
/// responses fail to parse and the app shows empty screens rather than telling
/// the user to update.
class AppConfigService {
  AppConfigService(this._client);

  final ApiClient _client;

  /// Latest server-configured VAT rate and currency cached at app boot.
  static double currentVatRate = 18.0;
  static String currentCurrency = 'LKR';

  /// This build's version name (e.g. "3.1.0").
  ///
  /// Sourced from [kAppVersion], which a test keeps in step with pubspec.yaml.
  static String currentVersion() => kAppVersion;

  Future<AppConfig> fetch() async {
    final version = currentVersion();
    final res = await _client.dio.get<Map<String, dynamic>>(
      '/mobile/config',
      options: Options(headers: {'X-App-Version': version}),
    );

    final payload = res.data?['data'];
    if (payload is! Map<String, dynamic>) {
      throw const FormatException('Malformed config response');
    }

    final config = AppConfig(
      minVersion: payload['minVersion'] as String? ?? '0.0.0',
      updateRequired: payload['updateRequired'] as bool? ?? false,
      vatRate: (payload['vatRate'] as num?)?.toDouble() ?? 0,
      currency: payload['currency'] as String? ?? 'LKR',
    );
    currentVatRate = config.vatRate;
    currentCurrency = config.currency;
    return config;
  }
}
