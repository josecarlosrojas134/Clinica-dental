# Requisitos del sistema — DentiCare Pro

**Versión:** 0.2 (borrador)
**Fecha:** 14 de diciembre de 2026
**Estado:** para revisión de la clínica

Este documento define **qué debe cumplir** el sistema. No describe cómo está programado: describe qué se considera correcto. Cada requisito tiene un estado y, cuando aplica, una forma de comprobarlo.

Estados usados:

| Símbolo | Significado |
| --- | --- |
| ✅ | Implementado y con prueba automática |
| 🟡 | Implementado parcialmente o sin prueba |
| ⬜ | Pendiente |
| ❓ | A definir por la clínica |

---

## 1. Contexto

Sistema de gestión para una clínica odontológica en Cochabamba, Bolivia.

- **Usuarios:** 3 a 5 personas (dirección, odontología, recepción).
- **Moneda:** bolivianos (`Bs`), dos decimales.
- **Documento de identidad:** C.I.
- **Convenio:** Caja Petrolera de Salud.
- **Idioma:** español (Bolivia).
- **Dictado por voz:** procesamiento local, sin servicios externos.
- **Datos de pacientes:** no deben salir de Bolivia ni de la clínica.

## 2. Alcance

**Dentro del alcance:** pacientes, agenda de citas, catálogo de tratamientos, presupuestos, pagos y cuotas, notas clínicas con dictado, radiografías, órdenes de laboratorio, usuarios y roles.

**Fuera del alcance (por ahora):** visor DICOM, facturación fiscal ante el SIN, aplicación móvil nativa, multi-sucursal, integración con WhatsApp.

---

## 3. Actores y permisos

| Actor | Descripción | Debe poder | No debe poder |
| --- | --- | --- | --- |
| **Dirección / Administrador** | Dueño o responsable de la clínica | Todo, incluido gestionar usuarios y eliminar registros | — |
| **Odontólogo** | Profesional que atiende | Ver y crear presupuestos, notas clínicas, radiografías; registrar pagos | Gestionar usuarios; borrar radiografías de otros |
| **Recepción** | Atención al público | Ver pacientes y presupuestos, registrar pagos, agendar | Crear o borrar notas clínicas; borrar radiografías; ver datos de otra clínica |

> ⬜ **Estado:** los roles existen en la base de datos, pero **el backend todavía no los aplica**. Hoy cualquier usuario autenticado puede hacer todo. Es el requisito pendiente más importante.

---

## 4. Requisitos funcionales

| ID | Requisito | Estado |
| --- | --- | --- |
| RF-01 | Iniciar sesión con correo y contraseña; sesión válida por 8 horas. | ✅ |
| RF-02 | Cerrar sesión y eliminar las credenciales del navegador. | ✅ |
| RF-03 | Registrar y consultar pacientes con C.I., nombre, teléfono y fecha de nacimiento. | ✅ |
| RF-04 | Mantener un catálogo de tratamientos con precio, categoría y estado. | ✅ |
| RF-05 | Crear presupuestos con número único, fecha, validez y profesional. | ✅ |
| RF-06 | Agregar procedimientos al presupuesto tomando el precio del catálogo. | ✅ |
| RF-07 | Cambiar el estado clínico de cada procedimiento (pendiente, en proceso, realizado). | ✅ |
| RF-08 | Generar cuotas con vencimiento y monto. | ✅ |
| RF-09 | Registrar pagos con método, referencia y fecha; actualizar el saldo. | ✅ |
| RF-10 | Crear notas clínicas manuales asociadas a un paciente y opcionalmente a un presupuesto. | ✅ |
| RF-11 | Dictar una nota por voz y transcribirla localmente. | ✅ |
| RF-12 | Conservar el audio original de cada nota dictada. | ✅ |
| RF-13 | Subir radiografías con tipo de estudio, pieza dental y hallazgos. | ✅ |
| RF-14 | Registrar órdenes de laboratorio. | ✅ |
| RF-15 | Buscar en presupuestos, notas y radiografías. | ✅ |
| RF-16 | Eliminar datos de demostración sin tocar los datos reales. | ✅ |
| RF-17 | Agendar citas: fecha, hora, paciente, profesional, tratamiento y duración. | ✅ |
| RF-18 | Ver la agenda por día, semana y profesional; marcar asistencia. | ✅ |
| RF-19 | Reportes de ingresos por período y tratamientos más realizados. | ⬜ |

---

## 5. Requisitos no funcionales

Estos son los que no se ven en pantalla y por eso se olvidan.

| ID | Requisito | Estado |
| --- | --- | --- |
| RNF-01 | El audio del dictado se procesa en el equipo de la clínica; no se envía a ningún servicio externo. | ✅ |
| RNF-02 | Los datos de pacientes residen en Bolivia o en la clínica. | 🟡 |
| RNF-03 | Todo acceso remoto usa HTTPS; el micrófono solo funciona bajo HTTPS o `localhost`. | ⬜ |
| RNF-04 | Los permisos por rol se aplican en el backend, no solo en la interfaz. | ⬜ |
| RNF-05 | Cada usuario solo accede a los datos de su propia clínica. | ⬜ |
| RNF-06 | Todo borrado o edición de nota clínica o radiografía queda registrado con usuario y fecha. | ⬜ |
| RNF-07 | Un pago no puede registrarse dos veces por un doble clic o un reintento de red. | ⬜ |
| RNF-08 | El inicio de sesión limita los intentos fallidos. | ⬜ |
| RNF-09 | Respaldo automático diario de la base y de los archivos; restauración probada. | ⬜ |
| RNF-10 | El sistema no arranca en producción si faltan `SECRET_KEY`, `DEBUG=False` o `ALLOWED_HOSTS`. | ⬜ |
| RNF-11 | Una nota de voz de 30 segundos se transcribe en menos de 30 segundos. | 🟡 |
| RNF-12 | La interfaz funciona en Chrome, Edge y Safari actuales, en escritorio y teléfono. | ✅ |
| RNF-13 | Cada cambio pasa las pruebas automáticas antes de publicarse (CI). | ⬜ |
| RNF-14 | El código pasa un analizador estático (lint) sin errores. | ⬜ |
| RNF-15 | Los audios y radiografías se conservan el tiempo que defina la clínica y luego se eliminan. ❓ | ❓ |
| RNF-16 | El sistema está disponible durante el horario de atención. ❓ | ❓ |

---

## 6. Reglas de negocio

| ID | Regla | Estado |
| --- | --- | --- |
| RN-01 | Todos los montos se expresan en `Bs` con dos decimales; no se usan decimales flotantes. | ✅ |
| RN-02 | El total del presupuesto = suma de ítems − descuentos. | ✅ |
| RN-03 | El saldo pendiente = total − pagos registrados. | ✅ |
| RN-04 | Un pago no puede superar el saldo pendiente del presupuesto. | ❓ |
| RN-05 | Las cuotas deben sumar el total del presupuesto. | 🟡 |
| RN-06 | El número de presupuesto es único. | ✅ |
| RN-07 | El C.I. identifica al paciente dentro de la clínica. | ✅ |
| RN-08 | Un procedimiento realizado no puede volver a pendiente sin autorización. | ❓ |
| RN-09 | Los datos de demostración se marcan y nunca se mezclan con los reales. | ✅ |
| RN-10 | Una cita no puede cruzarse con otra del mismo profesional ni del mismo paciente; las canceladas y no asistidas liberan el horario. | ✅ |

---

## 7. Criterios de aceptación

Un requisito está cumplido cuando se puede demostrar. Ejemplos para los pendientes de seguridad:

**RNF-04 — Roles**
> Dado un usuario con rol *Recepción*, cuando intenta eliminar una nota clínica, entonces el servidor responde `403` y la nota permanece.

**RNF-05 — Aislamiento por clínica**
> Dado un usuario de la clínica A, cuando consulta presupuestos, entonces la respuesta no contiene ningún presupuesto de la clínica B.

**RNF-07 — Pago duplicado**
> Dado un pago ya registrado, cuando se reenvía la misma solicitud con la misma clave de idempotencia, entonces no se crea un segundo pago y se devuelve el primero.

**RNF-08 — Fuerza bruta**
> Dados 10 intentos fallidos de inicio de sesión en un minuto, cuando se intenta el número 11, entonces el servidor responde `429` durante un minuto.

**RNF-10 — Arranque seguro**
> Dado un entorno sin `SECRET_KEY`, cuando se inicia el servidor con `DEBUG=False`, entonces el proceso se detiene con un mensaje claro.

**RN-10 — Solapamiento de citas**
> Dado un profesional con una cita de 09:00 a 10:00, cuando se intenta agendar otra a las 09:30, entonces el servidor responde `400`, explica el conflicto y no crea la segunda cita.

---

## 8. Trazabilidad requisito → prueba

| Requisito | Prueba actual | Falta |
| --- | --- | --- |
| RF-03, RN-07 | `patients/tests.py` (8) | — |
| RF-05 a RF-09 | `billing/tests.py` (9) | Casos de pago duplicado |
| RF-10 a RF-12 | `clinical/tests.py` (11) | Roles y auditoría |
| RF-13 a RF-15 | `imaging/tests.py` (9) | Aislamiento por clínica |
| RF-16 | `billing/tests_clean_demo.py` (5) | — |
| RF-17, RF-18, RN-10 | `scheduling/tests.py` (12) + `agenda.utils.spec.ts` (8) | Roles y aislamiento por clínica |
| RNF-04 a RNF-10 | — | Todas |
| RNF-13 a RNF-14 | — | CI y lint |

Total actual: **54 pruebas de backend** y **19 de frontend**.

---

## 9. Decisiones pendientes (solo la clínica puede responderlas)

1. ¿Quién puede **borrar** una nota clínica o una radiografía? ¿Solo dirección?
2. ¿Cuánto tiempo se conservan los **audios** del dictado? ¿Se pueden borrar al transcribir?
3. ¿El sistema debe ser accesible **desde fuera** de la clínica o solo en la red local?
4. ¿Se necesita **agenda** con recordatorios por WhatsApp en una primera etapa?
5. ¿Se manejará **más de una sucursal** en los próximos dos años?
6. ¿Cuánto tiempo de **caída** es aceptable? (define el nivel de respaldo)
7. ¿Se requiere **facturación fiscal** ante el SIN o solo comprobante interno?

---

## 10. Glosario

| Término | Significado |
| --- | --- |
| **Presupuesto** | Documento con procedimientos, precios y plan de pago de un paciente. |
| **Cuota** | Parte del pago total con fecha de vencimiento. |
| **Ítem** | Procedimiento individual dentro de un presupuesto. |
| **Dictado** | Nota clínica creada por voz, con transcripción y audio original. |
| **RPO** | Cantidad máxima de datos que se acepta perder ante una falla. |
| **RTO** | Tiempo máximo aceptable para volver a operar tras una falla. |
