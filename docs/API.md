# DentiCare Pro — Especificación de la API

Documentación de todos los endpoints expuestos por el backend de DentiCare Pro.

- **Base URL:** `http://127.0.0.1:8000/api/`
- **Formato:** JSON (`application/json`), salvo la subida de radiografías que usa `multipart/form-data`.
- **Autenticación:** JWT Bearer. Todas las rutas requieren token excepto `login`, `refresh` y `health`.
- **Paginación:** `{ "count", "next", "previous", "results" }`, 50 registros por página (`?page=N`).
- **Fechas:** ISO `YYYY-MM-DD`. **Fechas/hora:** ISO 8601. **Montos:** números JSON en bolivianos (`Bs`).
- **Raíz navegable:** `GET /api/` (con token) muestra los recursos disponibles.

## Índice

1. [Autenticación](#1-autenticación)
2. [Health check](#2-health-check)
3. [Clínicas](#3-clínicas)
4. [Profesionales](#4-profesionales)
5. [Pacientes](#5-pacientes)
6. [Tratamientos](#6-tratamientos)
7. [Presupuestos](#7-presupuestos)
8. [Radiografías](#8-radiografías)
9. [Notas clínicas y dictado por voz](#9-notas-clínicas-y-dictado-por-voz)
10. [Media y administración](#10-media-y-administración)
11. [Errores](#11-errores)
12. [Resumen de rutas](#12-resumen-de-rutas)

---

## 1. Autenticación

### `POST /api/auth/login/`

Público. Autentica por correo electrónico y devuelve los tokens JWT y el usuario.

**Body**

```json
{
  "email": "admin@denticare.bo",
  "password": "DentiCare2026!"
}
```

**Respuesta `200`**

```json
{
  "refresh": "eyJhbGciOiJIUzI1NiIs...",
  "access": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "email": "admin@denticare.bo",
    "full_name": "Dra. Sofía Jenkins",
    "role": "ADMIN",
    "role_display": "Administrador",
    "phone": "+591 707 11223",
    "avatar_url": "",
    "professional": {
      "id": 1,
      "specialty": "Odontología Integral y Rehabilitación Oral",
      "license_number": "CB-12345",
      "clinic": 1
    }
  }
}
```

### `POST /api/auth/refresh/`

Público. Renueva el access token.

**Body**

```json
{ "refresh": "eyJhbGciOiJIUzI1NiIs..." }
```

**Respuesta `200`**

```json
{ "access": "eyJhbGciOiJIUzI1NiIs..." }
```

### `GET /api/auth/me/`

Requiere token. Devuelve el usuario autenticado con la misma estructura de `user` del login.

**Header**

```
Authorization: Bearer <access>
```

**Roles disponibles:** `ADMIN`, `DENTIST`, `RECEPTION`.

---

## 2. Health check

### `GET /api/health/`

Público. Verifica que el servicio esté arriba.

**Respuesta `200`**

```json
{
  "status": "ok",
  "service": "denticare-api"
}
```

---

## 3. Clínicas

Solo lectura (`ReadOnlyModelViewSet`). Devuelve únicamente clínicas activas.

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/clinics/` | Lista de clínicas activas |
| `GET` | `/api/clinics/{id}/` | Detalle de una clínica |

**Campos**

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `id` | entero | Identificador |
| `name` | string | Nombre de la clínica |
| `branch` | string | Sucursal |
| `address` | string | Dirección |
| `phone` | string | Teléfono |
| `email` | string | Correo |
| `is_active` | boolean | Activa |

---

## 4. Profesionales

Solo lectura. La clínica se devuelve anidada.

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/professionals/` | Lista de profesionales |
| `GET` | `/api/professionals/{id}/` | Detalle de un profesional |

**Campos**

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `id` | entero | Identificador |
| `full_name` | string | Nombre del usuario asociado |
| `email` | string | Correo del usuario |
| `clinic` | objeto | Clínica anidada (`id`, `name`, `branch`, ...) |
| `specialty` | string | Especialidad |
| `license_number` | string | Matrícula profesional |
| `color` | string | Color de agenda (hex) |

---

## 5. Pacientes

CRUD completo (`ModelViewSet`).

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/patients/` | Lista y búsqueda |
| `POST` | `/api/patients/` | Crea un paciente |
| `GET` | `/api/patients/{id}/` | Detalle |
| `PUT` | `/api/patients/{id}/` | Reemplaza el paciente |
| `PATCH` | `/api/patients/{id}/` | Actualización parcial |
| `DELETE` | `/api/patients/{id}/` | Elimina |

**Parámetros de lista**

| Parámetro | Ejemplo | Descripción |
| --- | --- | --- |
| `search` | `?search=Valentina` | Busca en nombre, apellido, C.I., teléfono y email |
| `ordering` | `?ordering=last_name` | `last_name` o `created_at` |
| `page` | `?page=2` | Página |

**Body de creación**

```json
{
  "clinic": 1,
  "first_name": "Valentina",
  "last_name": "Silva Morán",
  "document_type": "CI",
  "document_number": "8541236-CB",
  "birth_date": "1994-03-18",
  "phone": "591 700 12345",
  "email": "valentina@example.com",
  "address": "Av. América #123",
  "city": "Cochabamba",
  "insurance_provider": "Caja Petrolera de Salud",
  "insurance_discount_percent": 15,
  "allergies": "Penicilina",
  "medical_notes": "",
  "is_active": true
}
```

**Campos**

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `clinic` | entero | Sí | FK a clínica |
| `first_name` | string | Sí | Máx. 100 |
| `last_name` | string | Sí | Máx. 100 |
| `document_type` | enum | No | `CI`, `NIT`, `PASSPORT` (default `CI`) |
| `document_number` | string | Sí | Único por clínica + tipo de documento |
| `birth_date` | date | No | `YYYY-MM-DD` |
| `phone` | string | No | |
| `email` | string | No | |
| `address` | string | No | |
| `city` | string | No | Default `Cochabamba` |
| `insurance_provider` | string | No | Convenio / seguro |
| `insurance_discount_percent` | decimal | No | 0–100 |
| `allergies` | string | No | |
| `medical_notes` | string | No | |
| `is_active` | boolean | No | Default `true` |

**Solo lectura:** `id`, `full_name`, `initials`, `age`, `document_type_display`.

---

## 6. Tratamientos

CRUD completo. El listado devuelve solo tratamientos activos.

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/treatments/` | Catálogo activo |
| `POST` | `/api/treatments/` | Crea un tratamiento |
| `GET` | `/api/treatments/{id}/` | Detalle |
| `PUT` | `/api/treatments/{id}/` | Reemplaza |
| `PATCH` | `/api/treatments/{id}/` | Actualización parcial |
| `DELETE` | `/api/treatments/{id}/` | Elimina |

**Parámetros de lista**

| Parámetro | Ejemplo | Descripción |
| --- | --- | --- |
| `search` | `?search=endodoncia` | Busca en código, nombre, descripción y técnica |
| `category` | `?category=ENDODONCIA` | Filtra por categoría |
| `ordering` | `?ordering=price` | `code`, `name`, `price` |
| `page` | `?page=2` | Página |

**Body**

```json
{
  "code": "D3330",
  "name": "Endodoncia Mecanizada Multirradicular",
  "description": "Tratamiento de conductos con sistema rotatorio.",
  "category": "ENDODONCIA",
  "price": 1000,
  "duration_minutes": 90,
  "technique": "WaveOne Gold",
  "is_active": true
}
```

**Categorías**

| Valor | Etiqueta |
| --- | --- |
| `PREVENCION` | Prevención |
| `OPERATORIA` | Operatoria |
| `ENDODONCIA` | Endodoncia |
| `ESTETICA` | Estética |
| `PROTESIS` | Prótesis |
| `CIRUGIA` | Cirugía |
| `IMPLANTOLOGIA` | Implantología |
| `ORTODONCIA` | Ortodoncia |
| `PERIODONCIA` | Periodoncia |
| `OTROS` | Otros |

**Solo lectura:** `id`, `category_display`.

---

## 7. Presupuestos

Lectura de presupuestos + acciones clínicas/financieras. No permite crear ni eliminar presupuestos por API en esta versión.

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/budgets/` | Lista resumida |
| `GET` | `/api/budgets/{id}/` | Detalle completo |
| `POST` | `/api/budgets/{id}/items/` | Agrega procedimiento |
| `PATCH` | `/api/budgets/{id}/items/{item_id}/` | Cambia estado del ítem |
| `POST` | `/api/budgets/{id}/payments/` | Registra un pago |

**Parámetros de lista**

| Parámetro | Ejemplo | Descripción |
| --- | --- | --- |
| `search` | `?search=PR-2026` | Código, paciente, C.I. o profesional |
| `status` | `?status=APPROVED` | Estado del presupuesto |
| `patient` | `?patient=1` | ID del paciente |
| `ordering` | `?ordering=-created_at` | `created_at`, `issue_date`, `updated_at` |
| `page` | `?page=2` | Página |

**Estados de presupuesto**

| Valor | Etiqueta |
| --- | --- |
| `DRAFT` | Borrador |
| `PENDING` | Pendiente |
| `APPROVED` | Aprobado |
| `IN_PROGRESS` | En tratamiento |
| `COMPLETED` | Finalizado |
| `REJECTED` | Rechazado |
| `EXPIRED` | Vencido |

### `GET /api/budgets/`

Devuelve la lista resumida:

```json
{
  "count": 1,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": 1,
      "code": "PR-2026-0492",
      "status": "APPROVED",
      "status_display": "Aprobado",
      "issue_date": "2026-11-30",
      "valid_until": "2026-12-30",
      "patient": 1,
      "patient_name": "Valentina Silva Morán",
      "patient_document": "8541236-CB",
      "professional_name": "Dra. Sofía Jenkins",
      "total": 6780,
      "paid_total": 3500,
      "balance": 3280,
      "paid_percent": 51.6,
      "item_count": 5
    }
  ]
}
```

### `GET /api/budgets/{id}/`

Devuelve el detalle con:

- `patient`: objeto completo del paciente.
- `clinic`: clínica anidada.
- `professional`: `{ id, full_name, specialty, license_number }` o `null`.
- `items`: procedimientos con tratamiento anidado y subtotales.
- `installments`: cuotas con `paid_amount`, `outstanding`, `status`, `last_payment`.
- `payments`: pagos registrados.
- `lab_orders`: órdenes de laboratorio.
- `summary`: `gross_total`, `discount_total`, `total`, `paid_total`, `balance`, `paid_percent`, `pending_percent`, `item_count`, `installment_count`.
- `audit`: `created_at`, `updated_at`, `valid_days`.

**Estados de cuota:** `PAID`, `PARTIAL`, `OVERDUE`, `PENDING`.
**Estados de orden de laboratorio:** `SENT`, `IN_PROGRESS`, `RECEIVED`, `DELIVERED`, `CANCELLED`.

### `POST /api/budgets/{id}/items/`

Agrega un procedimiento al presupuesto. El precio unitario se toma del catálogo.

**Body**

```json
{
  "treatment": 3,
  "tooth": "16",
  "quantity": 1,
  "discount_percent": 10,
  "technique": "WaveOne Gold",
  "status": "PENDING",
  "notes": ""
}
```

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `treatment` | entero | Sí | Tratamiento activo |
| `tooth` | string | No | Default `GEN`; admite FDI o `GEN` |
| `quantity` | entero | No | 1–20, default `1` |
| `discount_percent` | decimal | No | 0–100, default `0` |
| `technique` | string | No | Máx. 180 |
| `status` | enum | No | Default `PENDING` |
| `notes` | string | No | Máx. 250 |

**Respuesta `201`:** presupuesto completo actualizado.

### `PATCH /api/budgets/{id}/items/{item_id}/`

Cambia únicamente el estado clínico del ítem.

**Body**

```json
{ "status": "COMPLETED" }
```

**Estados de ítem**

| Valor | Etiqueta |
| --- | --- |
| `COMPLETED` | Realizado |
| `IN_PROGRESS` | En Proceso |
| `LAB` | Pend. Laboratorio |
| `PENDING` | Pendiente |
| `CANCELLED` | Cancelado |

**Respuesta `200`:** presupuesto completo actualizado.

### `POST /api/budgets/{id}/payments/`

Registra un pago sobre una cuota del presupuesto.

**Body**

```json
{
  "installment": 1,
  "amount": 500,
  "method": "QR",
  "reference": "QR-2026-001",
  "paid_at": "2026-12-03",
  "notes": ""
}
```

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `installment` | entero | Sí | Debe pertenecer al presupuesto |
| `amount` | decimal | Sí | Mayor a `0` y menor o igual al saldo de la cuota |
| `method` | enum | No | Default `CASH` |
| `reference` | string | No | Máx. 120 |
| `paid_at` | date | No | Default hoy |
| `notes` | string | No | Máx. 250 |

**Métodos de pago**

| Valor | Etiqueta |
| --- | --- |
| `CASH` | Efectivo |
| `DEBIT` | Tarjeta débito |
| `CREDIT` | Tarjeta crédito |
| `TRANSFER` | Transferencia bancaria |
| `QR` | Pago QR |
| `OTHER` | Otro |

**Validaciones**

- La cuota debe pertenecer al presupuesto indicado.
- La cuota no debe estar pagada.
- El monto no puede superar el saldo pendiente de la cuota.

**Respuesta `201`:** presupuesto completo actualizado con el pago y los nuevos totales.

---

## 8. Radiografías

CRUD completo + estadísticas. Los archivos se guardan en `media/radiographs/<paciente>/<año>/<mes>/`.

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/radiographs/` | Lista y búsqueda |
| `POST` | `/api/radiographs/` | Sube un estudio (`multipart/form-data`) |
| `GET` | `/api/radiographs/{id}/` | Detalle |
| `PUT` | `/api/radiographs/{id}/` | Reemplaza datos/archivo |
| `PATCH` | `/api/radiographs/{id}/` | Actualización parcial |
| `DELETE` | `/api/radiographs/{id}/` | Elimina registro y archivo físico |
| `GET` | `/api/radiographs/stats/` | Estadísticas agregadas |

**Parámetros de lista**

| Parámetro | Ejemplo | Descripción |
| --- | --- | --- |
| `search` | `?search=CBCT` | Título, pieza, notas, hallazgos, paciente o C.I. |
| `patient` | `?patient=1` | ID del paciente |
| `study_type` | `?study_type=PERIAPICAL` | Tipo de estudio |
| `tooth` | `?tooth=16` | Pieza FDI exacta |
| `ordering` | `?ordering=-taken_at` | `taken_at`, `created_at`, `title`, `study_type` |
| `page` | `?page=2` | Página |

**Tipos de estudio**

| Valor | Etiqueta |
| --- | --- |
| `PANORAMIC` | Panorámica |
| `PERIAPICAL` | Periapical |
| `BITEWING` | Bitewing |
| `OCCLUSAL` | Oclusal |
| `CBCT` | CBCT / 3D |
| `OTHER` | Otro estudio |

**Pieza dental:** FDI entre `11` y `48`, o `GEN` para general / toda la boca.

### `POST /api/radiographs/`

Enviar como `multipart/form-data`.

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `file` | archivo | Sí | JPG, JPEG, PNG, WEBP o PDF · máx. 20 MB |
| `patient` | entero | Sí | Paciente activo |
| `title` | string | Sí | Máx. 180 |
| `study_type` | enum | No | Default `PERIAPICAL` |
| `tooth` | string | No | FDI o `GEN`, default `GEN` |
| `taken_at` | date | No | Default hoy |
| `notes` | string | No | Observaciones |
| `findings` | string | No | Hallazgos clínicos |

**Respuesta `201`**

```json
{
  "id": 4,
  "patient": 1,
  "patient_name": "Valentina Silva Morán",
  "patient_document": "8541236-CB",
  "title": "CBCT · Planificación implante 36",
  "study_type": "CBCT",
  "study_type_display": "CBCT / 3D",
  "tooth": "36",
  "tooth_display": "#36",
  "taken_at": "2026-11-27",
  "file_url": "http://127.0.0.1:8000/media/radiographs/1/2026/11/archivo.png",
  "file_name": "cbct-36.png",
  "file_size": 297997,
  "file_size_display": "291 KB",
  "mime_type": "image/png",
  "is_image": true,
  "notes": "Corte axial de planificación.",
  "findings": "Reborde alveolar con altura disponible de 11.8 mm.",
  "uploaded_by": 1,
  "uploaded_by_name": "Dra. Sofía Jenkins",
  "is_demo": false,
  "created_at": "2026-12-03T09:15:00-0400",
  "updated_at": "2026-12-03T09:15:00-0400"
}
```

**Solo lectura:** `id`, `patient_name`, `patient_document`, `study_type_display`, `tooth_display`, `file_url`, `file_name`, `file_size`, `file_size_display`, `mime_type`, `is_image`, `uploaded_by`, `uploaded_by_name`, `is_demo`, `created_at`, `updated_at`.

**Ejemplo con curl**

```powershell
curl.exe -X POST "http://127.0.0.1:8000/api/radiographs/" `
  -H "Authorization: Bearer $TOKEN" `
  -F "patient=1" `
  -F "title=Periapical pieza 16" `
  -F "study_type=PERIAPICAL" `
  -F "tooth=16" `
  -F "taken_at=2026-12-03" `
  -F "findings=Sin lesión periapical activa" `
  -F "file=@C:\ruta\radiografia.png"
```

### `GET /api/radiographs/stats/`

**Respuesta `200`**

```json
{
  "total": 4,
  "patients": 1,
  "by_type": {
    "PANORAMIC": 1,
    "PERIAPICAL": 1,
    "BITEWING": 1,
    "CBCT": 1
  },
  "latest": {
    "id": 4,
    "title": "CBCT · Planificación implante 36",
    "study_type_display": "CBCT / 3D",
    "tooth_display": "#36",
    "taken_at": "2026-11-27",
    "file_url": "http://127.0.0.1:8000/media/radiographs/1/2026/11/archivo.png"
  }
}
```

### `DELETE /api/radiographs/{id}/`

Elimina el registro y el archivo físico del almacenamiento. Responde `204 No Content`.

---

## 9. Notas clínicas y dictado por voz

Historial de evolución clínica por paciente. Cada nota puede ser manual o dictada por voz; las notas de voz guardan también el archivo de audio original. La transcripción se realiza localmente con `faster-whisper`, sin enviar el audio a servicios externos.

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/clinical-notes/` | Lista y búsqueda |
| `POST` | `/api/clinical-notes/` | Crea una nota manual |
| `GET` | `/api/clinical-notes/{id}/` | Detalle |
| `PATCH` | `/api/clinical-notes/{id}/` | Actualiza título o texto |
| `DELETE` | `/api/clinical-notes/{id}/` | Elimina la nota y su audio |
| `POST` | `/api/clinical-notes/dictate/` | Sube audio, transcribe y crea la nota |

**Parámetros de lista**

| Parámetro | Ejemplo | Descripción |
| --- | --- | --- |
| `search` | `?search=endodoncia` | Título, texto, paciente, C.I., presupuesto o autor |
| `patient` | `?patient=1` | ID del paciente |
| `budget` | `?budget=1` | ID del presupuesto |
| `source` | `?source=VOICE` | `VOICE` o `MANUAL` |
| `ordering` | `?ordering=-created_at` | `created_at`, `updated_at` |
| `page` | `?page=2` | Página |

**Origen de la nota**

| Valor | Etiqueta |
| --- | --- |
| `VOICE` | Dictado por voz |
| `MANUAL` | Nota manual |

### `POST /api/clinical-notes/`

Crea una nota escrita. El título es opcional; si se omite, el backend genera `Nota clínica · DD/MM/YYYY HH:MM`.

**Body**

```json
{
  "patient": 1,
  "budget": 1,
  "title": "Control post-endodoncia",
  "text": "Paciente refiere leve sensibilidad al frío en pieza 16."
}
```

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `patient` | entero | Sí | Paciente activo |
| `budget` | entero | No | Debe pertenecer al paciente |
| `title` | string | No | Máx. 180 |
| `text` | string | Sí | Contenido de la nota |

**Respuesta `201`:** objeto `ClinicalNote` completo (ver campos abajo).

### `POST /api/clinical-notes/dictate/`

Recibe un audio, lo transcribe con Whisper local y guarda la nota con el audio adjunto. Enviar como `multipart/form-data`.

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `audio` | archivo | Sí | WEBM, OGG, WAV, MP3, M4A, AAC o FLAC · máx. 25 MB |
| `patient` | entero | Sí | Paciente activo |
| `budget` | entero | No | Debe pertenecer al paciente |
| `title` | string | No | Si se omite: `Nota de voz · DD/MM/YYYY HH:MM` |

**Respuesta `201`**

```json
{
  "id": 3,
  "patient": 1,
  "patient_name": "Valentina Silva Morán",
  "patient_document": "8541236-CB",
  "budget": 1,
  "budget_code": "PR-2026-0492",
  "author": 1,
  "author_name": "Dra. Sofía Jenkins",
  "title": "Nota de voz · 05/12/2026 14:02",
  "text": "Pieza 16, endodoncia mecanizada sin lesión periapical. Control en 15 días.",
  "source": "VOICE",
  "source_display": "Dictado por voz",
  "audio_url": "http://127.0.0.1:8000/media/clinical_notes/1/2026/12/nota-20261205-140204-ab12cd.wav",
  "audio_name": "nota-20261205-140204-ab12cd.wav",
  "audio_size": 446378,
  "audio_size_display": "435.9 KB",
  "audio_duration": 10.1,
  "is_demo": false,
  "created_at": "2026-12-05T14:02:04-0400",
  "updated_at": "2026-12-05T14:02:04-0400"
}
```

**Campos**

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id` | entero | Identificador |
| `patient`, `patient_name`, `patient_document` | entero/string | Paciente asociado |
| `budget`, `budget_code` | entero/string | Presupuesto asociado o `null` |
| `author`, `author_name` | entero/string | Usuario que registró la nota |
| `title` | string | Título visible |
| `text` | string | Transcripción o nota escrita |
| `source`, `source_display` | enum/string | `VOICE` o `MANUAL` |
| `audio_url` | string/null | URL del audio; `null` en notas manuales |
| `audio_name` | string | Nombre del archivo |
| `audio_size`, `audio_size_display` | entero/string | Tamaño en bytes y legible |
| `audio_duration` | decimal/null | Duración en segundos |
| `is_demo` | boolean | Datos de demostración |
| `created_at`, `updated_at` | datetime | Auditoría |

**Solo lectura:** todos los campos anteriores. En la creación manual solo se envían `patient`, `budget`, `title` y `text`.

**Ejemplo con curl**

```powershell
curl.exe -X POST "http://127.0.0.1:8000/api/clinical-notes/dictate/" `
  -H "Authorization: Bearer $TOKEN" `
  -F "patient=1" `
  -F "budget=1" `
  -F "audio=@C:\ruta\nota-voz.webm"
```

**Almacenamiento:** `media/clinical_notes/<paciente>/<año>/<mes>/`. Al eliminar la nota se borra también el archivo de audio.

**Transcripción local:** el modelo se descarga una sola vez y se carga en memoria. Para prepararlo antes de la primera grabación:

```powershell
cd backend
.\.venv\Scripts\python.exe manage.py download_whisper_model
```

Variables de entorno: `WHISPER_MODEL` (default `small`), `WHISPER_DEVICE` (`cpu`), `WHISPER_COMPUTE_TYPE` (`int8`), `WHISPER_LANGUAGE` (`es`) y `CLINICAL_AUDIO_MAX_MB` (default `25`).

**Privacidad:** el audio no se envía a servicios externos. En producción, protege `/media/clinical_notes/` con autenticación y define una política de retención.

---

## 10. Media y administración

| Ruta | Descripción |
| --- | --- |
| `GET /media/radiographs/...` | Estudios servidos por Django con `DEBUG=True` |
| `GET /media/clinical_notes/...` | Audios de notas clínicas servidos con `DEBUG=True` |
| `GET /admin/` | Panel de administración de Django |

En producción, `/media/` debe servirse desde Nginx, un volumen persistente o almacenamiento S3.

---

## 11. Errores

| Código | Cuándo ocurre |
| --- | --- |
| `200` | Consulta o actualización correcta |
| `201` | Recurso creado (ítem, pago, radiografía, nota clínica) |
| `204` | Eliminación correcta |
| `400` | Validación fallida |
| `401` | Token ausente, inválido o expirado |
| `404` | Recurso inexistente |
| `405` | Método no permitido para la ruta |

**Formato típico de validación**

```json
{
  "file": ["El archivo supera el límite de 20 MB."]
}
```

```json
{
  "detail": "La cuota seleccionada ya está pagada."
}
```

```json
{
  "audio": ["No se detectó voz en la grabación. Acércate al micrófono e intenta nuevamente."]
}
```

**Ejemplo de autenticación con PowerShell**

```powershell
$body = @{ email = "admin@denticare.bo"; password = "DentiCare2026!" } | ConvertTo-Json
$login = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/auth/login/" `
  -Method Post -ContentType "application/json" -Body $body
$headers = @{ Authorization = "Bearer $($login.access)" }

Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/radiographs/stats/" -Headers $headers
```

---

## 12. Resumen de rutas

| Módulo | Rutas | Métodos |
| --- | --- | --- |
| Auth | `/api/auth/login/`, `/api/auth/refresh/`, `/api/auth/me/` | `POST`, `POST`, `GET` |
| Health | `/api/health/` | `GET` |
| Clínicas | `/api/clinics/`, `/api/clinics/{id}/` | `GET` |
| Profesionales | `/api/professionals/`, `/api/professionals/{id}/` | `GET` |
| Pacientes | `/api/patients/`, `/api/patients/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` |
| Tratamientos | `/api/treatments/`, `/api/treatments/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` |
| Presupuestos | `/api/budgets/`, `/api/budgets/{id}/` | `GET` |
| Ítems de presupuesto | `/api/budgets/{id}/items/`, `/api/budgets/{id}/items/{item_id}/` | `POST`, `PATCH` |
| Pagos | `/api/budgets/{id}/payments/` | `POST` |
| Radiografías | `/api/radiographs/`, `/api/radiographs/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` |
| Estadísticas | `/api/radiographs/stats/` | `GET` |
| Notas clínicas | `/api/clinical-notes/`, `/api/clinical-notes/{id}/` | `GET`, `POST`, `PATCH`, `DELETE` |
| Dictado por voz | `/api/clinical-notes/dictate/` | `POST` |
| Media | `/media/radiographs/...`, `/media/clinical_notes/...` | `GET` |
| Admin | `/admin/` | Interfaz web |

---

## Credenciales demo

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Administradora | `admin@denticare.bo` | `DentiCare2026!` |
| Recepción | `recepcion@denticare.bo` | `DentiCare2026!` |

## Pruebas relacionadas

```powershell
cd backend
.\.venv\Scripts\python.exe manage.py test
```

Cobertura actual: autenticación, totales de presupuesto, alta de ítems, cambio de estado, validaciones de pagos, subida de radiografías, formatos, límite de 20 MB, pieza FDI, filtros, estadísticas, borrado físico del archivo, notas clínicas manuales, dictado con transcripción simulada, validaciones de audio, filtros, edición y borrado físico del audio.
