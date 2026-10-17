# Evaluación contextual v2

Modelo ejecutable: src/scoring/, versión sanalupa-context-2.0.0. Las mismas funciones puras se usan en mantenimiento, navegador, worker y pruebas. La fecha de evaluación pertenece al snapshot; una compilación no renueva la fecha de su evidencia.

## Identidad, título y alcance

Una persona canónica conserva IDs de fuente, alias revisados, registros con autoridad y hechos por elemento. Las uniones automáticas requieren un registro confirmado de la misma autoridad, identidad compatible y ausencia de contradicciones en todo el grupo. Nombre y clínica compartidos generan candidatos de revisión. Una cadena de coincidencias no puede unir dos números oficiales incompatibles de una autoridad.

La fusión resuelve credenciales y especialidades según evidencia y alcance; no conserva arbitrariamente las de la primera ficha. Revertir una decisión y reconstruir desde los orígenes separa sus efectos. Las reseñas de centros nunca se heredan a sus profesionales.

Se distinguen título, grado académico, especialidad, subespecialidad, diplomado, curso y formación sin clasificar. Dr./Dra. no es un doctorado. Una declaración se conserva como tal. No se calculan años de ejercicio restando el año de titulación.

## Contexto y dimensiones

Sin profesión, especialidad o servicio no hay nota universal. Los criterios no solicitados se desactivan antes de evaluar a cualquier candidato; los pesos restantes se normalizan para todos por igual.

| Dimensión | Peso inicial | Conversión a [0,1] |
|---|---:|---|
| Coincidencia | 45 % | Media de profesión/especialidad/servicio/población activos: coincidencia documentada 1, contradicción explícita 0, ausencia null. |
| Opiniones | 20 % | Media regularizada de una fuente y escala, normalizada desde su mínimo al máximo. |
| Cercanía o modalidad | 15 % | Modalidad y comuna documentadas: 1 o 0; distancia: max(0, 1-km/30), radio configurable. |
| Precio y cobertura | 10 % | Precio exacto <= presupuesto: 1; si lo excede: max(0, 1-(precio-presupuesto)/max(presupuesto,1)). Convenio: 1 si está documentado; en otro caso null. |
| Otras preferencias | 10 % | Idioma/accesibilidad: coincidencia 1, dato contrario 0, ausencia null. Fecha disponible <= fecha pedida: 1; posterior: 0. |

Son decisiones de diseño, sin validación clínica. No se otorgan puntos por universidad prestigiosa, edad, sexo, nacionalidad, fotos, publicidad, seguidores, badges, número de perfiles, cursos o publicaciones.

Cada subcriterio activo tiene igual peso dentro de su dimensión. Si falta uno, la dimensión queda desconocida: publicar más campos no multiplica una ventaja. Los datos positivos de servicios, precios o convenios no se heredan desde toda la clínica.

Los precios solo puntúan con servicio, modalidad y oferta inequívoca; con varias sedes se necesita precisar la oferta. «Desde» es un límite inferior. Los precios globales de Doctoralia se conservan como declaraciones con sede y modalidad desconocidas; no se asignan a cada dirección. Un enlace de reserva no acredita un horario disponible.

## Opiniones

Para una fuente, escala y cohorte de profesión/especialidad explícita:

B = (vR + mC) / (v + m)

R es la media publicada; v es el total de opiniones informado por la fuente, no la muestra de textos; C es la media de pares ponderada por sus totales, excluyendo al evaluado. m=20, mínimo del perfil=5, mínimo de pares distintos=3. Una cohorte insuficiente devuelve null. Se consideran especialidades secundarias; la cohorte se construye sobre el catálogo completo, nunca sobre el filtro visible de comuna o favoritos.

Los snapshots repetidos se deduplican por persona y fuente, conservando el agregado más reciente. No se mezclan fuentes o escalas. La dimensión normaliza (B-min)/(max-min). Los promedios redondeados no justifican varianzas, tendencias, intervalos o acusaciones de fraude. No se analiza sentimiento como calidad clínica. El helper bayesianScore v1 permanece exportado por compatibilidad; el evaluador y el orden de opiniones usan scoreReviews v2.

## Ausentes, comparabilidad y confianza

Para pesos activos normalizados:

- coverage = suma de pesos con valores utilizables.
- provisionalScore = 100 × suma(w×valor conocidos) / coverage.
- Sin cobertura, ambos cálculos quedan null.

El provisional no ordena personas. score exige identidad y título contrastados, coincidencia obligatoria confirmada, sin conflictos materiales y cobertura >=0,80. comparabilityKey incluye contexto, máscara conocida, fuente/escala/cohorte, configuración, modelo y snapshot. Solo se ordena dentro de una clave común. Los grupos no forman una clasificación total; ocultar un dato desfavorable retira al perfil de su grupo anterior. Diferencias <=1 punto comparten rango, sin desempate por popularidad.

La confianza usa identidad, autoridad pertinente, contradicciones, actualidad y cobertura/representatividad disponible; no depende del valor de la nota. No es una probabilidad calibrada. La evidencia desconocida nunca significa mala calidad ni ejercicio ilegal. Una restricción exige evidencia oficial vigente, identidad resuelta, profesión y alcance pertinentes; no se infiere de ausencia, red caída o una fecha de vencimiento aislada.

## Ejemplo ficticio y sensibilidad

Persona con identidad/título contrastados, coincidencia 1, R=4,8/5, v=100 y tres pares con C=4,6:

- B=(480+92)/120=4,7667; dimensión opiniones=(4,7667-1)/4=0,94167.
- Solo coincidencia/opiniones activas: pesos 45/65 y 20/65; score=98,21, cobertura 1.
- Añadiendo distancia 15 km con radio 30: pesos 45/80, 20/80 y 15/80; score=89,17.
- Si faltan opiniones en ese último contexto, cobertura=0,75: score=null; provisional=87,50 sobre coincidencia y cercanía. No obtiene posición.

Con peso bruto de opiniones 10/20/30 frente a coincidencia 45, la nota del primer ejemplo es 98,94/98,21/97,67. No implica que la atención cambie: cambia la preferencia del modelo.\n\nCon m=10/20/40, B=4,7818/4,7667/4,7429. El informe score:report ejecuta esa variación sobre el catálogo. Las pruebas verifican pesos iguales, invariantes y claves separadas. Cambiar pesos es una nueva configuración y debe contrastarse por grupo, nunca venderse como mejora clínica.

## Estados y actualidad

missing: no consta; declared: aportado por una fuente; verified: contrastado con autoridad para ese elemento; conflicted: evidencias incompatibles; stale: requiere refresco; unavailable: fuente o dato no disponible. null se conserva.

Políticas iniciales: tarifas/convenios 30 días, sedes 60, servicios 90, idiomas/accesibilidad 180, identidad/especialidad 365, restricciones 7. Los títulos y fechas históricas no caducan por falta de refresco, sujetos a derechos de retención de la fuente. Consultar sin éxito no renueva evidencia.

La tabla normativa cl-ds18-2025/review-2026-10-15 trata la prórroga de certificaciones que vencían el 31-12-2025. Requiere revisión periódica de la normativa; una regla sin revisión suficiente queda pendiente y nunca se convierte por sí sola en una prohibición de ejercer.
