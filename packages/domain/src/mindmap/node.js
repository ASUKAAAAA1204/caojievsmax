const ALLOWED_NODE_TYPES = ['root', 'group', 'word'];
const NODE_TEXT_LIMITS = {
  root: {
    chinese: 24,
    english1: 32,
    english2: 32
  },
  group: {
    groupCenter: 40
  },
  word: {
    english: 32,
    chinese: 40,
    partOfSpeech: 16
  }
};

function limitText(value, maxLength) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function sanitizeNodePayload(nodeType, payload = {}) {
  if (!ALLOWED_NODE_TYPES.includes(nodeType)) {
    throw new Error('不支持的节点类型');
  }

  if (nodeType === 'root') {
    return {
      chinese: limitText(payload.chinese, NODE_TEXT_LIMITS.root.chinese),
      english1: limitText(payload.english1, NODE_TEXT_LIMITS.root.english1),
      english2: limitText(payload.english2, NODE_TEXT_LIMITS.root.english2)
    };
  }

  if (nodeType === 'group') {
    return {
      groupCenter: limitText(payload.groupCenter, NODE_TEXT_LIMITS.group.groupCenter)
    };
  }

  return {
    english: limitText(payload.english, NODE_TEXT_LIMITS.word.english),
    chinese: limitText(payload.chinese, NODE_TEXT_LIMITS.word.chinese),
    partOfSpeech: limitText(payload.partOfSpeech, NODE_TEXT_LIMITS.word.partOfSpeech)
  };
}

function buildEditorForm(node) {
  if (!node) {
    return {
      chinese: '',
      english1: '',
      english2: '',
      groupCenter: '',
      english: '',
      partOfSpeech: ''
    };
  }

  if (node.type === 'root') {
    return {
      chinese: node.chinese || '',
      english1: node.english1 || '',
      english2: node.english2 || '',
      groupCenter: '',
      english: '',
      partOfSpeech: ''
    };
  }

  if (node.type === 'group') {
    return {
      chinese: '',
      english1: '',
      english2: '',
      groupCenter: node.groupCenter || '',
      english: '',
      partOfSpeech: ''
    };
  }

  return {
    chinese: node.chinese || '',
    english1: '',
    english2: '',
    groupCenter: '',
    english: node.english || '',
    partOfSpeech: node.partOfSpeech || ''
  };
}

module.exports = {
  ALLOWED_NODE_TYPES,
  NODE_TEXT_LIMITS,
  buildEditorForm,
  sanitizeNodePayload
};
