import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';
import db from './db.js';
import {
  formatLinkResponse,
  generateShortCode,
  isValidHttpUrl,
  validateAlias,
} from './utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const openapiPath = path.join(__dirname, '..', 'openapi.yaml');
const openapiDocument = YAML.parse(fs.readFileSync(openapiPath, 'utf8'));

const app = express();

app.use(express.json());
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiDocument));

app.get('/api/health', async (req, res) => {
  try {
    await db.one('SELECT 1 AS ok');
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch {
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

app.post('/api/links', async (req, res) => {
  if (!req.is('application/json') || !req.body || typeof req.body !== 'object') {
    return res.status(400).json({
      error: 'BAD_REQUEST',
      message: 'Запит повинен містити тіло у форматі JSON (Content-Type: application/json).',
    });
  }

  const { url, alias } = req.body;

  if (!isValidHttpUrl(url)) {
    return res.status(400).json({
      error: 'BAD_REQUEST',
      message: 'Поле "url" є обов’язковим і повинно містити коректну http або https адресу.',
    });
  }

  if (alias !== undefined && alias !== null && alias !== '') {
    const aliasError = validateAlias(alias);
    if (aliasError) {
      return res.status(400).json({
        error: 'BAD_REQUEST',
        message: aliasError,
      });
    }

    try {
      const created = await db.one(
        `INSERT INTO links (code, original_url)
         VALUES ($1, $2)
         RETURNING code, original_url, clicks, created_at`,
        [alias, url.trim()]
      );
      return res
        .status(201)
        .location(`/api/links/${created.code}`)
        .json(formatLinkResponse(created));
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({
          error: 'CONFLICT',
          message: `Alias "${alias}" уже використовується іншим посиланням.`,
        });
      }
      throw err;
    }
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateShortCode();
    try {
      const created = await db.one(
        `INSERT INTO links (code, original_url)
         VALUES ($1, $2)
         RETURNING code, original_url, clicks, created_at`,
        [code, url.trim()]
      );
      return res
        .status(201)
        .location(`/api/links/${created.code}`)
        .json(formatLinkResponse(created));
    } catch (err) {
      if (err.code !== '23505') {
        throw err;
      }
    }
  }

  return res.status(500).json({
    error: 'INTERNAL_SERVER_ERROR',
    message: 'Не вдалося згенерувати унікальний код після кількох спроб.',
  });
});

app.get('/api/links', async (req, res) => {
  const rows = await db.any(
    `SELECT code, original_url, clicks, created_at
     FROM links
     ORDER BY created_at DESC`
  );
  res.status(200).json(rows.map(formatLinkResponse));
});

app.get('/api/links/:code', async (req, res) => {
  const row = await db.oneOrNone(
    `SELECT code, original_url, clicks, created_at
     FROM links
     WHERE code = $1`,
    [req.params.code]
  );

  if (!row) {
    return res.status(404).json({
      error: 'NOT_FOUND',
      message: `Посилання з кодом "${req.params.code}" не знайдено.`,
    });
  }

  res.status(200).json(formatLinkResponse(row));
});

app.patch('/api/links/:code', async (req, res) => {
  if (!req.is('application/json') || !req.body || typeof req.body !== 'object') {
    return res.status(400).json({
      error: 'BAD_REQUEST',
      message: 'Запит повинен містити тіло у форматі JSON (Content-Type: application/json).',
    });
  }

  const { url } = req.body;

  if (!isValidHttpUrl(url)) {
    return res.status(400).json({
      error: 'BAD_REQUEST',
      message: 'Поле "url" є обов’язковим і повинно містити коректну http або https адресу.',
    });
  }

  const updated = await db.oneOrNone(
    `UPDATE links
     SET original_url = $1
     WHERE code = $2
     RETURNING code, original_url, clicks, created_at`,
    [url.trim(), req.params.code]
  );

  if (!updated) {
    return res.status(404).json({
      error: 'NOT_FOUND',
      message: `Посилання з кодом "${req.params.code}" не знайдено.`,
    });
  }

  res.status(200).json(formatLinkResponse(updated));
});

app.delete('/api/links/:code', async (req, res) => {
  const deleted = await db.oneOrNone(
    `DELETE FROM links
     WHERE code = $1
     RETURNING code`,
    [req.params.code]
  );

  if (!deleted) {
    return res.status(404).json({
      error: 'NOT_FOUND',
      message: `Посилання з кодом "${req.params.code}" не знайдено.`,
    });
  }

  res.status(204).send();
});

app.get('/:code', async (req, res) => {
  const row = await db.oneOrNone(
    `UPDATE links
     SET clicks = clicks + 1
     WHERE code = $1
     RETURNING original_url`,
    [req.params.code]
  );

  if (!row) {
    return res.status(404).json({
      error: 'NOT_FOUND',
      message: `Коротке посилання "${req.params.code}" не знайдено.`,
    });
  }

  res.redirect(302, row.original_url);
});

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: 'BAD_REQUEST',
      message: 'Некоректний синтаксис JSON у тілі запиту.',
    });
  }
  console.error(err);
  res.status(500).json({
    error: 'INTERNAL_SERVER_ERROR',
    message: 'Внутрішня помилка сервера.',
  });
});

export default app;
