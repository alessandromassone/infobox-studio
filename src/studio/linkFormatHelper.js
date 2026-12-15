const IGNORED_INPUT_TYPES = new Set([
  'url',
  'number',
  'date',
  'time',
  'datetime-local',
  'month',
  'week',
  'color',
  'checkbox',
  'radio',
  'range',
  'file',
  'button',
  'submit',
  'reset',
  'hidden',
  'email',
  'tel',
  'password',
]);

function getAssociatedLabelText(el) {
  if (!el) return '';
  const parts = [];
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel) parts.push(ariaLabel);
  if (el.labels && el.labels.length > 0) {
    for (const label of el.labels) {
      parts.push(label.textContent || '');
    }
  }
  return parts.join(' ');
}

export function isLinkFormattableField(el) {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.dataset?.linkToolIgnore === 'true') return false;
  if (el.disabled || el.readOnly) return false;

  if (el instanceof HTMLTextAreaElement) {
    return true;
  }

  if (el instanceof HTMLInputElement) {
    const type = (el.type || 'text').toLowerCase();
    if (IGNORED_INPUT_TYPES.has(type)) return false;
    if ((el.getAttribute('inputmode') || '').toLowerCase() === 'url') return false;
    const labelText = getAssociatedLabelText(el);
    if (/\burl\b/i.test(labelText)) return false;
    return true;
  }

  return false;
}

export function isRangeWrappedAsLink(value, start, end) {
  const str = String(value ?? '');
  if (start == null || end == null || end <= start) return false;
  const raw = str.slice(start, end);
  const lead = raw.match(/^\s*/)[0].length;
  const trail = raw.match(/\s*$/)[0].length;
  const selStart = start + lead;
  const selEnd = end - trail;
  if (selEnd <= selStart) return false;

  const trimmed = str.slice(selStart, selEnd);
  if (trimmed.startsWith('[[') && trimmed.endsWith(']]') && trimmed.length > 4) {
    return { kind: 'wiki-inner', openStart: selStart, closeEnd: selEnd };
  }
  if (str.slice(Math.max(0, selStart - 2), selStart) === '[[' && str.slice(selEnd, selEnd + 2) === ']]') {
    return { kind: 'wiki-outer', openStart: selStart - 2, closeEnd: selEnd + 2 };
  }
  if (trimmed.startsWith('*') && trimmed.endsWith('*') && trimmed.length > 2 && !trimmed.slice(1, -1).includes('*')) {
    return { kind: 'star-inner', openStart: selStart, closeEnd: selEnd };
  }
  if (selStart >= 1 && str[selStart - 1] === '*' && str[selEnd] === '*') {
    return { kind: 'star-outer', openStart: selStart - 1, closeEnd: selEnd + 1 };
  }
  return false;
}

export function applySimulatedLink(value, start, end) {
  const str = String(value ?? '');
  const raw = str.slice(start, end);
  const lead = raw.match(/^\s*/)[0].length;
  const trail = raw.match(/\s*$/)[0].length;
  const selStart = start + lead;
  const selEnd = end - trail;

  if (selEnd <= selStart) {
    return null;
  }

  const wrapped = isRangeWrappedAsLink(str, start, end);
  if (wrapped) {
    const markerLen = wrapped.kind.startsWith('wiki') ? 2 : 1;
    const inner = str.slice(wrapped.openStart + markerLen, wrapped.closeEnd - markerLen);
    const nextValue = str.slice(0, wrapped.openStart) + inner + str.slice(wrapped.closeEnd);
    return {
      nextValue,
      nextStart: wrapped.openStart,
      nextEnd: wrapped.openStart + inner.length,
      action: 'removed',
      targetText: inner,
    };
  }

  const targetText = str.slice(selStart, selEnd);
  const nextValue = `${str.slice(0, selStart)}[[${targetText}]]${str.slice(selEnd)}`;
  return {
    nextValue,
    nextStart: selStart + 2,
    nextEnd: selStart + 2 + targetText.length,
    action: 'applied',
    targetText,
  };
}

export function insertSimulatedLinkAtCaret(value, start, end, linkText) {
  const str = String(value ?? '');
  const clean = String(linkText ?? '').trim();
  if (!clean) return null;
  const safeStart = Math.max(0, Math.min(str.length, start ?? str.length));
  const safeEnd = Math.max(safeStart, Math.min(str.length, end ?? safeStart));
  const token = clean.startsWith('[[') && clean.endsWith(']]') ? clean : `[[${clean}]]`;
  const nextValue = str.slice(0, safeStart) + token + str.slice(safeEnd);
  const caret = safeStart + token.length;
  return {
    nextValue,
    nextStart: caret,
    nextEnd: caret,
    token,
    targetText: clean.replace(/^\[\[|\]\]$/g, ''),
  };
}

export function setNativeFieldValue(field, nextValue) {
  if (!field) return false;
  const proto = field instanceof HTMLTextAreaElement
    ? window.HTMLTextAreaElement.prototype
    : window.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (descriptor?.set) {
    descriptor.set.call(field, nextValue);
  } else {
    field.value = nextValue;
  }
  field.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}
