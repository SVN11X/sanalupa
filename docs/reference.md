# Sanalupa · Salud Cerca Santiago

Aplicación estática React, TypeScript y Vite para encontrar **coincidencias con una búsqueda**, consultar antecedentes y comparar condiciones de atención. Conserva rutas hash, favoritos locales, detalle bajo demanda, mapa opcional y GitHub Pages. No requiere un LLM, backend permanente ni pagos para funcionar.

La entrega actualizada parte de **8cfbdecda2fe5656fea3dbf25a7627703b74b5e7** (17-10-2026). Conserva las dos actualizaciones automáticas posteriores a la primera entrega. El catálogo efectivo contiene 11.472 profesionales, 5.146 sedes y 10.332 agregados de opiniones. Hay 4.533 perfiles con formación declarada y **cero títulos contrastados oficialmente** en los datos de esta entrega. Las pruebas usan profesionales ficticios aislados; no se incorporan al catálogo público. [ENTREGA.md](../ENTREGA.md) explica la aplicación del parche en PowerShell y su base exacta.

## Instalación y ejecución

Node >=22.12; se utilizó Node 24. Dependencias fijadas en package-lock.json.

~~~bash
npm ci
npm run build
npm run validate
npm test
npm run dev
~~~

La compilación genera primero un snapshot v2: índice de hechos normalizados, fichas saneadas, hashes y manifiesto. Exige validar ese snapshot antes de compilar; también puede comprobarse con npm run validate -- --require-snapshot. La lectura v1 sigue disponible durante la transición si no existe manifiesto. Un manifiesto v2 inválido produce un error visible; no se mezclan sus archivos con los de v1. [docs/WINDOWS.md](WINDOWS.md) documenta la corrección de rutas y los comandos para una instalación v2 ya existente.

Para servir la compilación: npm run preview -- --host 127.0.0.1. Abrir index.html mediante file:// no permite cargar módulos y JSON.

## Comandos de mantenimiento

| Comando | Trabajo real |
|---|---|
| npm run audit:data -- --dry-run | Recalcula cobertura y vacíos del catálogo unido sin escribir. |
| npm run enrich:plan -- --dry-run --budget 20 | Prioriza vacíos; reserva turnos para verificación y refresco. |
| npm run enrich:plan | Guarda cola y lista de revisión en private/enrichment/. |
| npm run enrich:run -- --budget 20 | Actualiza intentos y estados de la lista asistida; identifica bloqueos externos. No simula consultas sin acceso. |
| npm run verify:import -- --file private/lote.json --dry-run | Valida un lote estructurado y muestra IDs pendientes. |
| npm run verify:import -- --file private/lote.json | Incorpora antecedentes pendientes al historial privado. |
| npm run verify:review -- --action accept --id ID --reviewer NOMBRE --reason "Contraste documentado del registro" --proof private/prueba.json | Acepta con evidencia específica, coincidencia y revisión de autenticidad. |
| npm run verify:prune -- --dry-run | Identifica entradas privadas cuya retención venció; sin dry-run las elimina del historial. |
| npm run verify:export -- --dry-run | Revisa la proyección de decisiones aceptadas para Pages. |
| npm run verify:export | Escribe public/data/verification-projection.json sin documentos ni historial privado. |
| npm run build:snapshot -- --dry-run | Prepara y valida la versión propuesta sin cambiar el manifiesto. |
| npm run build:snapshot | Publica localmente una versión coherente; no despliega ni hace push. |
| npm run score:report -- --profession "Médico" --specialty "Cardiología" --dry-run | Ejecuta el modelo y sensibilidad de regularización sobre datos reales. |
| npm run rnpi:fetch -- --file private/candidatos.json --dry-run | Verifica configuración; no hace llamadas. |
| npm run sanitize:public -- --dry-run | Comprueba el retiro de narrativas de pacientes en las fichas. |
| node --import tsx scripts/benchmark.ts | Mide 5.000, 20.000 y 50.000 profesionales sintéticos aislados. |

La vía asistida completa, los esquemas y los comandos de rechazo, corrección y reversión están en [docs/VERIFICACION.md](VERIFICACION.md). Un enlace genérico a RNPI, un número de colegiatura declarado o validar el dígito de RUN no verifican a una persona.

## Fuentes y extracción

scripts/sources/registry.json es la matriz versionada de capacidades, campos y permisos. Doctoralia usa scripts/doctoralia.json como configuración operativa única; providers.json remite a ella. Se conserva la revisión humana del responsable del 12-10-2026; no se inventa una nueva autorización. Los permisos de antecedentes, agregados, retención, derivación y textos de pacientes están separados.

~~~bash
SCRAPE_SOURCES=doctoralia SCRAPE_LIMIT_PROFILES=20 npm run scrape:ratings
npm run build:snapshot
npm run validate
~~~

Ese comando realiza consultas reales cuando se ejecuta: respeta robots, destinos, cuotas, pausas y bloqueos. No se ejecutó contra Doctoralia para esta entrega. La cola intercala refrescos vencidos, cambios, comprobaciones de desaparición, nuevos perfiles y reintentos. Los textos de opiniones, respuestas y preguntas no se guardan en las fichas públicas ni en muestras HTML de error.

La API RNPI tiene adaptador por número de registro, proyección mínima y pruebas con respuestas simuladas. **Está bloqueada por acceso externo**, sin credenciales ni comprobación de host/esquema/cuotas en vivo. No hay extracción de RUN desde internet. Universidades e instituciones pueden aportar lotes con permisos y evidencia; no se supone una API universal. Top Doctors sigue desactivado. Véanse [FUENTES.md](../FUENTES.md) y [LIMITACIONES.md](../LIMITACIONES.md).

## Uso del evaluador

Selecciona profesión, especialidad o servicio. Puedes añadir modalidad, comuna, presupuesto, previsión, población, idioma, accesibilidad y fecha. No se interpretan síntomas como diagnósticos. La interfaz separa título contrastado y especialidad certificada, y muestra «Por qué aparece aquí» con dimensiones, pesos, fuentes, fechas y pendientes.

Solo se ordenan notas dentro de grupos con la misma información comparable. Los casos pendientes o parciales siguen encontrables, en orden alfabético y con su estado. La nota no mide resultados clínicos ni identifica al mejor médico. [METODOLOGIA.md](../METODOLOGIA.md) define las fórmulas y límites.

## Pruebas y publicación

~~~bash
npm run build
npm test
npm run validate
npx playwright install chromium
npm run test:e2e
~~~

PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH permite usar un Chromium existente. PLAYWRIGHT_CHROMIUM_ARGS admite una lista JSON de argumentos si el entorno lo necesita. Las pruebas aíslan catálogo e índice; bloquean teselas reales. [VALIDACION.md](../VALIDACION.md) registra lo realmente ejecutado.

Para publicar cuando el responsable lo decida:

1. Revisar el parche y cualquier verification-projection.json generado; mantener private/ y secretos fuera de Git.
2. En Settings > Pages > Source, seleccionar GitHub Actions.
3. Incorporar los cambios a main o ejecutar pages.yml. El workflow compila, valida, prueba y publica dist/.

La entrega solo crea commits locales y archivos revisables. Ningún comando de importación o snapshot hace push, envía solicitudes a instituciones ni despliega por sí mismo.

MIT cubre el código. OSM conserva ODbL y atribución separada; los datos de otras fuentes no pasan a ser MIT. Véanse DATA-LICENSE.md y THIRD-PARTY.md.
