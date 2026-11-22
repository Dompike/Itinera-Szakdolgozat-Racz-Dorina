import { apiFetch } from './client.ts';

export type User = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  fullName: string;
  homeCity: string | null;
  defaultCurrency: string;
  travelStyle: string | null;
  pace: string | null;
  theme: 'system' | 'light' | 'dark';
  createdAt: string;
};

export function getCurrentUser(): Promise<User> {
  return apiFetch<{ user: User }>('/api/auth/me').then(({ user }) => user);
}

export type AuthResponse = { token: string; user: User };

export function login(email: string, password: string, rememberMe = true): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, rememberMe }),
  });
}

export function register(firstName: string, lastName: string, email: string, password: string): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ firstName, lastName, email, password, acceptTerms: true }),
  });
}

export type ProfileUpdate = {
  firstName: string;
  lastName: string;
  email: string;
  homeCity?: string | null;
  defaultCurrency?: string;
  travelStyle?: string | null;
  pace?: string | null;
  theme?: 'system' | 'light' | 'dark';
};

export function updateProfile(profile: ProfileUpdate): Promise<User> {
  return apiFetch<{ user: User }>('/api/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(profile),
  }).then(({ user }) => user);
}

export function changePassword(currentPassword: string, newPassword: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/api/auth/password/change', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export function deleteAccount(password: string): Promise<void> {
  return apiFetch<void>('/api/auth/me', {
    method: 'DELETE',
    body: JSON.stringify({ password }),
  });
}

export function logout(): Promise<void> {
  return apiFetch<void>('/api/auth/logout', { method: 'POST', body: '{}' });
}

export function refreshSession(): Promise<{ token: string }> {
  return apiFetch<{ token: string }>('/api/auth/refresh', { method: 'POST', body: '{}' });
}

export function requestPasswordReset(email: string): Promise<{ message: string }> {
  return apiFetch('/api/auth/password-reset/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function confirmPasswordReset(token: string, password: string): Promise<{ message: string }> {
  return apiFetch('/api/auth/password-reset/confirm', {
    method: 'POST',
    body: JSON.stringify({ token, password }),
  });
}
