# Documento de Requerimientos de Software (DRS)

Proyecto: Almacén Navar – Plataforma de Gestión de Inventarios y Operaciones
Versión del documento: 1.0
Fecha: 2025-09-25
Estado: Requerimientos implementados (baseline)
Autor: Generado en colaboración asistida

---
## 1. Propósito
Este documento consolida los requerimientos **ya cubiertos** por la solución actual del sistema “Almacén Navar”. Sirve como:
- Base de alineación entre stakeholders (operaciones, dirección, soporte técnico).
- Referencia para mantenimiento evolutivo y nuevas iteraciones.
- Punto de partida para auditorías, soporte y capacitación.

La intención es mantener un tono profesional, claro y humano que refleje el valor práctico del sistema construido.

## 2. Alcance
El sistema gestiona el ciclo operativo de productos en un almacén: altas de inventario, movimientos de entrada/salida/ajuste, visualización analítica (dashboard), búsqueda global, etiquetado con códigos de barras y exportación de datos y etiquetas. Está orientado a uso interno (backoffice / logística) y facilita la trazabilidad y toma de decisiones rápidas.

## 3. Visión General
El producto ofrece una interfaz web (SPA en React + Vite) y un backend API (Node.js + Express + MongoDB). Los usuarios autorizados pueden:
- Administrar productos y su stock.
- Registrar movimientos (entradas, salidas, ajustes).
- Consultar métricas clave (KPIs, tendencias, segmentaciones).
- Generar y exportar etiquetas con códigos de barras (selección, página, rango, todo, con exclusiones).
- Usar un buscador global unificado.
- Recuperar contraseñas mediante flujo seguro.

## 4. Definiciones y Glosario
| Término | Definición |
|--------|------------|
| Producto | Ítem inventariable con atributos: artículo, cantidad, precio unitario, costo stock, ubicación. |
| Movimiento | Registro de cambio de inventario (inbound, outbound, ajuste). |
| KPI | Indicador clave (ej. total productos, valor total, movimientos recientes). |
| Etiqueta | Representación imprimible con datos y código de barras del producto. |
| Exportación | Generación de PDF (etiquetas, productos) o representaciones imprimibles. |
| Undo | Capacidad local (cliente) de revertir acciones recientes (pila de deshacer). |
| Token de reseteo | Código seguro (hash + expiración) para restablecer contraseña. |

## 5. Stakeholders
| Rol | Interés Principal |
|-----|------------------|
| Operador de almacén | Agilidad en registrar y consultar existencia. |
| Supervisor / Jefe de logística | Visión consolidada y métricas para decisiones. |
| Administrador del sistema | Gestión de usuarios y mantenimiento. |
| Dirección | KPIs de valor, rotación y riesgos (stock bajo). |
| Equipo de soporte | Facilidad para diagnosticar incidencias. |

## 6. Personas (User Personas)
1. Carla – Coordinadora de Inventarios: Necesita validar rápidamente stock y generar etiquetas antes de preparar pedidos.
2. Luis – Operador de Piso: Registra entradas y salidas desde una estación compartida; requiere interfaz clara y mínima fricción.
3. Sofía – Analista: Observa tendencias (crecimiento, participación de productos) y exporta informes.
4. Martín – Administrador: Resetea cuentas, supervisa integridad de datos.

## 7. Suposiciones y Dependencias
- MongoDB accesible y colección de productos/movimientos operativa.
- Sesiones autenticadas mediante JWT en encabezados HTTP.
- Navegadores modernos (Chromium/Firefox ≥ últimas 2 versiones) – soporte móvil no prioritario.
- Impresoras soportan PDFs generados vía jsPDF.
- Flujo de correo externo para envío de enlaces de recuperación (potencial futuro; actualmente la interfaz soporta token de reset vía API simulada/manual).

## 8. Restricciones
| Tipo | Descripción |
|------|-------------|
| Técnicas | Uso de stack Node.js/React; almacenamiento documental (MongoDB). |
| Seguridad | Hash de tokens y contraseñas (bcrypt). |
| Rendimiento | Operaciones de agregación optimizadas mediante pipelines. |
| UX | Paginación exhaustiva (todas las páginas visibles) solicitada explícitamente. |
| Estilo | Migración de Sass a sintaxis moderna (`@use`) completada para evitar deprecaciones. |

## 9. Modelo de Datos (Resumen)
Producto (product): { articulo, cantidad, precio_u, costo_stock, ubicacion, createdAt, updatedAt }
Movimiento (movement): { tipo: inbound|outbound|adjust, productoId, cantidad, fecha, notas }
Usuario (user): { nombre, email, passwordHash, avatar, resetTokenHash?, resetTokenExpires? }

Relaciones: movement → product (referencia). No se expone borrado físico masivo (integridad histórica).

## 10. Interfaz del Sistema
### 10.1 Frontend (SPA)
- Framework: React + Vite.
- Navegación interna protegida tras login (Dashboard, Products, Orders/Movements, Labels, Profile, Charts).
- Estilos con SCSS modular; íconos SVG animados centralizados.

### 10.2 Backend (API REST)
Rutas principales (prefijos indicativos):
- /api/auth (login, register, forgot, reset)
- /api/products (CRUD, analytics)
- /api/inventory (kpi, stock, trends)
- /api/inbound /api/outbound (movimientos específicos)
- /api/profile (perfil usuario, avatar)
- /api/search (búsqueda global)

### 10.3 Integraciones Externas
Actualmente ninguna integración con ERP externo o correos transaccionales automatizados (futuro posible).

## 11. Requerimientos Funcionales (Implementados)
(Se listan con identificadores FR-###; todos con estado: Implementado)

### 11.1 Autenticación y Usuarios
- FR-001 Registro de usuario mediante email y contraseña.
- FR-002 Inicio de sesión con validación de credenciales y emisión de JWT.
- FR-003 Protección de rutas privadas mediante middleware de autenticación.
- FR-004 Flujo “Olvidé mi contraseña” con generación y almacenamiento hash de token + expiración.
- FR-005 Restablecimiento de contraseña usando token válido y no expirado.
- FR-006 Actualización de perfil (incluye avatar con manejo de archivos). 

### 11.2 Gestión de Productos
- FR-020 Crear producto con campos definidos (esquema JSON normalizado).
- FR-021 Listar productos con paginación enumerada total.
- FR-022 Editar campos individuales en línea (inline) con validación básica.
- FR-023 Eliminar producto (lógica directa; sin cascada en movimientos históricos).
- FR-024 Cálculo de costo total de stock (precio_u * cantidad) agregado en vistas/resúmenes.
- FR-025 Filtro y búsqueda local (parte del módulo productos / integración con global search).
- FR-026 Exportar productos a PDF/impresión (versión hoja de inventario o etiquetas).

### 11.3 Movimientos / Inventario
- FR-040 Registrar entradas (inbound) afectando cantidades de producto.
- FR-041 Registrar salidas (outbound) afectando cantidades de producto.
- FR-042 Registrar ajustes (adjust) para correcciones manuales.
- FR-043 Listado y resumen de movimientos recientes (Orders/Movements page).
- FR-044 Indicadores visuales de tipo de movimiento (status pills).

### 11.4 Dashboard y Analítica
- FR-060 Mostrar KPIs (total productos, valor de inventario, movimientos recientes, etc.).
- FR-061 Gráficas de distribución (buckets por rangos de stock / precio / participación valor).
- FR-062 Tendencias de movimientos (time series básica / métricas agregadas).
- FR-063 Detección de productos en bajo stock (banderas / categorías). 

### 11.5 Búsqueda Global
- FR-080 Endpoint unificado que busca productos y movimientos.
- FR-081 Interfaz de buscador global con debounce y popover.
- FR-082 Navegación desde resultados hacia módulos relevantes.

### 11.6 Etiquetas y Códigos de Barras
- FR-100 Render de etiquetas individuales con código de barras (JsBarcode).
- FR-101 Exportar etiquetas de la página actual a PDF.
- FR-102 Exportar selección manual de productos a PDF.
- FR-103 Exportar “todas las etiquetas” (iteración sobre dataset completo).
- FR-104 Exportar rango (start–end) con exclusiones específicas.
- FR-105 Ajuste de densidad y orientación (3 columnas vertical / 4 columnas landscape) según volumen.
- FR-106 Fallback generación de código para productos fuera del viewport.

### 11.7 Paginación y UX de Listados
- FR-120 Paginación que muestra todas las páginas (sin elipsis) con scroll horizontal si excede ancho.
- FR-121 Estado visual de página activa y deshabilitación de navegación en extremos.

### 11.8 Exportaciones y Reportes
- FR-140 Generación de PDF de etiquetas (jsPDF + layout adaptativo).
- FR-141 Impresión directa vía ventana del navegador (print preview) para códigos de barras.
- FR-142 Botones y flujos diferenciados: selección, página, rango, todo.

### 11.9 Undo (Cliente)
- FR-160 Contexto de undo para revertir ciertas acciones inmediatas (arquitectura preparada / utilities). (*Cobertura: mecanismo base incluido; alcance actual centrado en operaciones de UI — se puede ampliar*).

### 11.10 Perfil y Tema
- FR-180 Visualización y edición básica de perfil (avatar + datos).
- FR-181 Toggle de tema (íconos animados Sol/Luna). (*Persistencia posible a futuro*).

### 11.11 Accesibilidad y Consistencia Visual
- FR-200 Reemplazo de emojis por íconos SVG animados centralizados.
- FR-201 Indicadores de estado mediante color y forma (pills, badges, toolbars).

## 12. Requerimientos No Funcionales (Implementados / Parcialmente)
| ID | Categoría | Descripción | Estado |
|----|-----------|-------------|--------|
| NFR-001 | Seguridad | Contraseñas con hash (bcrypt). | Implementado |
| NFR-002 | Seguridad | Tokens de reset almacenados como hash + expiración. | Implementado |
| NFR-003 | Seguridad | Protección de rutas vía middleware JWT. | Implementado |
| NFR-004 | Fiabilidad | Operaciones críticas idempotentes o validadas en backend (movimientos). | Parcial (validación ampliable) |
| NFR-005 | Rendimiento | Uso de agregaciones Mongo para KPIs en lugar de cálculos cliente. | Implementado |
| NFR-006 | Rendimiento | Paginación en listados para evitar carga masiva. | Implementado |
| NFR-007 | Mantenibilidad | Código modular (módulos auth/products/inventory/search). | Implementado |
| NFR-008 | Mantenibilidad | Estilos migrados a Sass moderno (`@use`). | Implementado |
| NFR-009 | Usabilidad | Interfaz coherente (íconos estandarizados, feedback visual). | Implementado |
| NFR-010 | Exportabilidad | PDFs generados cliente sin servicios externos. | Implementado |
| NFR-011 | Escalabilidad | Separación frontend/backend permite despliegues independientes. | Implementado |
| NFR-012 | Observabilidad | (Pendiente log estructurado / métricas servidor). | Futuro |
| NFR-013 | Accesibilidad | Estructura semántica general; íconos podrían marcarse aria-hidden. | Parcial |
| NFR-014 | Portabilidad | Stack estándar (Node.js, React, MongoDB). | Implementado |
| NFR-015 | Experiencia | Acciones de exportación claras con estados (loading / disabled). | Implementado |

## 13. Matriz de Trazabilidad (Ejemplos)
| Requerimiento | Módulos / Archivos Relacionados |
|---------------|---------------------------------|
| FR-002 | `server/src/modules/auth/auth.routes.js`, `client/src/auth/` |
| FR-021 | `server/src/modules/products/products.routes.js`, `client/src/pages/Products.jsx` |
| FR-061 | `server/src/modules/inventory/inventory.routes.js`, `client/src/pages/Dashboard.jsx`, `client/src/pages/Charts.jsx` |
| FR-080 | `server/src/modules/search/search.routes.js`, `client/src/components/Layout.jsx` (popover) |
| FR-100 | `client/src/pages/Labels.jsx`, `client/src/components/icons/index.jsx` |
| FR-103 | `client/src/pages/Labels.jsx` (exportAllPDF) |
| FR-120 | `client/src/components/Pagination.jsx`, `client/src/styles/main.scss` |
| FR-140 | `client/src/pages/Labels.jsx` (jsPDF logic) |
| NFR-008 | `client/src/styles/main.scss` (uso de `@use`) |

## 14. Flujo Crítico: Recuperación de Contraseña (Resumen)
1. Usuario solicita “Olvidé mi contraseña”.  
2. Sistema genera token aleatorio, almacena hash + expiración.  
3. Usuario accede a la pantalla Reset con token.  
4. Si válido → se actualiza password (rehash) y se invalida token.  

## 15. Consideraciones de Seguridad
- No se guardan contraseñas en texto plano.
- Tokens de recuperación no reutilizables tras primer uso o expiración.
- Validación de sesión estricta en rutas protegidas.
- Validar en el futuro: rate limiting y protección CSRF (no crítico en SPA pura con JWT en headers, pero recomendable). 

## 16. Riesgos Identificados
| Riesgo | Impacto | Mitigación Actual | Próximo Paso |
|--------|---------|-------------------|--------------|
| Exportaciones muy grandes (PDF) lentas | Medio | Bloqueo UI con estado “exportando” | Progreso incremental / chunk streaming |
| Ausencia de logging estructurado | Medio | Consola ad-hoc | Introducir Winston / Pino |
| Validaciones de entrada mínimas | Medio | Validación básica en frontend | Añadir Joi/Zod backend |
| Accesibilidad parcial (ARIA) | Bajo | Semántica básica | Etiquetado íconos y roles |

## 17. Backlog de Mejora (Fuera de Alcance Actual)
- Integración emailing real para envío de enlace de recuperación.
- Multi-idioma (i18n).
- Roles granulares (admin vs operador).
- Exportación adicional a CSV/Excel (estructura avanzada + filtros persistidos).
- API para integración con ERP externo.
- Métricas de auditoría (quién cambió qué y cuándo). 
- Modo offline / caché PWA.

## 18. Aceptación de la Línea Base
La funcionalidad descrita refleja el estado operativo actual. Cualquier ampliación deberá:
1. Crear nuevo ID de requerimiento (secuencia incremental). 
2. Actualizar matriz de trazabilidad. 
3. Revisar impacto en seguridad, rendimiento y mantenibilidad. 

## 19. Estilo y Principios de Diseño (Resumen)
- Claridad antes que ornamentación (layouts y paneles modulares). 
- Consistencia visual con un sistema de íconos SVG reutilizable. 
- Feedback inmediato (spinners, estados deshabilitados, badges). 
- Exportación como primer ciudadano (workflows fluidos de impresión/etiquetas). 

## 20. Conclusión
El sistema implementa un núcleo sólido de gestión de inventario con soporte analítico y herramientas de etiquetado avanzadas. Esta base es robusta para crecer hacia integraciones y analítica más profunda sin reestructuración radical.

"El valor real no es solo saber cuántas unidades hay, sino decidir más rápido qué hacer con ellas" – Este documento captura la base que hace posible esa velocidad de decisión.

---
### Anexo A: Lista Resumida de Requerimientos (IDs)
FR-001..006, 020..026, 040..044, 060..063, 080..082, 100..106, 120..121, 140..142, 160, 180..181, 200..201  
NFR-001..015

### Anexo B: Tecnologías Clave
Frontend: React, Vite, SCSS, jsPDF, JsBarcode  
Backend: Node.js, Express, Mongoose  
Infra (asumida): Servidor Node + MongoDB  

---
Fin del Documento.
