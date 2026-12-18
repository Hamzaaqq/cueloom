# Primeros pasos con CueLoom

[Abrir el editor](https://hamzaaqq.github.io/cueloom/) · [Descargar la versión sin conexión](https://hamzaaqq.github.io/cueloom/CueLoom.zip)

Elige **Español** en el menú de idiomas. Para trabajar sin conexión, descomprime el ZIP y abre `CueLoom.html` en el navegador.

## Preparar subtítulos bilingües

1. Reproduce el ejemplo silencioso y selecciona un subtítulo para cambiar el texto o los tiempos.
2. En **Herramientas**, pulsa **Combinar subtítulos** y selecciona el [ejemplo en árabe](../examples/atlas.ar.vtt) que viene con el código fuente. La traducción aparecerá debajo de cada línea en inglés.
3. Pulsa **Exportar**, elige SRT o WebVTT y pulsa **Descargar**. Comprueba que el archivo se haya guardado antes de cerrar la pestaña.

Las dos pistas deben tener el mismo número de subtítulos. Se admite una diferencia máxima de 250 ms tanto al inicio como al final de cada uno. Debes aportar la traducción.

## Transcribir y traducir

En la web o en Windows, abre una grabación y elige **IA → Transcribir audio**. Para traducir una pista, elige **Traducir subtítulos**. Puedes traducir en ambos sentidos entre el inglés y el español, el árabe o el francés. Pulsa **Crear borrador** y revísalo antes de aplicarlo.

La primera descarga de un modelo puede ocupar cientos de megabytes. El procesamiento se realiza en tu dispositivo. Cada grabación admite hasta 20 minutos y 250 MB. El archivo HTML independiente permite la edición manual.

## Corregir un desfase

Pulsa **Abrir** y elige un archivo SRT o VTT sencillo en UTF-8. Carga tu grabación con **Abrir multimedia**. Si los subtítulos aparecen medio segundo antes de tiempo, desplázalos `500` ms en **Herramientas**. Usa `-500` para adelantarlos medio segundo. El editor rechaza los tiempos negativos.

Para dividir un subtítulo, coloca el cursor entre dos palabras y pulsa **Dividir**. Usa **Avisos** para revisar solapamientos, líneas largas o texto demasiado rápido. Los archivos permanecen en el dispositivo. Al recargar la página se pierden los cambios sin exportar.

[Volver al proyecto](../README.md)
