# Navar Transportation - Sistema de Almacén e Inventarios

## Stack
- Frontend: React + Vite (JSX) con estilos SCSS modularizados.
- Backend: Node.js + Express.
- Base de datos: MongoDB con Mongoose.

## Dependencias principales
### Backend (`server/`)
- express 5
- mongoose 8
- morgan 1.10
- multer para cargas de archivos
- bcryptjs, jsonwebtoken y google-auth-library para autenticación

### Frontend (`client/`)
- react 19 y react-dom 19
- react-router-dom 6
- jsbarcode 3.12 para renderizar códigos de barras
- jspdf 2.5 + jspdf-autotable 3.8 para reportes PDF
- sass 1.92 y xlsx 0.18 para estilos y exportaciones tabulares

### Herramientas compartidas
- Node.js ≥ 20.19.0 (o 22.12.0+) y npm ≥ 10 (ver campo `engines` en los `package.json`).
- MongoDB Community ≥ 6.0 funcionando localmente o en la URL configurada en `MONGO_URI`.
- Git para clonar el repositorio.

## Requisitos previos
1. Instala Node.js en alguna de las versiones soportadas (20.19.x recomendado) junto con npm 10.
2. Habilita una instancia de MongoDB (local o remota) accesible desde el backend.
3. Asegura que `git` esté disponible para clonar el proyecto.

## Instalación desde cero
1. Clona el repositorio:
   ```bash
   git clone https://github.com/<tu-organizacion>/Navar.git
   cd Navar
   ```
2. Instala dependencias del backend: `npm install --prefix server`.
3. Configura el entorno del servidor (ver sección **Configuración de entorno**).
4. Instala dependencias del frontend: `npm install --prefix client`.
5. Configura el entorno del cliente (ver sección **Configuración de entorno**).
6. (Opcional) importa el inventario de ejemplo: `npm run import:inventory --prefix server`.
7. Asegúrate de que MongoDB esté en ejecución (`mongod` o servicio equivalente).
8. Inicia la API en una terminal: `npm run dev --prefix server` (http://localhost:4000).
9. En otra terminal, levanta el frontend: `npm run dev --prefix client` (http://localhost:5173).
10. Abre el navegador en `http://localhost:5173` y autentícate según la configuración elegida.

## Scripts esenciales
- `npm run dev --prefix server` — inicia el servidor Express con recarga en caliente.
- `npm run dev --prefix client` — ejecuta Vite en modo desarrollo.
- `npm run build --prefix client` — genera el build de producción del frontend.
- `npm run start --prefix server` — arranca el backend en modo producción (requiere variables de entorno configuradas).
- `npm run seed --prefix server` — precarga datos de ejemplo definidos en `src/seed.js`.
- `npm run import:inventory --prefix server` — ingesta el archivo `inventario_almacen.json` como catálogo inicial.
- `npm run lint --prefix client` — valida el código del frontend con ESLint.

## Configuración de entorno
1. Copia `server/.env.example` a `server/.env` y ajusta `MONGO_URI` si es necesario.
2. Opcional: copia `client/.env.example` a `client/.env` para definir `VITE_API_URL`.
3. Opcional (Google): define `GOOGLE_CLIENT_ID` en `server/.env` y `VITE_GOOGLE_CLIENT_ID` en `client/.env` para habilitar login/registro con Google.
4. Subida de avatar: el servidor expone `/uploads` como estático; los archivos se guardan en `server/uploads/` automáticamente.

## Características iniciales
- Estructura de módulos para: productos, inbound (recepciones), outbound (despachos) e inventario (stock/KPIs).
- Endpoints básicos: CRUD de productos, movimientos de entrada/salida, KPIs y stock agregados.
- UI base con layout, Dashboard y vista de Órdenes similar a la imagen de referencia.
- Panel de productos con insights del almacén, orden dinámico por riesgo o valor, detalle animado por ubicación, vista rápida de etiquetas enriquecidas y herramientas de impresión/copias rápidas de códigos de barras.

## Próximos pasos sugeridos
- Autenticación y roles.
- Formularios reales para recepción/picking, generación de etiquetas (código de barras), reportes mensuales/anuales, y gráficos.
- Pruebas y validaciones.

## Documentación
- [Reporte ejecutivo del proyecto](docs/reporte_ejecutivo.md)
- [Guía operativa de códigos de barras](docs/guia_codigos_de_barras.md)
