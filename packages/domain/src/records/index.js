function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function toIsoString(value, fallback = '') {
  if (!value) {
    return fallback;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toISOString();
}

function createRecordId(prefix = 'record') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function createGroupId(prefix = 'group', index = 0) {
  return `${prefix}-${index + 1}`;
}

function createItemId(groupIndex = 0, itemIndex = 0) {
  return `item-${groupIndex + 1}-${itemIndex + 1}`;
}

function normalizePhraseItem(item = {}, groupIndex = 0, itemIndex = 0) {
  return {
    id: item.id || createItemId(groupIndex, itemIndex),
    text: item.text || item.word || item.english || '',
    pinyin: item.pinyin || item.partOfSpeech || '',
    note: item.note || item.chinese || ''
  };
}

function normalizePhraseGroup(group = {}, groupIndex = 0) {
  const items = Array.isArray(group.items) ? group.items : group.relatedWords || [];
  return {
    id: group.id || createGroupId('group', groupIndex),
    title: group.title || group.groupCenter || '',
    items: items.map((item, itemIndex) => normalizePhraseItem(item, groupIndex, itemIndex))
  };
}

function normalizePhraseRecord(record = {}) {
  const now = new Date().toISOString();
  const id = record.id || record._id || createRecordId();
  const center = record.center || record.globalCenter || {};
  const groups = Array.isArray(record.groups) ? record.groups : [];

  return {
    id,
    center: {
      chinese: center.chinese || '',
      pinyin: center.pinyin || center.english1 || '',
      hint: center.hint || center.english2 || ''
    },
    groups: groups.map((group, groupIndex) => normalizePhraseGroup(group, groupIndex)),
    isCollected: Boolean(record.isCollected),
    createdAt: toIsoString(record.createdAt || record.createTime, now),
    updatedAt: toIsoString(record.updatedAt || record.updatedTime, now),
    meta: {
      sourceMode: record.meta && record.meta.sourceMode ? record.meta.sourceMode : 'unknown',
      matchedTheme: record.meta && record.meta.matchedTheme ? record.meta.matchedTheme : '',
      dictUsed: Boolean(record.meta && record.meta.dictUsed),
      exactMatch: record.meta && typeof record.meta.exactMatch === 'boolean' ? record.meta.exactMatch : undefined
    }
  };
}

function toLegacyRecord(record = {}) {
  const normalized = normalizePhraseRecord(record);
  return {
    _id: normalized.id,
    globalCenter: {
      chinese: normalized.center.chinese,
      english1: normalized.center.pinyin,
      english2: normalized.center.hint
    },
    groups: normalized.groups.map((group) => ({
      groupCenter: group.title,
      relatedWords: group.items.map((item) => ({
        word: item.text,
        english: item.text,
        pinyin: item.pinyin,
        partOfSpeech: item.pinyin,
        note: item.note,
        chinese: item.note
      }))
    })),
    isCollected: normalized.isCollected,
    createTime: normalized.createdAt,
    updatedTime: normalized.updatedAt,
    meta: clone(normalized.meta)
  };
}

function sortPhraseRecords(records = []) {
  return records
    .map((record) => normalizePhraseRecord(record))
    .sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime());
}

module.exports = {
  clone,
  createGroupId,
  createItemId,
  createRecordId,
  normalizePhraseGroup,
  normalizePhraseItem,
  normalizePhraseRecord,
  sortPhraseRecords,
  toLegacyRecord,
  toIsoString
};
