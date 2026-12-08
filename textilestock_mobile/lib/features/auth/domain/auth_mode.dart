enum AuthMode { staff, customer }

extension AuthModeX on AuthMode {
  String get storageValue {
    switch (this) {
      case AuthMode.staff:
        return 'staff';
      case AuthMode.customer:
        return 'customer';
    }
  }

  String get apiValue {
    switch (this) {
      case AuthMode.staff:
        return 'staff';
      case AuthMode.customer:
        return 'customer';
    }
  }

  String get label {
    switch (this) {
      case AuthMode.staff:
        return 'Staff Login';
      case AuthMode.customer:
        return 'Customer Login';
    }
  }
}

AuthMode authModeFromStorage(String? value) {
  return value == 'customer' ? AuthMode.customer : AuthMode.staff;
}
