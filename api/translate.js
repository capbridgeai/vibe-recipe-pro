'use strict';

const ALLOWED_TARGETS = new Set(['en', 'my']);
const ALLOWED_SOURCES = new Set(['auto', 'en', 'my']);
const MAX_ITEMS = 60;
const MAX_ITEM_LENGTH = 800;
const MAX_CHUNK_CHARS = 1600;

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body);
  }
  if (Buffer.isBuffer(req.body)) {
    return JSON.parse(req.body.toString('utf8'));
  }

  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 32 * 1024) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function translateSingle(text, from, to) {
  const clean = text.trim();
  if (!clean) return text;

  const url = new URL('https://translate.googleapis.com/translate_a/single');
  url.searchParams.set('client', 'gtx');
  url.searchParams.set('sl', from);
  url.searchParams.set('tl', to);
  url.searchParams.set('dt', 't');
  url.searchParams.set('q', clean);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0',
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Translation upstream returned ${response.status}`);
    }
    const data = await response.json();
    if (!Array.isArray(data) || !Array.isArray(data[0])) {
      throw new Error('Unexpected translation response');
    }
    return data[0]
      .map((segment) => (Array.isArray(segment) && typeof segment[0] === 'string' ? segment[0] : ''))
      .join('');
  } finally {
    clearTimeout(timeout);
  }
}

async function translateChunk(items, from, to) {
  if (items.length === 0) return [];
  if (items.length === 1) {
    return [await translateSingle(items[0], from, to)];
  }

  const normalized = items.map((s) => s.replace(/\r?\n+/g, ' ').trim());
  const joined = normalized.join('\n');
  const translated = await translateSingle(joined, from, to);
  const split = translated.split(/\r?\n/);

  if (split.length === items.length) {
    return split.map((s, idx) => s.trim() || items[idx]);
  }

  // Fallback to individual translation if line boundaries shifted
  return Promise.all(
    normalized.map((item) => translateSingle(item, from, to).catch(() => item))
  );
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    if (err && err.message === 'PAYLOAD_TOO_LARGE') {
      return res.status(413).json({ error: 'Translation request is too large.' });
    }
    return res.status(400).json({ error: 'Invalid JSON body.' });
  }

  const to = String(body.to || '').trim().toLowerCase();
  const from = String(body.from || 'auto').trim().toLowerCase();

  if (!ALLOWED_TARGETS.has(to)) {
    return res.status(400).json({ error: 'Unsupported target language. Use "en" or "my".' });
  }
  if (!ALLOWED_SOURCES.has(from)) {
    return res.status(400).json({ error: 'Unsupported source language.' });
  }
  if (!Array.isArray(body.texts) || body.texts.length === 0) {
    return res.status(400).json({ error: 'Expected a non-empty texts array.' });
  }

  const texts = body.texts
    .slice(0, MAX_ITEMS)
    .map((item) => (typeof item === 'string' ? item.slice(0, MAX_ITEM_LENGTH) : ''));

  if (from === to) {
    return res.status(200).json({ translations: texts });
  }

  try {
    // Group into character-bounded chunks for fast batch translation
    const chunks = [];
    let current = [];
    let currentLen = 0;

    for (const text of texts) {
      const len = text.length + 1;
      if (current.length > 0 && currentLen + len > MAX_CHUNK_CHARS) {
        chunks.push(current);
        current = [];
        currentLen = 0;
      }
      current.push(text);
      currentLen += len;
    }
    if (current.length > 0) chunks.push(current);

    const translatedChunks = await Promise.all(
      chunks.map((chunk) => translateChunk(chunk, from, to))
    );

    const translations = translatedChunks.flat();
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ translations });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      return res.status(504).json({ error: 'Translation timed out.' });
    }
    return res.status(502).json({ error: 'Unable to translate right now.' });
  }
};
