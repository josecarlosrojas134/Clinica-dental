# Cambios realizados

## 2026-12-22 — Historia clínica y consentimientos informados (`db2ebd3`)

### Qué se agregó
- **Ficha del paciente** en `/pacientes/:id/ficha` con pestañas:
  - **Historia clínica**: antecedentes médicos, alergias, medicación, condiciones, notas clínicas y contacto de emergencia.
  - **Consentimientos informados**: plantillas, creación desde plantilla, firma en pantalla (pad) o adjunto escaneado/PDF, detalle, descarga y anulación.
  - **Notas de evolución**: reutiliza el componente de notas clínicas existentes en modo editable/solo lectura según rol.
- **Backend clínico** (`backend/clinical/`):
  - Modelos `MedicalHistory`, `ConsentTemplate`, `PatientConsent`.
  - Endpoints para historia por paciente, plantillas, creación/listado/detalle de consentimientos, firma, adjunto de documento escaneado y anulación.
  - Archivos privados (`firma` y `documento escaneado`) guardados en `backend/private_media/` (fuera de `MEDIA_ROOT`), servidos solo por endpoints autenticados con `Cache-Control: private, no-store`.
  - 5 plantillas base marcadas como **BORRADOR** hasta revisión clínica/legal (`backend/clinical/consent_defaults.py`).
  - Comando `seed_consents` para cargar plantillas base.
- **Permisos y alcance**:
  - `accounts.scoping`: aislamiento por clínica y roles (`is_clinical_editor`, `is_admin`).
  - Odontólogo/admin: puede editar historia clínica y crear/firmar/anular consentimientos.
  - Recepción: puede consultar y adjuntar documento escaneado a consentimientos pendientes; no puede editar historia clínica ni firmar en pad ni anular.
- **Datos demo**:
  - `seed_demo` crea/asigna clínica a usuarios demo, carga plantillas, crea historia clínica demo y 2 consentimientos demo.
  - `clean_demo` elimina solo datos demo y protege registros reales (paciente/presupuesto/notas/radiografías con datos reales no se borran).

### Rutas frontend
- `/pacientes/:id/ficha` — ficha del paciente (historia, consentimientos, notas).

### API agregada
- `GET/PUT/PATCH /api/patients/<id>/medical-history/`
- `GET /api/consent-templates/`, `GET /api/consent-templates/<id>/`
- `GET/POST /api/patient-consents/`, `GET /api/patient-consents/<id>/`
- `POST /api/patient-consents/<id>/sign/`
- `POST /api/patient-consents/<id>/attach-document/`
- `POST /api/patient-consents/<id>/void/`
- `GET /api/patient-consents/<id>/signature/` (privado, autenticado)
- `GET /api/patient-consents/<id>/document/` (privado, autenticado)

### Pruebas
- Backend dirigido: 39 pruebas nuevas de historia/consentimientos/permisos.
- Backend completo: **80/80 OK** (`python manage.py test --noinput`).
- Frontend: **92/92 OK** (12 archivos) (`npm test -- --watch=false`).
- Build frontend: OK (`npm run build`).

### Pendientes
- Revisión clínica/legal de los textos en `backend/clinical/consent_defaults.py` antes de marcar plantillas como activas/definitivas.
- Aplicar el mismo patrón de roles/aislamiento por clínica/auditoría al resto de módulos (ver `docs/QA-REGRESION.md`).
- Decisiones de despliegue/HTTPS/dominio antes de producción.
