# Validación de la entrega v2

## Corrección posterior de comandos en Windows

La salida del usuario confirmó que Git y el árbol de la entrega se recuperaron correctamente en la copia local (commit 2b1bee3). También mostró un fallo que la compilación anterior no detectaba: build:snapshot terminaba sin generar el manifiesto v2 en Windows. Se corrigieron la detección del archivo principal y la comprobación de rutas privadas, y se añadió la exigencia de un snapshot válido al prebuild.

Las pruebas adicionales cubren rutas Windows, UNC, caracteres codificados y el generador como proceso real en una carpeta con espacios y caracteres especiales. La validación estricta rechaza un manifiesto ausente y también rechaza archivos ausentes dentro de un snapshot existente. Compilación y validación estricta correctas sobre 11.472 perfiles, snapshot e79583bebd48b54df49f2c30; **118 pruebas de código pasadas**, cero fallos u omisiones. El nuevo workflow Windows queda pendiente de ejecución por el responsable. Los resultados de la corrección se recogen en el informe adjunto; las tablas siguientes conservan las comprobaciones de la entrega anterior.

Revisión iniciada el 15-10-2026 (Chile); entrega adaptada el 17-10-2026. Última ejecución de navegador: 2026-10-17T23:14:17.493Z UTC (20:14 en Chile). Base actual: 8cfbdecda2fe5656fea3dbf25a7627703b74b5e7. Rama de trabajo local: mejora/verificacion-actualizada. No se hizo push ni despliegue.

## Comprobaciones ejecutadas

| Comando / comprobación | Resultado |
|---|---|
| npm ci | Correcto en la primera entrega; se reutilizaron esas dependencias, con el mismo package-lock.json, en la revisión actual. Node 24.19.0. |
| npm run build | Correcto, incluido build:snapshot; se recompiló también con tsc y Vite tras los ajustes finales. |
| npm test | **112 pruebas pasadas**, cero fallos. Incluye el importador como proceso real, aceptación y reversión. |
| npm run validate | Catálogo unido y 11.472 fichas válidas; manifiesto, referencias y hashes completos. Snapshot 6da8bd5c553727eb27f0ed04. |
| npm run test:e2e | **14 pruebas pasadas**, cero fallos, cero omitidas, cero inestables. Chromium 153.0.8010.0. |
| Axe / diseño | Cero infracciones en los escenarios probados a 360, 768 y 1280 px. Inspección de capturas de escritorio y móvil. |
| Mapa | Interacción con marcador y geolocalización denegada probadas; solicitudes reales de teselas bloqueadas. |
| audit:data / enrich:plan --dry-run | Repetidos sobre la base actual; 51.248 tareas de vacíos. Selección de 20: 14 verificaciones y 6 refrescos. enrich:run --dry-run se comprobó en la primera entrega. |
| verify:export / verify:prune --dry-run | Ejecutados; cero decisiones reales aceptadas/exportables en esta entrega. |
| score:report --dry-run | Ejecutado con profesión/especialidad y sensibilidad de pesos y m; no hay grupo comparable real sin títulos contrastados. |
| npm run benchmark | Ejecutado con 5.000, 20.000 y 50.000 profesionales sintéticos aislados. |
| git diff --check | Correcto. |
| Publicación interrumpida | Prueba conserva el manifiesto anterior; ausencia de ficha y alteración de bytes se rechazan. |

La descarga habitual de Chromium falló en este entorno. Se utilizó un binario temporal de Chromium para ejecutar las pruebas reales; no se añadió al repositorio ni al sitio. En la revisión actual se reconstruyó ese binario desde su archivo comprimido tras detectar una copia truncada. La primera ejecución de pruebas de código se inició antes de terminar la compilación y falló por ausencia de dist/index.html; se repitió tras compilar. La tabla registra las ejecuciones completas finales: 112 pruebas de código y 14 de navegador, sin omisiones ni fallos.

## Compatibilidad con la copia del usuario

El error adjunto identifica perfiles modificados por las actualizaciones automáticas 3775534 y 8cfbdec. Se verificó la coincidencia exacta del hash indicado para adriana-medina-canas.json. La implementación se trasladó a 8cfbdec sin reemplazar su índice ni su estado de rastreo. Ambos archivos se compararon byte a byte con la base actual.

Se compararon las 11.472 fichas con sus originales en Git: se conservaron todos los campos salvo reviews, qna.items y rating.tags. Se sanearon 10.395 archivos; no se eliminaron perfiles de la base actual. El parche declara su base exacta y se verifica mediante git am en una copia limpia y comparación del árbol completo.

## Datos antes y después

| Métrica del catálogo efectivo | Base | Entrega |
|---|---:|---:|
| Profesionales | 11.472 | 11.472 |
| Sedes (incluye 18 centros OSM) | 5.146 | 5.146 |
| Agregados de opiniones | 10.332 | 10.332 |
| Fichas completas | 11.472 | 11.472 |
| Perfiles con formación declarada | 4.533 | 4.533 |
| Perfiles con experiencia declarada | 3.388 | 3.388 |
| Perfiles con enlaces de certificados declarados | 918 | 918 |
| Títulos oficialmente contrastados en producción | 0 | 0 |
| Identidades oficialmente conciliadas en producción | 0 | 0 |
| Fichas públicas con narrativas/respuestas de opiniones | 10.332 | 0 |
| Fichas públicas con preguntas/respuestas de pacientes | 2.448 | 0 |

La tabla compara la base actual del 17-10-2026 con esta entrega. Los perfiles adicionales proceden de los commits automáticos ya existentes; no se ejecutó un nuevo rastreo de Doctoralia ni se atribuyeron verificaciones ficticias a personas reales. Los 11.453 pendientes de especialidad reflejan existencia de especialidades anunciadas, no una acusación sobre los profesionales. Hay 5.379 perfiles sin servicios normalizados. Las tarifas y convenios para combinaciones inequívocas de prestación/sede/modalidad siguen pendientes en los 11.472 perfiles; los precios globales no se presentan como solución a ese vacío.

## Rendimiento medido

Tiempos en milisegundos. Fixtures sintéticos con antecedentes mínimos, sin APIs ni pacientes; no representan todos los tamaños posibles de currículo y ofertas. Las mediciones Node proceden de la primera entrega y no se repitieron en esta adaptación de datos. Las mediciones Chromium se repitieron el 17-10-2026.

| Registros | Búsqueda Node | Evaluación Node | Render de 12 tarjetas SSR |
|---:|---:|---:|---:|
| 5.000 | 23 | 152 | 6 |
| 20.000 | 76 | 602 | 1 |
| 50.000 | 156 | 1440 | 1 |

SSR no equivale a render de navegador. La evaluación a 50.000 superó un segundo, por lo que se activa un worker desde 10.000. La preparación de tarjetas por grupo se cambió a búsquedas mediante Map para evitar un recorrido cuadrático.

| Registros | Carga + evaluación + render en Chromium | Filtro + evaluación + render | Tarjetas visibles |
|---:|---:|---:|---:|
| 5.000 | 1064 | 157 | 12 |
| 20.000 | 5120 | 957 | 12 |
| 50.000 | 11369 | 2353 | 12 |

El catálogo real de 11.472 cargó y abrió detalle en alrededor de 8,5 segundos dentro de su prueba local completa. El índice v2 ocupa 52.084.976 bytes (49,67 MiB) en disco; su coste en redes lentas sigue siendo una limitación. La internación conserva evidencia sin repetir todos sus objetos. Estos resultados no prometen tiempos de red móvil ni capacidad ilimitada.

## Recorrido de aceptación

La prueba CLI escribe un lote privado ficticio, lo importa, acepta con prueba estructurada y revierte conservando historial. La prueba de navegador usa los mismos módulos para importar/revisar evidencia, resolver identidad, crear una proyección coherente con hash y mostrar el título y su explicación. Las pruebas de snapshot comprueban su publicación local y la preservación de la versión anterior ante fallo. No se llamó a RNPI con claves de ejemplo ni se hicieron solicitudes a instituciones.

El proceso real de un responsable se documenta en docs/VERIFICACION.md: plantilla, lote, revisión, exportación de decisiones, build:snapshot y vista de la ficha. La alternativa asistida es operativa; la autenticidad de un documento debe revisarla una persona en el mecanismo oficial disponible.

## Límites comprobados

- RNPI remoto: bloqueado por acceso; contrato, validación y proyección probados con fixtures. No es una integración comprobada en vivo.
- Instituciones/universidades: importación y validación asistidas, sin API universal ni permisos supuestos.
- No se ejecutó el rastreador contra Doctoralia en esta entrega; se transformó el corpus que ya estaba en el repositorio.
- Informes antiguos versionados no se tratan como prueba del estado actual de red.
- La regulación se revisó documentalmente; la tabla de prórrogas requiere mantenimiento y no reemplaza evidencia oficial vigente.
- La retención se distingue de la validez profesional. Las decisiones revisadas incluyen un límite de publicación por evidencia; retirarla no acusa ejercicio ilegal.
- La entrega conserva la arquitectura y las licencias por fuente. No afirma cumplimiento legal integral.
