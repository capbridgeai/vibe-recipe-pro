'use strict';

(() => {
  const PAGE_SIZE = 12;
  const QUICK_MEAL_MAX_MINUTES = 30;
  const API_ENDPOINT = '/api/recipes';
  const REVIEWS_ENDPOINT = '/api/reviews';
  const TRANSLATE_ENDPOINT = '/api/translate';
  const AUTHOR_STORAGE_KEY = 'smart_recipe_author_name';
  const LANG_STORAGE_KEY = 'smart_recipe_lang';
  const MYANMAR_REGEX = /[\u1000-\u109F]/;

  const FALLBACK_IMAGE =
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250">' +
        '<rect width="400" height="250" fill="#f4efe6"/>' +
        '<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#8b7d6b" font-family="sans-serif" font-size="18">No photo available</text>' +
      '</svg>'
    );

  const I18N = {
    en: {
      pageTitle: 'Smart Recipe Finder',
      skipToRecipes: 'Skip to recipes',
      brandName: 'Smart Recipe Finder',
      poweredBy: 'Powered by Spoonacular',
      eyebrow: 'Cook smarter with what you have',
      heroHeading: 'Find your next favorite meal in seconds.',
      heroSubtitle:
        'Search by dish, enter ingredients sitting in your fridge, and narrow by diet, cuisine, or prep time.',
      queryLabel: 'Dish or keyword',
      queryPlaceholder: 'e.g. creamy mushroom pasta, tacos, ramen...',
      ingredientsLabel: 'Ingredients on hand',
      ingredientsHint: '(comma-separated)',
      ingredientsPlaceholder: 'e.g. chicken, garlic, spinach',
      findRecipesBtn: 'Find Recipes',
      dietLabel: 'Diet',
      dietAny: 'Any diet',
      dietVegetarian: 'Vegetarian',
      dietVegan: 'Vegan',
      dietGlutenFree: 'Gluten Free',
      dietKeto: 'Ketogenic',
      dietPescatarian: 'Pescetarian',
      dietPaleo: 'Paleo',
      dietWhole30: 'Whole30',
      cuisineLabel: 'Cuisine',
      cuisineAny: 'Any cuisine',
      cuisineItalian: 'Italian',
      cuisineMexican: 'Mexican',
      cuisineAsian: 'Asian',
      cuisineMediterranean: 'Mediterranean',
      cuisineIndian: 'Indian',
      cuisineJapanese: 'Japanese',
      cuisineThai: 'Thai',
      cuisineKorean: 'Korean',
      cuisineFrench: 'French',
      cuisineGreek: 'Greek',
      cuisineMiddleEastern: 'Middle Eastern',
      cuisineAmerican: 'American',
      maxTimeLabel: 'Max prep time',
      timeAny: 'Any time',
      time15: 'Under 15 min',
      time30: 'Under 30 min',
      time45: 'Under 45 min',
      time60: 'Under 60 min',
      clearAllBtn: 'Clear all',
      tryLabel: 'Try:',
      chipDinner: '20-min dinners',
      chipPasta: 'Italian pasta',
      chipVegan: 'Vegan bowls',
      chipChicken: 'Chicken + garlic + lemon',
      chipBreakfast: 'Quick breakfast',
      chipMediterranean: 'Mediterranean',
      popularRecipes: 'Popular recipes',
      resultsFor: (q) => `Results for “${q}”`,
      recipesWith: (ing) => `Recipes with ${ing}`,
      categoryRecipes: (label) => `${label} recipes`,
      readyUnder: (mins) => `Ready in ${mins} minutes or less`,
      searchingStatus: 'Searching Spoonacular recipes…',
      zeroRecipes: '0 recipes found',
      showingStatus: (shown, total) =>
        `Showing ${shown} of ${total.toLocaleString()} recipe${total === 1 ? '' : 's'}`,
      unableToLoadStatus: 'Unable to load recipes',
      errorLoadTitle: 'Could not load recipes',
      errorGeneric: 'Please check your connection and try again.',
      tryAgainBtn: 'Try again',
      emptyTitle: 'No matching recipes found',
      emptyDesc:
        'Try broadening your ingredients, relaxing a dietary filter, or searching for a simpler dish name.',
      resetFiltersBtn: 'Reset filters',
      loadMoreLeft: (left) => `Load more recipes (${left.toLocaleString()} left)`,
      loadingMore: 'Loading more…',
      quickMealBadge: '⚡ Quick Meal',
      minUnit: (n) => `${n} min`,
      servingsUnit: (n) => `${n} serving${n === 1 ? '' : 's'}`,
      fullRecipeFallback: 'Full recipe & instructions',
      viewRecipeBtn: 'View Recipe',
      ratePrompt: '☆ Rate',
      noRatingsAria: 'No ratings yet',
      recipeDetailsTitle: 'Recipe Details',
      fetchingDetail: 'Fetching ingredients and step-by-step instructions…',
      detailErrorTitle: 'Could not load recipe details',
      retryBtn: 'Retry',
      ingredientsHeading: 'Ingredients',
      noIngredients: 'Ingredient list not provided for this recipe.',
      instructionsHeading: 'Instructions',
      noInstructions: 'Step-by-step instructions are available on the original recipe page.',
      sourcePrefix: 'Source:',
      originalRecipe: 'Original recipe',
      openSourceBtn: 'Open Full Source Recipe',
      nutritionLabels: {
        Calories: 'Calories',
        Protein: 'Protein',
        Carbohydrates: 'Carbs',
        Fat: 'Fat',
      },
      reviewsHeading: 'Ratings & Comments',
      loadingRatings: 'Loading ratings…',
      noRatingsYet: 'No ratings yet — be the first!',
      ratingSummary: (avg, count) =>
        `${avg.toFixed(1)} / 5 (${count} review${count === 1 ? '' : 's'})`,
      rateThisRecipe: 'Rate this recipe',
      chooseStars: 'Choose 1 to 5 stars',
      ratingLabels: {
        1: '1 star — Needs work',
        2: '2 stars — Fair',
        3: '3 stars — Good',
        4: '4 stars — Really tasty',
        5: '5 stars — Loved it!',
      },
      yourName: 'Your name ',
      optional: '(optional)',
      defaultAuthor: 'Home Cook',
      yourComment: 'Your comment',
      commentPlaceholder: 'Share how it turned out, any swaps you made, or cooking tips…',
      postReviewBtn: 'Post Review',
      postingBtn: 'Posting…',
      loadingComments: 'Loading community comments…',
      noCommentsYet: 'No comments yet. Tried this recipe? Leave the first review above!',
      errPickStar: 'Please choose a star rating (1 to 5 stars).',
      errWriteComment: 'Please write a short comment before posting.',
      errPostReview: 'Could not post review. Please try again.',
      errLoadReviews: 'Could not load reviews right now.',
      reviewSuccess: 'Thanks! Your rating and comment are now live for everyone.',
      translatingRecipe: 'Translating recipe to Myanmar…',
      translatedNote: 'Translated to Myanmar (Burmese)',
      showOriginalBtn: 'Show English',
      showMyanmarBtn: 'Show Myanmar',
      footerTagline: 'Smart Recipe Finder · Recipes served securely via Vercel serverless proxy.',
      footerDataBy: 'Data provided by',
    },
    my: {
      pageTitle: 'ဟင်းချက်နည်း ရှာဖွေရန်',
      skipToRecipes: 'ဟင်းချက်နည်းများသို့ သွားရန်',
      brandName: 'ဟင်းချက်နည်း ရှာဖွေရန်',
      poweredBy: 'Spoonacular မှ ပံ့ပိုးသည်',
      eyebrow: 'အိမ်မှာရှိတဲ့ ပစ္စည်းတွေနဲ့ လွယ်လွယ်ချက်စားပါ',
      heroHeading: 'စက္ကန့်ပိုင်းအတွင်း ချက်ချင်တဲ့ ဟင်းနည်းကို ရှာပါ။',
      heroSubtitle:
        'ဟင်းအမည် သို့မဟုတ် ရေခဲသေတ္တာထဲရှိ ပါဝင်ပစ္စည်းများဖြင့် ရှာဖွေပြီး အစားအသောက်အမျိုးအစားနှင့် ချက်ချိန်ကို ရွေးချယ်ပါ။',
      queryLabel: 'ဟင်းအမည် သို့မဟုတ် စကားလုံး',
      queryPlaceholder: 'ဥပမာ - ကြက်သား၊ ခေါက်ဆွဲ၊ pasta, soup...',
      ingredientsLabel: 'လက်ထဲရှိ ပါဝင်ပစ္စည်းများ',
      ingredientsHint: '(ကော်မာခြား၍ ရေးပါ)',
      ingredientsPlaceholder: 'ဥပမာ - ကြက်သား, ကြက်သွန်ဖြူ, ဟင်းနုနွယ်',
      findRecipesBtn: 'ဟင်းနည်းရှာရန်',
      dietLabel: 'အစားအသောက်အမျိုးအစား',
      dietAny: 'အားလုံး',
      dietVegetarian: 'သက်သတ်လွတ်',
      dietVegan: 'ဗီဂန် (တိရစ္ဆာန်ထွက်မပါ)',
      dietGlutenFree: 'ဂလူတန်ကင်းစင်',
      dietKeto: 'ကီတို (Keto)',
      dietPescatarian: 'ငါးနှင့် ဟင်းသီးဟင်းရွက်',
      dietPaleo: 'Paleo',
      dietWhole30: 'Whole30',
      cuisineLabel: 'ဟင်းလျာအမျိုးအစား',
      cuisineAny: 'ဟင်းလျာအားလုံး',
      cuisineItalian: 'အီတလီ',
      cuisineMexican: 'မက္ကဆီကန်',
      cuisineAsian: 'အာရှ',
      cuisineMediterranean: 'မြေထဲပင်လယ်',
      cuisineIndian: 'အိန္ဒိယ',
      cuisineJapanese: 'ဂျပန်',
      cuisineThai: 'ထိုင်း',
      cuisineKorean: 'ကိုရီးယား',
      cuisineFrench: 'ပြင်သစ်',
      cuisineGreek: 'ဂရိ',
      cuisineMiddleEastern: 'အရှေ့အလယ်ပိုင်း',
      cuisineAmerican: 'အမေရိကန်',
      maxTimeLabel: 'အများဆုံး ချက်ချိန်',
      timeAny: 'အချိန်မရွေး',
      time15: '၁၅ မိနစ်အောက်',
      time30: '၃၀ မိနစ်အောက်',
      time45: '၄၅ မိနစ်အောက်',
      time60: '၆၀ မိနစ်အောက်',
      clearAllBtn: 'အားလုံးရှင်းရန်',
      tryLabel: 'အမြန်ရှာရန်:',
      chipDinner: 'မိနစ် ၂၀ ညစာ',
      chipPasta: 'အီတလီ ပါစတာ',
      chipVegan: 'သက်သတ်လွတ် ဟင်းပွဲ',
      chipChicken: 'ကြက်သား + ကြက်သွန်ဖြူ + သံပုရာ',
      chipBreakfast: 'အမြန် မနက်စာ',
      chipMediterranean: 'မြေထဲပင်လယ်ဟင်း',
      popularRecipes: 'လူကြိုက်များသော ဟင်းချက်နည်းများ',
      resultsFor: (q) => `“${q}” အတွက် ရှာဖွေမှုရလဒ်များ`,
      recipesWith: (ing) => `${ing} ပါဝင်သော ဟင်းချက်နည်းများ`,
      categoryRecipes: (label) => `${label} ဟင်းချက်နည်းများ`,
      readyUnder: (mins) => `${mins} မိနစ်အတွင်း ချက်နိုင်သော ဟင်းနည်းများ`,
      searchingStatus: 'ဟင်းချက်နည်းများ ရှာဖွေနေပါသည်…',
      zeroRecipes: 'ဟင်းချက်နည်း မတွေ့ပါ',
      showingStatus: (shown, total) =>
        `စုစုပေါင်း ${total.toLocaleString()} ခုအနက် ${shown} ခု ပြသနေပါသည်`,
      unableToLoadStatus: 'ဟင်းချက်နည်းများ ဖွင့်မရပါ',
      errorLoadTitle: 'ဟင်းချက်နည်းများ ဖွင့်မရပါ',
      errorGeneric: 'အင်တာနက်ချိတ်ဆက်မှုကို စစ်ဆေးပြီး ထပ်စမ်းကြည့်ပါ။',
      tryAgainBtn: 'ထပ်စမ်းကြည့်ရန်',
      emptyTitle: 'ကိုက်ညီသော ဟင်းချက်နည်း မတွေ့ပါ',
      emptyDesc:
        'ပါဝင်ပစ္စည်းများကို လျှော့ကြည့်ပါ သို့မဟုတ် အခြားဟင်းအမည်ဖြင့် ရှာဖွေကြည့်ပါ။',
      resetFiltersBtn: 'စစ်ထုတ်မှုများ ရှင်းရန်',
      loadMoreLeft: (left) => `ဟင်းနည်းများ ထပ်ကြည့်ရန် (${left.toLocaleString()} ခု ကျန်)`,
      loadingMore: 'ထပ်မံဖွင့်နေပါသည်…',
      quickMealBadge: '⚡ အမြန်ဟင်း',
      minUnit: (n) => `${n} မိနစ်`,
      servingsUnit: (n) => `${n} ယောက်စာ`,
      fullRecipeFallback: 'ချက်ပြုတ်နည်း အပြည့်အစုံ',
      viewRecipeBtn: 'ချက်နည်းကြည့်ရန်',
      ratePrompt: '☆ ကြယ်ပေးရန်',
      noRatingsAria: 'ကြယ်ပေးထားခြင်း မရှိသေးပါ',
      recipeDetailsTitle: 'ဟင်းချက်နည်း အသေးစိတ်',
      fetchingDetail: 'ပါဝင်ပစ္စည်းများနှင့် ချက်ပြုတ်ပုံ အဆင့်ဆင့် ဖွင့်နေပါသည်…',
      detailErrorTitle: 'ဟင်းချက်နည်း အသေးစိတ် ဖွင့်မရပါ',
      retryBtn: 'ထပ်စမ်းရန်',
      ingredientsHeading: 'ပါဝင်ပစ္စည်းများ',
      noIngredients: 'ဤဟင်းနည်းအတွက် ပါဝင်ပစ္စည်းစာရင်း မပါဝင်ပါ။',
      instructionsHeading: 'ချက်ပြုတ်ပုံ အဆင့်ဆင့်',
      noInstructions: 'ချက်ပြုတ်ပုံ အသေးစိတ်ကို မူရင်းဝဘ်ဆိုက်တွင် ကြည့်ရှုနိုင်ပါသည်။',
      sourcePrefix: 'မူရင်း:',
      originalRecipe: 'မူရင်းဟင်းချက်နည်း',
      openSourceBtn: 'မူရင်းဟင်းနည်း ဖွင့်ကြည့်ရန်',
      nutritionLabels: {
        Calories: 'ကယ်လိုရီ',
        Protein: 'ပရိုတင်း',
        Carbohydrates: 'ကာဗိုဟိုက်ဒရိတ်',
        Fat: 'အဆီ',
      },
      reviewsHeading: 'ကြယ်ပွင့်နှင့် မှတ်ချက်များ',
      loadingRatings: 'ကြယ်ပွင့်များ ဖွင့်နေပါသည်…',
      noRatingsYet: 'မှတ်ချက်မရှိသေးပါ — ပထမဆုံး ရေးပေးပါ!',
      ratingSummary: (avg, count) => `${avg.toFixed(1)} / 5 (မှတ်ချက် ${count} ခု)`,
      rateThisRecipe: 'ဒီဟင်းနည်းကို ကြယ်ပေးပါ',
      chooseStars: 'ကြယ် ၁ ပွင့်မှ ၅ ပွင့်အထိ ရွေးပါ',
      ratingLabels: {
        1: 'ကြယ် ၁ ပွင့် — ပြင်ဆင်ရန်လို',
        2: 'ကြယ် ၂ ပွင့် — သင့်တင့်',
        3: 'ကြယ် ၃ ပွင့် — ကောင်းတယ်',
        4: 'ကြယ် ၄ ပွင့် — အရမ်းအရသာရှိ',
        5: 'ကြယ် ၅ ပွင့် — အရမ်းကြိုက်တယ်!',
      },
      yourName: 'သင့်အမည် ',
      optional: '(မထည့်လည်းရပါတယ်)',
      defaultAuthor: 'အိမ်ရှင်မ',
      yourComment: 'သင့်မှတ်ချက်',
      commentPlaceholder: 'ချက်စားရတာ ဘယ်လိုနေလဲ၊ အကြံပြုချက်များ ရေးပေးနိုင်ပါသည်…',
      postReviewBtn: 'မှတ်ချက်တင်ရန်',
      postingBtn: 'တင်နေပါသည်…',
      loadingComments: 'မှတ်ချက်များ ဖွင့်နေပါသည်…',
      noCommentsYet: 'မှတ်ချက်မရှိသေးပါ။ ချက်စားကြည့်ပြီးပြီဆိုရင် ပထမဆုံး မှတ်ချက်ရေးပေးပါ!',
      errPickStar: 'ကျေးဇူးပြု၍ ကြယ် ၁ ပွင့်မှ ၅ ပွင့်အထိ ရွေးချယ်ပါ။',
      errWriteComment: 'မှတ်ချက်မတင်မီ စာအနည်းငယ် ရေးပေးပါ။',
      errPostReview: 'မှတ်ချက်တင်မရပါ။ ထပ်စမ်းကြည့်ပါ။',
      errLoadReviews: 'မှတ်ချက်များ ယခုအချိန်တွင် ဖွင့်မရပါ။',
      reviewSuccess: 'ကျေးဇူးတင်ပါသည်! သင့်ကြယ်ပွင့်နှင့် မှတ်ချက်ကို တင်ပြီးပါပြီ။',
      translatingRecipe: 'ဟင်းချက်နည်းကို မြန်မာဘာသာသို့ ပြန်ဆိုနေပါသည်…',
      translatedNote: 'မြန်မာဘာသာသို့ အလိုအလျောက် ပြန်ဆိုထားပါသည်',
      showOriginalBtn: 'အင်္ဂလိပ်လိုကြည့်ရန်',
      showMyanmarBtn: 'မြန်မာလိုကြည့်ရန်',
      footerTagline: 'ဟင်းချက်နည်း ရှာဖွေရန် · Vercel မှတစ်ဆင့် လုံခြုံစွာ ပြသထားပါသည်။',
      footerDataBy: 'အချက်အလက် ပံ့ပိုးသူ',
    },
  };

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
  const langButtons = document.querySelectorAll('.lang-btn');
  const recipeDialog = document.getElementById('recipeDialog');
  const dialogTitle = document.getElementById('dialogTitle');
  const dialogBody = document.getElementById('dialogBody');
  const dialogCloseBtn = document.getElementById('dialogCloseBtn');

  function loadSavedLang() {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'my' || saved === 'en') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'en';
  }

  // Application state
  const state = {
    lang: loadSavedLang(),
    offset: 0,
    totalResults: 0,
    loadedCount: 0,
    recipes: [],
    isLoading: false,
    searchController: null,
    detailController: null,
    reviewsController: null,
    detailCache: new Map(),
    translatedDetailCache: new Map(),
    translationCache: new Map(),
    ratingSummaries: new Map(),
    cardRatingEls: new Map(),
    activeDetail: null,
    forceEnglishDetail: false,
  };

  function dict() {
    return I18N[state.lang] || I18N.en;
  }

  // --- Translation Helpers ---
  async function translateTexts(texts, { from = 'en', to = 'my', signal } = {}) {
    if (!Array.isArray(texts) || texts.length === 0) return [];
    if (from === to) return texts;

    const results = new Array(texts.length);
    const missingIndexes = [];
    const missingTexts = [];

    texts.forEach((raw, idx) => {
      const text = typeof raw === 'string' ? raw : '';
      if (!text.trim()) {
        results[idx] = text;
        return;
      }
      const cacheKey = `${from}>${to}:${text}`;
      if (state.translationCache.has(cacheKey)) {
        results[idx] = state.translationCache.get(cacheKey);
      } else {
        missingIndexes.push(idx);
        missingTexts.push(text);
      }
    });

    if (missingTexts.length === 0) return results;

    try {
      const response = await fetch(TRANSLATE_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ texts: missingTexts, from, to }),
        signal,
      });

      if (!response.ok) {
        missingIndexes.forEach((idx, i) => {
          results[idx] = missingTexts[i];
        });
        return results;
      }

      const payload = await response.json();
      const translated = Array.isArray(payload.translations) ? payload.translations : missingTexts;

      missingIndexes.forEach((idx, i) => {
        const original = missingTexts[i];
        const value = typeof translated[i] === 'string' && translated[i].trim() ? translated[i] : original;
        state.translationCache.set(`${from}>${to}:${original}`, value);
        results[idx] = value;
      });
      return results;
    } catch (err) {
      if (err && err.name === 'AbortError') throw err;
      missingIndexes.forEach((idx, i) => {
        results[idx] = missingTexts[i];
      });
      return results;
    }
  }

  async function translateVisibleCardsIfNeeded(recipes) {
    if (state.lang !== 'my' || !Array.isArray(recipes) || recipes.length === 0) return;

    const titles = recipes.map((r) => r.title || '');
    const translated = await translateTexts(titles, { from: 'en', to: 'my' });
    if (state.lang !== 'my') return;

    recipes.forEach((recipe, idx) => {
      const titleEl = recipeGrid.querySelector(`[data-recipe-title-id="${recipe.id}"]`);
      if (titleEl && translated[idx]) {
        titleEl.textContent = translated[idx];
      }
    });
  }

  async function getTranslatedDetail(detail, signal) {
    const key = String(detail.id);
    if (state.translatedDetailCache.has(key)) {
      return state.translatedDetailCache.get(key);
    }

    const ingredients = Array.isArray(detail.ingredients) ? detail.ingredients : [];
    const steps = Array.isArray(detail.steps) ? detail.steps : [];
    const trimmedSummary = detail.summary
      ? detail.summary.length > 260
        ? `${detail.summary.slice(0, 257).trimEnd()}…`
        : detail.summary
      : '';

    const batch = [
      detail.title || '',
      trimmedSummary,
      ...ingredients.map((i) => i.original || i.name || ''),
      ...steps.map((s) => s.step || ''),
    ];

    const translated = await translateTexts(batch, { from: 'en', to: 'my', signal });
    let cursor = 0;
    const translatedTitle = translated[cursor++] || detail.title;
    const translatedSummary = translated[cursor++] || trimmedSummary;

    const translatedIngredients = ingredients.map((ing) => ({
      ...ing,
      original: translated[cursor++] || ing.original || ing.name,
    }));

    const translatedSteps = steps.map((step) => ({
      ...step,
      step: translated[cursor++] || step.step,
    }));

    const result = {
      ...detail,
      title: translatedTitle,
      summary: translatedSummary,
      ingredients: translatedIngredients,
      steps: translatedSteps,
      _isTranslated: true,
    };
    state.translatedDetailCache.set(key, result);
    return result;
  }

  // --- Language Switcher ---
  function applyStaticTranslations() {
    const t = dict();
    document.documentElement.lang = state.lang;
    document.title = t.pageTitle;

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key && typeof t[key] === 'string') {
        el.textContent = t[key];
      }
    });

    queryInput.placeholder = t.queryPlaceholder;
    ingredientsInput.placeholder = t.ingredientsPlaceholder;

    langButtons.forEach((btn) => {
      const active = btn.dataset.lang === state.lang;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    // Refresh dynamic headings, status, and cards
    const filters = getFilterValues();
    resultsHeading.textContent = buildHeading(filters);
    if (!state.isLoading) {
      if (state.loadedCount > 0) {
        resultsStatus.textContent = t.showingStatus(state.loadedCount, state.totalResults);
      } else if (!emptyState.hidden) {
        resultsStatus.textContent = t.zeroRecipes;
      }
      updateLoadMoreVisibility();
    }
  }

  function rerenderExistingCards() {
    if (state.recipes.length === 0) return;
    recipeGrid.replaceChildren();
    state.cardRatingEls.clear();
    const fragment = document.createDocumentFragment();
    for (const recipe of state.recipes) {
      fragment.appendChild(createRecipeCard(recipe));
    }
    recipeGrid.appendChild(fragment);
    translateVisibleCardsIfNeeded(state.recipes);
  }

  async function setLanguage(nextLang) {
    if (nextLang !== 'en' && nextLang !== 'my') return;
    if (state.lang === nextLang) return;

    state.lang = nextLang;
    state.forceEnglishDetail = false;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage errors
    }

    applyStaticTranslations();
    rerenderExistingCards();

    // If a recipe modal is currently open, re-render it in the newly chosen language
    if (recipeDialog.open && state.activeDetail) {
      await displayDetailInCurrentLanguage(state.activeDetail);
    }
  }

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
    state.activeDetail = null;
    state.forceEnglishDetail = false;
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
    const t = dict();
    if (filters.query) return t.resultsFor(filters.query);
    if (filters.includeIngredients) return t.recipesWith(filters.includeIngredients);
    if (filters.cuisine) {
      const label = cuisineSelect.options[cuisineSelect.selectedIndex]?.textContent || filters.cuisine;
      return t.categoryRecipes(label);
    }
    if (filters.diet) {
      const label = dietSelect.options[dietSelect.selectedIndex]?.textContent || filters.diet;
      return t.categoryRecipes(label);
    }
    if (filters.maxReadyTime) return t.readyUnder(filters.maxReadyTime);
    return t.popularRecipes;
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
    const t = dict();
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
      quickBadge.textContent = t.quickMealBadge;
      media.appendChild(quickBadge);
    }

    if (typeof recipe.readyInMinutes === 'number') {
      const timePill = document.createElement('span');
      timePill.className = 'card-time-pill';
      timePill.textContent = t.minUnit(recipe.readyInMinutes);
      media.appendChild(timePill);
    }

    const body = document.createElement('div');
    body.className = 'card-body';

    const title = document.createElement('h3');
    title.className = 'card-title';
    title.dataset.recipeTitleId = String(recipe.id);
    const cachedTitle =
      state.lang === 'my' ? state.translationCache.get(`en>my:${recipe.title}`) : null;
    title.textContent = cachedTitle || recipe.title;

    const meta = document.createElement('div');
    meta.className = 'card-meta';

    const metaText = document.createElement('span');
    const metaParts = [];
    if (typeof recipe.servings === 'number') {
      metaParts.push(t.servingsUnit(recipe.servings));
    }
    if (Array.isArray(recipe.cuisines) && recipe.cuisines.length > 0) {
      metaParts.push(recipe.cuisines[0]);
    }
    metaText.textContent = metaParts.join(' · ') || t.fullRecipeFallback;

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
    viewBtn.textContent = t.viewRecipeBtn;
    viewBtn.addEventListener('click', () => openRecipeDetails(recipe));

    footer.appendChild(viewBtn);
    body.appendChild(footer);
    article.append(media, body);
    return article;
  }

  function updateLoadMoreVisibility() {
    const t = dict();
    const hasMore = state.loadedCount > 0 && state.loadedCount < state.totalResults;
    loadMoreWrap.hidden = !hasMore;
    if (hasMore) {
      const remaining = state.totalResults - state.loadedCount;
      loadMoreBtn.textContent = t.loadMoreLeft(remaining);
    }
  }

  // --- API Calls ---
  async function fetchRecipes({ append = false } = {}) {
    if (state.searchController) {
      state.searchController.abort();
    }
    const controller = new AbortController();
    state.searchController = controller;

    const t = dict();
    const filters = getFilterValues();
    const nextOffset = append ? state.offset + PAGE_SIZE : 0;

    state.isLoading = true;
    clearError();
    emptyState.hidden = true;
    recipeGrid.setAttribute('aria-busy', 'true');

    if (!append) {
      resultsHeading.textContent = buildHeading(filters);
      resultsStatus.textContent = t.searchingStatus;
      loadMoreWrap.hidden = true;
      searchBtn.disabled = true;
      renderSkeletons(6);
    } else {
      loadMoreBtn.disabled = true;
      loadMoreBtn.textContent = t.loadingMore;
    }

    try {
      // Translate Myanmar search query/ingredients to English for Spoonacular
      let apiQuery = filters.query;
      let apiIngredients = filters.includeIngredients;

      const toTranslate = [];
      if (apiQuery && MYANMAR_REGEX.test(apiQuery)) toTranslate.push({ field: 'query', value: apiQuery });
      if (apiIngredients && MYANMAR_REGEX.test(apiIngredients)) {
        toTranslate.push({ field: 'ingredients', value: apiIngredients });
      }
      if (toTranslate.length > 0) {
        const translatedInputs = await translateTexts(
          toTranslate.map((item) => item.value),
          { from: 'my', to: 'en', signal: controller.signal }
        );
        toTranslate.forEach((item, idx) => {
          if (item.field === 'query') apiQuery = translatedInputs[idx] || apiQuery;
          if (item.field === 'ingredients') apiIngredients = translatedInputs[idx] || apiIngredients;
        });
      }

      const params = new URLSearchParams();
      params.set('number', String(PAGE_SIZE));
      params.set('offset', String(nextOffset));
      if (apiQuery) params.set('query', apiQuery);
      if (apiIngredients) params.set('includeIngredients', apiIngredients);
      if (filters.diet) params.set('diet', filters.diet);
      if (filters.cuisine) params.set('cuisine', filters.cuisine);
      if (filters.maxReadyTime) params.set('maxReadyTime', filters.maxReadyTime);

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
        state.recipes = [];
        state.loadedCount = 0;
      }

      const fragment = document.createDocumentFragment();
      for (const recipe of recipes) {
        state.recipes.push(recipe);
        fragment.appendChild(createRecipeCard(recipe));
      }
      recipeGrid.appendChild(fragment);
      state.loadedCount += recipes.length;

      // Load shared community star ratings & Myanmar card titles in the background
      fetchBatchRatings(recipes.map((r) => r.id));
      translateVisibleCardsIfNeeded(recipes);

      if (state.loadedCount === 0) {
        emptyState.hidden = false;
        resultsStatus.textContent = dict().zeroRecipes;
      } else {
        resultsStatus.textContent = dict().showingStatus(state.loadedCount, state.totalResults);
      }

      updateLoadMoreVisibility();
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (!append) {
        recipeGrid.replaceChildren();
        state.recipes = [];
        resultsStatus.textContent = dict().unableToLoadStatus;
      }
      showError(dict().errorLoadTitle, err.message || dict().errorGeneric);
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

  function renderDialogLoading(message) {
    dialogBody.replaceChildren();
    const wrap = document.createElement('div');
    wrap.className = 'dialog-loading';

    const spinner = document.createElement('div');
    spinner.className = 'spinner';
    spinner.setAttribute('aria-hidden', 'true');

    const text = document.createElement('p');
    text.textContent = message || dict().fetchingDetail;

    wrap.append(spinner, text);
    dialogBody.appendChild(wrap);
  }

  function renderDialogError(message, recipeSummary) {
    const t = dict();
    dialogBody.replaceChildren();
    const box = document.createElement('div');
    box.className = 'error-banner';

    const content = document.createElement('div');
    content.className = 'error-content';
    const title = document.createElement('strong');
    title.textContent = t.detailErrorTitle;
    const desc = document.createElement('p');
    desc.textContent = message;
    content.append(title, desc);

    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'btn btn-secondary';
    retry.textContent = t.retryBtn;
    retry.addEventListener('click', () => openRecipeDetails(recipeSummary, { bypassCache: true }));

    box.append(content, retry);
    dialogBody.appendChild(box);
  }

  function renderRecipeDetail(detail, { showTranslationToggle = false, isShowingMyanmar = false } = {}) {
    const t = dict();
    dialogBody.replaceChildren();
    dialogTitle.textContent = detail.title;

    if (showTranslationToggle) {
      const bar = document.createElement('div');
      bar.className = 'translation-bar';

      const note = document.createElement('span');
      note.textContent = isShowingMyanmar ? t.translatedNote : 'English (Original)';

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.textContent = isShowingMyanmar ? t.showOriginalBtn : t.showMyanmarBtn;
      toggleBtn.addEventListener('click', () => {
        state.forceEnglishDetail = isShowingMyanmar;
        if (state.activeDetail) {
          displayDetailInCurrentLanguage(state.activeDetail);
        }
      });

      bar.append(note, toggleBtn);
      dialogBody.appendChild(bar);
    }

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
      quickPill.textContent = t.quickMealBadge;
      stats.appendChild(quickPill);
    }
    if (typeof detail.readyInMinutes === 'number') {
      const pill = document.createElement('span');
      pill.className = 'stat-pill';
      pill.textContent = `⏱ ${t.minUnit(detail.readyInMinutes)}`;
      stats.appendChild(pill);
    }
    if (typeof detail.servings === 'number') {
      const pill = document.createElement('span');
      pill.className = 'stat-pill';
      pill.textContent = `🍽 ${t.servingsUnit(detail.servings)}`;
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
        label.textContent = t.nutritionLabels[item.name] || item.name;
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
        !detail._isTranslated && detail.summary.length > 260
          ? `${detail.summary.slice(0, 257).trimEnd()}…`
          : detail.summary;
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
    ingHeading.textContent = t.ingredientsHeading;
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
      p.textContent = t.noIngredients;
      ingSection.appendChild(p);
    }

    const stepsSection = document.createElement('section');
    stepsSection.className = 'detail-section';
    const stepsHeading = document.createElement('h3');
    stepsHeading.textContent = t.instructionsHeading;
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
      p.textContent = t.noInstructions;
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
      credit.textContent = detail.sourceName
        ? `${t.sourcePrefix} ${detail.sourceName}`
        : t.originalRecipe;
      footer.appendChild(credit);

      if (detail.sourceUrl) {
        const link = document.createElement('a');
        link.className = 'btn btn-primary';
        link.href = detail.sourceUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = t.openSourceBtn;
        footer.appendChild(link);
      }

      dialogBody.appendChild(footer);
    }

    // Community Star Ratings & Comments section
    dialogBody.appendChild(buildReviewsSection(detail.id));
  }

  async function displayDetailInCurrentLanguage(originalDetail) {
    state.activeDetail = originalDetail;

    if (state.lang === 'my' && !state.forceEnglishDetail) {
      if (state.translatedDetailCache.has(String(originalDetail.id))) {
        renderRecipeDetail(state.translatedDetailCache.get(String(originalDetail.id)), {
          showTranslationToggle: true,
          isShowingMyanmar: true,
        });
        return;
      }

      renderDialogLoading(dict().translatingRecipe);
      try {
        const translated = await getTranslatedDetail(originalDetail);
        if (!recipeDialog.open || state.activeDetail?.id !== originalDetail.id) return;
        if (state.lang === 'my' && !state.forceEnglishDetail) {
          renderRecipeDetail(translated, {
            showTranslationToggle: true,
            isShowingMyanmar: true,
          });
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        renderRecipeDetail(originalDetail, {
          showTranslationToggle: true,
          isShowingMyanmar: false,
        });
      }
      return;
    }

    renderRecipeDetail(originalDetail, {
      showTranslationToggle: state.lang === 'my',
      isShowingMyanmar: false,
    });
  }

  function renderStarString(rating) {
    const rounded = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
    return `${'★'.repeat(rounded)}${'☆'.repeat(5 - rounded)}`;
  }

  function formatReviewDate(isoDate) {
    if (!isoDate) return '';
    try {
      return new Intl.DateTimeFormat(state.lang === 'my' ? 'my-MM' : undefined, {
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
    const t = dict();
    el.replaceChildren();
    if (summary && summary.count > 0 && typeof summary.average === 'number') {
      el.classList.remove('is-unrated');
      const star = document.createElement('span');
      star.className = 'star-glyph';
      star.setAttribute('aria-hidden', 'true');
      star.textContent = '★';
      const label = document.createElement('span');
      label.textContent = `${summary.average.toFixed(1)} (${summary.count})`;
      el.setAttribute('aria-label', t.ratingSummary(summary.average, summary.count));
      el.append(star, label);
    } else {
      el.classList.add('is-unrated');
      el.textContent = t.ratePrompt;
      el.setAttribute('aria-label', t.noRatingsAria);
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
    const t = dict();
    const li = document.createElement('li');
    li.className = 'review-item';

    const header = document.createElement('div');
    header.className = 'review-item-header';

    const authorWrap = document.createElement('div');
    authorWrap.className = 'review-author-wrap';

    const avatar = document.createElement('span');
    avatar.className = 'review-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = (review.authorName || t.defaultAuthor).trim().charAt(0) || 'H';

    const name = document.createElement('span');
    name.className = 'review-author';
    name.textContent = review.authorName || t.defaultAuthor;

    const stars = document.createElement('span');
    stars.className = 'stars-display';
    stars.textContent = renderStarString(review.rating);
    stars.setAttribute('aria-label', `${review.rating} / 5`);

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
    const t = dict();
    const section = document.createElement('section');
    section.className = 'reviews-section';
    section.setAttribute('aria-labelledby', 'reviewsHeading');

    const header = document.createElement('div');
    header.className = 'reviews-header';

    const heading = document.createElement('h3');
    heading.id = 'reviewsHeading';
    heading.textContent = t.reviewsHeading;

    const summaryPill = document.createElement('div');
    summaryPill.className = 'rating-summary-pill is-empty';
    summaryPill.textContent = t.loadingRatings;

    header.append(heading, summaryPill);
    section.appendChild(header);

    function renderSummaryPill(summary) {
      const cur = dict();
      summaryPill.replaceChildren();
      if (summary && summary.count > 0 && typeof summary.average === 'number') {
        summaryPill.classList.remove('is-empty');
        const stars = document.createElement('span');
        stars.className = 'stars-display';
        stars.setAttribute('aria-hidden', 'true');
        stars.textContent = renderStarString(summary.average);
        const text = document.createElement('span');
        text.textContent = cur.ratingSummary(summary.average, summary.count);
        summaryPill.append(stars, text);
      } else {
        summaryPill.classList.add('is-empty');
        summaryPill.textContent = cur.noRatingsYet;
      }
    }

    // Form for submitting a rating + comment
    const form = document.createElement('form');
    form.className = 'review-form';
    form.noValidate = true;

    const fieldset = document.createElement('fieldset');
    fieldset.className = 'star-fieldset';

    const legend = document.createElement('legend');
    legend.textContent = t.rateThisRecipe;
    fieldset.appendChild(legend);

    const starPicker = document.createElement('div');
    starPicker.className = 'star-picker';

    const starHint = document.createElement('span');
    starHint.className = 'star-picker-hint';
    starHint.textContent = t.chooseStars;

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
        starHint.textContent = dict().ratingLabels[value];
      });

      const label = document.createElement('label');
      label.htmlFor = inputId;
      label.textContent = '★';
      label.title = t.ratingLabels[value];
      label.setAttribute('aria-label', t.ratingLabels[value]);

      starPicker.append(radio, label);
    }

    fieldset.append(starPicker, starHint);

    const formGrid = document.createElement('div');
    formGrid.className = 'review-form-grid';

    const nameField = document.createElement('div');
    nameField.className = 'field';
    const nameLabel = document.createElement('label');
    nameLabel.htmlFor = `reviewAuthor-${recipeId}`;
    nameLabel.textContent = t.yourName;
    const nameHint = document.createElement('span');
    nameHint.className = 'label-hint';
    nameHint.textContent = t.optional;
    nameLabel.appendChild(nameHint);

    const nameInput = document.createElement('input');
    nameInput.id = `reviewAuthor-${recipeId}`;
    nameInput.type = 'text';
    nameInput.maxLength = 50;
    nameInput.placeholder = t.defaultAuthor;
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
    commentLabel.textContent = t.yourComment;

    const commentInput = document.createElement('textarea');
    commentInput.id = `reviewComment-${recipeId}`;
    commentInput.maxLength = 600;
    commentInput.placeholder = t.commentPlaceholder;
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
    submitBtn.textContent = t.postReviewBtn;

    formFooter.append(charCount, submitBtn);
    form.append(fieldset, formGrid, feedback, formFooter);
    section.appendChild(form);

    // Existing reviews list
    const listWrap = document.createElement('div');
    const loadingMsg = document.createElement('p');
    loadingMsg.className = 'reviews-empty';
    loadingMsg.textContent = t.loadingComments;
    listWrap.appendChild(loadingMsg);
    section.appendChild(listWrap);

    let currentReviews = [];

    function renderReviewsList() {
      const cur = dict();
      listWrap.replaceChildren();
      if (currentReviews.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'reviews-empty';
        empty.textContent = cur.noCommentsYet;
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
      const cur = dict();
      feedback.hidden = true;

      if (selectedRating < 1 || selectedRating > 5) {
        showFeedback(cur.errPickStar, 'error');
        return;
      }

      const commentText = commentInput.value.trim();
      if (!commentText) {
        showFeedback(cur.errWriteComment, 'error');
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
      submitBtn.textContent = cur.postingBtn;

      try {
        const response = await fetch(REVIEWS_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            recipeId,
            authorName: authorName || cur.defaultAuthor,
            rating: selectedRating,
            comment: commentText,
          }),
        });

        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload?.error || cur.errPostReview);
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
        starHint.textContent = cur.chooseStars;
        showFeedback(cur.reviewSuccess, 'success');
      } catch (err) {
        showFeedback(err.message || cur.errPostReview, 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = dict().postReviewBtn;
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
        if (!response.ok) throw new Error(payload?.error || dict().errLoadReviews);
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
        errMsg.textContent = dict().errLoadReviews;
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
    const cachedTitle =
      state.lang === 'my' ? state.translationCache.get(`en>my:${recipeSummary.title}`) : null;
    dialogTitle.textContent = cachedTitle || recipeSummary.title || dict().recipeDetailsTitle;
    recipeDialog.removeAttribute('data-closing');
    state.forceEnglishDetail = false;

    if (!recipeDialog.open) {
      recipeDialog.showModal();
    }

    const cacheKey = String(recipeSummary.id);
    if (!bypassCache && state.detailCache.has(cacheKey)) {
      await displayDetailInCurrentLanguage(state.detailCache.get(cacheKey));
      return;
    }

    if (state.detailController) {
      state.detailController.abort();
    }
    const controller = new AbortController();
    state.detailController = controller;

    renderDialogLoading(dict().fetchingDetail);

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
      await displayDetailInCurrentLanguage(payload.recipe);
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      renderDialogError(err.message || dict().errorGeneric, recipeSummary);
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
  langButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      setLanguage(btn.dataset.lang);
    });
  });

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

  // Apply initial language & load recipes
  applyStaticTranslations();
  fetchRecipes({ append: false });
})();
