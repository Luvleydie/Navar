# Guía operativa de códigos de barras en Navar

## Objetivo
La plataforma Navar integra generación y gestión de códigos de barras para agilizar el control de inventario. Esta guía resume el flujo recomendado, las configuraciones técnicas y las mejores prácticas para operar el módulo.

## Tipos de etiquetas soportadas
- **Formato:** Code 128 (estándar industrial compatible con lectores omnidireccionales).
- **Contenido codificado:** Cadena JSON con el nombre del producto, SKU, ubicación logística, existencias, mínimos, precio unitario, valor de inventario y atributos adicionales. Esto permite compartir toda la ficha técnica sin depender únicamente del SKU.
- **Texto legible en la etiqueta:** Encabezado con el nombre completo, líneas de estado (SKU, ubicación, existencias, mínimos, precios) y metadatos de marca/categoría para que el operario confirme visualmente la información.
- **Dimensiones de referencia:** 50–60 mm de ancho x 32 mm de alto en configuración predeterminada. Pueden reescalar al imprimir.

## Flujo operativo desde la interfaz
1. **Tabla de productos:** Filtra por SKU, ubicación, rangos de stock o precio. Los campos de la tabla ahora pueden editarse en línea escribiendo un valor nuevo o eligiendo una ubicación existente desde la lista desplegable. Usa el botón **Vista rápida** para abrir una previsualización animada con la etiqueta enriquecida (incluye copia del JSON, descarga en PNG y exportación a PDF individual). Cuando marques varias filas se activará el panel flotante *Lote de etiquetas*: muestra unidades acumuladas, valor de inventario, ubicaciones implicadas y ofrece atajos directos para imprimir el lote, exportar un PDF resumen o copiar todo el JSON listo para compartir con otros sistemas. Las acciones masivas tradicionales del menú superior siguen disponibles para preparar lotes completos.
2. **Panel de insights:** En la sección *Top ubicaciones por valor* pulsa “Imprimir códigos” para emitir etiquetas solo de esa ubicación. El sistema prepara las piezas y abre una ventana de previsualización lista para imprimir.
3. **Plan de reposición:** Ajusta el margen de seguridad y utiliza el botón “Imprimir códigos” para generar etiquetas únicamente de los SKU priorizados, ideal para surtido urgente o reposiciones nocturnas.
4. **Diseño y descarga:** Las ventanas emergentes utilizan la librería [JsBarcode](https://github.com/lindell/JsBarcode) y renderizan el JSON completo de cada producto en el código de barras. Ahora puedes copiar la información codificada, descargar una imagen PNG o exportar un PDF individual directo desde la vista rápida, además de los paquetes PDF tradicionales.
5. **Etiquetas masivas (página “Etiquetas”):** Selecciona productos específicos o intervalos de páginas y exporta plantillas PDF optimizadas para A4 vertical u horizontal.

## Edición rápida en el catálogo
- **Ubicaciones asistidas:** Al editar una ubicación se despliega un campo combinado con autocompletado y un selector con todas las ubicaciones conocidas. Esto acelera la captura y evita errores de tipeo, aunque siempre puedes escribir manualmente un valor nuevo.
- **Sincronización inmediata:** Cada cambio guarda un respaldo para deshacer, actualiza las métricas del almacén y refresca el plan de reposición sin salir de la vista.
- **Accesibilidad:** El flujo admite navegación con teclado; usa `Tab` para saltar entre el campo de texto, el desplegable y los botones de guardar o cancelar.


## Panel de almacén interactivo
- **Orden dinámico:** Cambia entre *Mayor valor*, *Más unidades* o *Mayor riesgo* con el selector segmentado para priorizar ubicaciones según la tarea del día. Las transiciones suavizadas resaltan la fila activa sin distraer a quien opera.
- **Detalle enriquecido por ubicación:** Haz clic en la ubicación para desplegar una tarjeta con métricas clave (valor, unidades, sugerencia de reposición) y un “termómetro” que resume los SKU sin stock, bajo mínimo o sanos. El margen de seguridad aplicado se muestra como referencia.
- **Acciones rápidas de código de barras:** Desde el detalle puedes reimprimir la ubicación completa o copiar al portapapeles la lista de SKU listos para alimentar un lote masivo en otra herramienta. El panel aprovecha animaciones discretas y respeta `prefers-reduced-motion` para accesibilidad.
- **Mapa de zonas animado:** El listado de zonas responde a los filtros activos y resalta con sombras ligeras cuando una zona concentra el valor o el riesgo, ayudando a dirigir recorridos físicos en el almacén.

## Recomendaciones de impresión
- **Impresoras:** Láser o térmica (transfer) con resolución ≥203 dpi para asegurar contraste. Ajusta el escalado al 100 % y desactiva “ajustar al papel”.
- **Material:** Papel adhesivo mate de 2"×1" o rollos de 50×25 mm. Para estanterías metálicas usa etiquetas magnéticas reutilizables.
- **Verificación:** Escanea al azar 3 etiquetas por lote. Si el lector falla, revisa contraste, limpieza del cabezal o distorsión por escalado automático.
- **Respaldo:** Descarga el PDF generado y almacénalo en tu repositorio documental. Facilita reimpresiones ante mermas o daños.

## Integración con inventario físico
- **Ubicación impresa:** La etiqueta muestra la ubicación logística (ej. “E19-A”) para pegar en la estantería y facilitar conteos cíclicos.
- **Conteos cíclicos:** Usa el lector portátil para registrar entradas/salidas directamente en el módulo de productos. Los botones de edición en línea permiten actualizar cantidades sin abandonar la tabla.
- **Auditorías:** El reporte PDF de catálogo incluye SKU, cantidades, costos y ubicación. Úsalo como respaldo impreso durante inventarios físicos.

## Solución de problemas comunes
| Escenario | Causa probable | Acción correctiva |
| --- | --- | --- |
| El lector no reconoce el código | Contraste bajo o etiqueta arrugada | Reimprime con mejor calidad y reemplaza la etiqueta |
| Aparece “No hay productos” al generar por ubicación | Filtro demasiado restrictivo o productos sin ubicación | Revisa filtros activos y actualiza la ubicación desde la tabla |
| Valores en cero en el panel | Inventario sin datos o filtro sin coincidencias | Verifica sincronización con la carga maestro (importación de inventario) |

## Próximos pasos sugeridos
- Habilitar prefijos configurables (ej. añadir código de cliente o proyecto al SKU codificado).
- Agregar lotes y fechas de caducidad como datos secundarios en las etiquetas.
- Integrar escaneo móvil (PWA) para registrar movimientos en línea.

> **Nota:** Mantén alineado el naming entre SKU físico y digital; inconsistencias generan errores de lectura durante picking o auditorías.
