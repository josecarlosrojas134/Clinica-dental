import { Routes } from '@angular/router';

import { authGuard } from './core/auth.guard';
import { ShellComponent } from './layout/shell.component';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'presupuestos' },
      {
        path: 'presupuestos',
        loadComponent: () =>
          import('./features/budget/budget.page').then((m) => m.BudgetPage),
      },
      {
        path: 'presupuestos/:id',
        loadComponent: () =>
          import('./features/budget/budget.page').then((m) => m.BudgetPage),
      },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/placeholder/placeholder.page').then((m) => m.PlaceholderPage),
        data: {
          eyebrow: 'Gestión clínica',
          title: 'Dashboard General',
          description:
            'Indicadores de ocupación de sillones, producción del mes, cobranza y próximas citas en una sola vista.',
          icon: 'dashboard',
        },
      },
      {
        path: 'agenda',
        loadComponent: () =>
          import('./features/placeholder/placeholder.page').then((m) => m.PlaceholderPage),
        data: {
          eyebrow: 'Gestión clínica',
          title: 'Agenda de Citas',
          description:
            'Calendario por sillón y profesional, confirmación por WhatsApp y control de inasistencias.',
          icon: 'calendar_month',
        },
      },
      {
        path: 'pacientes',
        loadComponent: () =>
          import('./features/placeholder/placeholder.page').then((m) => m.PlaceholderPage),
        data: {
          eyebrow: 'Gestión clínica',
          title: 'Pacientes & Odontograma',
          description:
            'Ficha clínica completa, odontograma interactivo FDI, periodontograma y evolución de tratamientos.',
          icon: 'dentistry',
        },
      },
      {
        path: 'radiografias',
        loadComponent: () =>
          import('./features/radiographs/radiographs.page').then((m) => m.RadiographsPage),
      },
      {
        path: 'configuracion',
        loadComponent: () =>
          import('./features/placeholder/placeholder.page').then((m) => m.PlaceholderPage),
        data: {
          eyebrow: 'Administración',
          title: 'Configuración & Roles',
          description:
            'Usuarios, permisos por rol, aranceles, convenios y datos de la clínica.',
          icon: 'admin_panel_settings',
        },
      },
      { path: '**', redirectTo: 'presupuestos' },
    ],
  },
  { path: '**', redirectTo: '' },
];
