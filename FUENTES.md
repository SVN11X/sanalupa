# Fuentes, permisos y capacidades

Matriz ejecutable: scripts/sources/registry.json, versión 2. Configuración de acceso de Doctoralia: scripts/doctoralia.json. providers.json remite a ella y conserva OSM/Overpass y fuentes desactivadas. Una fecha de revisión no habilita todos los permisos.

| Fuente/capacidad | Estado de esta entrega | Alternativa funcional |
|---|---|---|
| Doctoralia: descubrimiento y extracción | Implementación existente, modificada y probada con HTML simulado; sin nueva consulta en vivo | Corpus local autorizado y recorrido con cuotas/robots. |
| Doctoralia: normalización/publicación | Operativa sobre 11.472 fichas reales ya presentes en la base del 17-10-2026 | Snapshot saneado, evidencia por campo y detalle bajo demanda. |
| OSM: extracto local | Operativo; conserva ODbL y atribución propia | Importación del extracto con metadatos de licencia y consulta. |
| RNPI: consulta por registro | Contrato/adaptador y proyección probados con fixtures; blocked_external | Consulta oficial asistida por nombre, revisión documental y lote estructurado. |
| RNPI: títulos públicos revisados | Importación, decisión, reversión y exportación operativas; cero registros reales verificados en esta entrega | Permiso individual y evidencia específica; no basta un enlace genérico. |
| Institución: condiciones declaradas | Importador estructurado; requiere autorización de origen | Lote con servicios/ofertas por sede, modalidad, condiciones y revisión. |
| Universidad/certificadora | Validador asistido; sin integración universal ni prueba en vivo | Registrar validación del emisor, huella documental, código, alcance y fecha. |
| Top Doctors | disabled_policy; parser existente solo probado con fixtures | Enlace externo; no se activa para una demostración. |
| Overpass remoto | Desactivado; no se cambia la política existente | Extractos OSM locales. |
| Fonasa, Isapres, agendas | Sin API asumida ni conector activo | Declaraciones de cobertura/agenda con condiciones precisas, o desconocido. |
| Google Places | Desactivado | No introduce facturación ni mezcla sus reseñas con otras fuentes. |

SourceConnector define descubrir con cursor, obtener, normalizar y salud. El adaptador del corpus Doctoralia local y el de RNPI implementan el contrato. El rastreador existente conserva su estado/cursor en estado/doctoralia.json. «Implementado» o «probado con fixtures» no significa «consultado en vivo».

## Prioridad según el hecho

RNPI para títulos/habilitaciones y especialidades que consten en el registro; emisor para sus antecedentes académicos; institución para vínculo y condiciones actuales; directorios para declaraciones y opiniones atribuibles; OSM para cartografía. Ninguna de estas autoridades se extiende automáticamente a los demás hechos.

La revisión humana de Doctoralia del 12-10-2026 proviene del repositorio. Su alcance se migra a antecedentes profesionales, agregados, retención y derivación de agregados; los textos de pacientes se excluyen. Se mantiene la nota original de revisión en la configuración. Esta implementación no obtiene autorizaciones nuevas.

## Fuentes primarias revisadas

- [Registro Nacional de Prestadores Individuales](https://www.superdesalud.gob.cl/tramites/registro-nacional-de-prestadores-individuales-de-salud/): alcance profesional del registro.
- [Buscador RNPI](https://rnpi.superdesalud.gob.cl/): flujo asistido por nombre; la interfaz no se automatizó.
- [API Prestadores](https://apis-documentacion.superdesalud.gob.cl/_sections/04-prestadores.html): consultas por registro y RUN y ejemplo de esquema. Se usó documentación indexada porque la carga directa agotó el tiempo.
- [Acceso API](https://apis-documentacion.superdesalud.gob.cl/_sections/02-intro.html) y [Circular IP 52](https://www.superdesalud.gob.cl/normativa/circular-ip-n52/): acceso formal y claves privadas.
- [Prórroga de especialidades, 08-01-2026](https://www.superdesalud.gob.cl/noticias/2026/01/certificacion-de-especialidades-de-los-prestadores-individuales-de-salud-decreto-no-18-2025-minsal-mineduc-prorroga-automaticamente-las-certificaciones-que-vencian-el-31-de-diciembre-de-2025/): reglas de prórroga y distinción entre certificación y ejercicio.
- [BCN: balance de Ley 21.719](https://www.bcn.cl/balance-legislativo/detalle/ficha_LEY_21719_2024-12-13): vigencia informada al 01-12-2026. No se presenta un proyecto de postergación como ley.
- [Reglamento de especialidades consolidado, versión 02-01-2026](https://www.bcn.cl/leychile/navegar?idNorma=1052275&idParte=&idVersion=2026-01-02): referencia normativa adicional; revalidar futuras normas de renovación.
- [Texto de Ley 21.719](https://www.bcn.cl/leychile/Navegar?idNorma=1209272): revisar nuevamente antes de ampliar tratamiento o finalidades.

Consulta documental: 15-10-2026 en Chile. No se comprobó la API RNPI contra un servicio real ni se hizo una solicitud formal por el usuario. Host, esquema operativo, cuota y permiso de publicación deben confirmarse con el acceso concedido.

## Trazabilidad conservada

Las revisiones previas, restricciones por proveedor y referencias originales se conservan en [docs/FUENTES-HISTORICO.md](docs/FUENTES-HISTORICO.md), identificadas como históricas. docs/osm-extract.json y public/data/osm-selection.json conservan el extracto y sus IDs; docs/contact-checks.json conserva el contraste de dos sitios de contacto. Esos datos no acreditan disponibilidad ni reservas.
