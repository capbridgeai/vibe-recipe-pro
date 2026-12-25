'use strict';

(() => {
  const PAGE_SIZE = 12;
  const API_ENDPOINT = '/api/recipes';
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
    detailCache: new Map(),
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
    const article = document.createElement('article');
    article.className = 'recipe-card';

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
    const metaParts = [];
    if (typeof recipe.servings === 'number') {
      metaParts.push(`${recipe.servings} serving${recipe.servings === 1 ? '' : 's'}`);
    }
    if (Array.isArray(recipe.cuisines) && recipe.cuisines.length > 0) {
      metaParts.push(recipe.cuisines[0]);
    }
    meta.textContent = metaParts.join(' · ') || 'Full recipe & instructions';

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
        state.loadedCount = 0;
      }

      const fragment = document.createDocumentFragment();
      for (const recipe of recipes) {
        fragment.appendChild(createRecipeCard(recipe));
      }
      recipeGrid.appendChild(fragment);
      state.loadedCount += recipes.length;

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
