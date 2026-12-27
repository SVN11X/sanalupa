# Corrección de los comandos en Windows

La copia restaurada del usuario quedó en main, commit 2b1bee3, con el árbol Git ea4b7240046706aee4b75bae1a57815ad0cd86fc. Ese árbol coincide con el commit local 9f4db8466aaf114e68431266653467972593829c utilizado como base de este parche incremental.

## Problema y resultado

El comando build:snapshot comparaba new URL(import.meta.url).pathname con una ruta nativa. En Windows, una ruta como C:\\Users\\valde\\Proyectos\\sanalupa\\scripts\\build-public-snapshot.ts no coincide con /C:/Users/valde/Proyectos/sanalupa/scripts/build-public-snapshot.ts. Los espacios y caracteres codificados también impedían la comparación en otros sistemas. El proceso salía sin ejecutar su función principal y devolvía éxito.

Ahora la detección utiliza pathToFileURL. También se corrige la validación de rutas privadas con relative, sep e isAbsolute, para aceptar subcarpetas en Windows y rechazar escapes, carpetas hermanas y otras unidades. La documentación oficial de Node explica estas conversiones y separadores: [URL](https://nodejs.org/download/release/v24.21.0/docs/api/url.html) y [Path](https://nodejs.org/download/release/latest-v25.x/docs/api/path.html).

El prebuild genera el snapshot y ejecuta validate --require-snapshot antes de compilar. Un manifiesto existente que apunte a archivos ausentes produce un error; no se trata como transición v1. La validación sin la opción mantiene la transición cuando el manifiesto realmente no existe.

## Aplicar sobre la versión v2 ya instalada

Trabajar desde la copia local restaurada, fuera de la unidad virtual que presentó errores de lectura. Descargar sanalupa-windows-fix.patch y, con el árbol de trabajo limpio:

~~~powershell
$fix = "$env:USERPROFILE\Downloads\sanalupa-windows-fix.patch"
git apply --check --index $fix
if ($LASTEXITCODE -eq 0) { git am $fix }
~~~

Después de aplicar correctamente:

~~~powershell
npm.cmd run build
npm.cmd run validate -- --require-snapshot
~~~

Debe aparecer un resumen del generador con snapshotVersion y profiles, y una validación con snapshotValid:true. Con este corpus se esperan 11.472 profesionales, 5.146 sedes y 10.332 agregados. El identificador del snapshot puede variar con la fecha de generación.

El ZIP completo ya incluye esta corrección. El parche incremental corresponde únicamente a la instalación anterior de v2; no se reaplica sobre el ZIP corregido.

## Alcance de la comprobación

Las pruebas de regresión usan rutas POSIX y Windows, unidades, UNC y caracteres codificados, y ejecutan un generador real desde una carpeta temporal cuyo nombre contiene espacios, #, %, y ñ. Comprueban el manifiesto escrito y la validación estricta, incluida la ausencia de archivos referenciados. El importador se ejecuta como proceso y prueba el historial privado.

El entorno local de ejecución es Linux. La conversión de rutas Windows se comprueba mediante la opción windows de Node; no se presenta como ejecución nativa de Windows. El nuevo workflow windows.yml prepara pruebas nativas de los comandos en Windows con Node 22 y 24 cuando el responsable incorpore los cambios al remoto. No se ejecutó ese workflow ni se hizo push o despliegue durante esta corrección.
