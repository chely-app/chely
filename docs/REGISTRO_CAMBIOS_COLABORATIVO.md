# Registro colaborativo de cambios — Chely

Este archivo documenta los cambios realizados por distintos colaboradores (humanos o asistentes) para facilitar las revisiones y evitar sobrescribir trabajo ajeno.

## Convención
- En cada modificación relevante, agregá una entrada con fecha, responsable, archivos y motivo.
- Identificá los bloques nuevos o modificados con un comentario discreto en el código: `Hecho por ChatGPT`, `Hecho por Claude` o el nombre de la persona que hizo el cambio.
- Los comentarios de autoría son **internos**. No forman parte de la interfaz para pacientes.
- Mantené los commits y pull requests separados por tarea; no afirmes haber realizado cambios de otros colaboradores.
- Antes de editar, revisá el historial y la rama actual; no reescribas el trabajo de otro colaborador sin revisarlo.

## 2026-11-01 — Hecho por ChatGPT
**Objetivo:** simplificar la página pública `/` y actualizar la identidad visual.

**Archivo:** `index.html`
- Se reemplazó el lema anterior por **«Tus estudios, explicados en palabras claras»** en la portada, el título, las etiquetas sociales y el pie.
- Se agregó un selector de siete secciones para evitar el desplazamiento vertical de toda la información. El contenido original permanece en cada sección.
- Se mantuvieron los enlaces de navegación y las rutas `#seccion`; la sección inicial es «Cómo funciona».
- Se adaptó el selector a pantallas pequeñas y se conservaron los contenidos accesibles si JavaScript está desactivado.
- Se sustituyeron las dos imágenes integradas del logotipo de la portada y la demostración por una adaptación optimizada del **logo oficial suministrado por el equipo** (la C blanca y el corazón menta sobre el fondo turquesa).

**No se modificaron:** `app/`, autenticación, base de datos, API, almacenamiento de informes ni funciones médicas.

**Publicación:** PR #5 sobre la rama `main`, una vez aprobado.

## 2026-11-01 — Hecho por ChatGPT (segunda ronda)
**Objetivo:** mejorar el diseño en pantallas de PC y realizar auditoría SEO/seguridad/accesibilidad sin tocar los datos médicos.

**Archivos:** `index.html`, `app/index.html`, `_headers`, `sitemap.xml` y `docs/AUDITORIA_SEO_SEGURIDAD_2026-11-01.md`.
- Contenedor más ancho (máximo 1.280 px), encabezado compacto, márgenes adaptables y menor desplazamiento vertical.
- Región semántica `main`, enlace de salto de contenido y corrección de etiqueta HTML mal cerrada.
- Ajuste de metadescripción sin prometer revisión médica inexistente, fuentes preconectadas y sitemap actualizado.
- Reglas de encabezados HTTP más restrictivas para `/app/*` y controles básicos en la portada.
- Auditoría de Supabase **solo de lectura**; problemas pendientes documentados, sin alterar RLS, RPC ni Auth.
- Etiquetas y commits con la convención `Hecho por ChatGPT`.

## 2026-11-01 — Hecho por ChatGPT (Supabase Auth y RPC)
**Objetivo:** reducir la exposición de funciones privilegiadas sin interrumpir el acceso a estudios.

**Archivos:** `app/app.js`, `supabase/migrations/20261102010000_security_rpc_roles.sql`, `docs/SEGURIDAD_RPC_SUPABASE_2026-11-01.md`.
- El formulario de invitación ya no solicita información sobre médicos antes de iniciar sesión.
- Se retira el acceso de `anon` y `authenticated` a `public.invitation_info(text)` (función no utilizada después del cambio).
- `public.is_doctor(uuid)` y `public.is_linked(uuid,uuid)` pasan a `SECURITY INVOKER`, manteniendo el acceso sujeto a las políticas RLS existentes.
- Las siete funciones con elevación de privilegios necesaria permanecen documentadas y requieren pruebas de roles al actualizarse.
- La protección de contraseñas filtradas requiere activación manual si el plan Supabase lo permite.

## 2026-11-02 — Hecho por Claude
**Objetivo:** panel de control para el equipo de Chely: ver pacientes y médicos y administrar las cuentas.

**Archivos:** `supabase/migrations/20261102020000_panel_de_control.sql`, `app/app.js`, `app/styles.css`, `tests/db/*`, `tests/ui/*`, `INSTRUCCIONES.md`.
- Nuevo rol `admin` (cuenta del equipo) y tabla `admin_log`, sin políticas: solo se usa desde funciones.
- Funciones `admin_overview`, `admin_users`, `admin_set_role` y `admin_recent_log`. Todas comprueban `is_admin()` y no devuelven texto de estudios ni explicaciones.
- En la app, el rol `admin` ve **Panel** (resumen y cuentas, con cambio paciente ↔ médico), **Registro** y **Mi cuenta**, con su propio compromiso de confidencialidad (`equipo-v1`).
- Migración aplicada en Supabase como `panel_de_control` (después de `security_rpc_roles_20261102`). Comprobado en la base real con una prueba que se deshace sola.
- Pruebas: 13 nuevas en la base y 3 pasos nuevos en el recorrido del navegador. Se ajustaron dos pruebas existentes al cambio de ChatGPT que retiró `invitation_info` (ahora se espera que esté bloqueada y se busca el texto nuevo de la invitación).

**No se modificó:** la lógica de pacientes ni la de médicos, las reglas RLS existentes ni las funciones `ia` y `borrar-cuenta`.


## 2026-11-01 — Hecho por ChatGPT (navegación del logo)
**Pedido:** tocar el logo de Chely en cualquier pantalla debe llevar a `https://chely.app/`.

**Archivos:** `index.html`, `app/app.js`.
- El logo y nombre de la barra superior de la portada enlazan al dominio principal en lugar de desplazarse al inicio.
- En la demostración del celular, el logo de Chely también enlaza a la página principal.
- Dentro de la aplicación `/app/`, el logo y nombre vuelven a `https://chely.app/` en vez de cambiar la pantalla interna del usuario.
- Se conservan la navegación de secciones y los demás enlaces existentes.

## 2026-11-02 — Hecho por ChatGPT (datos de paciente y auditoría)
**Pedido:** retirar historial de «Mi cuenta» del paciente y conservarlo sólo para administradores autorizados; confirmar contraseñas; incorporar documento, altura, peso, alergias dinámicas y cobertura.
**Archivos:** `app/app.js`, `app/styles.css`, `supabase/migrations/20261102020000_patient_health_and_admin_access.sql`.
- Los registros existentes de `access_log` no se borran. Se retira el widget del paciente y se revoca el `SELECT` directo; un RPC protegido por `is_admin()` ofrece los últimos 100 movimientos en «Equipo → Registro».
- Tabla privada `patient_health_details`: documento DNI/CUIT, altura, peso, alergias editables y obra social/prepaga. Cada paciente lee y edita únicamente su fila mediante RLS; no se comparte automáticamente con médicos ni administradores.
- «Mi cuenta» y recuperación de contraseña ahora solicitan confirmación de la nueva contraseña.
- Campo de cobertura con sugerencias locales, entrada libre y enlace al registro RNAS de la Superintendencia de Servicios de Salud. **No es una base exhaustiva ni sincronizada** de obras sociales.
- Antes de publicar, migración SQL, comprobación RLS y pruebas de la pantalla. Esta entrega no modifica el contenido de estudios.

## 2026-11-02 — Hecho por ChatGPT (correo y copia individual de un estudio)
**Archivo:** `app/app.js`.
- «Mi cuenta» muestra el correo de registro leído de la sesión de Supabase, en un campo visible y de solo lectura; el nombre sigue siendo editable.
- Cada estudio propio visible para el paciente incluye «Compartir este estudio»: abrir una copia imprimible («Guardar como PDF») y, cuando el navegador lo permite, «Enviar copia» por la interfaz de compartir del sistema.
- El contenido compartido se limita al informe escrito, la explicación y una nota del profesional si existe. No incluye tokens de sesión, enlaces privados, datos de perfil ni acceso a otros estudios.
- El PDF lo guarda el usuario desde el diálogo de impresión del navegador; la opción de envío puede transferir un archivo de texto a una app elegida por la persona.
- **Aviso:** una copia enviada fuera de Chely no se puede revocar y no adjunta automáticamente el archivo original.
- Se mantiene la funcionalidad de abrir/descargar el informe original por separado para el paciente autenticado.

## 2026-11-02 — Hecho por ChatGPT (formularios alineados y alta de menores)
**Archivos:** `app/app.js`, `app/styles.css`, `supabase/migrations/20261102030000_minor_guardians_first_phase.sql`, `docs/MENORES_COMPARTIDOS_2026-11-02.md`.
- Corrige el estiramiento de campos en «Mi cuenta» causado por los textos de ayuda y distribuye DNI/CUIT, altura y peso en cuatro columnas alineadas en PC, con adaptación responsive.
- Incluye «Registrar o vincular a un menor» al principio de «Mi cuenta». Sólo después del vínculo vigente se muestra la pestaña «Menores a cargo».
- Crea los datos de identidad mínima del menor y las relaciones de varios adultos, sin crear cuentas ficticias ni permitir buscar menores ajenos.
- Invitaciones personales de un uso, ligadas a correo verificado; control de permisos y RLS desde Supabase. Roles «responsable» y «colaborador» para acceso futuro a los estudios; sólo responsable gestiona vínculos.
- **Primera fase únicamente**: no se habilitan aún estudios, carga de archivos, IA ni datos pediátricos. Se necesita completar validaciones médicas/legales y de seguridad.
- Verificar la migración y las RPC antes de publicar el frontend; sin cambios en datos médicos preexistentes.

## 2026-11-02 — Hecho por ChatGPT (calendario estándar integrado)
**Archivos:** `app/app.js`, `app/styles.css`.
- Ícono compacto de calendario dentro del campo de fecha, sin botón externo «Calendario».
- Formato de entrada `dd/mm/aaaa`; la base conserva fechas ISO.
- El mismo componente se utiliza en nacimiento del paciente, nacimiento del menor y fechas de carga/edición de estudios.
- Cierre con Escape o clic fuera y atributos accesibles para el botón; diseño adaptado a celulares.

## 2026-11-02 — Hecho por ChatGPT (estudios pediátricos)
**Archivos:** `app/app.js`, `app/styles.css`, `supabase/migrations/20261102040000_minor_health_studies_storage.sql`, `supabase/functions/ia-menores/*`, `docs/MENORES_COMPARTIDOS_2026-11-02.md`.
- Se incorporan datos de salud del menor (DNI/CUIL/CUIT, altura, peso, alergias, cobertura).
- Los adultos vinculados pueden añadir, leer, corregir, explicar con IA y eliminar informes pediátricos.
- Archivo privado independiente en Supabase Storage, con controles RLS por menor y estudio.
- IA separada, con sesión verificada, edad real del menor y restricciones de acceso al estudio.
- La explicación por IA no sustituye revisión médica. La representación legal del adulto se declara, pendiente de revisión de documentación en un despliegue amplio.

## 2026-11-02 — Hecho por Claude (mensaje de correo inválido)
**Archivo:** `app/app.js`, función `errorText`.
- El error de Supabase para un correo mal escrito ("Unable to validate email address: invalid format") se mostraba en inglés. Ahora se muestra en español y sugiere revisar espacios o un punto al final.


## 2026-11-02 — Hecho por ChatGPT (cuatro vías de ingreso de informes)
**Archivos:** `app/app.js` y `app/styles.css`.
- La pantalla «Subir un estudio» ofrece cuatro métodos grandes, con foto primero: cámara o galería, PDF, pegar texto y enlace del portal.
- Sólo se ve el contenido del método elegido. En «Pegar texto» se ofrecen nombre y fecha; se pueden sugerir automáticamente si el texto incluye encabezados reconocibles.
- Con fotos, PDF o archivos importados, Chely crea el estudio provisionalmente como «Estudio por identificar», lee el archivo con la función IA existente y sugiere nombre y fecha al usuario para revisión antes de generar la explicación. La fecha real nunca se sustituye silenciosamente por la fecha de carga: en listas se muestra «Fecha por confirmar» mientras no se verifique.
- Los enlaces HTTPS **solo pueden importar directamente PDF o JPG/PNG/WebP públicos cuando el navegador permite CORS**. Nunca se envían cookies ni contraseñas a terceros. Los enlaces de portales que requieren inicio de sesión se abren para que el usuario descargue el documento y después lo adjunte manualmente.
- Se aplica el mismo selector a estudios personales y al módulo de menores; no cambia autenticación, permisos de estudios, RLS, Storage ni el motor de IA.
- Se conserva el borrador en memoria de la pestaña (sin guardar datos médicos en localStorage). El archivo original, si se sube, sigue protegido por los mecanismos existentes.
- Comprobación de sintaxis JS y casos de inferencia de metadatos realizados. Pendiente: prueba de interfaz, permisos de cámara, enlace CORS y carga real en PC y móvil.

## 2026-11-02 — Hecho por ChatGPT (coberturas múltiples y contraseña alineada)
**Archivos:** `app/app.js`, `app/styles.css`, `supabase/migrations/20261102050000_multiple_health_coverages.sql`.
- «Cambiar la contraseña»: los dos campos se presentan a la misma altura y con dimensiones iguales. La ayuda «Al menos 8 caracteres» se ubica debajo del primer campo para no desplazarlo.
- «Obras sociales o prepagas» admite agregar y quitar hasta ocho coberturas independientes, sin sobrescribir las anteriores. La información se guarda por paciente y por menor bajo las políticas RLS existentes.
- Se agregan `PAMI Veteranos de Guerra` y `INSSSEP` a la lista local de sugerencias. También es posible escribir coberturas no incluidas. No se afirma verificar la condición real de afiliado.
- Se incorporó la columna `health_coverages text[]` a `patient_health_details` y `minor_health_details`; los valores previos se migraron automáticamente al arreglo sin perderse.
- Se mantiene la columna anterior `health_coverage` con la primera cobertura para compatibilidad, y la interfaz nueva escribe ambos campos.
- Verificación tras aplicar la migración: dos columnas y dos límites activos, cero valores anteriores perdidos, y ausencia de permiso de lectura pública en las dos tablas.

## 2026-11-02 — Hecho por ChatGPT (cuenta adaptable, vincular menor al final, grupo sanguíneo)
**Archivos:** `app/app.js`, `app/styles.css`, `supabase/migrations/20261102060000_blood_type_private_profiles.sql`.
- Reemplazada grilla rígida por columnas automáticas que se adaptan al ancho del contenedor y al tamaño de fuente (incluidos A+/A−), con rótulos e inputs de altura coherente, sin desbordamientos en celular.
- Eliminado el desplegable de menores de la parte superior de «Mi cuenta». Se agregó tarjeta «Menores a cargo» con botón visible «Vincular o registrar un menor», inmediatamente encima de «Borrar mi cuenta». El botón abre/cierra los formularios de registro y aceptación de invitación sin cambiar RPC ni permisos.
- Agregado campo opcional «Grupo y factor sanguíneo (ABO/Rh)» en datos de salud de pacientes y menores: A+/A−, B+/B−, AB+/AB−, O+/O− o sin especificar.
- Migración no destructiva: `blood_type` con validación CHECK en ambas tablas privadas. Sin establecer por defecto un grupo desconocido. No se modifican datos médicos existentes ni políticas RLS.
- Advertencia junto al campo: grupo sanguíneo autodeclarado, no verificado por Chely; no sustituye prueba clínica ni debe utilizarse para decisiones transfusionales.
- Verificación Supabase: 2 restricciones de valor, RLS habilitada en ambos perfiles y sin permisos de lectura anónima.
- Pendiente comprobación visual en navegador con tamaños de letra 17/19/22/25 px, celular y PC.

## 2026-11-02 — Hecho por ChatGPT (nombre/s y apellido/s; etiquetas próximas a campos)
**Archivos:** `app/app.js`, `app/styles.css`, `supabase/migrations/20261102070000_profiles_given_family_names.sql`, `supabase/migrations/20261102071000_profiles_name_field_grants.sql`.
- Reemplazado «Nombre y apellido» por dos campos independientes «Nombre/s» y «Apellido/s» en «Mi cuenta» tanto de pacientes como de médicos.
- Columnas opcionales `profiles.given_names` y `profiles.family_names`, con validación de longitud. Se conserva `profiles.full_name` actualizado al guardar para mantener compatibles todas las pantallas de Chely y sus integraciones.
- Los nombres existentes no se dividen masivamente en la base: se propone una separación orientativa **solo en la pantalla**. El usuario debe revisarla antes de pulsar Guardar; esto evita sobrescribir apellidos compuestos sin consentimiento. Pruebas: «Araceli Nidia Di Pietro» pasa a «Araceli Nidia» + «Di Pietro».
- Los cuatro campos de «Mi cuenta» (nombre/s, apellido/s, correo y nacimiento) se distribuyen en columnas automáticas. Se eliminaron las alturas fijas excesivas entre los rótulos y sus inputs. En datos de salud también se acercaron las etiquetas a cada campo.
- Los permisos `UPDATE` nuevos son **por columna** exclusivamente sobre given_names y family_names; se conserva la RLS que permite editar solo el perfil propio. Se verificó que no se permiten cambios de rol ni UPDATE anónimo.
- Las dos migraciones están aplicadas a Supabase. JS validado sintácticamente; pendiente de comprobación visual en navegador y de guardado con sesión real.

## 2026-11-02 — Hecho por ChatGPT (continuidad de navegación y borradores)
**Archivo:** `app/app.js`.
- La pestaña actual se conserva al recargar con F5 mediante `history.state`, incluidas las referencias de estudio, paciente o menor, y se restaura únicamente después de verificar que el usuario y su rol coinciden con la sesión actual. Se elimina al cerrar sesión.
- La app no vuelve automáticamente a «Mis estudios» por un F5, excepto cuando la ruta deja de estar disponible por permisos o porque se eliminó un estudio.
- Los formularios de carga y edición de pacientes, menores y médicos conservan **en memoria de la pestaña** los textos, fechas, títulos, fotos/PDF seleccionados e importaciones de enlaces al cambiar de sección y regresar.
- Las operaciones de subida ya iniciadas continúan mientras se navega **dentro de la SPA y sin descargar o recargar el documento HTML**. El botón de subir queda bloqueado mientras esa carga está en curso, y el resultado no cambia automáticamente la pantalla si el usuario ya navegó a otra.
- Las lecturas y explicaciones por IA comparten una misma solicitud pendiente por estudio/rol para evitar llamadas duplicadas al reentrar en un formulario.
- Un archivo seleccionado por el usuario no puede reponerse automáticamente tras un refresco real o cierre de pestaña, por limitaciones de seguridad del navegador: en esos casos debe seleccionarse nuevamente. Los **borradores sin guardar tampoco sobreviven a F5**: no se escriben informes médicos sin cifrar en localStorage/sessionStorage.
- Para estudios que ya tienen una fila guardada en Supabase, F5 recupera la pantalla y los datos confirmados del servidor. Refrescar/cerrar la pestaña DURANTE una subida de red puede interrumpirla: la continuidad en segundo plano se garantiza para navegación interna, no al cerrar el documento.
- Mantener todos los cambios de autoría identificados como «Hecho por ChatGPT».
- Pendiente prueba manual de navegación, sesión, F5, formularios y subidas reales en Chrome/Android/iOS.

## 2026-12-04 — Hecho por Claude (ficha de contexto por paciente para abaratar explicaciones)
**Archivos:** `supabase/functions/_shared/context_card.ts` (nuevo), `supabase/functions/_shared/claude.ts`, `supabase/functions/ia/index.ts`, `supabase/migrations/20261204120000_patient_context_cards.sql` (nueva), `tests/ia/context_card.test.mjs` (nuevo), `tests/ia/claude.test.mjs`, `tests/db/context_cards.sql` (nuevo), `tests/db/run.sh`.
- **Problema:** para explicar un estudio, la función `ia` mandaba a Claude hasta 150 estudios anteriores (hasta 210.000 caracteres). Con el paciente de prueba de 113 estudios eso son ~200.000 caracteres (~60.000 tokens) por explicación, y crece con cada estudio nuevo.
- **Solución:** tabla `patient_context_cards` con una **ficha interna por paciente** (VALORES con fecha, HALLAZGOS y lista de ESTUDIOS incluidos, máx. 5.000 caracteres pedidos / 12.000 aceptados) y la huella SHA-256 del texto de cada estudio incluido.
  - Si la ficha está vigente, Claude recibe **la ficha + solo los estudios que todavía no están en ella** + el informe actual, y devuelve la ficha actualizada en el mismo pedido (campo `ficha_contexto`, sin llamada extra).
  - Si no hay ficha, o un estudio incluido se borró, cambió de texto o dejó de ser visible, se usa el modo anterior (todos los estudios) y la ficha se rearma.
  - La ficha se crea recién cuando los antecedentes superan 30.000 caracteres: con pocos estudios es más barato mandarlos completos, porque escribir la ficha cuesta tokens de salida.
  - Solo aplica al **paciente con sus propios estudios**. Los médicos siguen con el modo anterior, para que la ficha no mezcle lo que ve cada uno.
  - La ficha **no se devuelve al navegador** y ningún usuario puede leerla (RLS sin políticas; solo `service_role`).
- **Privacidad:** un trigger borra la ficha en el acto si se elimina un estudio incluido o cambia su texto; se borra en cascada al eliminar la cuenta.
- **Reutilización:** la huella `ai_context_sha256` ahora depende de los datos (estudio actual + huella de cada antecedente), no de cómo se mandaron. Pedir otra vez la misma explicación sigue sin cobrarse. Cambió la versión de la huella (`context-20261204-v2`), así que las explicaciones anteriores se regeneran solo si se vuelven a pedir.
- **Pruebas:** `node tests/ia/context_card.test.mjs` (8 casos) y casos nuevos en `tests/ia/claude.test.mjs` (pasan con un SDK simulado); `tests/db/run.sh context_cards.sql` (permisos, trigger y cascada) pasa en Postgres 16.
- **Corrección menor:** `20261102184500_patient_history_summary.sql` tenía `end;$;` (faltaba un `$`) y las pruebas de la base no corrían. En producción la función ya existe correctamente; el cambio es solo del archivo. `tests/db/tests.sql` sigue fallando más adelante (`permission denied for table access_log`), problema previo no tocado.
- **Aplicado el 2026-12-04** con confirmación de Guido: migración `patient_context_cards` en Supabase (permisos verificados: solo `postgres` y `service_role`) y función `ia` versión 20 (antes de desplegar se comprobó que la versión 19 publicada coincidía con `main`).
- **Pendiente:** probar con una cuenta real; `ia-menores` todavía no usa la ficha; más adelante el servidor Debian podrá rearmar fichas localmente (`built_by='debian'`) sin costo de API.

## 2026-12-04 — Hecho por Claude (corrección: respuesta cortada al usar la ficha; función `ia` v21)
**Archivos:** `supabase/functions/ia/index.ts`, `supabase/functions/_shared/claude.ts`, `tests/ia/claude.test.mjs`.
- **Qué pasó:** con la v20, la primera explicación del paciente de prueba (113 estudios) armó bien la ficha (111.459 tokens de entrada, 6.020 de salida, ficha de 6.655 caracteres). La segunda, que ya usaba la ficha y además pedía actualizarla, superó el máximo de tokens y el paciente vio «La respuesta de la IA quedó incompleta».
- **Corrección:** Claude ya no actualiza una ficha vigente; solo la arma cuando no hay ninguna. Con ficha vigente recibe la ficha y solo los estudios nuevos completos, y escribe únicamente la explicación. La actualización de la ficha queda para el servidor Debian (próximo paso).
- Si al armar la ficha la respuesta se corta, se reintenta una vez sin ficha para que el paciente reciba la explicación.
- **Gasto oculto corregido:** las respuestas cortadas o rechazadas se cobran igual, pero antes no se registraban en `ai_usage`. Ahora se registran.
- Desplegada como función `ia` versión 21.

## 2026-12-04 — Hecho por Claude (máximo de tokens de la explicación 16000 → 32000; función `ia` v22)
**Archivos:** `supabase/functions/_shared/claude.ts`, `tests/ia/claude.test.mjs`.
- Un hemograma largo (6.783 tokens de entrada) usó los 16.000 tokens de salida y la explicación quedó cortada. El razonamiento interno de Haiku 5.5 cuenta dentro de ese máximo, y el problema existía antes de la ficha.
- Se sube el máximo a 32.000 (Haiku 5.5 admite hasta 128K). Solo se cobra lo que se usa.
- Verificado: al cerrar la pestaña durante la explicación, la función siguió corriendo hasta terminar (el gasto quedó registrado a las 10:58:35). Falta confirmar con una explicación completa que el resultado se guarda y aparece al volver.

## 2026-12-04 — Hecho por Claude (animación de espera: doctora leyendo el informe)
**Archivos:** `app/app.js` (función `showReading` y sus usos), `app/styles.css` (clases `.reading` y `.rd-*`).
- Mientras Chely lee un archivo o escribe una explicación, el aviso muestra una doctora (dibujo SVG propio) que recorre el informe con una lupa, más mensajes que cambian cada 6 segundos («Revisando los valores uno por uno», «Comparando con tus estudios anteriores», «Ya casi está»…). Aprobada por Guido con una vista previa.
- **Texto según el caso, comprobado en el código:**
  - Explicación de adulto: «Podés cerrar esta pantalla: la explicación va a quedar guardada en Mis estudios». La función `ia` guarda la explicación en el servidor (verificado hoy cerrando la pestaña a mitad de camino).
  - Lectura de archivos (adultos y menores) y explicación de menores: se mantiene «No cierres esta pantalla hasta que termine». Esos resultados todavía se guardan desde el navegador, así que cerrar los pierde aunque la IA ya cobró.
- Accesibilidad: el dibujo es decorativo (`aria-hidden`); los mensajes se anuncian con `role="status"`. Con «reducir movimiento» queda quieta (regla global existente). Probado en modo claro y oscuro con Playwright, sin errores de consola.
- **Pendiente sugerido:** que `ia` (transcribir) e `ia-menores` guarden su resultado en el servidor como ya hace la explicación de adultos.

## 2026-12-04 — Hecho por Claude (el servidor Debian arma la ficha con Qwen)
**Archivos:** `supabase/functions/ficha-servidor/` (nueva), `supabase/functions/_shared/context_card.ts` (control de números), `supabase/migrations/20261204150000_context_card_server_jobs.sql` (nueva), `debian/ficha/ficha_worker.py` e `instalar.sh` (nuevos), `tests/debian/test_ficha_worker.py`, `tests/ia/context_card.test.mjs`, `tests/db/context_cards.sql`.
- **Cómo funciona:** cada 10 minutos (timer `chely-ficha.timer`), el servidor le pide a `ficha-servidor` el próximo paciente con estudios que todavía no están en su ficha. Suma esos estudios con Qwen3 30B (Ollama local) en tandas de unos 14.000 caracteres y devuelve la ficha.
- **Controles en Supabase antes de guardar:**
  - La ficha anterior no cambió mientras se armaba.
  - La ficha nueva incluye todos los estudios de la anterior.
  - Cada estudio sigue visible y con el mismo texto (las huellas se recalculan en Supabase).
  - **Cada número de la ficha figura en los informes o en las fechas de los estudios incluidos.**
  - Si la ficha se rechaza, el paciente queda en espera 6 horas (`patient_context_card_failures`).
- **Seguridad:** Debian no recibe ninguna clave de Supabase. El instalador crea un token propio en `/etc/chely-ficha/ficha.env` (640, root:chelyapp). En Supabase se guarda solo su huella SHA-256 (secreto `CHELY_SERVER_TOKEN_SHA256`). La función entrega un paciente por pedido y solo con los estudios que el paciente puede ver (misma regla que la RLS `studies_patient_select`). Los registros no contienen texto médico.
- Claude sigue armando la primera ficha cuando no hay ninguna, como respaldo si el servidor está apagado. Las actualizaciones las hace el servidor.
- Aplicado: migración y función `ficha-servidor` v1. Falta instalar en Debian y cargar la huella del token.
- **Observación (no tocado):** `debian/summary_sync_router.py` apunta a `upzfxgofbvtaazkraoim.supabase.co`, un proyecto distinto del de Chely (`ypxmqaseqslswotcffdu`) que está pausado. La réplica está apagada, pero hay que corregir la dirección antes de activarla.

## 2026-12-04 — Hecho por Claude (lectura de archivos y explicaciones de menores guardadas en el servidor; `ia` v23, `ia-menores` v5)
**Archivos:** `supabase/functions/ia/index.ts`, `supabase/functions/ia-menores/index.ts`, `supabase/functions/ia-menores/_shared/claude.ts`, `app/app.js`.
- `ia` (transcribir): cuando el estudio es del paciente (`self_uploaded`), el texto leído se guarda en el servidor con la sesión y la RLS del propio paciente. Los médicos siguen revisando el texto en su editor antes de guardarlo.
- `ia-menores`: el texto leído y la explicación se guardan en el servidor con la sesión y la RLS del adulto vinculado (`minor_studies_update`). Antes solo se guardaban desde la pantalla, y cerrarla perdía lo que la IA ya había cobrado.
- `ia-menores/_shared/claude.ts` se igualó al de adultos. Así hereda el máximo de 32.000 tokens (antes se cortaban los laboratorios largos) y el registro del gasto de respuestas cortadas o rechazadas.
- La app ahora dice «Podés cerrar esta pantalla» también al leer archivos y en las explicaciones de menores. La pantalla sigue guardando también, sin cambios, por si se queda abierta.

## 2026-12-04 — Hecho por Claude (un solo botón para PDF escaneados y fotos; fecha desde el nombre del archivo)
**Archivo:** `app/app.js` (`pdfFilenameSuggestion`, `explainStudy` de «mi-estudio», textos de ayuda).
- **Problema reportado por Guido:** con un PDF escaneado, el paciente tenía que completar la fecha y tocar «Leer y guardar sin explicar» antes de «Explicar mi estudio». Si no, aparecía «Falta el texto del informe». Para pacientes mayores es un paso de más y un motivo de abandono.
- **Ahora:** «Explicar mi estudio» lee primero el archivo cuando todavía no tiene texto (con la animación), propone nombre y fecha a partir del informe y explica de corrido. Solo si el informe no trae fecha se le pide al paciente, con un aviso concreto, y nunca se inventa en silencio.
- Nombres de archivo con día y mes al final (por ejemplo «… 18 11.pdf») proponen la fecha con el año más reciente que no quede en el futuro, y esos números se quitan del título. La fecha del informe tiene prioridad sobre la del nombre del archivo. El paciente ve la fecha propuesta antes de explicar y puede cambiarla.
- Casos probados: «Panel … 18 11.pdf» → 2026-11-18; «Laboratorio 25 12.pdf» → 2025-12-25; «Hemograma 2026-01-14.pdf» → 2026-01-14; «Radiografia 12.pdf» → sin fecha.

## 2026-12-04 — Hecho por Claude (app más simple para pacientes mayores)
**Archivos:** `app/app.js` (carga, estudio propio, lista de estudios, pantalla del resultado), `app/styles.css`, `tests/ui/mock-supabase.js`, `tests/ui/paciente_simple.mjs` (nuevo).
- **Pedido de Guido:** la persona sube un estudio para recibir una explicación simple, y tantos pasos la complican. El público principal son personas mayores. Guido dio vía libre para simplificar.
- **Recorrido nuevo:** «+ Entender un estudio nuevo» → sacar foto o elegir PDF → **«Explicar mi estudio»** → explicación. Antes había un paso intermedio de revisión de datos con dos botones previos. La explicación arranca sola porque el paciente ya tocó «Explicar mi estudio» en la carga; `autoExplain` se apaga al empezar, así que un F5 no la repite. Es una excepción explícita a la regla de ChatGPT «nunca llamar a IA al entrar ni al subir».
- **Carga:** solo dos opciones a la vista (foto y PDF), con textos más cortos. Pegar el texto y usar un enlace quedan detrás de «Otras formas» (`studySourceChooser(..., { simple: true })`; menores y médicos no cambian).
- **Pantalla del estudio:** arriba solo el estado y «Explicar mi estudio». Nombre, fecha, texto, «Leer y guardar sin explicar» y «Guardar datos sin explicar» pasan a «Ver o corregir los datos del estudio», que se abre sola al venir a corregir o cuando falta la fecha. Si el informe no trae un nombre reconocible se usa «Estudio médico», que se puede cambiar.
- **Mis estudios:** con 6 estudios o menos (y sin datos pendientes) se muestra la lista directa, sin filtros, buscador ni «último cargado». Hay un mensaje amable cuando todavía no hay estudios.
- **Resultado:** primero la explicación y «Tus valores» con su evolución; después las opciones para compartir.
- **Letra grande:** las opciones se apilan y ya no desbordan la pantalla.
- **Pruebas:** `tests/ui/paciente_simple.mjs` (PDF → explicación en un toque; foto sin fecha → pide solo la fecha) pasa con el Supabase simulado. Capturas revisadas a 390 px, con letra normal y máxima.
- **Ajuste pedido por Guido (mismo día):** «nadie quiere guardar un estudio en una app; lo suben para tener la explicación».
  - La pestaña «Mis estudios» pasa a ser **«Inicio»**. Al entrar se ve directamente la carga del estudio (`patientUpload(host)` dibujado dentro de Inicio), sin botón intermedio.
  - La lista se llama **«Tus explicaciones»** y sus botones dicen «Ver la explicación» o «Explicar este estudio».
  - El paciente ya no ve «Leer y guardar sin explicar» ni «Guardar datos sin explicar». Los médicos no cambian.
- **Segundo ajuste (mismo día):** en la carga del paciente, tocar «Sacar una foto» abre directo el menú del celular (cámara o galería, `accept="image/*"`) y «Elegir un PDF» abre el selector de archivos. Desaparecen los botones intermedios «Abrir cámara» y «Elegir foto». Después se ve una vista previa de la foto (o el nombre del PDF) antes de «Explicar mi estudio», para detectar una foto movida o un archivo equivocado. Menores y médicos no cambian. La prueba `paciente_simple.mjs` verifica que la tarjeta abra el selector y que aparezca la vista previa.

## 2026-12-04 — Hecho por Claude (función `archivo`: ahora en GitHub y con plan B completo; v11)
**Archivo:** `supabase/functions/archivo/index.ts` (nuevo en el repositorio; antes existía solo en Supabase).
- Se copió la versión publicada (v8, leída a las ~12:00) para que quede en GitHub.
- **Falla encontrada hoy:** el token de Cloudflare que usa Supabase no coincidía (última conexión válida: 4 de noviembre). Cloudflare Access respondía con una redirección a su página de inicio de sesión. `fetch` la seguía y llegaba un HTML con estado 200, así que el respaldo en Supabase no se activaba y el estudio quedaba sin archivo («Respuesta inválida del servidor»). Guido rotó el secreto del token y actualizó `CF_ACCESS_CLIENT_ID` y `CF_ACCESS_CLIENT_SECRET` en Supabase; la subida volvió a funcionar a las 12:33.
- **Cambio:** `redirect: 'manual'`. Una redirección o una respuesta que no es JSON se trata como servidor no disponible y la subida usa el respaldo en Supabase (`emergencyUpload`, que ya existía). Los rechazos de Cloudflare quedan en el registro de la función, sin datos médicos.
- **Versiones aclaradas:** al publicar, Supabase asignó la versión 11. Las versiones intermedias no son cambios de código: todas las funciones subieron 3 números con el mismo contenido (misma huella `ezbr_sha256`) cuando se cargaron los 3 secretos de hoy (`CHELY_SERVER_TOKEN_SHA256`, `CF_ACCESS_CLIENT_ID` y `CF_ACCESS_CLIENT_SECRET`). Guido confirmó que nadie más trabajó hoy en Supabase.

## 2026-12-04 · Claude · Prueba de esfuerzo de la IA (high vs medium)
<!-- Hecho por Claude · 2026-12-04 · comparación de costo y calidad -->
- **Qué:** `explain()` en `supabase/functions/_shared/claude.ts` acepta un tercer parámetro `effort` (por defecto `"high"`, así que nada cambia en producción).
- **Prueba:** función temporal `prueba-esfuerzo` (ya desactivada, responde 410) que explicó 3 estudios reales (hemograma, tomografía y panel genético) con esfuerzo high y medium, usando la ficha de contexto. Se activó pg_net para invocarla con autorización de Guido.
- **Resultado:** medium usó 54 % menos tokens de salida (17.192 vs 37.628 en total) y tardó la mitad (25 s vs 51 s en promedio). La calidad fue equivalente: mismos hallazgos, mismas cifras, mismas precauciones; medium copió los valores con coma, igual que el informe.
- **Limpieza:** la tabla `tmp_prueba_esfuerzo` y pg_net se borraron con la confirmación de Guido.
- **Decisión (Guido, 2026-12-04):** pasar a esfuerzo medio. `explain()` usa `"medium"` por defecto; se publicaron `ia` (v27) e `ia-menores` (v9) con el mismo `claude.ts`. La lectura de archivos (`transcribe`) sigue en `"low"`. Para volver atrás basta cambiar el valor por defecto a `"high"` y republicar ambas funciones.
## 2026-12-04 · Claude · Chely minimalista y colores nuevos
<!-- Hecho por Claude · 2026-12-04 · pedido de Guido: «es un chorizo de información, debería ser súper minimalista» -->
- **Colores** (`app/styles.css`, `index.html`, `site.webmanifest`): modo claro «papel madera» (fondo `#efe6d6`, tarjetas `#f9f4ea`, tinta marrón oscura, acción verde botella `#2f6b5e`); modo oscuro gris neutro (`#1e1f21` / `#292a2d`). Contrastes AA.
- **Encabezado** (`shell`, `navFor`): solo logo + botón «Menú». Adentro: secciones, letra A−/A+, modo claro/oscuro y «Salir». Sirve igual para paciente, médico y equipo.
- **Inicio**: «Entender un estudio» con dos botones grandes (foto / PDF); el botón «Explicar mi estudio» aparece recién al elegir el archivo. Lista «Tus explicaciones» con filas de nombre y fecha (marcas «Sin explicar» y «Nuevo»). Evaluación del historial, herramientas y código del médico quedan plegados en «Más opciones» (no se quitó ninguna función).
- **Explicación** (`studyView`): aviso de IA en una línea, valores con nota corta y gráfico de evolución plegado; «Compartir» (WhatsApp, correo, PDF, copia) y «Más opciones» (original, corregir, borrar) plegados al pie. La pantalla pasó de ~4.400 a ~2.200 píxeles de alto. Se mantienen las confirmaciones antes de compartir.
- **Mi cuenta**: solo los datos personales abiertos; salud, contraseña, menores y borrar cuenta plegados (`foldCards`).
- **Pruebas**: `tests/ui/paciente_simple.mjs` pasa; `tests/ui/flow.mjs` actualizado al menú nuevo (estaba desactualizado desde antes: «Mis estudios», «Nuevo», registro de accesos del paciente) y pasa completo, sin errores de consola ni desborde en celular.
