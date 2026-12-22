# DentiCare Pro — Clínica Dental San Lucas (Cochabamba)

Sistema de gestión para clínica odontológica. Esta entrega implementa de punta a punta las pantallas **Presupuestos y Pagos Clínicos**, **Pacientes**, **Agenda de Citas**, **Radiografías & Archivos**, la **Evolución clínica con dictado por voz** y la **Ficha clínica con historia y consentimientos informados** sobre una base real de Django + PostgreSQL y una interfaz Angular fiel al diseño de referencia.

> **Últimos cambios:** ver [`docs/CAMBIOS.md`](docs/CAMBIOS.md).

## Stack

| Capa | Tecnología |
| --- | --- |
| Frontend | Angular 22 (standalone + signals), Tailwind CSS 3.4, Material Symbols |
| Backend | Django 5.2, Django REST Framework, SimpleJWT |
| Base de datos | PostgreSQL 16 (clúster local del proyecto en el puerto `5433`) |
| Idioma / moneda | Español (Bolivia) · `Bs` · C.I. |

## Funcionalidad incluida

- Login real con JWT y sesión persistente.
- Dashboard shell con navegación lateral (Dashboard y Configuración siguen como placeholders).
- Módulo **Pacientes**:
  - Búsqueda por nombre, apellido, C.I. o teléfono.
  - Alta y edición de ficha con tipo de documento, fecha de nacimiento, contacto y dirección.
  - Convenio / seguro con porcentaje de descuento (por ejemplo Caja Petrolera de Salud).
  - Alertas de alergias y notas médicas visibles en la ficha.
  - Validación de C.I. duplicado por clínica, activación/desactivación y acceso directo a WhatsApp.
- Módulo **Ficha clínica del paciente** (`/pacientes/:id/ficha`):
  - Historia clínica: antecedentes, alergias, medicación, condiciones, notas y contacto de emergencia.
  - Consentimientos informados: plantillas base (BORRADOR), creación desde plantilla, firma en pantalla o adjunto escaneado/PDF, detalle, descarga y anulación.
  - Notas de evolución clínica integradas en la misma ficha.
  - Permisos por rol: odontólogo/admin edita y firma; recepción consulta y adjunta escaneos a pendientes.
  - Archivos de firma/documento almacenados en almacenamiento privado, servidos solo con autenticación.
- Módulo **Agenda de Citas**:
  - Vista de día con línea de tiempo de 07:00 a 21:00; clic en una hora libre para agendar.
  - Vista de semana con tarjetas compactas por día y acceso rápido a nueva cita.
  - Tira de la semana con indicador de días con citas y navegación anterior/siguiente/Hoy.
  - Búsqueda de paciente dentro del modal, profesional, tratamiento, duración y estado.
  - Validación de solapamiento por profesional y por paciente; las citas canceladas o no asistidas liberan el horario.
  - Cambio rápido de estado a *Atendida* o *No asistió* desde la tarjeta.
- Módulo **Radiografías & Archivos**:
  - Subida real de JPG, JPEG, PNG, WEBP y PDF (máximo 20 MB) con validación en backend.
  - Asociación a paciente y pieza dental en nomenclatura FDI (`11`–`48` o `GEN`).
  - Tipos de estudio: panorámica, periapical, bitewing, oclusal, CBCT/3D y otro.
  - Galería con filtros por tipo, búsqueda y filtro por paciente.
  - Visor clínico con zoom (50–400 %), rotación, navegación entre estudios, descarga y eliminación.
  - Estadísticas de estudios, pacientes, último estudio y tipos registrados.
  - Archivos servidos desde `/media/` en desarrollo.
- Módulo **Evolución clínica y dictado por voz**:
  - Notas clínicas manuales y notas dictadas, asociadas a paciente y presupuesto.
  - Grabación con micrófono desde el navegador (push-to-talk) y corte automático por silencio.
  - Transcripción **local** con `faster-whisper`: el audio no se envía a servicios externos.
  - Audio original adjunto a cada nota, con reproducción, edición del texto y eliminación.
  - Historial cronológico por paciente con autor, fecha y presupuesto.
- Presupuesto `PR-2026-0492` de la paciente **Valentina Silva Morán**:
  - Cabecera de paciente, convenio Caja Petrolera de Salud (15 %).
  - Tabla de procedimientos con estados editables (`Aprobado`, `En proceso`, `Completado`, `Pendiente`).
  - Plan de pagos en cuotas con progreso pagado / saldo.
  - Panel de catálogo de tratamientos con búsqueda y filtro por categoría.
  - Órdenes de laboratorio.
  - Alta de procedimiento (modal + API).
  - Registro de pago (modal + API, valida saldo y actualiza totales).
  - Impresión / PDF mediante `window.print()`.
- Responsive verificado en 1600 px, 1024 px y 390 px.

## Capturas del sistema

Capturas reales de la aplicación con los datos demo (`python manage.py seed_demo`).

### Acceso

![Pantalla de inicio de sesión](docs/screenshots/01-login.jpg)

### Pacientes

![Pacientes con convenio y alertas médicas](docs/screenshots/09-pacientes.jpg)

### Agenda de citas

![Agenda diaria con línea de tiempo](docs/screenshots/10-agenda-dia.jpg)

![Agenda semanal por día](docs/screenshots/11-agenda-semana.jpg)

![Modal de nueva cita con búsqueda de paciente](docs/screenshots/12-nueva-cita.jpg)

### Presupuestos y pagos

![Presupuestos y Pagos Clínicos](docs/screenshots/02-presupuestos.jpg)

### Evolución clínica y dictado por voz

![Notas clínicas con dictado por voz y audio adjunto](docs/screenshots/03-evolucion-clinica.jpg)

### Plan de financiamiento

![Plan de pagos en cuotas con progreso](docs/screenshots/04-plan-pagos.jpg)

### Radiografías y visor clínico

![Galería de radiografías con filtros](docs/screenshots/05-radiografias.jpg)

![Visor clínico con zoom, rotación y hallazgos](docs/screenshots/06-visor-radiografia.jpg)

### Vista móvil

| Presupuesto | Evolución clínica |
| --- | --- |
| ![Presupuesto en móvil](docs/screenshots/07-movil.jpg) | ![Evolución clínica en móvil](docs/screenshots/08-movil-evolucion.jpg) |

## Credenciales demo

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Administradora | `admin@denticare.bo` | `DentiCare2026!` |
| Recepción | `recepcion@denticare.bo` | `DentiCare2026!` |

Datos sembrados: 1 clínica, 1 profesional, 1 paciente, 10 tratamientos, presupuesto con 5 ítems, 4 cuotas, 2 pagos, 1 orden de laboratorio, 4 radiografías demo (panorámica, periapical, bitewing y CBCT) y 2 notas clínicas demo. Totales: bruto `Bs 7.050`, descuento `Bs 270`, total `Bs 6.780`, pagado `Bs 3.500`, saldo `Bs 3.280`.

### Limpiar datos demo sin tocar los reales

Los registros reales **nunca** llevan la marca `is_demo`. El comando `clean_demo` solo elimina lo marcado como demo y siempre muestra primero una simulación:

```powershell
cd backend

# 1. Ver qué se eliminaría (no borra nada)
.\.venv\Scripts\python.exe manage.py clean_demo

# 2. Eliminar notas y radiografías demo junto con sus archivos
.\.venv\Scripts\python.exe manage.py clean_demo --yes

# 3. Agregar una nota puntual a la limpieza (por ejemplo, una prueba de dictado)
.\.venv\Scripts\python.exe manage.py clean_demo --note-id 7 --yes

# 4. Eliminar también el paciente y presupuesto demo,
#    solo si no tienen notas, radiografías ni otros presupuestos reales
.\.venv\Scripts\python.exe manage.py clean_demo --include-seed --yes
```

`--include-seed` se niega a borrar el paciente demo si detecta datos reales asociados. La clínica, los usuarios demo y el catálogo de tratamientos se conservan; para producción se recomienda una base y usuarios nuevos.

## Puesta en marcha

### Requisitos

- Windows con PowerShell.
- Python 3.12.
- Node.js 22 o superior (probado con Node 26) y npm.
- PostgreSQL 16 instalado (se usan sus binarios; el clúster de datos es propio del proyecto).

### 1. Base de datos

El clúster vive en `%LOCALAPPDATA%\denticare\pgdata` y escucha en `127.0.0.1:5433`:

```powershell
.\scripts\start-db.ps1
```

Para detenerlo:

```powershell
.\scripts\stop-db.ps1
```

Si el clúster no existe en otra máquina, créalo una vez (requiere PostgreSQL 16):

```powershell
$pg = "C:\Program Files\PostgreSQL\16\bin"
$data = "$env:LOCALAPPDATA\denticare\pgdata"
New-Item -ItemType Directory -Force "$env:LOCALAPPDATA\denticare" | Out-Null

$pw = New-TemporaryFile
Set-Content -Path $pw -Value "denticare_dev_2026" -NoNewline
& "$pg\initdb.exe" -D $data -U clinic --auth=scram-sha-256 --pwfile=$pw -E UTF8
Remove-Item $pw

& "$pg\pg_ctl.exe" start -D $data -l "$env:LOCALAPPDATA\denticare\pg.log" -o "-p 5433 -h 127.0.0.1"
$env:PGPASSWORD = "denticare_dev_2026"
& "$pg\createdb.exe" -h 127.0.0.1 -p 5433 -U clinic denticare
```

### 2. Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env   # ajusta credenciales si hace falta
python manage.py migrate
python manage.py seed_demo
python manage.py download_whisper_model   # descarga el modelo de voz (~500 MB la primera vez)
python manage.py runserver 127.0.0.1:8000
```

API en `http://127.0.0.1:8000/api/` · health check en `http://127.0.0.1:8000/api/health/`.

El dictado usa `faster-whisper` con el modelo `small` en CPU. La descarga se guarda en la caché de Hugging Face del usuario y solo ocurre la primera vez. Si el modelo no está descargado, la primera transcripción puede tardar varios minutos; el comando `download_whisper_model` lo deja listo antes de usar la interfaz. Variables opcionales: `WHISPER_MODEL`, `WHISPER_DEVICE`, `WHISPER_COMPUTE_TYPE`, `WHISPER_LANGUAGE` y `CLINICAL_AUDIO_MAX_MB`.

### 3. Frontend

En otra terminal:

```powershell
cd frontend
npm install
npm start
```

Abre `http://localhost:4200` e inicia sesión con las credenciales demo.

### Acceso desde un teléfono u otra PC de la red

1. Conecta el teléfono a la **misma red Wi‑Fi** que la PC.
2. Obtén la IP local de la PC:

   ```powershell
   Get-NetIPAddress -AddressFamily IPv4 |
     Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
     Select-Object IPAddress, InterfaceAlias
   ```

3. Agrega esa IP a `backend/.env` (ejemplo con `192.168.100.15`):

   ```ini
   ALLOWED_HOSTS=localhost,127.0.0.1,192.168.100.15
   CORS_ALLOWED_ORIGINS=http://localhost:4200,http://127.0.0.1:4200,http://192.168.100.15:4200
   ```

4. Levanta los servicios escuchando en toda la red:

   ```powershell
   # Terminal 1
   cd backend
   .\.venv\Scripts\python.exe manage.py runserver 0.0.0.0:8000

   # Terminal 2
   cd frontend
   npm start -- --host 0.0.0.0 --port 4200
   ```

5. En el teléfono abre `http://192.168.100.15:4200` e inicia sesión igual que en la PC.
6. Si no conecta, permite los puertos **4200** y **8000** en el Firewall de Windows (perfil de red activo).

El frontend usa el hostname del navegador para llamar a la API (`http://<misma-ip>:8000/api`), por lo que funciona igual en `localhost` que en la red local.

> **Micrófono:** los navegadores solo permiten grabar en `localhost` o bajo HTTPS. Por HTTP desde el teléfono se puede navegar, crear notas manuales y ver radiografías, pero el dictado por voz queda bloqueado. Para dictar desde el teléfono hay que servir el frontend con HTTPS (`ng serve --ssl`) o usar el micrófono desde la PC.

### 4. Reiniciar datos demo

```powershell
cd backend
.\.venv\Scripts\python.exe manage.py seed_demo
```

El comando es idempotente: restaura ítems, cuotas, pagos y estados originales sin duplicar registros. Las radiografías demo (`is_demo=True`) se eliminan y regeneran con Pillow en `backend/media/radiographs/demo/`, por lo que los estudios de demostración borrados o modificados vuelven a su estado inicial. Los archivos subidos por usuarios no se tocan.

### 5. Archivos y medios

- Las radiografías se guardan en `backend/media/radiographs/<paciente>/<año>/<mes>/`.
- Los audios de las notas clínicas se guardan en `backend/media/clinical_notes/<paciente>/<año>/<mes>/`.
- En desarrollo, Django sirve los archivos en `http://127.0.0.1:8000/media/` (solo con `DEBUG=True`).
- En producción configura `MEDIA_ROOT` en un volumen persistente y sirve `/media/` desde Nginx o un storage S3. Protege `/media/clinical_notes/` porque contiene datos clínicos sensibles.
- Los límites de 20 MB (radiografías) y 25 MB (audio) y los formatos permitidos se validan tanto en el navegador como en la API.
- El micrófono requiere `localhost` o HTTPS. Si el dentista usa otra PC de la red, configura HTTPS para que el navegador permita grabar.
- El soporte DICOM queda fuera de esta iteración; el visor trabaja con imágenes web y PDF.

## pgAdmin

Registra un servidor con estos datos:

- Host: `127.0.0.1`
- Puerto: `5433`
- Base de datos de mantenimiento: `denticare`
- Usuario: `clinic`
- Contraseña: `denticare_dev_2026`

También puedes usar `psql`:

```powershell
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -h 127.0.0.1 -p 5433 -U clinic -d denticare
```

## API

La especificación completa de todos los endpoints (parámetros, cuerpos, respuestas, enums y errores) está en **[`docs/API.md`](docs/API.md)**.

Base URL: `http://127.0.0.1:8000/api/` · autenticación JWT `Authorization: Bearer <access>` · paginación de 50 registros (`?page=N`, `?page_size=N` hasta 200).

| Módulo | Rutas principales | Métodos |
| --- | --- | --- |
| Autenticación | `/api/auth/login/`, `/api/auth/refresh/`, `/api/auth/me/` | `POST`, `GET` |
| Health | `/api/health/` | `GET` |
| Clínicas | `/api/clinics/`, `/api/clinics/{id}/` | `GET` |
| Profesionales | `/api/professionals/`, `/api/professionals/{id}/` | `GET` |
| Pacientes | `/api/patients/`, `/api/patients/{id}/` | CRUD |
| Citas | `/api/appointments/`, `/api/appointments/{id}/` | CRUD |
| Tratamientos | `/api/treatments/`, `/api/treatments/{id}/` | CRUD |
| Presupuestos | `/api/budgets/`, `/api/budgets/{id}/` | `GET` |
| Ítems | `/api/budgets/{id}/items/`, `/api/budgets/{id}/items/{item_id}/` | `POST`, `PATCH` |
| Pagos | `/api/budgets/{id}/payments/` | `POST` |
| Radiografías | `/api/radiographs/`, `/api/radiographs/{id}/` | CRUD |
| Estadísticas | `/api/radiographs/stats/` | `GET` |
| Notas clínicas | `/api/clinical-notes/`, `/api/clinical-notes/{id}/` | CRUD |
| Dictado por voz | `/api/clinical-notes/dictate/` | `POST` |
| Historia clínica | `/api/patients/{id}/medical-history/` | `GET`, `PUT`, `PATCH` |
| Plantillas consentimiento | `/api/consent-templates/`, `/api/consent-templates/{id}/` | `GET` |
| Consentimientos | `/api/patient-consents/`, `/api/patient-consents/{id}/` | `GET`, `POST` |
| Firma/anulación consentimiento | `/api/patient-consents/{id}/sign/`, `/attach-document/`, `/void/` | `POST` |
| Archivos privados consentimiento | `/api/patient-consents/{id}/signature/`, `/document/` | `GET` (autenticado) |
| Media | `/media/radiographs/...`, `/media/clinical_notes/...` | `GET` |
| Admin | `/admin/` | Interfaz web |

Documentación interactiva del admin: `http://127.0.0.1:8000/admin/`.
Raíz navegable de la API: `http://127.0.0.1:8000/api/` (con token).

## Estructura

```
clinica odontologica/
├─ backend/
│  ├─ accounts/        # usuarios, clínicas, profesionales, JWT y scoping por clínica/rol
│  ├─ patients/        # pacientes
│  ├─ scheduling/      # agenda de citas y validación de solapamientos
│  ├─ catalog/         # catálogo de tratamientos
│  ├─ billing/         # presupuestos, ítems, cuotas, pagos, laboratorio
│  ├─ imaging/         # radiografías, archivos, demo con Pillow, estadísticas
│  ├─ clinical/        # notas clínicas, dictado Whisper, historia clínica y consentimientos
│  ├─ config/          # settings y rutas
│  ├─ media/           # archivos públicos de demo/desarrollo (radiografías)
│  ├─ private_media/   # archivos clínicos privados (firmas/documentos de consentimiento)
│  ├─ requirements.txt
│  └─ manage.py
├─ frontend/
│  ├─ src/app/core/    # modelos, API, auth, formato, toasts
│  ├─ src/app/layout/  # shell, sidebar y topbar
│  └─ src/app/features # login, presupuesto, pacientes, ficha clínica, agenda, radiografías y placeholders
├─ docs/
│  ├─ API.md           # especificación completa de la API
│  ├─ CAMBIOS.md       # resumen de cambios realizados
│  ├─ QA-REGRESION.md  # informe de regresión QA
│  └─ REQUISITOS.md    # requisitos funcionales/no funcionales
└─ scripts/            # arranque/parada de base de datos y servidores
```

## Scripts útiles

```powershell
.\scripts\start-db.ps1     # inicia PostgreSQL local
.\scripts\stop-db.ps1      # detiene PostgreSQL local
.\scripts\start-api.ps1    # inicia Django en 127.0.0.1:8000
.\scripts\start-web.ps1    # inicia Angular en localhost:4200
.\scripts\seed-demo.ps1    # restaura los datos demo
```

## Pruebas

### Backend

El backend incluye 80 pruebas: pacientes (alta con clínica automática, autenticación, C.I. duplicado por clínica, mismo documento en otra clínica, descuento 0–100, filtro por estado, búsqueda y edición parcial), agenda (creación, autor/clínica, solapamiento por profesional y por paciente, citas contiguas y canceladas, duración, filtros, búsqueda, cambio de estado y borrado), facturación (totales, autenticación, alta de procedimientos, cambio de estado y validaciones de pagos), limpieza de datos demo (simulación, borrado selectivo, nota por ID y protección de datos reales), imagenología (subida, formatos, límite de 20 MB, pieza FDI, filtros, estadísticas, borrado físico del archivo y autenticación), notas clínicas (creación manual, título automático, dictado con transcripción simulada, validaciones, filtros, edición y borrado físico del audio) e historia clínica/consentimientos (permisos por rol, aislamiento por clínica, firma pad, adjunto escaneado privado, anulación y descargas autenticadas).

```powershell
cd backend
.\.venv\Scripts\python.exe manage.py test
```

Comandos útiles:

```powershell
# Solo un módulo
.\.venv\Scripts\python.exe manage.py test patients
.\.venv\Scripts\python.exe manage.py test scheduling
.\.venv\Scripts\python.exe manage.py test billing
.\.venv\Scripts\python.exe manage.py test imaging
.\.venv\Scripts\python.exe manage.py test clinical

# Solo historia clínica y consentimientos
.\.venv\Scripts\python.exe manage.py test clinical.tests_clinical_record

# Una clase o un método concreto
.\.venv\Scripts\python.exe manage.py test imaging.tests.ImagingApiTests
.\.venv\Scripts\python.exe manage.py test imaging.tests.ImagingApiTests.test_rejects_file_larger_than_20_mb

# Ver el detalle de cada prueba
.\.venv\Scripts\python.exe manage.py test -v 2

# Detenerse en el primer fallo y reutilizar la base de pruebas (más rápido)
.\.venv\Scripts\python.exe manage.py test --failfast --keepdb
```

Django crea una base de datos temporal `test_denticare`, aplica las migraciones y la elimina al terminar. No afecta los datos de `denticare`.

### Frontend

```powershell
cd frontend
npm test -- --watch=false
```

Angular usa Vitest + jsdom. Hay 92 pruebas (12 archivos): incluye el spec base de la app, utilidades de agenda, notas clínicas y las pantallas de ficha clínica (historia médica, consentimientos, modales de crear/firmar/detalle/anular, firma en pad y utilidades).

### Verificación manual

1. Inicia la base, la API y el frontend (`start-db.ps1`, `start-api.ps1`, `start-web.ps1`).
2. Entra con `admin@denticare.bo` / `DentiCare2026!`.
3. Revisa `/pacientes`: busca por C.I., abre la ficha, edita un teléfono y guarda.
4. Revisa `/agenda`: alterna día/semana, agenda una cita en una hora libre e intenta crear otra que se cruce para ver el mensaje de solapamiento.
5. Revisa `/radiografias`: sube un estudio, ábrelo en el visor, prueba zoom/rotación, descárgalo y elimínalo.
6. En el presupuesto, baja a **Evolución clínica**, presiona **Dictar nota**, habla y detente. Verifica que aparezca la transcripción, el audio y que puedas editarla o eliminarla.
7. Si borras contenido demo, restaura con `python manage.py seed_demo`.

## Próximas pantallas

La intención es continuar replicando los diseños de Stitch. Quedan el **Dashboard General**, la **Configuración & Roles**, el **odontograma FDI** y el **reporte de ingresos**. El visor DICOM con Cornerstone.js queda planificado para una iteración posterior.

Pendientes técnicos prioritarios (ver `docs/QA-REGRESION.md`): aplicar roles/aislamiento por clínica en todos los módulos, proteger descargas de medios clínicos, limitar intentos de login, evitar doble reserva de citas por concurrencia y completar auditoría/idempotencia.
