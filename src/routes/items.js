import { Router } from 'express';
import { getByPartNumber, getAllSummary, getPriceByPartNumber, getCategoriesWithCounts, getByCategory, searchByDescription, filterByPriceRange, filterByWeightRange, filterByDimensionsRange, getPriceStats, getByUpc } from '../pricelistService.js';

const router = Router();

router.get('/', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit ?? '50', 10) || 50, 500);
  res.json({ items: getAllSummary(limit), count: limit });
});

// Alternative safe lookup via query string to avoid path encoding issues
router.get('/lookup/by-part-number', (req, res) => {
  const { partNumber } = req.query;
  const item = getByPartNumber(partNumber);
  if (!item) return res.status(404).json({ error: 'Not found' });
  res.json(item);
});

// New: price-only via query string
router.get('/lookup/price/by-part-number', (req, res) => {
  const { partNumber } = req.query;
  const price = getPriceByPartNumber(partNumber);
  if (!price) return res.status(404).json({ error: 'Not found' });
  res.json(price);
});

// UPC lookup
router.get('/lookup/by-upc', (req, res) => {
  const { upc } = req.query;
  const item = getByUpc(upc);
  if (!item) return res.status(404).json({ error: 'Not found' });
  res.json(item);
});

// Categories
router.get('/categories', (_req, res) => {
  res.json({ categories: getCategoriesWithCounts() });
});

router.get('/category/:category', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit ?? '50', 10) || 50, 500);
  res.json({ items: getByCategory(req.params.category, limit) });
});

// Description search
router.get('/search', (req, res) => {
  const q = String(req.query.q || '');
  const limit = Math.min(parseInt(req.query.limit ?? '50', 10) || 50, 500);
  if (!q) return res.json({ items: [] });
  res.json({ items: searchByDescription(q, limit) });
});

// Filters
router.get('/filter/price', (req, res) => {
  const minInc = req.query.minInc ? Number(req.query.minInc) : undefined;
  const maxInc = req.query.maxInc ? Number(req.query.maxInc) : undefined;
  const minEx = req.query.minEx ? Number(req.query.minEx) : undefined;
  const maxEx = req.query.maxEx ? Number(req.query.maxEx) : undefined;
  const limit = Math.min(parseInt(req.query.limit ?? '100', 10) || 100, 500);
  res.json({ items: filterByPriceRange({ minInc, maxInc, minEx, maxEx }, limit) });
});

router.get('/filter/weight', (req, res) => {
  const minKg = req.query.minKg ? Number(req.query.minKg) : undefined;
  const maxKg = req.query.maxKg ? Number(req.query.maxKg) : undefined;
  const limit = Math.min(parseInt(req.query.limit ?? '100', 10) || 100, 500);
  res.json({ items: filterByWeightRange({ minKg, maxKg }, limit) });
});

router.get('/filter/dimensions', (req, res) => {
  const minLength = req.query.minLength ? Number(req.query.minLength) : undefined;
  const maxLength = req.query.maxLength ? Number(req.query.maxLength) : undefined;
  const minWidth = req.query.minWidth ? Number(req.query.minWidth) : undefined;
  const maxWidth = req.query.maxWidth ? Number(req.query.maxWidth) : undefined;
  const minHeight = req.query.minHeight ? Number(req.query.minHeight) : undefined;
  const maxHeight = req.query.maxHeight ? Number(req.query.maxHeight) : undefined;
  const limit = Math.min(parseInt(req.query.limit ?? '100', 10) || 100, 500);
  res.json({ items: filterByDimensionsRange({ minLength, maxLength, minWidth, maxWidth, minHeight, maxHeight }, limit) });
});

// Price statistics
router.get('/price/stats', (req, res) => {
  const { category } = req.query;
  res.json(getPriceStats(category));
});

// Simple path param (no slashes)
router.get('/:partNumber', (req, res) => {
  const item = getByPartNumber(req.params.partNumber);
  if (!item) return res.status(404).json({ error: 'Not found' });
  res.json(item);
});

// Price-only via path param (handles URL-encoded /)
router.get('/:partNumber/price', (req, res) => {
  const price = getPriceByPartNumber(req.params.partNumber);
  if (!price) return res.status(404).json({ error: 'Not found' });
  res.json(price);
});

// Price-only catch-all when client provides a path like /MC6A4KS/A/price
router.get('/*/price', (req, res) => {
  const partNumberWithTail = req.params[0];
  // params[0] captures 'MC6A4KS/A' when path is '/MC6A4KS/A/price'
  const price = getPriceByPartNumber(partNumberWithTail);
  if (!price) return res.status(404).json({ error: 'Not found' });
  res.json(price);
});

// Catch-all for SKUs containing slashes (Express captures into params[0])
router.get('/*', (req, res) => {
  const partNumber = req.params[0];
  const item = getByPartNumber(partNumber);
  if (!item) return res.status(404).json({ error: 'Not found' });
  res.json(item);
});

export default router;
