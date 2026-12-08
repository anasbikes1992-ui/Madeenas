import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class SecureStorage {
  static const _storage = FlutterSecureStorage(
    aOptions: AndroidOptions(encryptedSharedPreferences: true),
  );

  static const _authTokenKey = 'auth_token';
  static const _authModeKey = 'auth_mode';

  static Future<void> saveAuthToken(String token) {
    return _storage.write(key: _authTokenKey, value: token);
  }

  static Future<String?> getAuthToken() {
    return _storage.read(key: _authTokenKey);
  }

  static Future<void> saveAuthMode(String mode) {
    return _storage.write(key: _authModeKey, value: mode);
  }

  static Future<String?> getAuthMode() {
    return _storage.read(key: _authModeKey);
  }

  static Future<void> clearAuthToken() {
    return _storage.delete(key: _authTokenKey);
  }

  static Future<void> clearAuthMode() {
    return _storage.delete(key: _authModeKey);
  }
}
