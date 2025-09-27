const router = require('express').Router();
const Product = require('./product.model');

function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function makeRegex(value) {
  const safe = escapeRegex(value);
  return new RegExp(safe, 'i');
}

function parseNumber(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
}

function buildRange(from, to) {
  const range = {};
  const fromNum = parseNumber(from);
  const toNum = parseNumber(to);
  if (fromNum !== undefined) range.$gte = fromNum;
  if (toNum !== undefined) range.$lte = toNum;
  return Object.keys(range).length ? range : undefined;
}

function deriveZone(location) {
  if (!location || location === 'SIN UBICACIÓN') return 'SIN ZONA';
  const cleaned = location.replace(/\s+/g, ' ').trim();
  const token = cleaned.split(/[-\s]/)[0];
  return token?.length ? token.toUpperCase() : 'SIN ZONA';
}

function normalizeLocation(raw) {
  if (raw === null || raw === undefined) return 'SIN UBICACIÓN';
  const value = String(raw).trim();
  return value.length ? value : 'SIN UBICACIÓN';
}

function buildProductFilter(query = {}) {
  const {
    q,
    location,
    ubicacion,
    minFrom,
    minTo,
    cantFrom,
    cantTo,
    priceFrom,
    priceTo,
  } = query;

  const clauses = [];

  if (q) {
    const regex = makeRegex(q);
    clauses.push({ $or: [{ name: regex }, { sku: regex }, { articulo: regex }] });
  }

  const locValue = ubicacion || location;
  if (locValue) {
    const regex = makeRegex(locValue);
    clauses.push({ $or: [{ location: regex }, { ubicacion: regex }] });
  }

  const minRange = buildRange(minFrom, minTo);
  if (minRange) clauses.push({ minStock: minRange });

  const qtyRange = buildRange(cantFrom, cantTo);
  if (qtyRange) clauses.push({ cantidad: qtyRange });

  const priceRange = buildRange(priceFrom, priceTo);
  if (priceRange) clauses.push({ precio_u: priceRange });

  if (!clauses.length) return {};
  if (clauses.length === 1) return clauses[0];
  return { $and: clauses };
}

function validateProduct(req, res, next){
  const { sku, name, articulo, cantidad, precio_u } = req.body || {};
  if(!sku || typeof sku !== 'string') return res.status(400).json({ error:'sku requerido'});
  // permitir name o articulo
  if(!name && !articulo) return res.status(400).json({ error:'Debe incluir name o articulo'});
  if(cantidad !== undefined && Number(cantidad) < 0) return res.status(400).json({ error:'cantidad no puede ser negativa'});
  if(precio_u !== undefined && Number(precio_u) < 0) return res.status(400).json({ error:'precio_u no puede ser negativo'});
  next();
}

// Create product
router.post('/', validateProduct, async (req, res, next) => {
  try {
    const created = await Product.create(req.body);
    res.status(201).json(created);
  } catch (e) { next(e); }
});

// List products (supports optional pagination & sorting)
router.get('/', async (req, res, next) => {
  try {
    const { q, page, limit, sort, dir } = req.query;
    const filter = buildProductFilter(req.query);
    const hasFilter = Object.keys(filter).length > 0;

    const usePagination = page !== undefined || limit !== undefined || sort !== undefined || dir !== undefined || hasFilter;

    if (!usePagination) {
      // Backwards compatibility: return first 200 sorted by createdAt desc
      const items = await Product.find(filter).sort({ createdAt: -1 }).limit(200);
      return res.json(items);
    }

    const pg = Math.max(parseInt(page || '1', 10), 1);
    const lim = Math.min(200, Math.max(parseInt(limit || '20', 10), 1));

  // Campos permitidos para orden: legacy + nuevos inventario
  const allowedSort = ['createdAt', 'sku', 'name', 'minStock', 'cantidad', 'precio_u', 'costo_stock', 'ubicacion', 'location'];
    const sKey = allowedSort.includes(sort) ? sort : 'createdAt';
    const direction = dir === 'asc' ? 1 : -1;

    const total = await Product.countDocuments(filter);
    const items = await Product
      .find(filter)
      .sort({ [sKey]: direction })
      .skip((pg - 1) * lim)
      .limit(lim);

    res.json({ items, total, page: pg, pages: Math.ceil(total / lim), limit: lim, sort: sKey, dir: direction === 1 ? 'asc' : 'desc' });
  } catch (e) { next(e); }
});

// Analytics for dashboard
router.get('/analytics/summary', async (req, res, next) => {
  try {
    const total = await Product.countDocuments();
    // total stock quantity & total inventory value
    const agg = await Product.aggregate([
      { $group: { _id: null, qty: { $sum: { $ifNull: ['$cantidad', 0] } }, value: { $sum: { $multiply: [ { $ifNull: ['$cantidad',0] }, { $ifNull: ['$precio_u',0] } ] } } } }
    ]);
    const { qty = 0, value = 0 } = agg[0] || {};
    // low stock count (cantidad < minStock)
    const low = await Product.countDocuments({ $expr: { $and: [ { $gt: ['$minStock', 0] }, { $lt: [ { $ifNull: ['$cantidad', 0] }, '$minStock' ] } ] } });
    // group by ubicacion (top 8 by value)
    const byLocation = await Product.aggregate([
      { $group: { _id: '$ubicacion', value: { $sum: { $multiply: [ { $ifNull: ['$cantidad',0] }, { $ifNull: ['$precio_u',0] } ] } }, qty: { $sum: { $ifNull: ['$cantidad',0] } } } },
      { $sort: { value: -1 } },
      { $limit: 8 }
    ]);
    // top 10 products by costo_stock
    const topCost = await Product.find().sort({ costo_stock: -1 }).limit(10).select('sku name articulo cantidad precio_u costo_stock ubicacion');
    // distribution of price ranges (buckets)
    const priceBuckets = await Product.aggregate([
      { $bucket: { 
          groupBy: { $ifNull: ['$precio_u',0] }, 
          boundaries: [0,50,200,500,1000,2000,5000,10000], 
          default: '>=10000', 
          output: { 
            count: { $sum: 1 }, 
            value: { $sum: { $multiply: [ { $ifNull: ['$cantidad',0] }, { $ifNull: ['$precio_u',0] } ] } },
            qty: { $sum: { $ifNull: ['$cantidad',0] } }
          } 
        } 
      }
    ]);
    // quantity buckets (cantidad)
    const qtyBuckets = await Product.aggregate([
      { $bucket: {
          groupBy: { $ifNull: ['$cantidad',0] },
          boundaries: [0,10,50,100,250,500,1000,5000],
          default: '>=5000',
          output: {
            count: { $sum: 1 },
            qty: { $sum: { $ifNull: ['$cantidad',0] } },
            value: { $sum: { $multiply: [ { $ifNull: ['$cantidad',0] }, { $ifNull: ['$precio_u',0] } ] } }
          }
        }
      }
    ]);
    // minStock status distribution
    const minStockStatus = await Product.aggregate([
      { $project: { cantidad: { $ifNull: ['$cantidad',0] }, minStock: { $ifNull: ['$minStock',0] } } },
      { $project: { status: { 
        $switch: { branches: [
          { case: { $lte: ['$minStock', 0] }, then: 'sin_min' },
          { case: { $lt: ['$cantidad', '$minStock'] }, then: 'bajo' },
          { case: { $and: [ { $gte: ['$cantidad', '$minStock'] }, { $lt: ['$cantidad', { $add: ['$minStock', 5] }] } ] }, then: 'cerca' }
        ], default: 'ok' }
      } } },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    // share of value for top 5 vs rest
    const topValueShareAgg = await Product.aggregate([
      { $project: { value: { $multiply: [ { $ifNull: ['$cantidad',0] }, { $ifNull: ['$precio_u',0] } ] } } },
      { $sort: { value: -1 } },
      { $limit: 5 },
      { $group: { _id: null, topValue: { $sum: '$value' } } }
    ]);
    const topValue = topValueShareAgg[0]?.topValue || 0;
    const topValueShare = value > 0 ? (topValue / value) : 0;
    // scatter points (cantidad vs precio) limited
    const scatter = await Product.find({}, { cantidad:1, precio_u:1, name:1 }).sort({ cantidad:-1 }).limit(120);
    res.json({ total, qty, value, low, byLocation, topCost, priceBuckets, qtyBuckets, minStockStatus, topValueShare, scatter });
  } catch (e) { next(e); }
});

router.get('/analytics/storage', async (req, res, next) => {
  try {
    const filter = buildProductFilter(req.query);
    const matchStage = Object.keys(filter).length ? [{ $match: filter }] : [];

    const [summaryDoc] = await Product.aggregate([
      ...matchStage,
      {
        $group: {
          _id: null,
          items: { $sum: 1 },
          qty: { $sum: { $ifNull: ['$cantidad', 0] } },
          value: {
            $sum: {
              $multiply: [
                { $ifNull: ['$cantidad', 0] },
                { $ifNull: ['$precio_u', 0] },
              ],
            },
          },
          lowStock: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gt: ['$minStock', 0] },
                    { $lt: [{ $ifNull: ['$cantidad', 0] }, '$minStock'] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          zeroStock: {
            $sum: {
              $cond: [
                { $lte: [{ $ifNull: ['$cantidad', 0] }, 0] },
                1,
                0,
              ],
            },
          },
          locations: {
            $addToSet: {
              $cond: [
                {
                  $or: [
                    { $eq: ['$ubicacion', null] },
                    { $eq: ['$ubicacion', ''] },
                  ],
                },
                { $ifNull: ['$location', ''] },
                '$ubicacion',
              ],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          items: 1,
          qty: 1,
          value: 1,
          lowStock: 1,
          zeroStock: 1,
          locationsCount: {
            $size: {
              $filter: {
                input: '$locations',
                as: 'loc',
                cond: { $ne: ['$$loc', ''] },
              },
            },
          },
        },
      },
    ]);

    const summary = summaryDoc || {
      items: 0,
      qty: 0,
      value: 0,
      lowStock: 0,
      zeroStock: 0,
      locationsCount: 0,
    };

    const byLocationRaw = await Product.aggregate([
      ...matchStage,
      {
        $addFields: {
          locationLabel: {
            $let: {
              vars: {
                loc: {
                  $cond: [
                    {
                      $or: [
                        { $eq: ['$ubicacion', null] },
                        { $eq: ['$ubicacion', ''] },
                      ],
                    },
                    { $ifNull: ['$location', ''] },
                    '$ubicacion',
                  ],
                },
              },
              in: {
                $cond: [
                  {
                    $or: [
                      { $eq: ['$$loc', null] },
                      { $eq: ['$$loc', ''] },
                    ],
                  },
                  'SIN UBICACIÓN',
                  { $trim: { input: '$$loc' } },
                ],
              },
            },
          },
        },
      },
      {
        $group: {
          _id: '$locationLabel',
          items: { $sum: 1 },
          qty: { $sum: { $ifNull: ['$cantidad', 0] } },
          value: {
            $sum: {
              $multiply: [
                { $ifNull: ['$cantidad', 0] },
                { $ifNull: ['$precio_u', 0] },
              ],
            },
          },
          lowStock: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gt: ['$minStock', 0] },
                    { $lt: [{ $ifNull: ['$cantidad', 0] }, '$minStock'] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          zeroStock: {
            $sum: {
              $cond: [
                { $lte: [{ $ifNull: ['$cantidad', 0] }, 0] },
                1,
                0,
              ],
            },
          },
        },
      },
      { $sort: { value: -1, qty: -1 } },
    ]);

    const totalValue = summary.value || 0;
    const byLocation = byLocationRaw.map((loc) => {
      const location = loc._id || 'SIN UBICACIÓN';
      const zone = deriveZone(location);
      const avgValue = loc.items ? loc.value / loc.items : 0;
      return {
        location,
        zone,
        items: loc.items,
        qty: loc.qty,
        value: loc.value,
        avgValue,
        lowStock: loc.lowStock,
        zeroStock: loc.zeroStock,
        valueShare: totalValue > 0 ? loc.value / totalValue : 0,
      };
    });

    const zoneMap = new Map();
    byLocation.forEach((loc) => {
      const current = zoneMap.get(loc.zone) || {
        zone: loc.zone,
        locations: 0,
        qty: 0,
        value: 0,
        lowStock: 0,
        zeroStock: 0,
      };
      current.locations += 1;
      current.qty += loc.qty;
      current.value += loc.value;
      current.lowStock += loc.lowStock;
      current.zeroStock += loc.zeroStock;
      zoneMap.set(loc.zone, current);
    });

    const byZone = Array.from(zoneMap.values())
      .map((z) => ({
        ...z,
        valueShare: totalValue > 0 ? z.value / totalValue : 0,
      }))
      .sort((a, b) => b.value - a.value);

    res.json({ summary, byLocation, byZone });
  } catch (e) {
    next(e);
  }
});

router.get('/analytics/storage/details', async (req, res, next) => {
  try {
    const { location: rawLocation } = req.query;
    if (!rawLocation) {
      return res.status(400).json({ error: 'location requerido' });
    }

    const bufferMultiplierRaw = Number(req.query.bufferMultiplier ?? 0.25);
    const bufferMultiplier = Number.isFinite(bufferMultiplierRaw)
      ? Math.min(0.6, Math.max(0, bufferMultiplierRaw))
      : 0.25;

    const normalizedLocation = normalizeLocation(rawLocation);
    const zone = deriveZone(normalizedLocation);

    const { location, ubicacion, ...restQuery } = req.query;
    const baseFilter = buildProductFilter(restQuery);
    const matchStage = Object.keys(baseFilter).length ? [{ $match: baseFilter }] : [];

    const pipeline = [
      ...matchStage,
      {
        $addFields: {
          locationLabel: {
            $let: {
              vars: {
                loc: {
                  $cond: [
                    {
                      $or: [
                        { $eq: ['$ubicacion', null] },
                        { $eq: ['$ubicacion', ''] },
                      ],
                    },
                    { $ifNull: ['$location', ''] },
                    '$ubicacion',
                  ],
                },
              },
              in: {
                $cond: [
                  {
                    $or: [
                      { $eq: ['$$loc', null] },
                      { $eq: ['$$loc', ''] },
                    ],
                  },
                  'SIN UBICACIÓN',
                  { $trim: { input: '$$loc' } },
                ],
              },
            },
          },
        },
      },
      { $match: { locationLabel: normalizedLocation } },
      {
        $addFields: {
          qty: { $ifNull: ['$cantidad', 0] },
          minStock: { $ifNull: ['$minStock', 0] },
          unitPrice: { $ifNull: ['$precio_u', 0] },
          displayName: { $ifNull: ['$name', '$articulo'] },
        },
      },
      {
        $addFields: {
          value: {
            $multiply: ['$qty', '$unitPrice'],
          },
          shortfall: {
            $max: [
              { $subtract: ['$minStock', '$qty'] },
              0,
            ],
          },
        },
      },
      {
        $addFields: {
          severity: {
            $switch: {
              branches: [
                {
                  case: {
                    $lte: ['$qty', 0],
                  },
                  then: 'sin_stock',
                },
                {
                  case: {
                    $lt: ['$qty', '$minStock'],
                  },
                  then: 'bajo',
                },
                {
                  case: {
                    $and: [
                      { $gt: ['$minStock', 0] },
                      {
                        $lte: [
                          '$qty',
                          {
                            $add: [
                              '$minStock',
                              {
                                $max: [
                                  1,
                                  {
                                    $round: [
                                      { $multiply: ['$minStock', 0.15] },
                                      0,
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  then: 'cerca',
                },
              ],
              default: 'ok',
            },
          },
        },
      },
      {
        $addFields: {
          severityRank: {
            $switch: {
              branches: [
                { case: { $eq: ['$severity', 'sin_stock'] }, then: 0 },
                { case: { $eq: ['$severity', 'bajo'] }, then: 1 },
                { case: { $eq: ['$severity', 'cerca'] }, then: 2 },
              ],
              default: 3,
            },
          },
          recommended: {
            $let: {
              vars: {
                hasShortfall: { $gt: ['$shortfall', 0] },
              },
              in: {
                $cond: [
                  '$$hasShortfall',
                  {
                    $ceil: {
                      $multiply: [
                        { $add: [1, bufferMultiplier] },
                        '$shortfall',
                      ],
                    },
                  },
                  {
                    $cond: [
                      { $and: [{ $gt: ['$minStock', 0] }, { $eq: ['$severity', 'cerca'] }] },
                      {
                        $ceil: {
                          $multiply: ['$minStock', bufferMultiplier],
                        },
                      },
                      {
                        $cond: [
                          { $and: [{ $eq: ['$severity', 'sin_stock'] }, { $lte: ['$minStock', 0] }] },
                          {
                            $ceil: {
                              $multiply: [10, bufferMultiplier],
                            },
                          },
                          0,
                        ],
                      },
                    ],
                  },
                ],
              },
            },
          },
          coverage: {
            $cond: [
              { $gt: ['$minStock', 0] },
              { $divide: ['$qty', '$minStock'] },
              null,
            ],
          },
        },
      },
      {
        $project: {
          _id: 0,
          productId: '$_id',
          sku: 1,
          name: '$displayName',
          qty: 1,
          minStock: 1,
          unitPrice: 1,
          value: 1,
          severity: 1,
          severityRank: 1,
          shortfall: 1,
          recommended: 1,
          coverage: 1,
        },
      },
      { $sort: { severityRank: 1, value: -1, sku: 1 } },
    ];

    const entries = await Product.aggregate(pipeline);

    if (!entries.length) {
      return res.json({
        location: normalizedLocation,
        zone,
        totals: {
          items: 0,
          qty: 0,
          value: 0,
          recommended: 0,
          shortfall: 0,
        },
        severity: { sin_stock: 0, bajo: 0, cerca: 0, ok: 0 },
        items: [],
        printableSkus: [],
        valueShare: 0,
      });
    }

    const aggregateTotals = entries.reduce(
      (acc, entry) => {
        const qty = Number(entry.qty || 0);
        const value = Number(entry.value || 0);
        const shortfall = Number(entry.shortfall || 0);
        const recommended = Number(entry.recommended || 0);
        const severityKey = entry.severity || 'ok';
        acc.items += 1;
        acc.qty += qty;
        acc.value += value;
        acc.shortfall += shortfall;
        acc.recommended += recommended;
        acc.severity[severityKey] = (acc.severity[severityKey] || 0) + 1;
        return acc;
      },
      { items: 0, qty: 0, value: 0, shortfall: 0, recommended: 0, severity: { sin_stock: 0, bajo: 0, cerca: 0, ok: 0 } },
    );

    const [globalTotals] = await Product.aggregate([
      ...matchStage,
      {
        $group: {
          _id: null,
          value: {
            $sum: {
              $multiply: [
                { $ifNull: ['$cantidad', 0] },
                { $ifNull: ['$precio_u', 0] },
              ],
            },
          },
        },
      },
    ]);

    const limitedItems = entries.slice(0, 120).map((entry) => ({
      ...entry,
      qty: Number(entry.qty || 0),
      minStock: Number(entry.minStock || 0),
      unitPrice: Number(entry.unitPrice || 0),
      value: Number(entry.value || 0),
      shortfall: Number(entry.shortfall || 0),
      recommended: Number(entry.recommended || 0),
      coverage: entry.coverage === null ? null : Math.max(0, Number(entry.coverage)),
    }));

    const printableSkus = limitedItems.slice(0, 60).map((item) => ({
      sku: item.sku,
      name: item.name,
    }));

    const valueShare = (globalTotals?.value || 0) > 0
      ? aggregateTotals.value / globalTotals.value
      : 0;

    res.json({
      location: normalizedLocation,
      zone,
      totals: {
        items: aggregateTotals.items,
        qty: aggregateTotals.qty,
        value: aggregateTotals.value,
        recommended: aggregateTotals.recommended,
        shortfall: aggregateTotals.shortfall,
      },
      severity: aggregateTotals.severity,
      bufferMultiplier,
      items: limitedItems,
      printableSkus,
      valueShare,
    });
  } catch (e) {
    next(e);
  }
});

router.get('/analytics/replenishment', async (req, res, next) => {
  try {
    const filter = buildProductFilter(req.query);
    const bufferMultiplierRaw = Number(req.query.bufferMultiplier ?? 0.25);
    const bufferMultiplier = Number.isFinite(bufferMultiplierRaw)
      ? Math.min(1, Math.max(0, bufferMultiplierRaw))
      : 0.25;
    const limitRaw = parseInt(req.query.limit ?? '60', 10);
    const limit = Number.isFinite(limitRaw) ? Math.min(200, Math.max(10, limitRaw)) : 60;

    const products = await Product.find(filter)
      .select('sku name articulo cantidad minStock precio_u ubicacion location costo_stock')
      .lean();

    const severityOrder = { sin_stock: 0, bajo: 1, cerca: 2 };
    const severityLabel = {
      sin_stock: 'Sin stock',
      bajo: 'Bajo mínimo',
      cerca: 'Cerca del mínimo',
    };

    const rawEntries = [];

    products.forEach((product) => {
      const qty = Number(product.cantidad ?? 0) || 0;
      const minStock = Number(product.minStock ?? 0) || 0;
      const unitPrice = Number(product.precio_u ?? 0) || 0;
      const location = normalizeLocation(product.ubicacion ?? product.location);
      const zone = deriveZone(location);

      if (minStock <= 0 && qty > 0) {
        return;
      }

      let severity = 'ok';
      if (qty <= 0 && (minStock > 0 || unitPrice > 0)) severity = 'sin_stock';
      else if (qty < minStock) severity = 'bajo';
      else if (minStock > 0 && qty <= minStock + Math.max(1, Math.round(minStock * 0.15))) severity = 'cerca';

      const shortfall = Math.max(minStock - qty, 0);
      let recommended = 0;

      if (shortfall > 0) {
        recommended = Math.ceil(shortfall * (1 + bufferMultiplier));
      } else if (severity === 'cerca' && minStock > 0) {
        recommended = Math.ceil(minStock * bufferMultiplier);
      } else if (severity === 'sin_stock' && minStock === 0) {
        recommended = Math.max(0, Math.ceil(10 * bufferMultiplier));
      }

      if (recommended <= 0) {
        if (severity === 'ok') return;
        // Incluir alertas de sin stock aunque minStock sea cero para visibilidad
        if (severity !== 'sin_stock') return;
      }

      const estimatedCost = recommended * unitPrice;
      const coverage = minStock > 0 ? (qty / minStock) : null;

      rawEntries.push({
        id: String(product._id),
        sku: product.sku,
        name: product.name || product.articulo || '',
        location,
        zone,
        qty,
        minStock,
        recommended,
        unitPrice,
        estimatedCost,
        severity,
        severityLabel: severityLabel[severity] || 'Sin categoría',
        coverage,
        shortfall,
      });
    });

    rawEntries.sort((a, b) => {
      const severityDiff = (severityOrder[a.severity] ?? 99) - (severityOrder[b.severity] ?? 99);
      if (severityDiff !== 0) return severityDiff;
      if (b.estimatedCost !== a.estimatedCost) return b.estimatedCost - a.estimatedCost;
      if (b.recommended !== a.recommended) return b.recommended - a.recommended;
      return a.sku.localeCompare(b.sku);
    });

    const selected = rawEntries.slice(0, limit);

    const totals = selected.reduce(
      (acc, item) => {
        acc.recommendedQty += item.recommended;
        acc.estimatedCost += item.estimatedCost;
        acc[item.severity] = (acc[item.severity] || 0) + 1;
        return acc;
      },
      { recommendedQty: 0, estimatedCost: 0, sin_stock: 0, bajo: 0, cerca: 0 },
    );

    const zoneMap = new Map();
    selected.forEach((item) => {
      const record = zoneMap.get(item.zone) || {
        zone: item.zone,
        items: 0,
        recommendedQty: 0,
        estimatedCost: 0,
        critical: 0,
      };
      record.items += 1;
      record.recommendedQty += item.recommended;
      record.estimatedCost += item.estimatedCost;
      if (item.severity === 'sin_stock' || item.severity === 'bajo') record.critical += 1;
      zoneMap.set(item.zone, record);
    });

    const summaryByZone = Array.from(zoneMap.values()).sort((a, b) => b.estimatedCost - a.estimatedCost);

    res.json({
      generatedAt: new Date().toISOString(),
      bufferMultiplier,
      totalCandidates: rawEntries.length,
      listed: selected.length,
      totalRecommendedQty: totals.recommendedQty,
      estimatedCost: totals.estimatedCost,
      countsBySeverity: {
        sin_stock: totals.sin_stock,
        bajo: totals.bajo,
        cerca: totals.cerca,
      },
      items: selected,
      summaryByZone,
    });
  } catch (e) {
    next(e);
  }
});

// Get by id
router.get('/:id', async (req, res, next) => {
  try {
    const item = await Product.findById(req.params.id);
    if (!item) return res.sendStatus(404);
    res.json(item);
  } catch (e) { next(e); }
});

// Update
router.put('/:id', async (req, res, next) => {
  try {
    const updated = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!updated) return res.sendStatus(404);
    res.json(updated);
  } catch (e) { next(e); }
});

// Delete
router.delete('/:id', async (req, res, next) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.sendStatus(204);
  } catch (e) { next(e); }
});

module.exports = router;
