import 'package:equatable/equatable.dart';
import '../../domain/auth_mode.dart';

abstract class AuthEvent extends Equatable {
  @override
  List<Object> get props => [];
}

class LoginRequested extends AuthEvent {
  final String email;
  final String password;
  final AuthMode mode;

  LoginRequested(this.email, this.password, this.mode);

  @override
  List<Object> get props => [email, password, mode];
}

class LogoutRequested extends AuthEvent {}

class RestoreSessionRequested extends AuthEvent {
  @override
  List<Object> get props => ['restore'];
}
