const { Schema, model } = require('mongoose');

// Hemos extendido el esquema para soportar el nuevo formato del JSON inventario_almacen.json
// Nuevos campos originales del inventario: articulo, cantidad, precio_u, costo_stock, ubicacion
// Mantenemos los campos previos (sku, name, minStock, location, etc.) por compatibilidad con otras vistas.
// Reglas:
// - articulo se refleja también en name
// - ubicacion se refleja también en location
// - costo_stock puede derivarse de cantidad * precio_u, pero lo almacenamos para conservar el valor original
// - sku se generará durante la importación si falta (prefijo SKU-####)
const ProductSchema = new Schema(
  {
    // Campos legacy
    sku: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    brand: String,
    category: String,
    location: String, // bin/shelf (refleja ubicacion)
    minStock: { type: Number, default: 0 },
    unit: { type: String, default: 'pz' },
    barcode: String, // for future barcode generation
    attributes: { type: Schema.Types.Mixed },

    // Nuevos campos inventario
    articulo: { type: String },
    cantidad: { type: Number, default: 0 },
    precio_u: { type: Number, default: 0 },
    costo_stock: { type: Number, default: 0 },
    ubicacion: { type: String },
  },
  { timestamps: true }
);

// Sincronización mínima: antes de guardar aseguramos name/articulo y location/ubicacion consistentes.
ProductSchema.pre('save', function(next){
  if (this.articulo && !this.name) this.name = this.articulo;
  if (this.name && !this.articulo) this.articulo = this.name;
  if (this.ubicacion && !this.location) this.location = this.ubicacion;
  if (this.location && !this.ubicacion) this.ubicacion = this.location;
  if (!this.costo_stock && (this.cantidad != null) && (this.precio_u != null)) {
    this.costo_stock = Number(this.cantidad) * Number(this.precio_u);
  }
  next();
});

module.exports = model('Product', ProductSchema);
