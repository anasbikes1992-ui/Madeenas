import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:madeena_tex/core/app_version.dart';

/// Guards against the drift that let a v3.0.0 APK ship while the source said
/// v1.0.0: kAppVersion must always match pubspec.yaml.
void main() {
  test('kAppVersion matches the version in pubspec.yaml', () {
    final pubspec = File('pubspec.yaml').readAsStringSync();
    final match = RegExp(
      r'^version:\s*([0-9]+\.[0-9]+\.[0-9]+)',
      multiLine: true,
    ).firstMatch(pubspec);

    expect(
      match,
      isNotNull,
      reason: 'Could not find a version: x.y.z line in pubspec.yaml',
    );

    expect(
      kAppVersion,
      match!.group(1),
      reason:
          'kAppVersion in lib/core/app_version.dart is out of sync with '
          'pubspec.yaml. Update both when releasing.',
    );
  });
}
