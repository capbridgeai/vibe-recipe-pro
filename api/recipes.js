'use strict';

const SPOONACULAR_BASE = 'https://api.spoonacular.com';

const ALLOWED_DIETS = new Set([
  'gluten free',
  'ketogenic',
  'vegetarian',
  'lacto-vegetarian',
  'ovo-vegetarian',
  'vegan',
  'pescetarian',
  'paleo',
  'primal',
  'low fodmap',
  'whole30',
]);

const ALLOWED_CUISINES = new Set([
  'african',
  'asian',
  'american',
  'british',
  'cajun',
  'caribbean',
  'chinese',
  'eastern european',
  'european',
  'french',
  'german',
  'greek',
  'indian',
  'irish',
  'italian',
  'japanese',
  'jewish',
  'korean',
  'latin american',
  'mediterranean',
  'mexican',
  'middle eastern',
  'nordic',
  'southern',
  'spanish',
  'thai',
  'vietnamese',
]);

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

function sanitizeHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Ignore invalid URLs
  }
  return '';
}

function stripHtml(html) {
  if (!html || typeof html !== 'string') return '';
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractNutrition(nutrition) {
  const nutrients = Array.isArray(nutrition && nutrition.nutrients)
    ? nutrition.nutrients
    : [];
  const wanted = ['Calories', 'Protein', 'Carbohydrates', 'Fat'];
  return wanted
    .map((targetName) => {
      const match = nutrients.find(
        (n) => n && typeof n.name === 'string' && n.name.toLowerCase() === targetName.toLowerCase()
      );
      if (!match || typeof match.amount !== 'number') return null;
      return {
        name: targetName,
        amount: Math.round(match.amount),
        unit: typeof match.unit === 'string' ? match.unit : '',
      };
    })
    .filter(Boolean);
}

function extractSteps(data) {
  if (Array.isArray(data.analyzedInstructions) && data.analyzedInstructions.length > 0) {
    const steps = [];
    for (const block of data.analyzedInstructions) {
      if (!block || !Array.isArray(block.steps)) continue;
      for (const s of block.steps) {
        const text = typeof s.step === 'string' ? s.step.trim() : '';
        if (text) {
          steps.push({
            number: steps.length + 1,
            step: text,
          });
        }
      }
    }
    if (steps.length > 0) return steps;
  }

  const plain = stripHtml(data.instructions);
  if (!plain) return [];
  return plain
    .split(/(?:\r?\n)+|(?<=\.)\s+(?=[A-Z])/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((step, index) => ({ number: index + 1, step }));
}

function formatRecipeSummary(item) {
  return {
    id: item.id,
    title: typeof item.title === 'string' ? item.title : 'Untitled Recipe',
    image: sanitizeHttpUrl(item.image),
    readyInMinutes: typeof item.readyInMinutes === 'number' ? item.readyInMinutes : null,
    servings: typeof item.servings === 'number' ? item.servings : null,
    diets: Array.isArray(item.diets) ? item.diets.slice(0, 4) : [],
    dishTypes: Array.isArray(item.dishTypes) ? item.dishTypes.slice(0, 3) : [],
    cuisines: Array.isArray(item.cuisines) ? item.cuisines.slice(0, 3) : [],
    sourceUrl: sanitizeHttpUrl(item.sourceUrl || item.spoonacularSourceUrl),
  };
}

function formatRecipeDetail(data) {
  const ingredients = Array.isArray(data.extendedIngredients)
    ? data.extendedIngredients
        .map((ing) => ({
          id: ing.id || null,
          original: typeof ing.original === 'string' ? ing.original.trim() : '',
          name: typeof ing.name === 'string' ? ing.name.trim() : '',
        }))
        .filter((ing) => ing.original || ing.name)
    : [];

  return {
    id: data.id,
    title: typeof data.title === 'string' ? data.title : 'Untitled Recipe',
    image: sanitizeHttpUrl(data.image),
    readyInMinutes: typeof data.readyInMinutes === 'number' ? data.readyInMinutes : null,
    servings: typeof data.servings === 'number' ? data.servings : null,
    diets: Array.isArray(data.diets) ? data.diets : [],
    dishTypes: Array.isArray(data.dishTypes) ? data.dishTypes : [],
    cuisines: Array.isArray(data.cuisines) ? data.cuisines : [],
    sourceName: typeof data.sourceName === 'string' ? data.sourceName : '',
    sourceUrl: sanitizeHttpUrl(data.sourceUrl || data.spoonacularSourceUrl),
    summary: stripHtml(data.summary),
    ingredients,
    steps: extractSteps(data),
    nutrition: extractNutrition(data.nutrition),
  };
}

async function fetchSpoonacular(url, apiKey) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    return await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'x-api-key': apiKey,
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

function handleUpstreamError(status, res) {
  if (status === 401 || status === 403) {
    return res.status(401).json({
      error: 'Spoonacular rejected the API key. Double-check your SPOONACULAR_API_KEY environment variable.',
    });
  }
  if (status === 402) {
    return res.status(402).json({
      error: 'Your Spoonacular daily API quota has been reached. Try again tomorrow or upgrade your Spoonacular plan.',
    });
  }
  if (status === 404) {
    return res.status(404).json({
      error: 'Recipe not found.',
    });
  }
  if (status === 429) {
    return res.status(429).json({
      error: 'Too many requests right now. Please wait a few seconds and try again.',
    });
  }
  return res.status(502).json({
    error: 'Unable to reach Spoonacular right now. Please try again shortly.',
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed. Only GET requests are supported.' });
  }

  const apiKey = (process.env.SPOONACULAR_API_KEY || '').trim();
  if (!apiKey || apiKey === 'your_spoonacular_api_key_here') {
    return res.status(500).json({
      error:
        'SPOONACULAR_API_KEY is not configured. Add your real Spoonacular key to .env locally or in Vercel Environment Variables.',
    });
  }

  const rawId = getQueryParam(req, 'id').trim();

  try {
    // Mode 1: Single recipe detail lookup (?id=12345)
    if (rawId) {
      if (!/^\d+$/.test(rawId)) {
        return res.status(400).json({ error: 'Invalid recipe id. Expected a numeric ID.' });
      }

      const detailUrl = new URL(`${SPOONACULAR_BASE}/recipes/${rawId}/information`);
      detailUrl.searchParams.set('includeNutrition', 'true');

      const upstream = await fetchSpoonacular(detailUrl.toString(), apiKey);
      if (!upstream.ok) {
        return handleUpstreamError(upstream.status, res);
      }

      const data = await upstream.json();
      res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
      return res.status(200).json({ recipe: formatRecipeDetail(data) });
    }

    // Mode 2: Recipe search
    const query = getQueryParam(req, 'query').trim().slice(0, 100);
    const includeIngredients = getQueryParam(req, 'includeIngredients').trim().slice(0, 200);
    const diet = getQueryParam(req, 'diet').trim().toLowerCase();
    const cuisine = getQueryParam(req, 'cuisine').trim().toLowerCase();
    const rawMaxReadyTime = getQueryParam(req, 'maxReadyTime').trim();
    const rawNumber = getQueryParam(req, 'number').trim();
    const rawOffset = getQueryParam(req, 'offset').trim();

    if (diet && !ALLOWED_DIETS.has(diet)) {
      return res.status(400).json({ error: 'Unsupported diet filter value.' });
    }
    if (cuisine && !ALLOWED_CUISINES.has(cuisine)) {
      return res.status(400).json({ error: 'Unsupported cuisine filter value.' });
    }

    let maxReadyTime = null;
    if (rawMaxReadyTime) {
      if (!/^\d+$/.test(rawMaxReadyTime)) {
        return res.status(400).json({ error: 'maxReadyTime must be a positive integer.' });
      }
      maxReadyTime = Math.min(Math.max(parseInt(rawMaxReadyTime, 10), 5), 300);
    }

    let number = 12;
    if (rawNumber) {
      const parsed = parseInt(rawNumber, 10);
      if (Number.isNaN(parsed) || parsed < 1) {
        return res.status(400).json({ error: 'number must be a positive integer.' });
      }
      number = Math.min(parsed, 24);
    }

    let offset = 0;
    if (rawOffset) {
      const parsed = parseInt(rawOffset, 10);
      if (Number.isNaN(parsed) || parsed < 0) {
        return res.status(400).json({ error: 'offset must be a non-negative integer.' });
      }
      offset = Math.min(parsed, 900);
    }

    const searchUrl = new URL(`${SPOONACULAR_BASE}/recipes/complexSearch`);
    searchUrl.searchParams.set('addRecipeInformation', 'true');
    searchUrl.searchParams.set('instructionsRequired', 'true');
    searchUrl.searchParams.set('number', String(number));
    searchUrl.searchParams.set('offset', String(offset));

    if (query) searchUrl.searchParams.set('query', query);
    if (includeIngredients) searchUrl.searchParams.set('includeIngredients', includeIngredients);
    if (diet) searchUrl.searchParams.set('diet', diet);
    if (cuisine) searchUrl.searchParams.set('cuisine', cuisine);
    if (maxReadyTime !== null) searchUrl.searchParams.set('maxReadyTime', String(maxReadyTime));

    // If no query/filters at all, sort by popularity for inspiring results
    if (!query && !includeIngredients && !diet && !cuisine && maxReadyTime === null) {
      searchUrl.searchParams.set('sort', 'popularity');
    }

    const upstream = await fetchSpoonacular(searchUrl.toString(), apiKey);
    if (!upstream.ok) {
      return handleUpstreamError(upstream.status, res);
    }

    const data = await upstream.json();
    const results = Array.isArray(data.results) ? data.results.map(formatRecipeSummary) : [];

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({
      results,
      totalResults: typeof data.totalResults === 'number' ? data.totalResults : results.length,
      offset: typeof data.offset === 'number' ? data.offset : offset,
      number: typeof data.number === 'number' ? data.number : number,
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      return res.status(504).json({ error: 'Spoonacular took too long to respond. Please try again.' });
    }
    return res.status(502).json({ error: 'Failed to connect to Spoonacular API. Please try again.' });
  }
};
