const { sanitizeNodePayload } = require('./node');

const MAX_DRAFT_GROUPS = 8;
const MAX_DRAFT_ITEMS_PER_GROUP = 8;
const MIN_DRAFT_GROUPS = 1;
const MIN_DRAFT_ITEMS_PER_GROUP = 1;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function updateDraftTimestamp(draft) {
  return {
    ...draft,
    updatedAt: new Date().toISOString()
  };
}

function updateDraftRoot(draft, payload = {}) {
  const sanitized = sanitizeNodePayload('root', {
    chinese: payload.rootTitle ?? draft.rootTitle,
    english1: payload.rootSubtitle ?? draft.rootSubtitle,
    english2: payload.rootHint ?? draft.rootHint
  });

  return updateDraftTimestamp({
    ...draft,
    rootTitle: sanitized.chinese,
    rootSubtitle: sanitized.english1,
    rootHint: sanitized.english2
  });
}

function updateDraftGroupTitle(draft, groupId, title) {
  const sanitized = sanitizeNodePayload('group', {
    groupCenter: title
  });

  return updateDraftTimestamp({
    ...draft,
    groups: draft.groups.map((group) =>
      group.id === groupId
        ? {
            ...group,
            title: sanitized.groupCenter
          }
        : group
    )
  });
}

function updateDraftWord(draft, groupId, itemId, payload = {}) {
  const sanitized = sanitizeNodePayload('word', {
    english: payload.text,
    chinese: payload.note,
    partOfSpeech: payload.pinyin
  });

  return updateDraftTimestamp({
    ...draft,
    groups: draft.groups.map((group) =>
      group.id === groupId
        ? {
            ...group,
            items: group.items.map((item) =>
              item.id === itemId
                ? {
                    ...item,
                    text: sanitized.english,
                    note: sanitized.chinese,
                    pinyin: sanitized.partOfSpeech
                  }
                : item
            )
          }
        : group
    )
  });
}

function addDraftGroup(draft) {
  if (draft.groups.length >= MAX_DRAFT_GROUPS) {
    throw new Error('Mindmap group limit reached');
  }

  return updateDraftTimestamp({
    ...draft,
    groups: draft.groups.concat({
      id: createId('group'),
      title: 'New Group',
      items: [
        {
          id: createId('item'),
          text: 'New Word',
          pinyin: '',
          note: 'Edit this note'
        }
      ]
    })
  });
}

function removeDraftGroup(draft, groupId) {
  if (draft.groups.length <= MIN_DRAFT_GROUPS) {
    throw new Error('At least one group must remain');
  }

  return updateDraftTimestamp({
    ...draft,
    groups: draft.groups.filter((group) => group.id !== groupId)
  });
}

function addDraftWord(draft, groupId) {
  return updateDraftTimestamp({
    ...draft,
    groups: draft.groups.map((group) => {
      if (group.id !== groupId) {
        return group;
      }

      if (group.items.length >= MAX_DRAFT_ITEMS_PER_GROUP) {
        throw new Error('Mindmap item limit reached');
      }

      return {
        ...group,
        items: group.items.concat({
          id: createId('item'),
          text: 'New Word',
          pinyin: '',
          note: 'Edit this note'
        })
      };
    })
  });
}

function removeDraftWord(draft, groupId, itemId) {
  return updateDraftTimestamp({
    ...draft,
    groups: draft.groups.map((group) => {
      if (group.id !== groupId) {
        return group;
      }

      if (group.items.length <= MIN_DRAFT_ITEMS_PER_GROUP) {
        throw new Error('At least one item must remain in each group');
      }

      return {
        ...group,
        items: group.items.filter((item) => item.id !== itemId)
      };
    })
  });
}

module.exports = {
  MAX_DRAFT_GROUPS,
  MAX_DRAFT_ITEMS_PER_GROUP,
  MIN_DRAFT_GROUPS,
  MIN_DRAFT_ITEMS_PER_GROUP,
  addDraftGroup,
  addDraftWord,
  clone,
  removeDraftGroup,
  removeDraftWord,
  updateDraftGroupTitle,
  updateDraftRoot,
  updateDraftWord
};
