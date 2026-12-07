import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { API_URL } from './api.config';
import { AuthResponse, User } from './models';

const ACCESS_KEY = 'dc_access';
const REFRESH_KEY = 'dc_refresh';
const USER_KEY = 'dc_user';

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly user = signal<User | null>(readStoredUser());
  readonly token = signal<string | null>(localStorage.getItem(ACCESS_KEY));
  readonly isAuthenticated = computed(() => Boolean(this.token()));
  readonly initials = computed(() => {
    const name = this.user()?.full_name ?? '';
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase();
  });

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${API_URL}/auth/login/`, { email, password })
      .pipe(
        tap((response) => {
          localStorage.setItem(ACCESS_KEY, response.access);
          localStorage.setItem(REFRESH_KEY, response.refresh);
          localStorage.setItem(USER_KEY, JSON.stringify(response.user));
          this.token.set(response.access);
          this.user.set(response.user);
        }),
      );
  }

  logout(redirect = true): void {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
    this.token.set(null);
    this.user.set(null);
    if (redirect) {
      void this.router.navigate(['/login']);
    }
  }
}
