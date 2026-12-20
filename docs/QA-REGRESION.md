# Informe de regresión — DentiCare Pro

**Fecha:** 15 de diciembre de 2026  
**Alcance:** regresión integral de backend, API, interfaz de escritorio y vista móvil.  
**Commit base:** `4d919c5` (`feat: modulos de pacientes y agenda de citas`).  
**Ambiente:** backend local `http://127.0.0.1:8000`, frontend `http://127.0.0.1:4200`, PostgreSQL local en el puerto `5433`.  
**Datos:** únicamente datos demo y registros temporales con prefijo `QA-` / `QA-UI`. No se usaron datos reales de pacientes.  
**Naturaleza de esta fase:** QA y documentación. No se modificó código de la aplicación; solo se crearon y limpiaron registros temporales y se restauró la demo con `seed_demo`.

**Escala de severidad**

| Severidad | Criterio |
| --- | --- |
| **Alta** | Compromete el aislamiento de datos, permisos, seguridad o una funcionalidad crítica del flujo clínico. |
| **Media** | Afecta integridad de datos, manejo controlado de errores o reglas de negocio, con impacto acotado. |
| **Baja** | Validación menor o caso límite poco probable. |

---

## 1. Resumen ejecutivo

- **Pruebas base:** backend **54/54 OK**, frontend **19/19 OK**, `/api/health/` respondió correctamente y el frontend respondió HTTP 200.
- **API:** se ejecutaron **99 casos**. La salida cruda del script fue **78 PASS / 21 FAIL**. Al descartar **3 falsos positivos** (`A09`, `R12`, `S04`), quedan **81 PASS / 18 FAIL** en la matriz. La sonda de concurrencia reclasificó `G16` (que había pasado en una sola petición) a fallo, dejando el consolidado en **80 PASS / 19 FAIL**: **18 defectos de la matriz más la carrera de doble reserva de citas**.
- **Defectos API consolidados:** **19 casos** (14 Alta, 3 Media, 2 Baja), agrupados en 12 hallazgos por causa común.
- **Interfaz:** se ejecutaron **30 casos** en Edge headless con Playwright: **29 PASS / 1 FAIL**. El único fallo real es **U14 (Alta)**: el menú de estados clínicos de un ítem del presupuesto queda recortado y no permite seleccionar “Pend. laboratorio”, “Realizado” ni “Cancelado”.
- **Riesgo principal:** el backend solo exige estar autenticado; **no aplica roles ni aislamiento por clínica**, los archivos clínicos pueden descargarse sin sesión, no hay límite de intentos de login y existe una carrera de doble reserva de citas. **Se recomienda no habilitar producción ni acceso externo hasta corregir los hallazgos de severidad Alta.**
- **Recomendación:** ejecutar primero el bloque de endurecimiento de seguridad (roles, aislamiento por clínica, medios protegidos, bloqueo de login, restricción de concurrencia y auditoría), corregir U14 y luego repetir esta regresión.

---

## 2. Alcance y método

### 2.1 Backend y API

Se probaron las áreas de autenticación, pacientes, presupuestos, pagos, notas clínicas, dictado, radiografías, agenda y seguridad. La matriz incluyó operaciones con usuario administrador, usuario de recepción y una clínica temporal secundaria para comprobar aislamiento.

Se usaron datos temporales con prefijos `QA-` y una clínica de prueba; al finalizar se ejecutó la limpieza y se verificó que no quedaran pacientes, citas, clínicas ni presupuestos `QA-`.

Archivos locales de evidencia:

- `C:\Users\Usuario\AppData\Local\Temp\opencode\qa\api-results.json` — resultado crudo de los 99 casos.
- `C:\Users\Usuario\AppData\Local\Temp\opencode\qa\api-regression.mjs` — script de regresión API.
- `C:\Users\Usuario\AppData\Local\Temp\opencode\qa\concurrency-probe.mjs` — sonda de concurrencia de citas.
- `C:\Users\Usuario\AppData\Local\Temp\opencode\qa\qa_setup.py` y `qa_cleanup.py` — preparación y limpieza de datos temporales.

### 2.2 Interfaz

Regresión con **Playwright + Microsoft Edge headless**:

- Escritorio: **1440 × 900**.
- Móvil simulado: **390 × 844**, con `isMobile` y `hasTouch`.
- Flujos: login y logout, pacientes, agenda, presupuesto, ítems, notas manuales, pagos, radiografías, visor, eliminación con confirmación y navegación responsiva.
- Se monitorearon errores de consola, `pageerror`, respuestas HTTP 5xx y solicitudes fallidas.

Archivos locales de evidencia:

- `C:\Users\Usuario\AppData\Local\Temp\opencode\qa\ui-results.json` — resultado de los 30 casos.
- `C:\Users\Usuario\AppData\Local\Temp\opencode\qa\ui-regression.mjs` — script de regresión de interfaz.
- `C:\Users\Usuario\AppData\Local\Temp\opencode\qa\ui-console.txt` — salida de la corrida final.
- Captura del defecto U14 en el repositorio: `docs/screenshots/qa-u14-menu-estados-recortado.png`.
- `C:\Users\Usuario\AppData\Local\Temp\opencode\qa\ui-shots\FAIL-U14.png` — captura original de la corrida.

### 2.3 Reconciliación de resultados API

| Vista | Total | PASS | FAIL | Explicación |
| --- | ---: | ---: | ---: | --- |
| Salida cruda del script | 99 | 78 | 21 | Incluye 3 falsos positivos de automatización y `G16` como PASS de una sola petición. |
| Matriz depurada | 99 | 81 | 18 | `A09`, `R12` y `S04` se confirman como PASS tras verificación manual. |
| Consolidado con sonda de concurrencia | 99 | 80 | 19 | La sonda demuestra que `G16` falla bajo concurrencia: 5 de 5 citas idénticas creadas. |

Los 18 fallos de la matriz depurada más `G16` son los casos reales listados en la sección 3.

---

## 3. Resultados API por área

| Área | Casos | PASS consolidados | FAIL consolidados | Observaciones |
| --- | ---: | ---: | ---: | --- |
| Autenticación | 10 | 9 | 1 | `A09` es falso positivo; falla `A10` (sin límite de intentos). |
| Pacientes | 15 | 12 | 3 | Fallan `P11`, `P14`, `P15`. |
| Presupuestos | 11 | 9 | 2 | Fallan `B01`, `B09`. |
| Pagos | 13 | 11 | 2 | Fallan `B20`, `B23`. |
| Notas clínicas | 8 | 5 | 3 | Fallan `C04`, `C07`, `C08`. |
| Dictado | 4 | 4 | 0 | Sin fallos en los casos API ejecutados; ver brecha E2E en la sección 6. |
| Radiografías | 12 | 10 | 2 | `R12` es falso positivo; fallan `R03`, `R11`. |
| Agenda | 17 | 12 | 5 | Fallan `G01`, `G14`, `G15`, `G17`; `G16` se reclasifica por la sonda de concurrencia. |
| Seguridad | 9 | 8 | 1 | `S04` es falso positivo; falla `S06`. |
| **Total** | **99** | **80** | **19** | **18 defectos de matriz + carrera `G16`.** |

---

## 4. Defectos confirmados de API

La tabla agrupa casos con la misma causa raíz. Cada ID corresponde a un caso ejecutado en la matriz.

| Casos | Severidad | Hallazgo | Evidencia | Causa raíz y archivo |
| --- | --- | --- | --- | --- |
| `A10` | Alta | No hay límite de intentos fallidos de inicio de sesión. | 20 intentos fallidos → **20 respuestas 401 y 0 respuestas 429**. | `REST_FRAMEWORK` solo configura JWT e `IsAuthenticated`; no hay throttling ni bloqueo en el login. `backend/config/settings.py`, vista de autenticación. |
| `P14`, `B01`, `C07`, `G01` | Alta | Un usuario de recepción puede leer datos de otra clínica: paciente, presupuestos, notas clínicas y citas. | `P14`: `GET` paciente de otra clínica → **200** con datos. `B01`: listado de presupuestos incluye `QA-BUDGET-1` de clínica ajena. `C07`: `GET` nota clínica ajena → **200** con contenido. `G01`: listado de citas incluye una cita de clínica 4. | Los `get_queryset()` de pacientes, presupuestos, notas y citas devuelven `.all()` sin filtrar por la clínica del usuario; el permiso global solo exige autenticación. `backend/patients/views.py`, `backend/billing/views.py`, `backend/clinical/views.py`, `backend/scheduling/views.py`. |
| `P11`, `C08`, `R11`, `G17` | Alta | Recepción puede eliminar pacientes, notas clínicas, radiografías y citas. | `P11`: recepción elimina paciente → **204**. `C08`: elimina nota clínica → **204**. `R11`: elimina radiografía → **204**. `G17`: elimina cita → **204**. | Los `ModelViewSet` exponen `destroy` con el permiso genérico `IsAuthenticated`; no hay permisos por rol ni separación de acciones destructivas. `backend/patients/views.py`, `backend/clinical/views.py`, `backend/imaging/views.py`, `backend/scheduling/views.py`. |
| `R03`, `S06` | Alta | Archivos clínicos accesibles sin autenticación. | `R03`: `GET /media/radiographs/1/2026/12/cad8790fecaf473f98518102290107c2.png` sin token → **200** (70 bytes). `S06`: `GET /media/radiographs/demo/cbct-36.png` sin token → **200**. | `config/urls.py` publica `MEDIA_URL` con el servidor estático en `DEBUG=True`, y las URLs de archivos son públicas; no existe endpoint de descarga autenticado. `backend/config/urls.py`, `backend/config/settings.py`. |
| `P15` | Media | Borrar un paciente con registros asociados produce un error 500 con traza HTML. | `DELETE` de paciente con relaciones protegidas → **HTTP 500**, `text/html`, **117 295 bytes** de página de error. | El `destroy` de `PatientViewSet` no captura `ProtectedError`; además `DEBUG=True` muestra la traza. `backend/patients/views.py`, `backend/config/settings.py`. |
| `B23` | Alta | Recepción puede registrar un pago en un presupuesto de otra clínica. | Pago creado por recepción sobre presupuesto de clínica ajena → **201**. | `BudgetViewSet.get_queryset()` no filtra por clínica ni por rol; `add_payment` obtiene el presupuesto con `get_object()` sin control adicional. `backend/billing/views.py`. |
| `C04` | Media | Se puede crear una nota clínica manual para un paciente inactivo. | `POST` de nota manual para paciente inactivo `QA-0002` → **201**. | `ClinicalNoteCreateSerializer` acepta el campo `patient` por defecto sin restringir `is_active=True`; el serializador de dictado sí lo restringe. `backend/clinical/serializers.py`. |
| `B09` | Baja | Ítem de presupuesto acepta una pieza dental inválida. | `POST` de ítem con `tooth="ABC"` → **201**. | `AddBudgetItemSerializer.tooth` es un `CharField(max_length=10)` sin validación de notación FDI ni de `GEN`. `backend/billing/serializers.py`. |
| `B20` | Baja | Pago acepta fecha futura. | `POST` de pago con `paid_at` futura → **201**. | `AddPaymentSerializer.paid_at` no valida que la fecha no sea posterior a hoy. `backend/billing/serializers.py`. |
| `G14` | Media | Cita vinculada al presupuesto de otro paciente. | `POST` de cita para paciente `Valentina Silva Morán` con presupuesto de otro paciente → **201**. | `AppointmentSerializer.validate()` comprueba solapamientos, pero no que `budget.patient` coincida con el paciente de la cita. `backend/scheduling/serializers.py`. |
| `G15` | Alta | Cita creada con un profesional de otra clínica. | Cita creada con `clinic=1` y profesional de clínica 4 → **201**. | No se valida que `professional.clinic` coincida con la clínica del paciente; `perform_create` guarda `clinic=patient.clinic` sin verificar el profesional. `backend/scheduling/serializers.py`, `backend/scheduling/views.py`. |
| `G16` | Alta | Condición de carrera: citas idénticas concurrentes generan doble reserva. | Matriz de una sola petición: PASS. Sonda con **5 solicitudes concurrentes idénticas → 5 de 5 citas creadas**. | La validación de solapamiento es una consulta a nivel de aplicación sin bloqueo ni restricción de exclusión en base de datos; dos transacciones simultáneas superan la validación. `backend/scheduling/serializers.py`, `backend/scheduling/models.py`. |

**Nota sobre `B23`:** además de cruzar clínicas, muestra que las acciones de pago no tienen restricción de rol.

**Nota sobre `G16`:** la prueba de concurrencia está separada de la matriz de 99 casos; por eso la matriz depurada informa 18 fallos y el consolidado 19.

---

## 5. Resultados de interfaz

### 5.1 Resumen por módulo

| Módulo | Casos | PASS | FAIL | Casos PASS / observación |
| --- | ---: | ---: | ---: | --- |
| Autenticación | 4 | 4 | 0 | `L01`–`L03`, `U22`: redirección de ruta privada, credenciales inválidas, login admin, logout y bloqueo posterior. |
| Pacientes | 5 | 5 | 0 | `U01`–`U05`: navegación, alta, C.I. duplicado rechazado, edición de teléfono, estado vacío. |
| Agenda | 6 | 6 | 0 | `U06`–`U11`: navegación, creación, solapamiento informado, edición, cambio rápido a Atendida y eliminación con confirmación. |
| Presupuesto | 3 | 2 | 1 | `U12`–`U13`: pestañas y alta de procedimiento desde catálogo. **Falla `U14`**. |
| Notas clínicas | 1 | 1 | 0 | `U15`: nota manual guardada y visible. |
| Pagos | 2 | 2 | 0 | `U16`–`U17`: abono superior al saldo bloqueado; abono parcial de Bs 50 registrado. |
| Radiografías | 4 | 4 | 0 | `U18`–`U21`: navegación, carga PNG, filtro, visor y eliminación con confirmación. |
| Móvil (390 px) | 5 | 5 | 0 | `M01`–`M05`: drawer funcional y sin desborde horizontal en pacientes, agenda, presupuesto y radiografías. |
| **Total** | **30** | **29** | **1** | **Único fallo real: `U14` (Alta).** |

### 5.2 Defecto U14 — menú de estados recortado

- **Caso:** `U14` — “Cambiar estado clínico de un ítem”.
- **Severidad:** **Alta** (bloquea marcar un procedimiento como **Realizado** desde la interfaz).
- **Resultado:** el menú se abre, pero solo quedan clicables “Pendiente” y “En proceso”. Las opciones **“Pend. laboratorio”, “Realizado” y “Cancelado”** quedan fuera del área visible/clicable del contenedor.
- **Evidencia de sonda:** el contenedor `div.overflow-x-auto` termina en `y = 631.5`, mientras el menú llega hasta `y = 714.5`. Al evaluar cada opción con `elementFromPoint`, las tres opciones inferiores no reciben el clic; el punto de impacto cae en un `DIV` del contenedor en lugar del botón.
- **Evidencia visual:** `docs/screenshots/qa-u14-menu-estados-recortado.png`.
- **Causa raíz:** el menú está posicionado con `absolute` dentro de `td.relative`, pero la tabla está envuelta por un contenedor con `overflow-x-auto` que recorta el desborde vertical. Archivo: `frontend/src/app/features/budget/components/items-table.component.html`.

### 5.3 Consola y red

- **Respuestas 5xx:** 0.
- **`pageerror`:** 0.
- **Errores de consola:** 3, todos esperados por las pruebas negativas: 401 de credenciales inválidas y 400 de C.I. duplicado / solapamiento de cita.
- **Solicitudes fallidas:** abortos benignos de fuentes y de solicitudes canceladas al navegar; sin fallo funcional asociado.

---

## 6. Falsos positivos descartados y riesgos residuales

### 6.1 Falsos positivos descartados

| Caso | Lo que reportó el script | Verificación manual / conclusión |
| --- | --- | --- |
| `A09` | FAIL: “mensaje genérico=false” en respuesta 401. | La respuesta es **HTTP 401** con mensaje genérico en español (`La combinación de credenciales no tiene una cuenta activa`). El script evaluó mal el literal booleano. **Se considera PASS.** |
| `R12` | FAIL: intento de traversal devolvió 400 en lugar de 404. | El servidor **rechaza** el intento de leer `config/settings.py` con **HTTP 400**; no hay lectura del archivo. Diferencia de código esperado por el script, no vulnerabilidad. **Se considera PASS.** |
| `S04` | FAIL: el script reportó 200 con Host desconocido. | La verificación manual con `curl` crudo enviando un `Host` desconocido devolvió **HTTP 400**. El 200 fue un artefacto de cómo el cliente del script construyó la petición. **Se considera PASS.** |
| `B22` | Prueba de concurrencia de pagos aprobada sin sobrepago. | Resultado `201/400/400/400/400`: no se produjo sobrepago. **No es defecto de sobrepago**, pero se mantiene como riesgo residual porque no hay clave de idempotencia (RNF-07). |
| Total bruto del presupuesto | Sospecha inicial de importe incorrecto en UI. | DOM y API coinciden: `gross_total = 2020` y total = **Bs 2.020** (ítems de Bs 1.800 + Bs 220, sin descuento). Fue una lectura errónea del test. **No es defecto.** |

También se descartaron fallos iniciales de automatización de UI por selectores que chocaban con tarjetas `role="button"`, por `window.confirm` nativo y por el visor que se abre automáticamente al subir una radiografía. Corregidos esos selectores, la corrida final quedó en **29 PASS / 1 FAIL (U14)**.

### 6.2 Brechas y riesgos residuales

1. **Dictado por voz sin prueba E2E completa:** los 4 casos API pasaron, pero esta regresión no validó grabación real desde micrófono, calidad y latencia de la transcripción local con Whisper (RNF-11), conservación del audio ni la garantía de que el audio no salga del equipo en una sesión real de navegador. Debe probarse en el equipo de la clínica antes de producción.
2. **Impresión, PDF y WhatsApp no probados end-to-end:** no se validó el resultado impreso ni un envío real por WhatsApp. Las acciones de demostración no deben confundirse con integraciones activas.
3. **Cobertura de navegadores:** solo se ejecutó Edge (Chromium) headless. No se probaron Safari/iOS ni Chrome en un teléfono físico; la vista móvil se validó con viewport simulado de 390 px.
4. **Acceso desde teléfono por Wi-Fi de la clínica:** no se volvió a probar un dispositivo real en esta regresión; la verificación se limitó a la vista móvil en localhost.
5. **Idempotencia de pagos (RNF-07):** no existe clave de idempotencia ni prueba de doble clic/reintento de red. `B22` no generó sobrepago en el escenario probado, pero el requisito sigue pendiente.
6. **Auditoría y configuración de producción:** no se validó como bloque completo la auditoría de borrado/edición de notas y radiografías (RNF-06), el arranque seguro sin `SECRET_KEY`/`ALLOWED_HOSTS` (RNF-10), HTTPS obligatorio, cookies seguras ni cabeceras de seguridad. `DEBUG=True` y el JWT de 8 horas son la configuración actual.
7. **Respaldo y restauración (RNF-09):** no forman parte de esta regresión funcional; deben probarse antes de usar datos reales.
8. **CI y lint (RNF-13, RNF-14):** las pruebas unitarias pasan, pero no hay pipeline de CI ni análisis estático configurado. Los scripts de regresión están en la carpeta temporal local de QA, no integrados al repositorio.
9. **Alcance de seguridad:** se probaron casos dirigidos, no un pentest exhaustivo. Los hallazgos Alta justifican una revisión de seguridad dedicada antes de exponer el sistema.

---

## 7. Deuda de interfaz y mensajes de demostración

Antes de producción conviene revisar estos elementos, aunque no sean fallos funcionales de esta regresión:

- **“WhatsApp API Conectado”:** puede sugerir una integración activa que no está verificada end-to-end.
- **“2 sillones ocupados”:** dato estático/demostrativo sin respaldo operativo comprobado.
- **Pie de presupuesto con SIAT y firma electrónica avanzada:** afirma cumplimiento tributario y firma electrónica que no se validaron como implementados; retirar o etiquetar como demo.
- **Login “cifrado en tránsito”:** en el entorno local actual se sirve por HTTP en la red; la afirmación solo sería válida al desplegar con HTTPS real.
- **Credenciales demo precargadas y panel de demo:** deben retirarse o deshabilitarse en producción.
- **Confirmación nativa `window.confirm` en eliminación de citas:** funciona, pero es inconsistente con la confirmación personalizada del módulo de radiografías; unificar el patrón de confirmación.

---

## 8. Estado de la demo y limpieza de datos QA

Al finalizar la regresión se ejecutó `qa_cleanup.py` y luego `manage.py seed_demo`. La verificación posterior confirmó:

- Pacientes `QA`: **0**.
- Citas `QA`: **0**.
- Clínicas `QA`: **0**.
- Presupuestos `QA`: **0**.
- Presupuesto demo **PR-2026-0492**: total **Bs 6.780**, abonado **Bs 3.500**, saldo **Bs 3.280**, **5 ítems**.
- Radiografías demo: **4**.
- Notas clínicas demo: **2**.
- Citas demo: **5**.

Registros preexistentes no demo que permanecen intactos y no deben eliminarse:

- Cita `id=7`, `2026-12-15 16:00 UTC`, estado `CONFIRMED`, `is_demo=False`, creada el `2026-12-14 18:17 UTC`.
- Nota clínica de voz `id=7`, `is_demo=False`, del `2026-12-06`.

`seed_demo` solo elimina y vuelve a crear registros `is_demo=True`; no toca los registros reales o preexistentes no demo.

---

## 9. Recomendación y siguientes pasos

1. **Corregir primero los bloqueantes de seguridad y el defecto U14:**
   - Aislamiento por clínica y permisos por rol en todos los `ViewSet` (`P14`, `B01`, `C07`, `G01`, `P11`, `C08`, `R11`, `G17`, `B23`, `G15`).
   - Descarga autenticada de medios clínicos, sin servir `/media/` públicamente (`R03`, `S06`).
   - Límite de intentos de login (`A10`).
   - Restricción de concurrencia en base de datos para citas (`G16`).
   - Menú de estados clínicos sin recorte (`U14`).
2. **Corregir luego integridad y errores controlados:** `P15`, `C04`, `B09`, `B20`, `G14`, idempotencia de pagos (`RNF-07`) y auditoría (`RNF-06`).
3. **Endurecer configuración de producción:** `DEBUG=False` por defecto, fallo temprano si faltan `SECRET_KEY`/`ALLOWED_HOSTS`, HTTPS real, cookies seguras y política de contraseñas.
4. **Agregar pruebas automáticas de regresión** para cada defecto corregido (backend y frontend) y configurar CI/lint.
5. **Repetir la regresión completa** de 99 casos API + 30 casos UI, limpiar datos `QA-` y restaurar la demo con `seed_demo`. Antes de publicar, completar las pruebas E2E de dictado, impresión/PDF y acceso desde un teléfono por Wi-Fi con HTTPS.

**Decisión solicitada:** aprobar la corrección del bloque de seguridad y de U14 antes de modificar código de la aplicación.
