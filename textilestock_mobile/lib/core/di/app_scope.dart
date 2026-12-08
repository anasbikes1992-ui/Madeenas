import 'package:flutter/material.dart';
import '../network/api_client.dart';

/// Provides [ApiClient] to the widget tree without extra packages.
class AppScope extends InheritedWidget {
  final ApiClient apiClient;

  const AppScope({super.key, required this.apiClient, required super.child});

  static ApiClient of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<AppScope>();
    assert(scope != null, 'AppScope not found');
    return scope!.apiClient;
  }

  @override
  bool updateShouldNotify(AppScope oldWidget) =>
      apiClient != oldWidget.apiClient;
}
