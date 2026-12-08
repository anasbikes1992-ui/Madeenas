import 'package:equatable/equatable.dart';
import '../../domain/auth_mode.dart';

abstract class AuthState extends Equatable {
  @override
  List<Object> get props => [];
}

class AuthInitial extends AuthState {}

class AuthLoading extends AuthState {}

class AuthAuthenticated extends AuthState {
  final String token;
  final Map<String, dynamic> user;
  final AuthMode mode;

  AuthAuthenticated(this.token, this.user, this.mode);

  @override
  List<Object> get props => [token, user, mode];
}

class AuthUnauthenticated extends AuthState {}

class AuthError extends AuthState {
  final String message;

  AuthError(this.message);

  @override
  List<Object> get props => [message];
}
