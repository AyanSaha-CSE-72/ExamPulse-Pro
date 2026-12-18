import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCHEMAS, matchesUnique, validateDocument } from './schemas.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.EXAMPULSE_DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const EMPTY = Object.fromEntries(Object.keys(SCHEMAS).map((c) => [c, []]));

let db = load();
let saveTimer = null;

function load() {
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    return { ...structuredClone(EMPTY), ...JSON.parse(raw) };
  } catch {
    return structuredClone(EMPTY);
  }
}

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
  }, 25);
}

function collection(name) {
  if (!(name in SCHEMAS)) throw new Error(`Unknown collection "${name}"`);
  if (!db[name]) db[name] = [];
  return db[name];
}

export function list(name) {
  return collection(name);
}

export function findById(name, id) {
  return collection(name).find((d) => d.id === id) || null;
}

export function upsertMany(name, items) {
  const col = collection(name);
  const schema = SCHEMAS[name];
  const saved = [];
  for (const item of items) {
    const errors = validateDocument(name, item);
    if (errors.length) {
      const err = new Error(`Validation failed for ${schema.label}: ${errors.join('; ')}`);
      err.status = 400;
      throw err;
    }
    // unique index enforcement (last write wins)
    for (const key of schema.unique) {
      for (let i = col.length - 1; i >= 0; i--) {
        const existing = col[i];
        if (existing.id !== item.id && matchesUnique(existing, item, key)) col.splice(i, 1);
      }
    }
    const idx = col.findIndex((d) => d.id === item.id);
    if (idx === -1) col.push(item);
    else col[idx] = item;
    saved.push(item);
  }
  persist();
  return saved;
}

export function remove(name, id) {
  const col = collection(name);
  const idx = col.findIndex((d) => d.id === id);
  if (idx !== -1) {
    col.splice(idx, 1);
    persist();
  }
  return idx !== -1;
}

export function updateFields(name, id, patch) {
  const doc = findById(name, id);
  if (!doc) return null;
  Object.assign(doc, patch);
  persist();
  return doc;
}

export function stats() {
  return Object.fromEntries(Object.keys(SCHEMAS).map((c) => [c, collection(c).length]));
}

export { DB_FILE };
