'use strict';

function getQueryParam(req, name) {
  if (req.query && req.query[name] !== undefined) {
    const val = req.query[name];
    return Array.isArray(val) ? String(val[0]) : String(val);
  }
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    const val = url.searchParams.get(name);
    return val === null ? '' : val;
  } catch {
    return '';
  }
}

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
  let totalLength = 0;
  for await (const chunk of req) {
    totalLength += chunk.length;
    if (totalLength > 16 * 1024) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function summarizeRatings(rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return { count: 0, average: null };
  }
  let sum = 0;
  let count = 0;
  for (const row of rows) {
    const val = Number(row.rating);
    if (Number.isFinite(val) && val >= 1 && val <= 5) {
      sum += val;
      count += 1;
    }
  }
  if (count === 0) return { count: 0, average: null };
  return {
    count,
    average: Math.round((sum / count) * 10) / 10,
  };
}

function formatReview(row) {
  return {
    id: row.id,
    recipeId: row.recipe_id,
    authorName: typeof row.author_name === 'string' ? row.author_name : 'Home Cook',
    rating: Number(row.rating),
    comment: typeof row.comment === 'string' ? row.comment : '',
    createdAt: row.created_at,
  };
}

async function supabaseRequest(pathAndQuery, { method = 'GET', body = null, prefer = '' } = {}) {
  const baseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const apiKey = (process.env.SUPABASE_PUBLISHABLE_KEY || '').trim();

  if (!baseUrl || !apiKey) {
    const err = new Error('Reviews database is not configured.');
    err.statusCode = 500;
    throw err;
  }

  const headers = {
    apikey: apiKey,
    Accept: 'application/json',
  };
  if (body !== null) {
    headers['Content-Type'] = 'application/json';
  }
  if (prefer) {
    headers.Prefer = prefer;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(`${baseUrl}/rest/v1/${pathAndQuery}`, {
      method,
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const text = await response.text();
    let parsed = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = null;
      }
    }

    if (!response.ok) {
      const err = new Error(
        (parsed && (parsed.message || parsed.hint || parsed.error)) ||
          `Database request failed (${response.status}).`
      );
      err.statusCode = response.status >= 400 && response.status < 500 ? 400 : 502;
      throw err;
    }

    return parsed;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchRecipeSummary(recipeId) {
  const rows = await supabaseRequest(
    `recipe_reviews?select=rating&recipe_id=eq.${recipeId}&limit=1000`
  );
  return summarizeRatings(rows);
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed. Use GET or POST.' });
  }

  try {
    if (req.method === 'GET') {
      const rawRecipeIds = getQueryParam(req, 'recipeIds').trim();
      const rawRecipeId = getQueryParam(req, 'recipeId').trim();

      // Batch rating summaries for recipe grid cards
      if (rawRecipeIds) {
        const ids = Array.from(
          new Set(
            rawRecipeIds
              .split(',')
              .map((s) => s.trim())
              .filter((s) => /^\d+$/.test(s))
          )
        ).slice(0, 30);

        if (ids.length === 0) {
          return res.status(200).json({ summaries: {} });
        }

        const rows = await supabaseRequest(
          `recipe_reviews?select=recipe_id,rating&recipe_id=in.(${ids.join(',')})&limit=2000`
        );

        const grouped = new Map();
        for (const row of Array.isArray(rows) ? rows : []) {
          const key = String(row.recipe_id);
          if (!grouped.has(key)) grouped.set(key, []);
          grouped.get(key).push(row);
        }

        const summaries = {};
        for (const id of ids) {
          summaries[id] = summarizeRatings(grouped.get(id) || []);
        }

        return res.status(200).json({ summaries });
      }

      // Single recipe reviews + summary
      if (!/^\d+$/.test(rawRecipeId)) {
        return res.status(400).json({ error: 'Expected a valid numeric recipeId.' });
      }

      const [reviewRows, summary] = await Promise.all([
        supabaseRequest(
          `recipe_reviews?select=id,recipe_id,author_name,rating,comment,created_at&recipe_id=eq.${rawRecipeId}&order=created_at.desc&limit=50`
        ),
        fetchRecipeSummary(rawRecipeId),
      ]);

      return res.status(200).json({
        reviews: Array.isArray(reviewRows) ? reviewRows.map(formatReview) : [],
        summary,
      });
    }

    // POST: add a new star rating + comment
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      if (err && err.message === 'PAYLOAD_TOO_LARGE') {
        return res.status(413).json({ error: 'Request payload is too large.' });
      }
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }

    const recipeIdStr = String(body.recipeId ?? '').trim();
    if (!/^\d+$/.test(recipeIdStr) || Number(recipeIdStr) <= 0) {
      return res.status(400).json({ error: 'A valid numeric recipeId is required.' });
    }
    const recipeId = Number(recipeIdStr);

    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Please select a star rating from 1 to 5.' });
    }

    const rawAuthor = typeof body.authorName === 'string' ? body.authorName.trim() : '';
    const authorName = (rawAuthor || 'Home Cook').slice(0, 50);

    const comment = typeof body.comment === 'string' ? body.comment.trim() : '';
    if (!comment) {
      return res.status(400).json({ error: 'Please write a short comment before posting.' });
    }
    if (comment.length > 600) {
      return res.status(400).json({ error: 'Comments must be 600 characters or fewer.' });
    }

    const inserted = await supabaseRequest('recipe_reviews?select=id,recipe_id,author_name,rating,comment,created_at', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        recipe_id: recipeId,
        author_name: authorName,
        rating,
        comment,
      },
    });

    const createdRow = Array.isArray(inserted) ? inserted[0] : inserted;
    const summary = await fetchRecipeSummary(recipeIdStr);

    return res.status(201).json({
      review: createdRow ? formatReview(createdRow) : null,
      summary,
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      return res.status(504).json({ error: 'Reviews service timed out. Please try again.' });
    }
    const status = err && err.statusCode ? err.statusCode : 502;
    return res.status(status).json({
      error: (err && err.message) || 'Could not process review right now. Please try again.',
    });
  }
};
