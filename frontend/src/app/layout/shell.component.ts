import { Component, HostListener, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Clinic } from '../core/models';
import { ToastService } from '../core/toast.service';

interface NavItem {
  label: string;
  icon: string;
  route: string;
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.component.html',
})
export class ShellComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);

  readonly clinic = signal<Clinic | null>(null);
  readonly mobileOpen = signal(false);
  readonly profileOpen = signal(false);

  readonly navItems: NavItem[] = [
    { label: 'Dashboard General', icon: 'dashboard', route: '/dashboard' },
    { label: 'Agenda de Citas', icon: 'calendar_month', route: '/agenda' },
    { label: 'Pacientes', icon: 'dentistry', route: '/pacientes' },
    { label: 'Tratamientos & Planes', icon: 'receipt_long', route: '/presupuestos' },
    { label: 'Radiografías & Archivos', icon: 'perm_media', route: '/radiografias' },
    { label: 'Configuración & Roles', icon: 'admin_panel_settings', route: '/configuracion' },
  ];

  ngOnInit(): void {
    this.api.getClinics().subscribe({
      next: (response) => this.clinic.set(response.results[0] ?? null),
      error: () => undefined,
    });
  }

  @HostListener('document:keydown.escape')
  closeOverlays(): void {
    this.mobileOpen.set(false);
    this.profileOpen.set(false);
  }

  logout(): void {
    this.profileOpen.set(false);
    this.auth.logout();
  }

  soon(message: string): void {
    this.toast.show(message, 'info');
  }

  goToAgenda(): void {
    void this.router.navigate(['/agenda'], { queryParams: { new: 1 } });
  }

  closeMobile(): void {
    this.mobileOpen.set(false);
  }
}
