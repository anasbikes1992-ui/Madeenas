/// The app's version, mirroring the `version:` field in pubspec.yaml.
///
/// Kept in sync by `test/app_version_test.dart`, which reads pubspec.yaml and
/// fails if the two disagree — so this cannot silently drift the way the
/// hardcoded "v1.0.0" on the login screen did while v3.0.0 was shipping.
///
/// A constant rather than package_info_plus: that plugin pins its own Kotlin
/// and Android Gradle Plugin versions, which drags extra toolchain downloads
/// into every build for a value we already know at build time.
const String kAppVersion = '4.0.0';
