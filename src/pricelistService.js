import fs from 'fs/promises';

let items = [];
let byPartNumber = new Map();

function normalizePartNumber(pn) {
  if (pn == null) return null;
  return String(pn).trim().toUpperCase();
}

function firstValue(obj, keys = []) {
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== '') return obj[k];
  }
  return undefined;
}

function toNumber(val) {
  if (val == null || val === '') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  let s = String(val).trim();
  // Normalize spaces (incl. NBSP)
  s = s.replace(/\u00A0/g, ' ').replace(/\s+/g, '');
  const hasComma = s.includes(',');
  const hasDot = s.includes('.');
  if (hasComma && hasDot) {
    // Assume dot = thousands, comma = decimal (e.g., 20.995,50)
    s = s.replace(/\./g, '').replace(/,/g, '.');
  } else if (hasComma && !hasDot) {
    // Assume comma as decimal (e.g., 16610,86)
    s = s.replace(/,/g, '.');
  } // else dot as decimal or plain integer
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function itemSummary(item) {
  return {
    partNumber: firstValue(item, ['Part Number', 'partNumber']) ?? null,
    description: firstValue(item, ['Description', 'description']) ?? null,
    alpIncVat: toNumber(firstValue(item, ['ALP Inc VAT'])) ,
    alpExVat: toNumber(firstValue(item, ['ALP Ex VAT'])) ,
    currency: firstValue(item, ['Currency']) ?? 'SEK',
    category: firstValue(item, ['Category']) ?? null
  };
}

export async function loadPriceList(filePath) {
  const raw = await fs.readFile(filePath, 'utf-8');
  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    // Some JSON exports may be a single line without array brackets; try to fix common cases
    throw new Error(`Failed to parse JSON from ${filePath}: ${e.message}`);
  }
  if (!Array.isArray(data)) {
    // Try to detect if it is an object with a single array prop
    const firstArrayKey = Object.keys(data).find(k => Array.isArray(data[k]));
    if (firstArrayKey) data = data[firstArrayKey];
  }
  if (!Array.isArray(data)) {
    throw new Error('Price list JSON is not an array');
  }

  items = data;
  byPartNumber = new Map();
  for (const item of items) {
    // The file uses keys like "Part Number" and pricing fields
    const pn = normalizePartNumber(item['Part Number'] || item.partNumber || item.sku);
    if (pn) byPartNumber.set(pn, item);
  }
  console.log(`Loaded ${items.length} price list items. Indexed by Part Number: ${byPartNumber.size}`);
}

export function getByPartNumber(partNumber) {
  const key = normalizePartNumber(partNumber);
  if (!key) return null;
  return byPartNumber.get(key) || null;
}

export function getPriceByPartNumber(partNumber) {
  const item = getByPartNumber(partNumber);
  if (!item) return null;
  return {
    partNumber: firstValue(item, ['Part Number', 'partNumber']) ?? null,
    alpIncVat: toNumber(firstValue(item, ['ALP Inc VAT'])),
    alpExVat: toNumber(firstValue(item, ['ALP Ex VAT'])),
    currency: firstValue(item, ['Currency']) ?? 'SEK',
  };
}

export function getAllSummary(limit = 100) {
  return items.slice(0, limit).map(itemSummary);
}

export function getCategoriesWithCounts() {
  const counts = new Map();
  for (const it of items) {
    const cat = firstValue(it, ['Category']) || 'Unknown';
    counts.set(cat, (counts.get(cat) || 0) + 1);
  }
  return Array.from(counts.entries()).map(([category, count]) => ({ category, count }))
    .sort((a, b) => a.category.localeCompare(b.category));
}

export function getByCategory(category, limit = 50) {
  const catNorm = String(category || '').toLowerCase();
  const filtered = items.filter(it => (firstValue(it, ['Category']) || '').toLowerCase() === catNorm);
  return filtered.slice(0, limit).map(itemSummary);
}

export function searchByDescription(q, limit = 50) {
  const needle = String(q || '').toLowerCase();
  if (!needle) return [];
  const filtered = items.filter(it => (firstValue(it, ['Description', 'description']) || '').toLowerCase().includes(needle));
  return filtered.slice(0, limit).map(itemSummary);
}

export function filterByPriceRange({ minInc, maxInc, minEx, maxEx }, limit = 100) {
  const res = [];
  for (const it of items) {
    const inc = toNumber(firstValue(it, ['ALP Inc VAT']));
    const ex = toNumber(firstValue(it, ['ALP Ex VAT']));
    let ok = true;
    if (minInc != null && (inc == null || inc < minInc)) ok = false;
    if (maxInc != null && (inc == null || inc > maxInc)) ok = false;
    if (minEx != null && (ex == null || ex < minEx)) ok = false;
    if (maxEx != null && (ex == null || ex > maxEx)) ok = false;
    if (ok) res.push(it);
    if (res.length >= limit) break;
  }
  return res.map(itemSummary);
}

export function filterByWeightRange({ minKg, maxKg }, limit = 100) {
  const res = [];
  for (const it of items) {
    const w = toNumber(firstValue(it, ['Weight(kg)', 'Weight(kg) - PCE']));
    if (w == null) continue;
    if (minKg != null && w < minKg) continue;
    if (maxKg != null && w > maxKg) continue;
    res.push(it);
    if (res.length >= limit) break;
  }
  return res.map(itemSummary);
}

export function filterByDimensionsRange({ minLength, maxLength, minWidth, maxWidth, minHeight, maxHeight }, limit = 100) {
  const res = [];
  for (const it of items) {
    const L = toNumber(firstValue(it, ['Length(cm)']));
    const W = toNumber(firstValue(it, ['Width(cm)']));
    const H = toNumber(firstValue(it, ['Height(cm)']));
    if (minLength != null && (L == null || L < minLength)) continue;
    if (maxLength != null && (L == null || L > maxLength)) continue;
    if (minWidth != null && (W == null || W < minWidth)) continue;
    if (maxWidth != null && (W == null || W > maxWidth)) continue;
    if (minHeight != null && (H == null || H < minHeight)) continue;
    if (maxHeight != null && (H == null || H > maxHeight)) continue;
    res.push(it);
    if (res.length >= limit) break;
  }
  return res.map(itemSummary);
}

export function getPriceStats(category) {
  let list = items;
  if (category) {
    const catNorm = String(category).toLowerCase();
    list = list.filter(it => (firstValue(it, ['Category']) || '').toLowerCase() === catNorm);
  }
  const valsInc = [];
  const valsEx = [];
  for (const it of list) {
    const inc = toNumber(firstValue(it, ['ALP Inc VAT']));
    const ex = toNumber(firstValue(it, ['ALP Ex VAT']));
    if (inc != null) valsInc.push(inc);
    if (ex != null) valsEx.push(ex);
  }
  function stats(arr) {
    if (!arr.length) return { count: 0, min: null, max: null, avg: null };
    const min = Math.min(...arr);
    const max = Math.max(...arr);
    const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
    return { count: arr.length, min, max, avg: Math.round(avg * 100) / 100 };
  }
  return {
    scope: category || 'all',
    incVat: stats(valsInc),
    exVat: stats(valsEx),
    currency: 'SEK'
  };
}

export function getByUpc(upc) {
  if (upc == null || upc === '') return null;
  const upcStr = String(upc);
  return items.find(it => String(firstValue(it, ['UPC/EAN'])) === upcStr) || null;
}

// (removed duplicate getPriceByPartNumber; see earlier definition)
