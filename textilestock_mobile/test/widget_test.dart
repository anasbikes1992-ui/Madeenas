import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:madeena_tex/core/di/app_scope.dart';
import 'package:madeena_tex/core/network/api_client.dart';
import 'package:madeena_tex/features/auth/presentation/bloc/auth_bloc.dart';
import 'package:madeena_tex/features/auth/presentation/screens/login_screen.dart';

void main() {
  testWidgets('Login screen renders the sign-in form', (
    WidgetTester tester,
  ) async {
    final api = ApiClient();
    await tester.pumpWidget(
      AppScope(
        apiClient: api,
        child: BlocProvider<AuthBloc>(
          create: (_) => AuthBloc(api),
          child: const MaterialApp(home: LoginScreen()),
        ),
      ),
    );

    await tester.pumpAndSettle(const Duration(seconds: 5));

    expect(find.text('Madeena Textiles'), findsOneWidget);
    expect(find.text('Sign In'), findsOneWidget);
    // Email and password inputs.
    expect(find.byType(TextField), findsNWidgets(2));
  });
}
