# Especificación funcional — App web "Amigo Secreto"

> Documento de especificación para un agente de desarrollo. Describe reglas de negocio, entidades, estados, pantallas y casos borde. Las secciones marcadas como **[SUPUESTO]** no fueron confirmadas explícitamente por el dueño del producto: impleméntalas así, pero déjalas fáciles de cambiar.

---

## 1. Resumen

Aplicación web **mobile first** para organizar el juego "Amigo Secreto":

1. Un **administrador** crea un juego y carga a los participantes.
2. Cada participante entra al link del juego, reclama su nombre y crea un PIN.
3. El administrador ejecuta el **sorteo**: a cada participante se le asigna de forma anónima otro participante (su "amigo secreto").
4. Durante varios días los participantes se dan **endulzadas** (dulces o detalles pequeños) a su amigo secreto.
5. El **día del descubrimiento**, el administrador ordena la revelación y todos ven todas las asignaciones.

### Terminología

| Término | Significado |
|---|---|
| Juego | Una instancia del amigo secreto (ej. "Navidad Familia 2026"). |
| Participante | Persona dentro de un juego. Un mismo ser humano en dos juegos = dos participantes distintos con perfiles independientes. |
| Amigo secreto (de X) | La persona a quien X debe darle regalos. Asignación `X → Y`: X es el **dador**, Y el **receptor**. |
| Restricción | Regla unidireccional `A ↛ B`: A no puede recibir a B como amigo secreto. |
| Tutor / Tutelado | Un tutelado (ej. un niño) no usa la app; uno o más tutores (ej. papá y mamá) actúan por él. |
| Endulzada | Dulce o detalle pequeño entregado durante el juego. |

---

## 2. Roles

### 2.1 Administrador
- Un único administrador.
- Accede por una URL de administración (ej. `/admin`) con **usuario + contraseña** (credenciales en variables de entorno o en BD, con la contraseña hasheada).
- Ve y gestiona todos los juegos y participantes.

### 2.2 Participante
- Accede al link de un juego específico.
- Se autentica con **nombre + PIN de 4 dígitos** (ver §5).

### 2.3 Tutelado
- Es un participante normal en el sorteo: da y recibe amigo secreto.
- **No inicia sesión**: no aparece en el dropdown de selección de nombre y no tiene PIN.
- Sus tutores lo gestionan desde su propio perfil (ver §9).

---

## 3. Modelo de datos

Nombres orientativos. Todas las entidades tienen `id`, `created_at` y `updated_at`.

### Game (Juego)
| Campo | Tipo | Notas |
|---|---|---|
| `slug` / `access_code` | string único | Identifica el link público del juego. |
| `name` | string | Obligatorio. |
| `state` | enum | `BORRADOR`, `ABIERTO`, `SORTEADO`, `REVELADO` (ver §4). |
| `discovery_date` | date, nullable | Fecha del descubrimiento. |
| `location` | string, nullable | Lugar del descubrimiento. |
| `gift_budget` | string/decimal, nullable | Presupuesto del regalo final. |
| `sweets_budget` | string/decimal, nullable | Presupuesto de las endulzadas. |
| `sweets_frequency` | string, nullable | Ej. "diaria", "lunes y jueves". |
| `rules` | text, nullable | Reglas o mensaje del organizador. |

Los campos nullable **son opcionales y pueden llenarse directamente en la base de datos**. La UI solo los muestra si tienen valor. No es obligatorio que el panel admin los edite.

### Participant (Participante)
| Campo | Tipo | Notas |
|---|---|---|
| `game_id` | FK | |
| `display_name` | string | Único dentro del juego (validar sin distinguir mayúsculas ni tildes). |
| `pin_hash` | string, nullable | `null` = nombre no reclamado. Nunca guardar el PIN en claro. |
| `is_tutored` | boolean (derivado) | `true` si tiene al menos un tutor. |
| `failed_pin_attempts` | int | Para el bloqueo por intentos fallidos. |
| `locked_until` | datetime, nullable | |
| Campos de perfil | ver §8 | |

### Tutorship (Tutoría)
| Campo | Tipo | Notas |
|---|---|---|
| `tutor_id` | FK Participant | |
| `tutored_id` | FK Participant | |

- Un tutelado puede tener **1 o más** tutores.
- Tutor y tutelado deben pertenecer al **mismo juego**.
- Un tutelado no puede ser tutor, y nadie puede ser tutor de sí mismo.

### Restriction (Restricción)
| Campo | Tipo | Notas |
|---|---|---|
| `game_id` | FK | |
| `giver_id` | FK Participant | Quien NO puede recibir... |
| `forbidden_receiver_id` | FK Participant | ...a este participante como amigo secreto. |

- **Unidireccional**: `A ↛ B` no implica `B ↛ A`. Si se quiere en ambos sentidos, se crean dos restricciones.

### Assignment (Asignación)
| Campo | Tipo | Notas |
|---|---|---|
| `game_id` | FK | |
| `giver_id` | FK Participant | Único por juego. |
| `receiver_id` | FK Participant | Único por juego. |

### Message (Mensaje de chat)
| Campo | Tipo | Notas |
|---|---|---|
| `game_id` | FK | |
| `giver_id` | FK Participant | La pareja del chat (dador → receptor). |
| `receiver_id` | FK Participant | |
| `author_role` | enum | `GIVER` o `RECEIVER`: quién escribió dentro de la pareja. |
| `sent_by_participant_id` | FK Participant | Quién lo escribió realmente (puede ser un tutor actuando por un tutelado). |
| `body` | text | |

### Notification (Notificación in-app)
| Campo | Tipo | Notas |
|---|---|---|
| `participant_id` | FK | Destinatario. |
| `type` | enum | Ver §11. |
| `payload` | json | Datos mínimos; **nunca** debe revelar la identidad de un dador. |
| `read_at` | datetime, nullable | |

### Session
- Token de sesión de larga duración por participante y dispositivo (cookie httpOnly), para que el sistema **recuerde al usuario**.
- Sesión del admin separada de las de los participantes.

---

## 4. Máquina de estados del juego

```
BORRADOR ──(admin abre)──▶ ABIERTO ──(admin sortea)──▶ SORTEADO ──(admin revela)──▶ REVELADO
                                                         │   ▲
                                                         └───┘ (admin re-sortea)
```

| Estado | Descripción |
|---|---|
| `BORRADOR` | El admin configura el juego, los participantes, los tutores y las restricciones. El link público aún no permite ingresar. |
| `ABIERTO` | Los participantes pueden ingresar, reclamar su nombre y editar su perfil. Todavía no hay asignaciones. |
| `SORTEADO` | Existen asignaciones. Se habilitan los botones de revelar y el chat. Es el periodo de endulzadas. |
| `REVELADO` | Día del descubrimiento: **todos ven todas las asignaciones**. Solo ocurre cuando el admin lo ordena desde el panel. |

### Qué permite cada estado

| Acción | BORRADOR | ABIERTO | SORTEADO | REVELADO |
|---|:-:|:-:|:-:|:-:|
| Admin agrega o elimina participantes | ✅ | ✅ | ✅ (reasignación mínima, §7.3) | ❌ |
| Admin edita restricciones | ✅ | ✅ | ❌ | ❌ |
| Admin gestiona tutores | ✅ | ✅ | ✅ | ❌ |
| Participante ingresa / reclama nombre | ❌ | ✅ | ✅ | ✅ |
| Participante edita su perfil | ❌ | ✅ | ✅ | ✅ (sin límite de tiempo) |
| Botones de revelar amigo secreto | ❌ | ❌ | ✅ | ✅ |
| Chat anónimo | ❌ | ❌ | ✅ | ✅ (solo lectura) **[SUPUESTO]** |
| Admin ejecuta sorteo | ❌ | ✅ | — | ❌ |
| Admin re-sortea | ❌ | ❌ | ✅ | ❌ |
| Admin revela todo | ❌ | ❌ | ✅ | — |

- Las restricciones **no se editan después del sorteo**: solo influyen en el sorteo.
- **[SUPUESTO]** No hay transición de regreso desde `REVELADO`.

---

## 5. Autenticación de participantes

### 5.1 Primer ingreso (nombre sin reclamar)
1. El participante abre el link del juego.
2. Ve un **input de búsqueda**. Al escribir, se filtran los nombres en un **dropdown**. La búsqueda no distingue mayúsculas ni tildes.
   - El dropdown **excluye a los tutelados**.
3. Selecciona su nombre.
4. El sistema pregunta: **"¿Eres [Nombre]?"** con las opciones Sí / No.
   - "No" → vuelve al paso 2.
5. "Sí" → pantalla **"Crea tu PIN de 4 dígitos"**: se escribe dos veces para confirmar y debe ser numérico.
6. Se guarda `pin_hash`, se crea la sesión persistente y el usuario va a su perfil.

### 5.2 Ingreso recurrente en el mismo dispositivo
- La sesión persistente lo lleva directamente a su perfil, sin pedir PIN.

### 5.3 Ingreso en un dispositivo nuevo (nombre ya reclamado)
1. Pantalla de inicio → busca y selecciona su nombre.
2. Como el nombre ya tiene PIN, el sistema pide **"Ingresa tu PIN"**.
3. Si el PIN es correcto, se crea una sesión nueva. Puede haber varias sesiones activas a la vez.

### 5.4 Reglas de seguridad del PIN
- PIN hasheado (bcrypt/argon2).
- **Límite de intentos:** tras 5 intentos fallidos, ese participante queda bloqueado 10 minutos (`locked_until`). Valores configurables.
- **PIN olvidado:** el admin usa la acción **"Liberar nombre / resetear PIN"**: `pin_hash = null`, se invalidan sus sesiones y el participante vuelve a hacer el flujo de §5.1. Su perfil y su asignación se conservan.
- Opción "Cerrar sesión" en el perfil.

### 5.5 Autenticación del admin
- URL de administración → formulario usuario + contraseña → sesión de admin.
- Aplicar el mismo límite de intentos fallidos.

---

## 6. Restricciones

- Las define solo el admin, en estado `BORRADOR` o `ABIERTO`.
- `A ↛ B`: A no puede recibir a B como amigo secreto. Son unidireccionales.
- **Restricción implícita global:** nadie puede recibirse a sí mismo.
- **Restricción automática por tutoría:** al crear la tutoría `T` tutor de `X`, el sistema crea automáticamente `X ↛ T` (el tutelado no recibe a su tutor). Debe verse en el panel como restricción automática y desaparecer si se elimina la tutoría.
- La validación sofisticada de "sorteo imposible" queda fuera de alcance (habrá pocas restricciones). Basta con lo descrito en §7.1.

---

## 7. Sorteo

### 7.1 Sorteo inicial (manual, por el admin)
- Precondición: estado `ABIERTO` y al menos 3 participantes **[SUPUESTO: mínimo 3]**.
- Participan **todos** los participantes del juego, incluidos los tutelados y los que aún no han reclamado su nombre.
- Generar una asignación aleatoria biyectiva (cada participante da exactamente a uno y recibe de exactamente uno) que cumpla:
  - Nadie se asigna a sí mismo.
  - Se respetan todas las restricciones.
- **Se permiten parejas recíprocas** (A→B y B→A).
- **No se fuerza ciclo único.**
- Algoritmo sugerido: permutación aleatoria con backtracking aleatorizado. Si no encuentra solución tras N intentos, devolver al admin un error claro ("No es posible sortear con las restricciones actuales") sin cambiar el estado.
- Si sale bien: se guardan las asignaciones, el estado pasa a `SORTEADO` y se envía la notificación `DRAW_DONE` a todos.

### 7.2 Re-sorteo
- El admin puede re-sortear en estado `SORTEADO`.
- Borra todas las asignaciones y genera nuevas con las mismas reglas.
- **No se guarda registro histórico** de sorteos anteriores.
- Los chats de las parejas anteriores dejan de verse (ver §10.4).
- Pedir confirmación al admin antes de ejecutarlo.

### 7.3 Reasignación mínima (alguien entra o sale después del sorteo)
Solo en estado `SORTEADO`. Objetivo: **cambiar la menor cantidad posible de asignaciones**.

**Entra un participante nuevo `N`:**
1. Recorrer las asignaciones existentes `A → B` en orden aleatorio.
2. Elegir la primera en la que `A → N` y `N → B` sean válidas (sin restricciones violadas, `A ≠ N`, `B ≠ N`).
3. Reemplazarla por `A → N` y `N → B`. Solo cambia el dador `A`.

**Sale un participante `X`** (con `P → X` y `X → S`):
1. Si `P ≠ S` y `P → S` es válida → asignar `P → S`. Solo cambia `P`.
2. Si `P = S` (pareja recíproca `P ↔ X`) o `P → S` viola una restricción:
   - Buscar en orden aleatorio una asignación existente `A → B` (con `A ≠ P` y `B ≠ P`) tal que `P → B` y `A → S'` sean válidas, donde `S'` es el receptor que se deja libre. En el caso recíproco, `A → P` y `P → B`.
   - Reemplazar: `P → B`, `A → P`. Cambian 2 dadores.

**Si no hay solución mínima:** informar al admin y ofrecer un re-sorteo completo (§7.2), con confirmación.

**Después de reasignar:**
- Los dadores afectados reciben la notificación `ASSIGNMENT_CHANGED`.
- Eliminar las tutorías, restricciones, asignaciones y mensajes del participante que sale **[SUPUESTO]**.

---

## 8. Perfil del participante

### 8.1 Campos del perfil (todos opcionales, texto libre salvo que se indique otra cosa)
1. **Endulzadas preferidas**
2. **Información relacionada a los regalos**
3. **Alergias**
4. **Tallas** (ropa, zapatos, etc.; texto libre)
5. **Links de deseos** (lista de URLs; validar formato)
6. **Cosas que no le gustan**

- Se pueden editar **en cualquier momento** a partir del estado `ABIERTO`.
- Los perfiles son **independientes por juego**.
- Al guardar cambios se notifica a su dador (ver §11).

### 8.2 Botón 1 — "Ver mi amigo secreto"
- Muestra **solo el nombre** del amigo secreto durante **2 segundos** y luego lo oculta.
- Se puede repetir **sin límite**. Su objetivo es evitar miradas ajenas, no impedir capturas de pantalla.

### 8.3 Botón 2 — "Ver preferencias de mi amigo secreto"
- Muestra **solo los campos del perfil** del amigo secreto (§8.1), **sin su nombre**, sin límite de tiempo.
- Nota de diseño aceptada por el dueño del producto: como el listado general (§8.4) muestra nombres, se podría deducir la identidad comparando textos. Se acepta así por ahora.

### 8.4 Listado general de participantes
- Cada participante puede ver la lista de **todos** los participantes del juego (incluidos los tutelados) con su nombre y sus campos de perfil.
- Este listado **nunca** muestra asignaciones, salvo en estado `REVELADO`.

### 8.5 Vista en estado `REVELADO`
- Todos ven la lista completa de asignaciones `dador → receptor`.

---

## 9. Tutores

- El admin asigna 1 o más tutores a un participante, que pasa a ser tutelado.
- El tutelado **no aparece** en el dropdown de inicio de sesión. Si ya tenía PIN, se anula y se invalidan sus sesiones **[SUPUESTO]**.
- En el perfil del tutor aparece un **tab adicional por cada tutelado** (ej. "Perfil de Sofía"). En ese tab el tutor puede:
  - Ver y **editar** el perfil del tutelado.
  - Usar los **dos botones de revelar** del tutelado (§8.2 y §8.3).
  - Usar el **chat** del tutelado (§10), escribiendo en su nombre.
  - Ver las notificaciones del tutelado.
- Si un tutelado tiene varios tutores, todos ven y pueden actuar sobre la misma información.
- Restricción automática `tutelado ↛ tutor` (ver §6).

---

## 10. Chat anónimo

### 10.1 Concepto
Existe un chat por cada asignación `dador → receptor`. Cada participante tiene, por lo tanto, **dos conversaciones**:

| Conversación | Mi rol | Lo que veo |
|---|---|---|
| "Mi amigo secreto" | Dador | Sé con quién hablo. Mis mensajes le llegan como **"Tu amigo secreto"**. |
| "Quien me tiene" | Receptor | Veo los mensajes como **"Tu amigo secreto"**, sin identidad. Puedo responder. |

### 10.2 Reglas de anonimato
- La API **nunca** debe enviar al receptor ningún dato que identifique al dador (id, nombre, avatar, `sent_by_participant_id`, etc.).
- Los mensajes que escribe un tutor por su tutelado se muestran como enviados por el tutelado (en su rol de dador o receptor).

### 10.3 Disponibilidad
- Habilitado en `SORTEADO`.
- En `REVELADO`: solo lectura y se muestran los nombres reales de ambos lados **[SUPUESTO]**.

### 10.4 Cambios de asignación
- Los mensajes quedan ligados a la pareja `(giver_id, receiver_id)`.
- Si la pareja deja de existir (re-sorteo o reasignación), su conversación deja de verse para ambos. Las nuevas parejas empiezan con chat vacío.

---

## 11. Notificaciones (solo dentro de la app)

- Solo in-app: indicador o contador en la UI y una lista de notificaciones. **Sin** push ni email.
- Se pueden marcar como leídas.

| Tipo | Destinatario | Cuándo |
|---|---|---|
| `FRIEND_PROFILE_UPDATED` | El dador de X | X (o su tutor) edita su perfil. El texto no debe revelar nada que no sepa ya, ej.: "Tu amigo secreto actualizó sus preferencias". |
| `NEW_MESSAGE` | La otra parte del chat | Llega un mensaje nuevo. |
| `DRAW_DONE` | Todos | Se ejecuta el sorteo o un re-sorteo. |
| `ASSIGNMENT_CHANGED` | Dadores afectados | Hubo una reasignación mínima que cambió su amigo secreto. |
| `GAME_REVEALED` | Todos | El admin revela el juego. |

- Las notificaciones de un tutelado se muestran a sus tutores, en su tab.

---

## 12. Panel de administración

Acceso: URL de administración + usuario/contraseña.

### 12.1 Vistas
- Lista de **todos los juegos** con su estado y número de participantes.
- Detalle de un juego: datos del juego, participantes (nombre reclamado o no, tutelado o no, tutores), restricciones, perfiles y asignaciones.
- **Las asignaciones están ocultas por defecto**: hay un botón explícito "Mostrar asignaciones" (y "Ocultar"). El admin también puede ser participante, así que no debe verlas sin querer.

### 12.2 Acciones
| Acción | Estados permitidos |
|---|---|
| Crear juego | — |
| Eliminar juego (con confirmación) | Todos |
| Abrir juego (`BORRADOR → ABIERTO`) | BORRADOR |
| Agregar participante | BORRADOR, ABIERTO, SORTEADO (reasignación mínima) |
| Editar nombre de participante | BORRADOR, ABIERTO, SORTEADO |
| Eliminar participante | BORRADOR, ABIERTO, SORTEADO (reasignación mínima) |
| Liberar nombre / resetear PIN | Todos |
| Asignar o quitar tutores | BORRADOR, ABIERTO, SORTEADO |
| Crear o eliminar restricciones | BORRADOR, ABIERTO |
| Ejecutar sorteo | ABIERTO |
| Re-sortear (con confirmación) | SORTEADO |
| Revelar todo (con confirmación) | SORTEADO |
| Copiar link del juego | Todos |

---

## 13. Seguridad y privacidad (requisitos no funcionales)

- **Toda** la lógica de asignaciones vive en el servidor. El cliente solo recibe:
  - Su propia asignación (y la de sus tutelados), solo cuando el usuario pulsa un botón de revelar.
  - El listado general sin asignaciones (salvo en `REVELADO`).
- Validar en el servidor, en cada endpoint, que el participante autenticado pertenezca al juego y tenga permiso (incluida la relación de tutoría).
- Nunca exponer `pin_hash`, `sent_by_participant_id` ni la identidad del dador en respuestas destinadas al receptor.
- Rate limiting en el login de participantes y del admin.
- HTTPS obligatorio.

---

## 14. UI / UX

- **Mobile first**: diseñar para pantallas de unos 360–430 px y escalar hacia escritorio.
- Pantallas del participante:
  1. Inicio del juego (búsqueda y selección de nombre) → confirmación "¿Eres X?" → crear PIN / ingresar PIN.
  2. Mi perfil (formulario de campos + botón 1 + botón 2).
  3. Tabs de tutelados (si aplica).
  4. Participantes (listado general).
  5. Chat (dos conversaciones).
  6. Notificaciones.
  7. Vista de revelación (en estado `REVELADO`).
- Mostrar los datos del juego (fecha, lugar, presupuestos, reglas) cuando existan.
- Al pulsar el botón 1: mostrar el nombre de forma grande y clara, con un indicador del tiempo restante, y ocultarlo automáticamente a los 2 s.

---

## 15. Fuera de alcance (por ahora)

- Funcionalidades de despiste (misiones, pistas falsas, apuestas de adivinanza, mensajes anónimos abiertos a todos).
- Forzar ciclo único.
- Validación avanzada de factibilidad del sorteo.
- Registro histórico de sorteos o re-sorteos.
- Notificaciones push o email.
- Múltiples administradores.
- Límite de revelaciones del botón 1.

---

## 16. Casos borde para probar

1. Dos personas intentan reclamar el mismo nombre a la vez: solo una debe lograrlo (bloqueo transaccional sobre `pin_hash IS NULL`).
2. Un participante sin nombre reclamado igual entra al sorteo y puede reclamar su nombre después.
3. Sorteo con una pareja recíproca: es válido.
4. Sale un participante que forma pareja recíproca: se aplica la rama 2 de §7.3.
5. Entra un participante y ninguna asignación admite la inserción: se ofrece un re-sorteo.
6. Un tutelado con 2 tutores: ambos ven el mismo tab, y la notificación aparece para ambos.
7. Un tutor revela el amigo secreto de su tutelado: funciona igual que el botón propio.
8. Cinco PIN incorrectos: bloqueo de 10 minutos.
9. Un receptor inspecciona la respuesta de la API del chat: no aparece ningún identificador del dador.
10. Un participante edita su perfil en estado `REVELADO`: se permite.
11. Se intenta editar una restricción en `SORTEADO`: se rechaza.
12. El admin es también participante: las asignaciones están ocultas en el panel hasta que pulsa "Mostrar".
