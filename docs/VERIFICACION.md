# Verificación asistida y mantenimiento privado

El flujo funciona sin API. No extrae ni busca RUN. Permite incorporar un antecedente, revisar evidencia e identidad, resolverlo, exportarlo y verlo en la interfaz después de reconstruir. Las pruebas aisladas recorren esas etapas; ningún profesional real se ha marcado verificado en esta entrega.

## 1. Inventariar y elegir

~~~bash
npm run audit:data -- --dry-run
npm run enrich:plan -- --budget 20
npm run verify:template -- --professional doctoralia:SLUG_REAL
~~~

El plan escribe private/enrichment/queue.json y review-worklist.json. Sustituye SLUG_REAL por un ID de la cola. La plantilla se guarda en private/verification/lote.json y tiene publishAllowed=false y antecedentes vacíos: no se acepta como verificación sin completar.

En RNPI busca por nombre, revisa homónimos y captura el número de registro. El número declarado como colegiatura en un directorio solo es un candidato. Contrasta nombre, profesión y registro con el documento o consulta oficial. La plantilla conserva el nombre de origen; si hay un alias legítimo, documenta su relación antes de incluirlo.

## 2. Preparar un lote

El esquema exacto y estricto es VerificationBatch en scripts/credentials/verification.ts. Todos los campos de la plantilla son obligatorios; las colecciones que no se aportan quedan vacías. origin declara fuente, autoridad, permiso, retención y referencia al alcance revisado. official_verification exige autoridad oficial RNPI y un registro específico.

Cada elemento de academic tiene esta forma; los valores siguientes son marcadores, no evidencia:

~~~json
{
  "id": "academic:identificador-estable",
  "category": "professional_title",
  "name": {
    "value": "TÍTULO EXACTO DEL REGISTRO",
    "original": "TEXTO PERMITIDO EN ORIGEN",
    "state": "declared",
    "evidence": [],
    "conflicts": []
  },
  "institution": null,
  "recognizingEntity": null,
  "certifier": null,
  "grantedAt": null,
  "expiresAt": null,
  "ruleId": null
}
~~~

institution, recognizingEntity y certifier admiten un hecho con la misma estructura que name. No inventes una universidad: RNPI puede indicar un CFT, entidad habilitadora o dato desconocido. grantedAt es una fecha documental, no años de práctica. Cada título/especialidad/grado/curso es un elemento separado. Una especialidad prorrogada usa la regla aplicable explícita, no una fecha fabricada.

Los campos services, languages, populations y accessibility son arrays de hechos. offers usa el esquema Offer en src/facts.ts: servicio, precio CLP exacto/desde/rango, sede, modalidad, condiciones, convenios y disponibilidad por esa prestación. No copies convenios de toda una clínica.

Para una institución usa mode=declaration, autoridad institution, su fuente/URL y su permiso. El revisor conserva sus datos como declaraciones; no acredita títulos. Para validar un antecedente universitario usa autoridad issuer, evidencia del emisor y revisión mediante issuer_validator; esto tampoco resuelve por sí solo la identidad RNPI ni habilitación chilena.

~~~bash
npm run verify:import -- --file private/verification/lote.json --dry-run
npm run verify:import -- --file private/verification/lote.json
~~~

El resultado muestra el ID de cada entrada pendiente. La importación no publica automáticamente.

## 3. Registrar la comprobación real

Guarda los documentos autorizados y el historial en private/, con los permisos locales adecuados. Evita sincronizarlos con repositorios o artefactos públicos. Registra su huella SHA-256, el código comprobado, el localizador de validación y la fecha de consulta. Verifica emisor y autenticidad en el mecanismo oficial disponible; no basta disponer de un PDF.

private/prueba.json tiene estos campos. Sustituye los marcadores y cambia los booleanos solo después de comprobarlos:

~~~json
{
  "method": "official_certificate_validator",
  "registryMatched": false,
  "nameMatched": false,
  "professionMatched": false,
  "authenticityChecked": false,
  "documentSha256": "HUELLA_SHA256_REAL_DE_64_CARACTERES_HEXADECIMALES",
  "certificateCode": "CODIGO_COMPROBADO",
  "validationLocator": "LOCALIZADOR_Y_MECANISMO_OFICIAL_UTILIZADO",
  "validatedAt": "AAAA-MM-DD"
}
~~~

También se admite official_lookup para contraste humano documentado en la consulta oficial. La fecha debe coincidir con checkedAt del antecedente. El localizador del registro debe incluir el número específico; la URL oficial genérica por sí sola no basta. No se automatiza una interfaz bloqueada ni se resuelven CAPTCHA.

~~~bash
npm run verify:review -- --action accept --id ID_ENTRADA --reviewer "RESPONSABLE" --reason "Coincidencia y autenticidad comprobadas en el registro" --proof private/prueba.json --dry-run
npm run verify:review -- --action accept --id ID_ENTRADA --reviewer "RESPONSABLE" --reason "Coincidencia y autenticidad comprobadas en el registro" --proof private/prueba.json
~~~

Aceptar confirma solo los elementos del lote en su ámbito. Si no hay título profesional en academic, confirmar identidad no inventa uno. Los conflictos de registro de una autoridad impiden una unión automática.

## 4. Exportar y comprobar

~~~bash
npm run verify:export -- --dry-run
npm run verify:export
npm run build:snapshot
npm run validate
npm run build
npm run preview -- --host 127.0.0.1
~~~

La exportación crea public/data/verification-projection.json, con esquema estricto, decisiones y evidencia pública mínima, sin documentos, RUN, claves ni historial del revisor. Tiene expiración conforme a la retención declarada del lote. Se revisa y versiona cuando el responsable incorpore el cambio; así Pages puede reconstruirlo sin el historial privado. La exportación rechaza fixtures de prueba.

En la ficha deben aparecer título, institución si consta, ámbito, fuente/fecha y el panel «Por qué aparece aquí». La API no es necesaria para este recorrido. No se genera una nota comparable si todavía faltan contexto o criterios.

## 5. Rechazar, corregir y revertir

~~~bash
npm run verify:review -- --action reject --id ID_ENTRADA --reviewer "RESPONSABLE" --reason "No se pudo resolver la identidad"
npm run verify:review -- --action correct --id ID_ENTRADA --file private/registro-corregido.json --reviewer "RESPONSABLE" --reason "Antecedente corregido con nueva evidencia"
npm run verify:review -- --action revert --id ID_ENTRADA --reviewer "RESPONSABLE" --reason "Revisión anterior debe quedar pendiente"
npm run verify:export
npm run build:snapshot
~~~

correct recibe un solo VerificationRecord, deja la entrada pendiente y conserva su valor anterior en el historial. Hay que revisar y aceptar de nuevo. revert retira la aceptación; si revierte una corrección recién hecha, restaura el registro anterior como pendiente. Reconstruir desde los orígenes evita una fusión irreversible.

Las correcciones de visitantes se gestionan en la bandeja local de la interfaz, con JSON de exportación/importación y estados. Esos estados no verifican ni modifican el catálogo. El responsable convierte lo respaldado en un lote revisado.

## API RNPI opcional

La documentación publica /api/v2/prestadores/registro/{registro}. El acceso exige solicitud formal y credenciales conforme a la Circular IP 52. En esta entrega no hay acceso, prueba de host en vivo ni solicitud enviada.

Configura únicamente en mantenimiento, después del acceso concedido:

- RNPI_API_BASE: raíz HTTPS del host oficial confirmado; el adaptador restringe los dos hosts oficiales del portal.
- RNPI_API_KEY: clave privada; la API documenta su envío como parámetro de consulta. No se imprime ni se publica esa URL.
- RNPI_ACCESS_REFERENCE: referencia privada del acuerdo.
- RNPI_SCHEMA_CONFIRMED=true: solo tras confirmar el esquema con ese acceso.
- RNPI_MAX_REQUESTS: presupuesto propio por ejecución, por defecto 20 y máximo local 100, una consulta por segundo; no sustituye las cuotas otorgadas.

No uses variables VITE_*, secretos en argumentos, URLs públicas ni respuestas completas en logs.

private/candidatos.json es un array de registryNumber, name y profession ya contrastados como candidatos:

~~~bash
npm run rnpi:fetch -- --file private/candidatos.json --dry-run
npm run rnpi:fetch -- --file private/candidatos.json
~~~

La consulta proyecta solo número, nombre, profesión y antecedentes permitidos hacia private/rnpi/projections.json, todavía pending_review. Descarta RUN, nacimiento, sexo, nacionalidad, observaciones y respuesta completa. Un 403/429/timeout/cambio de esquema deja pendiente y no renueva un éxito.

## Retención y eliminación

Para comprobar o ejecutar la eliminación del historial vencido usa npm run verify:prune -- --dry-run y npm run verify:prune. Después regenera la proyección con verify:export y el snapshot.\n\nEl historial privado tiene la retención del permiso de cada lote: el responsable debe eliminar sus documentos y entradas cuando venza, se revoque o deje de existir finalidad. Cada evidencia revisada conserva publicationUntil; la proyección pública también expira conservadoramente según el mínimo de esos permisos; se vuelve a generar al cambiar decisiones. Las fuentes del directorio tienen su política independiente. No subas private/ en artefactos.

El soporte de validación RUN/HMAC es solo una función privada para un eventual acuerdo que lo exija; no recopila ni almacena RUN. Requiere una referencia de autorización y secreto gestionado; validar el dígito no acredita identidad. Un HMAC sigue siendo dato protegido. El frontend funciona sin RUN.

Para retiros del directorio usa estado/doctoralia-excluidos.json y reconstruye/valida. El rastreador retira filas, fichas y sus relaciones; un bloqueo temporal no se interpreta como una inhabilitación.
