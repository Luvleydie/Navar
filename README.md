# Navar Transportation - Sistema de Almacén e Inventarios

Stack:
- Frontend: React + Vite (JSX), estilos SCSS
- Backend: Node.js + Express
- Base de datos: MongoDB (Mongoose)

## Scripts
- `npm run dev` — inicia cliente y servidor en paralelo
- Cliente: http://localhost:5173
- API: http://localhost:4000

## Configuración
1. Copia `server/.env.example` a `server/.env` y ajusta `MONGO_URI` si es necesario.
2. Opcional: copia `client/.env.example` a `client/.env` para definir `VITE_API_URL`.
3. Opcional (Google): define `GOOGLE_CLIENT_ID` en `server/.env` y `VITE_GOOGLE_CLIENT_ID` en `client/.env` para habilitar login/registro con Google.
4. Subida de avatar: el servidor expone `/uploads` como estático; los archivos se guardan en `server/uploads/` automáticamente.

## Características iniciales
- Estructura de módulos para: productos, inbound (recepciones), outbound (despachos) e inventario (stock/KPIs).
- Endpoints básicos: CRUD de productos, movimientos de entrada/salida, KPIs y stock agregados.
- UI base con layout, Dashboard y vista de Órdenes similar a la imagen de referencia.

## Próximos pasos sugeridos
- Autenticación y roles.
- Formularios reales para recepción/picking, generación de etiquetas (código de barras), reportes mensuales/anuales, y gráficos.
- Pruebas y validaciones.
