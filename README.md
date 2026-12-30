[Read this page in English](README.en.md)

# Sanalupa · Salud Cerca Santiago

Un buscador de profesionales y centros de salud de Santiago que muestra de dónde sale cada dato.

**[Abrir Salud Cerca Santiago](https://svn11x.github.io/sanalupa/)**

![La página Salud Cerca Santiago con su buscador y la cantidad de profesionales y centros.](docs/images/capture-search.es.svg)

## La idea en un minuto

Buscas un psicólogo cerca de tu casa. Los datos están repartidos en varios sitios y no sabes cuáles se revisaron ni cuándo.

Con Salud Cerca lo ves junto:

1. **🔎 Busca.** Escribe una profesión y una comuna, por ejemplo `psicología en Santiago`.
2. **📄 Revisa.** La ficha muestra la fuente de cada dato y la fecha en que se consultó.
3. **⚖️ Compara.** Filtra por modalidad, presupuesto o previsión y guarda favoritos.
4. **📞 Contacta.** Sigue el enlace a la fuente o al sitio de reserva, cuando existe.

La página no recomienda al mejor médico y no interpreta síntomas. Confirma siempre los datos antes de ir.

## Palabras que vas a encontrar

| Palabra | Qué significa |
| --- | --- |
| Fuente | El sitio de donde se tomó un dato. |
| Doctoralia | Un directorio de profesionales donde los pacientes dejan opiniones. |
| OpenStreetMap | Un mapa que construyen sus propios usuarios. |
| Título contrastado | Un título comprobado con quien tiene autoridad para confirmarlo. |
| RNPI | El registro oficial de Chile de las personas que dan atención de salud. |

## Inicio rápido

Para usarlo basta con [abrir la página](https://svn11x.github.io/sanalupa/). Para probar cambios en tu equipo necesitas [Git](https://git-scm.com/downloads) y [Node.js](https://nodejs.org/) 22.12 o superior, el programa que ejecuta el proyecto. Escribe esto en una terminal, la ventana donde se dan órdenes con texto:

```bash
git clone https://github.com/SVN11X/sanalupa
cd sanalupa
npm ci
npm run dev
```

La última línea muestra una dirección local, normalmente `http://localhost:5173/`. Ábrela en el navegador.

## Un paso más: qué pasa por dentro

![Los datos salen de OpenStreetMap y Doctoralia, se guardan en archivos de la página y tu navegador busca en ellos.](docs/images/how-it-works.es.svg)

Unos programas toman datos de OpenStreetMap y Doctoralia y los guardan como archivos de la página. Tu navegador busca en esos archivos, así que no hay un servidor propio detrás. Tus favoritos quedan en tu navegador y la distancia se calcula en él.

La nota que ordena resultados solo se asigna cuando el título está contrastado. Mientras no lo esté, el profesional aparece igual, con su estado a la vista.

## Para profundizar

| Si quieres | Lee |
| --- | --- |
| Ver los comandos, las pruebas y la publicación | [Referencia](docs/reference.md) |
| Saber cómo se calcula la nota | [Metodología](METODOLOGIA.md) |
| Conocer lo que todavía no hace | [Limitaciones](LIMITACIONES.md) |
| Ver las fuentes y sus permisos | [Fuentes](FUENTES.md) |
| Saber cómo se comprueba un título | [Verificación](docs/VERIFICACION.md) |

## Contribuir

No hay una guía de contribución. Antes de proponer un cambio, ejecuta las pruebas de la [referencia](docs/reference.md).

## Licencia

El código usa la licencia [MIT](LICENSE), que permite usarlo y modificarlo. Los datos tienen sus propias condiciones, descritas en la [licencia de los datos](DATA-LICENSE.md).
