function normalizeDictionaryQuery(value) {
  const raw = String(value || '').trim();
  const hasAsciiLetter = /[a-z]/i.test(raw);
  const normalized = raw
    .normalize('NFKC')
    .replace(/[\u3000\uff0c\u3002\uff01\uff1f\uff1b\uff1a\u3001\u201c\u201d\u2018\u2019\uff08\uff09\u3010\u3011]/g, ' ')
    .replace(/\s+/g, hasAsciiLetter ? ' ' : '')
    .trim();

  return hasAsciiLetter ? normalized.toLowerCase() : normalized;
}

function uniqueBy(values, getKey) {
  const seen = new Set();
  const result = [];

  values.forEach((value) => {
    const key = getKey(value);
    if (!key || seen.has(key)) {
      return;
    }

    seen.add(key);
    result.push(value);
  });

  return result;
}

function tokenizeQuery(query) {
  const normalized = normalizeDictionaryQuery(query);
  const englishTokens = normalized
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2);

  if (englishTokens.length > 0) {
    return englishTokens;
  }

  const tokens = new Set([normalized]);
  const maxWindow = Math.min(normalized.length, 4);
  for (let size = 2; size <= maxWindow; size += 1) {
    for (let index = 0; index + size <= normalized.length; index += 1) {
      tokens.add(normalized.slice(index, index + size));
    }
  }

  return Array.from(tokens).filter(Boolean);
}

function countSharedCharacters(left, right) {
  const rightChars = new Set(String(right || '').split(''));
  return Array.from(new Set(String(left || '').split(''))).filter((char) => rightChars.has(char)).length;
}

function buildGeneratorCandidateTokens(query, anchor) {
  const tokens = new Set([String(query || ''), String(anchor || '')]);

  [query, anchor].forEach((wordValue) => {
    const word = String(wordValue || '');
    const maxWindow = Math.min(word.length, 4);
    for (let size = 2; size <= maxWindow; size += 1) {
      for (let index = 0; index + size <= word.length; index += 1) {
        tokens.add(word.slice(index, index + size));
      }
    }
  });

  return Array.from(tokens).filter(Boolean);
}

function scoreGeneratorCandidate(entry, query, anchor) {
  const word = String(entry && entry.word ? entry.word : '');
  const tags = Array.isArray(entry && entry.tags) ? entry.tags : [];
  const containsQuery = word.includes(query);
  const containsAnchor = word.includes(anchor);
  const startsWithAnchor = word.startsWith(anchor);
  const endsWithAnchor = word.endsWith(anchor);
  const sharedChars = countSharedCharacters(query, word);
  const commonBoost = entry && entry.rank !== null && entry.rank !== undefined ? Math.max(0, 15000 - entry.rank) : 0;
  const themeBoost = tags.includes('cet-theme') ? 1800 : 0;
  const cetBoost = tags.includes('cet-high-frequency') ? 2600 : 0;

  return (
    (containsQuery ? 1400 : 0) +
    (containsAnchor ? 1000 : 0) +
    (startsWithAnchor ? 260 : 0) +
    (endsWithAnchor ? 220 : 0) +
    sharedChars * 120 +
    commonBoost +
    themeBoost +
    cetBoost +
    Math.max(0, Number(entry && entry.score) / 50)
  );
}

function rankGeneratorCandidates(entries, options = {}) {
  const query = String(options.query || '');
  const anchor = String(options.anchor || query);
  const minScore = Number(options.minScore) || 600;
  const seen = new Set();
  const candidates = [];

  entries.forEach((entry) => {
    if (!entry || !entry.word || entry.word === query || seen.has(entry.word)) {
      return;
    }

    const score = scoreGeneratorCandidate(entry, query, anchor);
    if (score < minScore) {
      return;
    }

    seen.add(entry.word);
    candidates.push({ entry, score });
  });

  return candidates.sort((left, right) => right.score - left.score).map((item) => item.entry);
}

function selectGeneratorAnchor(options = {}) {
  const query = String(options.query || '');
  const themeHint = options.themeHint || null;
  const lookupWords = typeof options.lookupWords === 'function' ? options.lookupWords : () => [];
  const anchor = themeHint && themeHint.anchor ? String(themeHint.anchor) : query;
  const queryMatches = lookupWords(query).filter((entry) => entry && entry.word === query);

  if (queryMatches.length > 0) {
    return { anchor: query, anchorEntry: queryMatches[0] };
  }

  const exactMatches = lookupWords(anchor).filter((entry) => entry && entry.word === anchor);
  if (exactMatches.length > 0) {
    return { anchor, anchorEntry: exactMatches[0] };
  }

  const tokens = buildGeneratorCandidateTokens(query, anchor)
    .sort((left, right) => right.length - left.length)
    .filter((token) => token.length >= 2);

  for (const token of tokens) {
    const matches = lookupWords(token).filter((entry) => entry && String(entry.word || '').includes(token));
    if (matches.length > 0) {
      return { anchor: token, anchorEntry: matches[0] };
    }
  }

  return { anchor, anchorEntry: null };
}

function tokenizeEnglishText(text) {
  return String(text || '')
    .toLowerCase()
    .split(/[^a-z]+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 3);
}

function rankDictionaryPhrases(phrases, options = {}) {
  const tokens = Array.isArray(options.tokens) ? options.tokens.filter(Boolean) : [];
  const tokenSet = new Set(tokens);
  const category = String(options.category || '');

  return phrases
    .map((phrase, index) => {
      const relatedTo = Array.isArray(phrase && phrase.relatedTo) ? phrase.relatedTo : [];
      const relatedHits = relatedTo.filter((token) => tokenSet.has(token)).length;
      const phraseHits = tokens.filter((token) => String(phrase && phrase.phrase ? phrase.phrase : '').includes(token)).length;
      const categoryBoost = category && String(phrase && phrase.chinese ? phrase.chinese : '').includes(category.slice(0, 2)) ? 2 : 0;
      const cetBoost = phrase && phrase.source === 'cet-high-frequency' ? 5 : 0;
      const score = relatedHits * 4 + phraseHits + categoryBoost + cetBoost;

      return {
        phrase,
        index,
        score
      };
    })
    .filter((item) => item.score > 0)
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }

      return left.index - right.index;
    });
}

function createDictionaryService(lexicon) {
  const words = Array.isArray(lexicon && lexicon.words) ? lexicon.words : [];
  const phrases = Array.isArray(lexicon && lexicon.phrases) ? lexicon.phrases : [];
  const lookup = lexicon && lexicon.lookup && typeof lexicon.lookup === 'object' ? lexicon.lookup : {};
  const searchIndex = lexicon && lexicon.searchIndex && typeof lexicon.searchIndex === 'object' ? lexicon.searchIndex : null;
  const stats = lexicon && lexicon.stats && typeof lexicon.stats === 'object' ? lexicon.stats : {};

  const exactWordMap = new Map();
  words.forEach((entry) => {
    const key = normalizeDictionaryQuery(entry.word);
    if (!key) {
      return;
    }

    const bucket = exactWordMap.get(key) || [];
    bucket.push(entry);
    exactWordMap.set(key, bucket);
  });

  function lookupByToken(token) {
    const normalized = normalizeDictionaryQuery(token);
    const indexes = Array.isArray(lookup[normalized]) ? lookup[normalized] : [];
    return indexes.map((index) => words[index]).filter(Boolean);
  }

  function entriesFromWordIndex(indexName, key) {
    if (!searchIndex || !searchIndex[indexName]) {
      return [];
    }

    const normalized = normalizeDictionaryQuery(key);
    const indexes = Array.isArray(searchIndex[indexName][normalized]) ? searchIndex[indexName][normalized] : [];
    return indexes.map((index) => words[index]).filter(Boolean);
  }

  function phrasesFromIndex(indexName, key) {
    if (!searchIndex || !searchIndex[indexName]) {
      return [];
    }

    const normalized = normalizeDictionaryQuery(key);
    const indexes = Array.isArray(searchIndex[indexName][normalized]) ? searchIndex[indexName][normalized] : [];
    return indexes.map((index) => phrases[index]).filter(Boolean);
  }

  function lookupDictionaryEntries(query) {
    const normalized = normalizeDictionaryQuery(query);
    if (!normalized) {
      return [];
    }

    const exact = searchIndex ? entriesFromWordIndex('wordExact', normalized) : exactWordMap.get(normalized) || [];
    if (exact.length > 0) {
      return exact;
    }

    return lookupByToken(normalized).filter((entry) => normalizeDictionaryQuery(entry.word) === normalized);
  }

  function lookupDictionaryEntry(query) {
    return lookupDictionaryEntries(query)[0] || null;
  }

  function scoreWord(entry, normalizedQuery, tokenSet) {
    const word = normalizeDictionaryQuery(entry.word);
    const gloss = normalizeDictionaryQuery(entry.gloss || '');
    const entryTokens = Array.isArray(entry.tokens) ? entry.tokens.map(normalizeDictionaryQuery) : [];
    const exact = word === normalizedQuery;
    const startsWith = word.startsWith(normalizedQuery);
    const includes = word.includes(normalizedQuery);
    const tokenHit = entryTokens.some((token) => tokenSet.has(token)) || tokenSet.has(word);
    const glossHit = Array.from(tokenSet).some((token) => token.length >= 3 && gloss.includes(token));
    const cetBoost = Array.isArray(entry.tags) && entry.tags.includes('cet-high-frequency') ? 300 : 0;
    const commonBoost = Array.isArray(entry.tags) && entry.tags.includes('common') ? 120 : 0;
    const rankBoost = entry.rank !== null && entry.rank !== undefined ? Math.max(0, 10000 - Number(entry.rank)) / 40 : 0;

    if (!exact && !startsWith && !includes && !tokenHit && !glossHit) {
      return 0;
    }

    return (
      (exact ? 10000 : 0) +
      (startsWith ? 6000 : 0) +
      (includes ? 3000 : 0) +
      (tokenHit ? 2200 : 0) +
      (glossHit ? 1200 : 0) +
      cetBoost +
      commonBoost +
      rankBoost
    );
  }

  function searchDictionaryEntries(query, options = {}) {
    const normalized = normalizeDictionaryQuery(query);
    const limit = Math.max(1, Math.min(Number(options.limit) || 20, 100));
    if (!normalized) {
      return [];
    }

    const tokens = tokenizeQuery(normalized);
    const tokenSet = new Set(tokens);
    const lookupCandidates = tokens.flatMap(lookupByToken);
    const exactCandidates = lookupDictionaryEntries(normalized);
    const indexedCandidates = searchIndex
      ? tokens.flatMap((token) => [
        ...entriesFromWordIndex('wordPrefix', token),
        ...entriesFromWordIndex('wordToken', token)
      ])
      : [];
    const scannedCandidates = searchIndex
      ? []
      : words.filter((entry) => {
        const word = normalizeDictionaryQuery(entry.word);
        if (word === normalized || word.startsWith(normalized) || word.includes(normalized)) {
          return true;
        }

        const entryTokens = Array.isArray(entry.tokens) ? entry.tokens.map(normalizeDictionaryQuery) : [];
        return entryTokens.some((token) => tokenSet.has(token));
      });

    return uniqueBy([...exactCandidates, ...lookupCandidates, ...indexedCandidates, ...scannedCandidates], (entry) => entry.word)
      .map((entry) => ({
        entry,
        score: scoreWord(entry, normalized, tokenSet)
      }))
      .filter((item) => item.score > 0)
      .sort((left, right) => right.score - left.score)
      .slice(0, limit)
      .map((item) => item.entry);
  }

  function lookupPhrasesByQuery(query, options = {}) {
    const normalized = normalizeDictionaryQuery(query);
    const limit = Math.max(1, Math.min(Number(options.limit) || 20, 100));
    if (!normalized) {
      return [];
    }

    const tokens = tokenizeQuery(normalized);
    const tokenSet = new Set(tokens);
    const phrasePool = searchIndex
      ? uniqueBy(
        [
          ...phrasesFromIndex('phraseExact', normalized),
          ...tokens.flatMap((token) => phrasesFromIndex('phraseToken', token))
        ],
        (phrase) => phrase.phrase
      )
      : phrases;

    return phrasePool
      .map((phrase, index) => {
        const phraseText = normalizeDictionaryQuery(phrase.phrase);
        const chinese = normalizeDictionaryQuery(phrase.chinese || '');
        const relatedTo = Array.isArray(phrase.relatedTo) ? phrase.relatedTo.map(normalizeDictionaryQuery) : [];
        const exact = phraseText === normalized;
        const includes = phraseText.includes(normalized) || chinese.includes(normalized);
        const relatedHits = relatedTo.filter((token) => tokenSet.has(token)).length;
        const sourceBoost = phrase.source === 'cet-high-frequency' ? 5 : 0;
        const score = (exact ? 1000 : 0) + (includes ? 400 : 0) + relatedHits * 80 + sourceBoost;

        return {
          phrase,
          index,
          score
        };
      })
      .filter((item) => item.score > 0)
      .sort((left, right) => {
        if (right.score !== left.score) {
          return right.score - left.score;
        }

        return left.index - right.index;
      })
      .slice(0, limit)
      .map((item) => item.phrase);
  }

  function getDictionarySourceSummary() {
    return {
      version: lexicon.version || '',
      generatedAt: lexicon.generatedAt || '',
      wordCount: Number(stats.wordCount) || words.length,
      phraseCount: Number(stats.phraseCount) || phrases.length,
      themeCount: Number(stats.themeCount) || 0,
      sourceSummary: stats.sourceSummary || {},
      hasSearchIndex: Boolean(searchIndex)
    };
  }

  return {
    getDictionarySourceSummary,
    lookupDictionaryEntries,
    lookupDictionaryEntry,
    lookupPhrasesByQuery,
    normalizeDictionaryQuery,
    searchDictionaryEntries
  };
}

module.exports = {
  buildGeneratorCandidateTokens,
  createDictionaryService,
  countSharedCharacters,
  normalizeDictionaryQuery,
  rankDictionaryPhrases,
  rankGeneratorCandidates,
  selectGeneratorAnchor,
  tokenizeEnglishText,
  tokenizeQuery
};
