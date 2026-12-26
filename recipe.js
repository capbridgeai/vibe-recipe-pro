'use strict';

(() => {
  const PAGE_SIZE = 12;
  const QUICK_MEAL_MAX_MINUTES = 30;
  const API_ENDPOINT = '/api/recipes';
  const REVIEWS_ENDPOINT = '/api/reviews';
  const AUTHOR_STORAGE_KEY = 'smart_recipe_author_name';
  const RATING_LABELS = {
    1: '1 star — Needs work',
    2: '2 stars — Fair',
    3: '3 stars — Good',
    4: '4 stars — Really tasty',
    5: '5 stars — Loved it!',
  };
  const FALLBACK_IMAGE =
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250">' +
        '<rect width="400" height="250" fill="#f4efe6"/>' +
        '<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#8b7d6b" font-family="sans-serif" font-size="18">No photo available</text>' +
      '</svg>'
    );

  // DOM elements
  const searchForm = document.getElementById('searchForm');
  const queryInput = document.getElementById('queryInput');
  const ingredientsInput = document.getElementById('ingredientsInput');
  const dietSelect = document.getElementById('dietSelect');
  const cuisineSelect = document.getElementById('cuisineSelect');
  const maxTimeSelect = document.getElementById('maxTimeSelect');
  const searchBtn = document.getElementById('searchBtn');
  const resetBtn = document.getElementById('resetBtn');
  const emptyResetBtn = document.getElementById('emptyResetBtn');
  const retryBtn = document.getElementById('retryBtn');
  const loadMoreWrap = document.getElementById('loadMoreWrap');
  const loadMoreBtn = document.getElementById('loadMoreBtn');
  const resultsHeading = document.getElementById('resultsHeading');
  const resultsStatus = document.getElementById('resultsStatus');
  const errorBanner = document.getElementById('errorBanner');
  const errorTitle = document.getElementById('errorTitle');
  const errorMessage = document.getElementById('errorMessage');
  const recipeGrid = document.getElementById('recipeGrid');
  const emptyState = document.getElementById('emptyState');
  const chipButtons = document.querySelectorAll('.chip');
  const recipeDialog = document.getElementById('recipeDialog');
  const dialogTitle = document.getElementById('dialogTitle');
  const dialogBody = document.getElementById('dialogBody');
  const dialogCloseBtn = document.getElementById('dialogCloseBtn');

  // Application state
  const state = {
    offset: 0,
    totalResults: 0,
    loadedCount: 0,
    isLoading: false,
    searchController: null,
    detailController: null,
    reviewsController: null,
    detailCache: new Map(),
    ratingSummaries: new Map(),
    cardRatingEls: new Map(),
  };

  // --- Modern Dialog Top-Layer Exit & Light-Dismiss Fallbacks ---
  let supportsDisplayTransition;
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
      return false;
    }
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
  }

  async function closeRecipeDialog() {
    if (!recipeDialog.open) return;
    if (state.detailController) {
      state.detailController.abort();
      state.detailController = null;
    }
    if (state.reviewsController) {
      state.reviewsController.abort();
      state.reviewsController = null;
    }
    if (!supportsTopLayerExit()) {
      recipeDialog.setAttribute('data-closing', '');
      const animations = recipeDialog.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((resolve) => setTimeout(resolve, 600)),
        ]);
      }
      if (!recipeDialog.hasAttribute('data-closing')) return;
      recipeDialog.removeAttribute('data-closing');
    }
    recipeDialog.close();
  }

  // Fallback light-dismiss for browsers without native closedby="any" support
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    recipeDialog.addEventListener('click', (event) => {
      if (event.target !== recipeDialog) return;
      const rect = recipeDialog.getBoundingClientRect();
      const clickedInside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!clickedInside) {
        closeRecipeDialog();
      }
    });
  }

  recipeDialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeRecipeDialog();
  });

  dialogCloseBtn.addEventListener('click', () => {
    closeRecipeDialog();
  });

  // --- Helpers ---
  function getFilterValues() {
    return {
      query: queryInput.value.trim(),
      includeIngredients: ingredientsInput.value.trim(),
      diet: dietSelect.value,
      cuisine: cuisineSelect.value,
      maxReadyTime: maxTimeSelect.value,
    };
  }

  function hasActiveFilters(filters) {
    return Boolean(
      filters.query ||
        filters.includeIngredients ||
        filters.diet ||
        filters.cuisine ||
        filters.maxReadyTime
    );
  }

  function buildHeading(filters) {
    if (filters.query) return `Results for “${filters.query}”`;
    if (filters.includeIngredients) return `Recipes with ${filters.includeIngredients}`;
    if (filters.cuisine) {
      const label = cuisineSelect.options[cuisineSelect.selectedIndex]?.textContent || filters.cuisine;
      return `${label} recipes`;
    }
    if (filters.diet) {
      const label = dietSelect.options[dietSelect.selectedIndex]?.textContent || filters.diet;
      return `${label} recipes`;
    }
    if (filters.maxReadyTime) return `Ready in ${filters.maxReadyTime} minutes or less`;
    return 'Popular recipes';
  }

  function showError(title, message) {
    errorTitle.textContent = title;
    errorMessage.textContent = message;
    errorBanner.hidden = false;
  }

  function clearError() {
    errorBanner.hidden = true;
  }

  function renderSkeletons(count = 6) {
    recipeGrid.replaceChildren();
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < count; i += 1) {
      const card = document.createElement('div');
      card.className = 'skeleton-card';
      card.setAttribute('aria-hidden', 'true');

      const media = document.createElement('div');
      media.className = 'skeleton-box skeleton-media';

      const body = document.createElement('div');
      body.className = 'skeleton-body';

      const line1 = document.createElement('div');
      line1.className = 'skeleton-box skeleton-line';
      const line2 = document.createElement('div');
      line2.className = 'skeleton-box skeleton-line short';
      const btnLine = document.createElement('div');
      btnLine.className = 'skeleton-box skeleton-line btn-line';

      body.append(line1, line2, btnLine);
      card.append(media, body);
      fragment.appendChild(card);
    }
    recipeGrid.appendChild(fragment);
  }

  function createRecipeCard(recipe) {
    const isQuickMeal =
      typeof recipe.readyInMinutes === 'number' &&
      recipe.readyInMinutes > 0 &&
      recipe.readyInMinutes <= QUICK_MEAL_MAX_MINUTES;

    const article = document.createElement('article');
    article.className = isQuickMeal ? 'recipe-card is-quick-meal' : 'recipe-card';

    const media = document.createElement('div');
    media.className = 'card-media';

    const img = document.createElement('img');
    img.src = recipe.image || FALLBACK_IMAGE;
    img.alt = recipe.title;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => {
      if (img.src !== FALLBACK_IMAGE) img.src = FALLBACK_IMAGE;
    });
    media.appendChild(img);

    if (isQuickMeal) {
      const quickBadge = document.createElement('span');
      quickBadge.className = 'card-quick-badge';
      quickBadge.textContent = '⚡ Quick Meal';
      media.appendChild(quickBadge);
    }

    if (typeof recipe.readyInMinutes === 'number') {
      const timePill = document.createElement('span');
      timePill.className = 'card-time-pill';
      timePill.textContent = `${recipe.readyInMinutes} min`;
      media.appendChild(timePill);
    }

    const body = document.createElement('div');
    body.className = 'card-body';

    const title = document.createElement('h3');
    title.className = 'card-title';
    title.textContent = recipe.title;

    const meta = document.createElement('div');
    meta.className = 'card-meta';

    const metaText = document.createElement('span');
    const metaParts = [];
    if (typeof recipe.servings === 'number') {
      metaParts.push(`${recipe.servings} serving${recipe.servings === 1 ? '' : 's'}`);
    }
    if (Array.isArray(recipe.cuisines) && recipe.cuisines.length > 0) {
      metaParts.push(recipe.cuisines[0]);
    }
    metaText.textContent = metaParts.join(' · ') || 'Full recipe & instructions';

    const ratingBadge = document.createElement('span');
    ratingBadge.className = 'card-rating is-unrated';
    updateCardRatingBadge(ratingBadge, state.ratingSummaries.get(String(recipe.id)));
    state.cardRatingEls.set(String(recipe.id), ratingBadge);

    meta.append(metaText, ratingBadge);

    body.append(title, meta);

    if (Array.isArray(recipe.diets) && recipe.diets.length > 0) {
      const tags = document.createElement('div');
      tags.className = 'tag-list';
      for (const diet of recipe.diets.slice(0, 3)) {
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = diet;
        tags.appendChild(tag);
      }
      body.appendChild(tags);
    }

    const footer = document.createElement('div');
    footer.className = 'card-footer';

    const viewBtn = document.createElement('button');
    viewBtn.type = 'button';
    viewBtn.className = 'btn btn-secondary card-action';
    viewBtn.textContent = 'View Recipe';
    viewBtn.addEventListener('click', () => openRecipeDetails(recipe));

    footer.appendChild(viewBtn);
    body.appendChild(footer);
    article.append(media, body);
    return article;
  }

  function updateLoadMoreVisibility() {
    const hasMore = state.loadedCount > 0 && state.loadedCount < state.totalResults;
    loadMoreWrap.hidden = !hasMore;
    if (hasMore) {
      const remaining = state.totalResults - state.loadedCount;
      loadMoreBtn.textContent = `Load more recipes (${remaining.toLocaleString()} left)`;
    }
  }

  // --- API Calls ---
  async function fetchRecipes({ append = false } = {}) {
    if (state.searchController) {
      state.searchController.abort();
    }
    const controller = new AbortController();
    state.searchController = controller;

    const filters = getFilterValues();
    const nextOffset = append ? state.offset + PAGE_SIZE : 0;

    state.isLoading = true;
    clearError();
    emptyState.hidden = true;
    recipeGrid.setAttribute('aria-busy', 'true');

    if (!append) {
      resultsHeading.textContent = buildHeading(filters);
      resultsStatus.textContent = 'Searching Spoonacular recipes…';
      loadMoreWrap.hidden = true;
      searchBtn.disabled = true;
      renderSkeletons(6);
    } else {
      loadMoreBtn.disabled = true;
      loadMoreBtn.textContent = 'Loading more…';
    }

    const params = new URLSearchParams();
    params.set('number', String(PAGE_SIZE));
    params.set('offset', String(nextOffset));
    if (filters.query) params.set('query', filters.query);
    if (filters.includeIngredients) params.set('includeIngredients', filters.includeIngredients);
    if (filters.diet) params.set('diet', filters.diet);
    if (filters.cuisine) params.set('cuisine', filters.cuisine);
    if (filters.maxReadyTime) params.set('maxReadyTime', filters.maxReadyTime);

    try {
      const response = await fetch(`${API_ENDPOINT}?${params.toString()}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });

      let payload;
      try {
        payload = await response.json();
      } catch {
        throw new Error(
          'Received a non-JSON response from /api/recipes. Run locally with "npx vercel dev" or deploy on Vercel so serverless functions are active.'
        );
      }

      if (!response.ok) {
        throw new Error(payload?.error || `Request failed with status ${response.status}.`);
      }

      const recipes = Array.isArray(payload.results) ? payload.results : [];
      state.offset = nextOffset;
      state.totalResults = typeof payload.totalResults === 'number' ? payload.totalResults : recipes.length;

      if (!append) {
        recipeGrid.replaceChildren();
        state.cardRatingEls.clear();
        state.loadedCount = 0;
      }

      const fragment = document.createDocumentFragment();
      for (const recipe of recipes) {
        fragment.appendChild(createRecipeCard(recipe));
      }
      recipeGrid.appendChild(fragment);
      state.loadedCount += recipes.length;

      // Load shared community star ratings for visible cards in the background
      fetchBatchRatings(recipes.map((r) => r.id));

      if (state.loadedCount === 0) {
        emptyState.hidden = false;
        resultsStatus.textContent = '0 recipes found';
      } else {
        const totalLabel = state.totalResults.toLocaleString();
        resultsStatus.textContent = `Showing ${state.loadedCount} of ${totalLabel} recipe${
          state.totalResults === 1 ? '' : 's'
        }`;
      }

      updateLoadMoreVisibility();
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (!append) {
        recipeGrid.replaceChildren();
        resultsStatus.textContent = 'Unable to load recipes';
      }
      showError('Could not load recipes', err.message || 'Please check your connection and try again.');
    } finally {
      if (state.searchController === controller) {
        state.searchController = null;
        state.isLoading = false;
        recipeGrid.setAttribute('aria-busy', 'false');
        searchBtn.disabled = false;
        loadMoreBtn.disabled = false;
        updateLoadMoreVisibility();
      }
    }
  }

  function renderDialogLoading() {
    dialogBody.replaceChildren();
    const wrap = document.createElement('div');
    wrap.className = 'dialog-loading';

    const spinner = document.createElement('div');
    spinner.className = 'spinner';
    spinner.setAttribute('aria-hidden', 'true');

    const text = document.createElement('p');
    text.textContent = 'Fetching ingredients and step-by-step instructions…';

    wrap.append(spinner, text);
    dialogBody.appendChild(wrap);
  }

  function renderDialogError(message, recipeSummary) {
    dialogBody.replaceChildren();
    const box = document.createElement('div');
    box.className = 'error-banner';

    const content = document.createElement('div');
    content.className = 'error-content';
    const title = document.createElement('strong');
    title.textContent = 'Could not load recipe details';
    const desc = document.createElement('p');
    desc.textContent = message;
    content.append(title, desc);

    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'btn btn-secondary';
    retry.textContent = 'Retry';
    retry.addEventListener('click', () => openRecipeDetails(recipeSummary, { bypassCache: true }));

    box.append(content, retry);
    dialogBody.appendChild(box);
  }

  function renderRecipeDetail(detail) {
    dialogBody.replaceChildren();
    dialogTitle.textContent = detail.title;

    // Top hero section
    const hero = document.createElement('div');
    hero.className = 'detail-hero';

    const img = document.createElement('img');
    img.className = 'detail-image';
    img.src = detail.image || FALLBACK_IMAGE;
    img.alt = detail.title;
    img.addEventListener('error', () => {
      if (img.src !== FALLBACK_IMAGE) img.src = FALLBACK_IMAGE;
    });

    const metaCol = document.createElement('div');
    metaCol.className = 'detail-meta-col';

    const stats = document.createElement('div');
    stats.className = 'detail-stats';
    if (
      typeof detail.readyInMinutes === 'number' &&
      detail.readyInMinutes > 0 &&
      detail.readyInMinutes <= QUICK_MEAL_MAX_MINUTES
    ) {
      const quickPill = document.createElement('span');
      quickPill.className = 'stat-pill is-quick-meal';
      quickPill.textContent = '⚡ Quick Meal';
      stats.appendChild(quickPill);
    }
    if (typeof detail.readyInMinutes === 'number') {
      const pill = document.createElement('span');
      pill.className = 'stat-pill';
      pill.textContent = `⏱ ${detail.readyInMinutes} min`;
      stats.appendChild(pill);
    }
    if (typeof detail.servings === 'number') {
      const pill = document.createElement('span');
      pill.className = 'stat-pill';
      pill.textContent = `🍽 ${detail.servings} serving${detail.servings === 1 ? '' : 's'}`;
      stats.appendChild(pill);
    }
    if (Array.isArray(detail.cuisines) && detail.cuisines.length > 0) {
      const pill = document.createElement('span');
      pill.className = 'stat-pill';
      pill.textContent = detail.cuisines.join(', ');
      stats.appendChild(pill);
    }
    if (stats.childNodes.length > 0) {
      metaCol.appendChild(stats);
    }

    if (Array.isArray(detail.nutrition) && detail.nutrition.length > 0) {
      const nutritionGrid = document.createElement('div');
      nutritionGrid.className = 'nutrition-grid';
      for (const item of detail.nutrition) {
        const box = document.createElement('div');
        box.className = 'nutrition-box';
        const val = document.createElement('span');
        val.className = 'nutrition-value';
        val.textContent = `${item.amount}${item.unit ? ` ${item.unit}` : ''}`;
        const label = document.createElement('span');
        label.className = 'nutrition-label';
        label.textContent = item.name === 'Carbohydrates' ? 'Carbs' : item.name;
        box.append(val, label);
        nutritionGrid.appendChild(box);
      }
      metaCol.appendChild(nutritionGrid);
    }

    if (Array.isArray(detail.diets) && detail.diets.length > 0) {
      const tags = document.createElement('div');
      tags.className = 'tag-list';
      for (const diet of detail.diets) {
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = diet;
        tags.appendChild(tag);
      }
      metaCol.appendChild(tags);
    }

    if (detail.summary) {
      const summary = document.createElement('p');
      summary.className = 'detail-summary';
      const trimmed =
        detail.summary.length > 260 ? `${detail.summary.slice(0, 257).trimEnd()}…` : detail.summary;
      summary.textContent = trimmed;
      metaCol.appendChild(summary);
    }

    hero.append(img, metaCol);
    dialogBody.appendChild(hero);

    // Ingredients & Instructions columns
    const columns = document.createElement('div');
    columns.className = 'detail-columns';

    const ingSection = document.createElement('section');
    ingSection.className = 'detail-section';
    const ingHeading = document.createElement('h3');
    ingHeading.textContent = 'Ingredients';
    ingSection.appendChild(ingHeading);

    if (Array.isArray(detail.ingredients) && detail.ingredients.length > 0) {
      const ul = document.createElement('ul');
      ul.className = 'ingredient-list';
      for (const ing of detail.ingredients) {
        const li = document.createElement('li');
        li.className = 'ingredient-item';
        const label = document.createElement('label');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        const text = document.createElement('span');
        text.textContent = ing.original || ing.name;
        label.append(checkbox, text);
        li.appendChild(label);
        ul.appendChild(li);
      }
      ingSection.appendChild(ul);
    } else {
      const p = document.createElement('p');
      p.className = 'detail-summary';
      p.textContent = 'Ingredient list not provided for this recipe.';
      ingSection.appendChild(p);
    }

    const stepsSection = document.createElement('section');
    stepsSection.className = 'detail-section';
    const stepsHeading = document.createElement('h3');
    stepsHeading.textContent = 'Instructions';
    stepsSection.appendChild(stepsHeading);

    if (Array.isArray(detail.steps) && detail.steps.length > 0) {
      const ol = document.createElement('ol');
      ol.className = 'step-list';
      for (const item of detail.steps) {
        const li = document.createElement('li');
        li.className = 'step-item';
        const num = document.createElement('span');
        num.className = 'step-num';
        num.textContent = String(item.number);
        const text = document.createElement('span');
        text.textContent = item.step;
        li.append(num, text);
        ol.appendChild(li);
      }
      stepsSection.appendChild(ol);
    } else {
      const p = document.createElement('p');
      p.className = 'detail-summary';
      p.textContent = 'Step-by-step instructions are available on the original recipe page.';
      stepsSection.appendChild(p);
    }

    columns.append(ingSection, stepsSection);
    dialogBody.appendChild(columns);

    // Footer with original source link
    if (detail.sourceUrl || detail.sourceName) {
      const footer = document.createElement('div');
      footer.className = 'detail-footer';

      const credit = document.createElement('span');
      credit.className = 'source-credit';
      credit.textContent = detail.sourceName ? `Source: ${detail.sourceName}` : 'Original recipe';
      footer.appendChild(credit);

      if (detail.sourceUrl) {
        const link = document.createElement('a');
        link.className = 'btn btn-primary';
        link.href = detail.sourceUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Open Full Source Recipe';
        footer.appendChild(link);
      }

      dialogBody.appendChild(footer);
    }

    // Community Star Ratings & Comments section
    dialogBody.appendChild(buildReviewsSection(detail.id));
  }

  function renderStarString(rating) {
    const rounded = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
    return `${'★'.repeat(rounded)}${'☆'.repeat(5 - rounded)}`;
  }

  function formatReviewDate(isoDate) {
    if (!isoDate) return '';
    try {
      return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date(isoDate));
    } catch {
      return '';
    }
  }

  function updateCardRatingBadge(el, summary) {
    if (!el) return;
    el.replaceChildren();
    if (summary && summary.count > 0 && typeof summary.average === 'number') {
      el.classList.remove('is-unrated');
      const star = document.createElement('span');
      star.className = 'star-glyph';
      star.setAttribute('aria-hidden', 'true');
      star.textContent = '★';
      const label = document.createElement('span');
      label.textContent = `${summary.average.toFixed(1)} (${summary.count})`;
      el.setAttribute(
        'aria-label',
        `Rated ${summary.average.toFixed(1)} out of 5 from ${summary.count} review${
          summary.count === 1 ? '' : 's'
        }`
      );
      el.append(star, label);
    } else {
      el.classList.add('is-unrated');
      el.textContent = '☆ Rate';
      el.setAttribute('aria-label', 'No ratings yet');
    }
  }

  function syncRecipeSummary(recipeId, summary) {
    const key = String(recipeId);
    state.ratingSummaries.set(key, summary);
    const cardEl = state.cardRatingEls.get(key);
    if (cardEl) {
      updateCardRatingBadge(cardEl, summary);
    }
  }

  async function fetchBatchRatings(recipeIds) {
    const ids = recipeIds.map((id) => String(id)).filter((id) => /^\d+$/.test(id));
    if (ids.length === 0) return;

    try {
      const response = await fetch(
        `${REVIEWS_ENDPOINT}?recipeIds=${encodeURIComponent(ids.join(','))}`,
        { headers: { Accept: 'application/json' } }
      );
      if (!response.ok) return;
      const payload = await response.json();
      const summaries = payload && payload.summaries ? payload.summaries : {};
      for (const [id, summary] of Object.entries(summaries)) {
        syncRecipeSummary(id, summary);
      }
    } catch {
      // Non-fatal: keep cards usable even if rating badges fail to load
    }
  }

  function createReviewItem(review) {
    const li = document.createElement('li');
    li.className = 'review-item';

    const header = document.createElement('div');
    header.className = 'review-item-header';

    const authorWrap = document.createElement('div');
    authorWrap.className = 'review-author-wrap';

    const avatar = document.createElement('span');
    avatar.className = 'review-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = (review.authorName || 'H').trim().charAt(0) || 'H';

    const name = document.createElement('span');
    name.className = 'review-author';
    name.textContent = review.authorName || 'Home Cook';

    const stars = document.createElement('span');
    stars.className = 'stars-display';
    stars.textContent = renderStarString(review.rating);
    stars.setAttribute('aria-label', `${review.rating} out of 5 stars`);

    authorWrap.append(avatar, name, stars);

    const date = document.createElement('time');
    date.className = 'review-date';
    if (review.createdAt) date.dateTime = review.createdAt;
    date.textContent = formatReviewDate(review.createdAt);

    header.append(authorWrap, date);

    const comment = document.createElement('p');
    comment.className = 'review-comment';
    comment.textContent = review.comment;

    li.append(header, comment);
    return li;
  }

  function buildReviewsSection(recipeId) {
    const section = document.createElement('section');
    section.className = 'reviews-section';
    section.setAttribute('aria-labelledby', 'reviewsHeading');

    const header = document.createElement('div');
    header.className = 'reviews-header';

    const heading = document.createElement('h3');
    heading.id = 'reviewsHeading';
    heading.textContent = 'Ratings & Comments';

    const summaryPill = document.createElement('div');
    summaryPill.className = 'rating-summary-pill is-empty';
    summaryPill.textContent = 'Loading ratings…';

    header.append(heading, summaryPill);
    section.appendChild(header);

    function renderSummaryPill(summary) {
      summaryPill.replaceChildren();
      if (summary && summary.count > 0 && typeof summary.average === 'number') {
        summaryPill.classList.remove('is-empty');
        const stars = document.createElement('span');
        stars.className = 'stars-display';
        stars.setAttribute('aria-hidden', 'true');
        stars.textContent = renderStarString(summary.average);
        const text = document.createElement('span');
        text.textContent = `${summary.average.toFixed(1)} / 5 (${summary.count} review${
          summary.count === 1 ? '' : 's'
        })`;
        summaryPill.append(stars, text);
      } else {
        summaryPill.classList.add('is-empty');
        summaryPill.textContent = 'No ratings yet — be the first!';
      }
    }

    // Form for submitting a rating + comment
    const form = document.createElement('form');
    form.className = 'review-form';
    form.noValidate = true;

    const fieldset = document.createElement('fieldset');
    fieldset.className = 'star-fieldset';

    const legend = document.createElement('legend');
    legend.textContent = 'Rate this recipe';
    fieldset.appendChild(legend);

    const starPicker = document.createElement('div');
    starPicker.className = 'star-picker';

    const starHint = document.createElement('span');
    starHint.className = 'star-picker-hint';
    starHint.textContent = 'Choose 1 to 5 stars';

    let selectedRating = 0;
    for (let value = 5; value >= 1; value -= 1) {
      const inputId = `star-${recipeId}-${value}`;
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'rating';
      radio.id = inputId;
      radio.value = String(value);
      radio.addEventListener('change', () => {
        selectedRating = value;
        starHint.textContent = RATING_LABELS[value];
      });

      const label = document.createElement('label');
      label.htmlFor = inputId;
      label.textContent = '★';
      label.title = RATING_LABELS[value];
      label.setAttribute('aria-label', `${value} star${value === 1 ? '' : 's'}`);

      starPicker.append(radio, label);
    }

    fieldset.append(starPicker, starHint);

    const formGrid = document.createElement('div');
    formGrid.className = 'review-form-grid';

    const nameField = document.createElement('div');
    nameField.className = 'field';
    const nameLabel = document.createElement('label');
    nameLabel.htmlFor = `reviewAuthor-${recipeId}`;
    nameLabel.textContent = 'Your name ';
    const nameHint = document.createElement('span');
    nameHint.className = 'label-hint';
    nameHint.textContent = '(optional)';
    nameLabel.appendChild(nameHint);

    const nameInput = document.createElement('input');
    nameInput.id = `reviewAuthor-${recipeId}`;
    nameInput.type = 'text';
    nameInput.maxLength = 50;
    nameInput.placeholder = 'Home Cook';
    try {
      nameInput.value = localStorage.getItem(AUTHOR_STORAGE_KEY) || '';
    } catch {
      // Ignore storage errors
    }
    nameField.append(nameLabel, nameInput);

    const commentField = document.createElement('div');
    commentField.className = 'field';
    const commentLabel = document.createElement('label');
    commentLabel.htmlFor = `reviewComment-${recipeId}`;
    commentLabel.textContent = 'Your comment';

    const commentInput = document.createElement('textarea');
    commentInput.id = `reviewComment-${recipeId}`;
    commentInput.maxLength = 600;
    commentInput.placeholder = 'Share how it turned out, any swaps you made, or cooking tips…';
    commentField.append(commentLabel, commentInput);

    formGrid.append(nameField, commentField);

    const feedback = document.createElement('p');
    feedback.className = 'review-feedback';
    feedback.hidden = true;
    feedback.setAttribute('aria-live', 'polite');

    const formFooter = document.createElement('div');
    formFooter.className = 'review-form-footer';

    const charCount = document.createElement('span');
    charCount.className = 'char-count';
    charCount.textContent = '0 / 600';

    commentInput.addEventListener('input', () => {
      charCount.textContent = `${commentInput.value.length} / 600`;
    });

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'btn btn-primary';
    submitBtn.textContent = 'Post Review';

    formFooter.append(charCount, submitBtn);
    form.append(fieldset, formGrid, feedback, formFooter);
    section.appendChild(form);

    // Existing reviews list
    const listWrap = document.createElement('div');
    const loadingMsg = document.createElement('p');
    loadingMsg.className = 'reviews-empty';
    loadingMsg.textContent = 'Loading community comments…';
    listWrap.appendChild(loadingMsg);
    section.appendChild(listWrap);

    let currentReviews = [];

    function renderReviewsList() {
      listWrap.replaceChildren();
      if (currentReviews.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'reviews-empty';
        empty.textContent = 'No comments yet. Tried this recipe? Leave the first review above!';
        listWrap.appendChild(empty);
        return;
      }
      const ul = document.createElement('ul');
      ul.className = 'reviews-list';
      const fragment = document.createDocumentFragment();
      for (const review of currentReviews) {
        fragment.appendChild(createReviewItem(review));
      }
      ul.appendChild(fragment);
      listWrap.appendChild(ul);
    }

    function showFeedback(message, type) {
      feedback.textContent = message;
      feedback.className = `review-feedback ${type === 'success' ? 'is-success' : 'is-error'}`;
      feedback.hidden = false;
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      feedback.hidden = true;

      if (selectedRating < 1 || selectedRating > 5) {
        showFeedback('Please choose a star rating (1 to 5 stars).', 'error');
        return;
      }

      const commentText = commentInput.value.trim();
      if (!commentText) {
        showFeedback('Please write a short comment before posting.', 'error');
        commentInput.focus();
        return;
      }

      const authorName = nameInput.value.trim();
      if (authorName) {
        try {
          localStorage.setItem(AUTHOR_STORAGE_KEY, authorName);
        } catch {
          // Ignore storage errors
        }
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Posting…';

      try {
        const response = await fetch(REVIEWS_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            recipeId,
            authorName: authorName || 'Home Cook',
            rating: selectedRating,
            comment: commentText,
          }),
        });

        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload?.error || 'Could not post review.');
        }

        if (payload.review) {
          currentReviews = [payload.review, ...currentReviews];
          renderReviewsList();
        }
        if (payload.summary) {
          renderSummaryPill(payload.summary);
          syncRecipeSummary(recipeId, payload.summary);
        }

        commentInput.value = '';
        charCount.textContent = '0 / 600';
        form.querySelectorAll('input[name="rating"]').forEach((r) => {
          r.checked = false;
        });
        selectedRating = 0;
        starHint.textContent = 'Choose 1 to 5 stars';
        showFeedback('Thanks! Your rating and comment are now live for everyone.', 'success');
      } catch (err) {
        showFeedback(err.message || 'Could not post review. Please try again.', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Post Review';
      }
    });

    // Fetch existing reviews for this recipe
    if (state.reviewsController) {
      state.reviewsController.abort();
    }
    const controller = new AbortController();
    state.reviewsController = controller;

    fetch(`${REVIEWS_ENDPOINT}?recipeId=${encodeURIComponent(String(recipeId))}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload?.error || 'Could not load reviews.');
        currentReviews = Array.isArray(payload.reviews) ? payload.reviews : [];
        if (payload.summary) {
          renderSummaryPill(payload.summary);
          syncRecipeSummary(recipeId, payload.summary);
        }
        renderReviewsList();
      })
      .catch((err) => {
        if (err && err.name === 'AbortError') return;
        renderSummaryPill(state.ratingSummaries.get(String(recipeId)) || { count: 0, average: null });
        listWrap.replaceChildren();
        const errMsg = document.createElement('p');
        errMsg.className = 'reviews-empty';
        errMsg.textContent = 'Could not load reviews right now.';
        listWrap.appendChild(errMsg);
      })
      .finally(() => {
        if (state.reviewsController === controller) {
          state.reviewsController = null;
        }
      });

    return section;
  }

  async function openRecipeDetails(recipeSummary, { bypassCache = false } = {}) {
    dialogTitle.textContent = recipeSummary.title || 'Recipe Details';
    recipeDialog.removeAttribute('data-closing');

    if (!recipeDialog.open) {
      recipeDialog.showModal();
    }

    const cacheKey = String(recipeSummary.id);
    if (!bypassCache && state.detailCache.has(cacheKey)) {
      renderRecipeDetail(state.detailCache.get(cacheKey));
      return;
    }

    if (state.detailController) {
      state.detailController.abort();
    }
    const controller = new AbortController();
    state.detailController = controller;

    renderDialogLoading();

    try {
      const response = await fetch(`${API_ENDPOINT}?id=${encodeURIComponent(cacheKey)}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });

      let payload;
      try {
        payload = await response.json();
      } catch {
        throw new Error('Could not parse recipe details from /api/recipes.');
      }

      if (!response.ok) {
        throw new Error(payload?.error || `Request failed with status ${response.status}.`);
      }

      if (!payload.recipe) {
        throw new Error('Recipe details were empty.');
      }

      state.detailCache.set(cacheKey, payload.recipe);
      renderRecipeDetail(payload.recipe);
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      renderDialogError(err.message || 'Please try again.', recipeSummary);
    } finally {
      if (state.detailController === controller) {
        state.detailController = null;
      }
    }
  }

  function resetAllFilters() {
    queryInput.value = '';
    ingredientsInput.value = '';
    dietSelect.value = '';
    cuisineSelect.value = '';
    maxTimeSelect.value = '';
    fetchRecipes({ append: false });
  }

  // --- Event Listeners ---
  searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    fetchRecipes({ append: false });
  });

  [dietSelect, cuisineSelect, maxTimeSelect].forEach((select) => {
    select.addEventListener('change', () => {
      fetchRecipes({ append: false });
    });
  });

  resetBtn.addEventListener('click', () => {
    if (hasActiveFilters(getFilterValues())) {
      resetAllFilters();
    }
  });

  emptyResetBtn.addEventListener('click', resetAllFilters);
  retryBtn.addEventListener('click', () => fetchRecipes({ append: false }));
  loadMoreBtn.addEventListener('click', () => fetchRecipes({ append: true }));

  chipButtons.forEach((chip) => {
    chip.addEventListener('click', () => {
      queryInput.value = chip.dataset.query || '';
      ingredientsInput.value = chip.dataset.ingredients || '';
      dietSelect.value = chip.dataset.diet || '';
      cuisineSelect.value = chip.dataset.cuisine || '';
      maxTimeSelect.value = chip.dataset.maxTime || '';
      fetchRecipes({ append: false });
    });
  });

  // Initial discovery load
  fetchRecipes({ append: false });
})();
