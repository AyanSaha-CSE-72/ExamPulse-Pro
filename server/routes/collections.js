import { Router } from 'express';
import { SCHEMAS } from '../schemas.js';
import { list, upsertMany, remove, findById } from '../db.js';

const router = Router();

router.get('/:collection', (req, res) => {
  const name = req.params.collection;
  if (!SCHEMAS[name]) return res.status(404).json({ error: `Unknown collection "${name}"` });
  res.json({ items: list(name) });
});

router.get('/:collection/:id', (req, res) => {
  const name = req.params.collection;
  if (!SCHEMAS[name]) return res.status(404).json({ error: `Unknown collection "${name}"` });
  const item = findById(name, req.params.id);
  if (!item) return res.status(404).json({ error: 'Not found' });
  res.json({ item });
});

/** PUT /api/:collection/batch  { items: [...] } – upsert by id, validates against the schema */
router.put('/:collection/batch', (req, res) => {
  const name = req.params.collection;
  if (!SCHEMAS[name]) return res.status(404).json({ error: `Unknown collection "${name}"` });
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  try {
    const saved = upsertMany(name, items);
    res.json({ ok: true, saved: saved.length });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

router.delete('/:collection/:id', (req, res) => {
  const name = req.params.collection;
  if (!SCHEMAS[name]) return res.status(404).json({ error: `Unknown collection "${name}"` });
  const ok = remove(name, req.params.id);
  res.json({ ok });
});

export default router;
