import express from 'express';
import cors from 'cors';
import { SCHEMAS } from './schemas.js';
import { stats, DB_FILE } from './db.js';
import collectionsRouter from './routes/collections.js';
import smsRouter from './routes/sms.js';

const app = express();
app.use(cors({ origin: true, credentials: false }));
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'ExamPulse Pro API', version: '1.0.0', store: 'json-file', collections: Object.keys(SCHEMAS), counts: stats(), time: new Date().toISOString() });
});

app.use('/api', collectionsRouter);
app.use('/api/sms', smsRouter);

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

const PORT = Number(process.env.PORT) || 4000;
app.listen(PORT, () => {
  console.log(`ExamPulse Pro API listening on http://localhost:${PORT}/api  (data file: ${DB_FILE})`);
});
