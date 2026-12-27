# Sanalupa v2: implementación y entrega

Base actualizada: **8cfbdecda2fe5656fea3dbf25a7627703b74b5e7**, del 17-10-2026. Se conservaron React, TypeScript, Vite, rutas hash, ejecución local y GitHub Pages. La entrega no se publicó ni se subió al remoto.

Corrección posterior para Windows: el ZIP actual incluye la ejecución correcta de comandos y la exigencia de un snapshot v2 antes de compilar. Para una instalación v2 ya aplicada, usar exclusivamente el parche incremental sanalupa-windows-fix.patch, documentado en [docs/WINDOWS.md](docs/WINDOWS.md). Su base es el árbol ea4b7240046706aee4b75bae1a57815ad0cd86fc, equivalente entre el commit local 9f4db84 y el commit 2b1bee3 informado por el usuario.

## Corrección de la aplicación del parche

El primer parche partía de d7db44a, del 15-10-2026. Después se incorporaron dos commits automáticos de datos: 3775534 y 8cfbdec. El hash 9c1c70d6bcee7043fee941dfc879dbbdb0fd26cb de adriana-medina-canas.json en el error adjunto coincide exactamente con la base actual. Los errores de «does not match the current contents» corresponden a esos cambios de datos.

Se trasladó la implementación a la base actual, conservando los 5.119 perfiles adicionales y los perfiles renovados. El índice y el estado del rastreador son idénticos byte a byte a los de 8cfbdec. En todas las fichas se conservaron los campos originales salvo reviews, qna.items y rating.tags, que se vacían según la política de publicación de esta implementación. La comprobación git apply --check anterior no modificó la copia del usuario.

Descargar **sanalupa-v2-actualizado.patch**. En PowerShell, dentro del repositorio limpio situado en esa base:

~~~powershell
$parche = "$env:USERPROFILE\Downloads\sanalupa-v2-actualizado.patch"
git apply --check --index $parche
if ($LASTEXITCODE -eq 0) { git am $parche }
~~~

Si la comprobación muestra un error, no se inicia una nueva operación git am. No se debe sustituir archivos actuales por los del ZIP anterior. Si la copia avanzó nuevamente desde la base indicada, la integración requiere revisar esa nueva versión.

Después de aplicar correctamente:

~~~powershell
npm.cmd ci
npm.cmd run build
npm.cmd run validate
npm.cmd test
~~~

npm.cmd permite ejecutar npm en PowerShell sin cambiar la política de ejecución de scripts. Estos comandos no hacen push ni publican el sitio.

## Comportamiento resultante

La aplicación evalúa la coincidencia con una búsqueda concreta, con antecedentes profesionales, opiniones y condiciones de atención diferenciados. Un título contrastado solo acredita el antecedente y alcance correspondiente. Las especialidades anunciadas, servicios y formación sin contraste permanecen declarados.

El módulo src/scoring ejecuta assessProfessional, scoreReviews y rankCandidates. Usa pesos iniciales 45/20/15/10/10 y regularización bayesiana, tres pares, mínimo de cinco opiniones y cobertura comparable 0,80. Ordena dentro de grupos con el mismo contexto, máscara y metodología. Sin contexto o datos obligatorios confirmados devuelve una evaluación estructurada e incompleta; no proclama un ganador universal.

La identidad se concilia con autoridad y registro confirmados, alias revisados y control de conflictos transitivos. Compartir nombre y consulta produce revisión. La fusión conserva evidencia oficial pertinente, independientemente del orden de entrada.

El importador asistido permite incorporar antecedentes, aceptar/rechazar/corregir/revertir y exportar una proyección pública para Pages. Las pruebas recorren importación, decisión, identidad, snapshot y ficha. Los documentos y el historial se mantienen privados; cada evidencia revisada tiene límite de publicación. La API RNPI permanece bloqueada por acceso externo, con contrato y proyección comprobados mediante fixtures.

La interfaz añade filtros, panel «Por qué aparece aquí», antecedentes por categoría, condiciones por prestación y bandeja local de correcciones con exportación/importación. Un botón de reserva no se interpreta como disponibilidad ni una tarifa global como precio de todas las sedes.

El pipeline conserva la revisión de términos existente, separa capacidades, intercala mantenimiento y expansión y publica snapshots con staging, hashes y manifiesto final. Se conservan agregados de opiniones y se retiran narrativas/respuestas y preguntas de pacientes de las fichas públicas.

## Capacidades

| Capacidad | Resultado y comprobación | Pendiente externo |
|---|---|---|
| Corpus Doctoralia y OSM | Normalización y snapshot operativos sobre datos reales ya presentes | No se ejecutó un nuevo rastreo en vivo. |
| Evaluación contextual | Funciones puras, explicaciones, sensibilidad y grupos comparables | No es un modelo clínicamente validado. |
| Verificación asistida | Importación, historial, revisión, proyección, reversión y vista probados | El responsable debe comprobar emisor/autenticidad y derechos reales. |
| RNPI por registro | Adaptador, cursor, validación, fallos y proyección mínima probados con fixtures | Credenciales, acuerdo, host/esquema/cuotas y publicación autorizados. |
| Institución/universidad | Lotes y revisión por autoridad/elemento probados | No se suponen APIs universales ni autorizaciones. |
| Correcciones | Bandeja local y JSON funcionales | Receptor externo sin configurar. |
| Publicación | Compilación, validación, pruebas y workflows preparados | El responsable decide la incorporación y despliegue. |

## Archivos principales

| Grupo | Archivos y finalidad |
|---|---|
| Modelo y privacidad | src/schema.ts, evidence.ts, facts.ts, privacy.ts, retention.ts: tipos v2, evidencia por elemento y expiración de publicación. |
| Identidad | src/identity.ts, professions.ts, domain.ts: registros con autoridad, equivalencias explícitas de denominación, candidatos y unión determinista. |
| Evaluación | src/scoring/: rúbricas, prior separado del filtro visible, comparabilidad, explicaciones y worker desde 10.000. |
| Interfaz | App.tsx, AssessmentPanel.tsx, DoctoraliaDetail.tsx, CorrectionDesk.tsx, styles.css: consulta, comparación, antecedentes y estados. |
| Fuentes | scripts/sources/, adapters/rnpi.ts, doctoralia.json, providers.json: matriz de capacidades y contratos. |
| Verificación | scripts/credentials/, import-verification.ts, verification-template.ts, export-verification.ts, prune-verification.ts, rnpi-fetch.ts. |
| Obtención y publicación | enrichment/, normalize-professional.ts, build-public-snapshot.ts, network.ts, doctoralia-crawl.ts, ratings-run.ts, public-profile.ts, validate.ts. |
| Comprobación | tests/scoring, verification, connectors, packed, cli y e2e; benchmark; workflows y VALIDACION.md. |
| Datos | 10.395 fichas saneadas; se conserva el resto del corpus válido. Los snapshots se generan al compilar. |

## Métricas y comprobaciones

Se conservan 11.472 profesionales, 5.146 sedes y 10.332 agregados. Hay 4.533 perfiles con formación declarada; los títulos oficialmente contrastados en producción siguen siendo **cero**. Las 10.332 fichas con narrativas de opiniones y 2.448 con preguntas de pacientes quedan en cero en la proyección actual. No se incorpora información ficticia a producción.

Compilación y validación correctas; **112 pruebas unitarias/de integración y 14 pruebas de navegador pasadas**. Se probaron móvil, accesibilidad, favoritos, comparación, fallos, mapa sin teselas reales y 5.000/20.000/50.000 registros sintéticos. El índice real actualizado ocupa 49,67 MiB en disco; sus tiempos medidos están en VALIDACION.md. Son mediciones locales, no promesas de conexión móvil.

Los detalles y resultados exactos están en VALIDACION.md; las fórmulas, ejemplos ficticios y sensibilidad en METODOLOGIA.md; las condiciones de integración en FUENTES.md y LIMITACIONES.md.

## Instalación, importación y actualización

~~~bash
npm ci
npm run build
npm run validate
npm test
npm run preview -- --host 127.0.0.1
~~~

Para incorporar antecedentes reales revisados:

~~~bash
npm run enrich:plan -- --budget 20
npm run verify:template -- --professional doctoralia:SLUG_REAL
# Completar el lote con el antecedente y permiso reales:
npm run verify:import -- --file private/verification/lote.json
# Registrar y comprobar evidencia antes de aceptar:
npm run verify:review -- --action accept --id ID_ENTRADA --reviewer RESPONSABLE --reason "Contraste documentado del registro" --proof private/prueba.json
npm run verify:export
npm run build:snapshot
npm run validate
npm run build
~~~

docs/VERIFICACION.md define todos los campos, la revisión de autenticidad, corrección, reversión, retención y configuración de API. Los comandos no hacen push ni envían solicitudes a instituciones.

Para consultar realmente el directorio, dentro de los permisos vigentes:

~~~bash
SCRAPE_SOURCES=doctoralia SCRAPE_LIMIT_PROFILES=20 npm run scrape:ratings
npm run build:snapshot
npm run validate
~~~

Para publicar posteriormente: revisar cambios, incorporar a main y usar Settings > Pages > Source = GitHub Actions. El workflow pages.yml compila, prueba y despliega cuando lo active el responsable.

## Parche y ZIP

El ZIP contiene el repositorio completo corregido sin dependencias, documentos privados ni historia Git. npm run build genera los snapshots y dist/.

El parche conserva los metadatos de git format-patch y se verifica sobre la base indicada con git am. Las fichas saneadas se exportan mediante bloques binarios de aplicación hacia delante para reducir la repetición del material retirado en el archivo de entrega. La verificación compara el árbol Git completo resultante, incluidos los datos.

Con una copia limpia de la base:

~~~bash
git switch -c sanalupa-v2 8cfbdecda2fe5656fea3dbf25a7627703b74b5e7
git am /ruta/sanalupa-v2-actualizado.patch
npm ci
npm run build
npm run validate
~~~

Si main avanzó, revisa la integración sobre esa versión antes de publicar; el parche declara su base exacta.
