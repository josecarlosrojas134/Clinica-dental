import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './login.page.html',
})
export class LoginPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly error = signal('');
  readonly showPassword = signal(false);

  readonly form = this.fb.nonNullable.group({
    email: ['admin@denticare.bo', [Validators.required, Validators.email]],
    password: ['DentiCare2026!', [Validators.required, Validators.minLength(6)]],
  });

  submit(): void {
    if (this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }
    this.error.set('');
    this.loading.set(true);
    const { email, password } = this.form.getRawValue();

    this.auth.login(email, password).subscribe({
      next: () => {
        this.loading.set(false); 
        void this.router.navigate(['/presupuestos']);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(
          err.status === 401
            ? 'Correo o contraseña incorrectos. Verifica tus credenciales.'
            : err.status === 0
              ? 'No se pudo conectar con el servidor. ¿Está corriendo la API en el puerto 8000?'
              : 'Ocurrió un error al iniciar sesión. Intenta nuevamente.',
        );
      },
    });
  }

  useDemo(kind: 'admin' | 'reception'): void {
    this.form.setValue({
      email: kind === 'admin' ? 'admin@denticare.bo' : 'recepcion@denticare.bo',
      password: 'DentiCare2026!',
    });
    this.error.set('');
  }
}