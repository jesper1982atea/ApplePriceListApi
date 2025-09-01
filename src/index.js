import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import path from 'path';

import itemsRouter from './routes/items.js';
import { loadPriceList } from './pricelistService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Health
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// Swagger docs
const swaggerDocPath = path.join(__dirname, 'swagger.json');
let swaggerDoc = { openapi: '3.0.0', info: { title: 'Price List API', version: '0.2.0' } };
try {
  const swaggerRaw = await fs.readFile(swaggerDocPath, 'utf-8');
  swaggerDoc = JSON.parse(swaggerRaw);
} catch (e) {
  console.warn('Failed to load swagger.json, falling back to minimal doc:', e.message);
}
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerDoc));

// Expose raw OpenAPI/Swagger JSON
app.get('/docs/openapi.json', (_req, res) => {
  res.sendFile(swaggerDocPath);
});
app.get('/swagger.json', (_req, res) => {
  res.sendFile(swaggerDocPath);
});

// API routes
app.use('/api/items', itemsRouter);

// Resolve data file on startup
async function resolveDataFile() {
  if (process.env.PRICELIST_JSON_PATH) return process.env.PRICELIST_JSON_PATH;
  const jsonDir = path.join(__dirname, '..', 'pricelist', 'json');
  try {
    const entries = await fs.readdir(jsonDir);
    const jsonFiles = entries.filter(f => f.toLowerCase().endsWith('.json'));
    if (jsonFiles.length === 0) throw new Error('No .json files in pricelist/json');
    // Pick newest by modified time; fall back to lexicographical order
    const withStats = await Promise.all(
      jsonFiles.map(async f => {
        const full = path.join(jsonDir, f);
        const st = await fs.stat(full);
        return { file: full, mtime: st.mtimeMs };
      })
    );
    withStats.sort((a, b) => b.mtime - a.mtime || b.file.localeCompare(a.file));
    return withStats[0].file;
  } catch (e) {
    // No directory or files found
    return null;
  }
}

const dataFile = await resolveDataFile();
if (dataFile) {
  try {
    await loadPriceList(dataFile);
  } catch (e) {
    console.error('Failed to load price list:', e.message);
  }
} else {
  console.warn('No price list JSON found. Start with empty dataset. Set PRICELIST_JSON_PATH or mount pricelist/json.');
}

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Price List API listening on http://localhost:${port}`);
  console.log(`Swagger UI available at http://localhost:${port}/docs`);
});
