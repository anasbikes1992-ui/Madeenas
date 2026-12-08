import 'package:dio/dio.dart';

/// Turn an error into a message worth showing a user.
///
/// The app previously swallowed roughly twenty failures with `catch (_)` and
/// rendered an empty list, so a broken endpoint looked identical to "no data".
/// Every catch should route through here instead.
String describeApiError(Object error) {
  if (error is DioException) {
    switch (error.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
        return 'The server took too long to respond. Check your connection and try again.';
      case DioExceptionType.connectionError:
        return 'Cannot reach the server. Check your internet connection.';
      case DioExceptionType.badCertificate:
        return 'Could not establish a secure connection to the server.';
      case DioExceptionType.cancel:
        return 'Request cancelled.';
      case DioExceptionType.badResponse:
        return _describeResponse(error.response);
      case DioExceptionType.unknown:
        return 'Something went wrong. Please try again.';
    }
  }
  if (error is TypeError) {
    // A shape mismatch between app and server — usually an outdated app.
    return 'Unexpected data from the server. Please update the app.';
  }
  return 'Something went wrong. Please try again.';
}

String _describeResponse(Response<dynamic>? response) {
  final status = response?.statusCode;
  final data = response?.data;

  // The API returns { error: string } (and { code } for typed failures).
  if (data is Map) {
    final message = data['error'] ?? data['message'];
    if (message is String && message.trim().isNotEmpty) return message;
  }

  return switch (status) {
    400 => 'The request was rejected. Please check the details and try again.',
    401 => 'Your session has expired. Please sign in again.',
    403 => 'You do not have permission to do that.',
    404 => 'Not found.',
    409 => 'Prices or stock changed. Please refresh and try again.',
    422 => 'Not enough stock to complete this.',
    429 => 'Too many attempts. Please wait a moment and try again.',
    _ when status != null && status >= 500 =>
      'The server had a problem. Please try again shortly.',
    _ => 'Something went wrong. Please try again.',
  };
}
