const paragraph = ['paragraph_open', 'inline', 'paragraph_close'];

function matches(tokens, index, types) {
  return types.every((type, offset) => tokens[index + offset]?.type === type);
}

function endOf(tokens, index) {
  const { level, type } = tokens[index];
  const close = type.replace(/_open$/, '_close');
  for (let position = index + 1; position < tokens.length; position++) {
    if (tokens[position].type === close && tokens[position].level === level) return position;
  }
}

function leadingBold(children) {
  const start = children[0]?.type === 'text' && children[0].content === '' ? 1 : 0;
  if (children[start]?.type === 'strong_open') return endOf(children, start);
}

function wrapInlineDetail(children, start, className, Token) {
  const space = new Token('text', '', 0);
  space.content = ' ';
  const open = new Token('inline_detail_open', 'span', 1);
  open.attrSet('class', className);
  children.splice(start, 0, space, open);
  children.push(new Token('inline_detail_close', 'span', -1));
}

const rating = /^(?:[○◯△×✕](?:\s*(?:対応|条件付き|非対応))?|対応|条件付き|非対応|未確認|低|中|高|小|大|少|多|なし|あり)$/u;

function formatRating({ children }, Token) {
  const close = leadingBold(children);
  if (close === undefined || children[close - 2]?.type !== 'strong_open'
    || children[close - 1].type !== 'text' || !rating.test(children[close - 1].content)) return false;
  const detail = children.slice(close + 1);
  const first = detail[0];
  const last = detail.at(-1);
  if (first?.type !== 'text' || last?.type !== 'text'
    || !/^\s*[（(]/u.test(first.content) || !/[）)]\s*$/u.test(last.content)
    || !/^(?:（[^（）]+）|\([^()]+\))$/u.test(detail.map(child => child.content).join('').trim())) return true;
  if (first === last) {
    first.content = first.content.trim().slice(1, -1).trim();
  } else {
    first.content = first.content.trimStart().slice(1);
    last.content = last.content.trimEnd().slice(0, -1);
  }
  wrapInlineDetail(children, close + 1, 'comparison-reason', Token);
  return true;
}

function formatComparisonTable(tokens, table, Token) {
  let columns = 0;
  let hasRating = false;
  const rowLabels = [];
  for (let index = 1; index < tokens.length; index++) {
    if (tokens[index].type === 'th_open') columns++;
    if (tokens[index].type !== 'td_open') continue;
    const cell = tokens[index + 1];
    if (tokens[index - 1].type === 'tr_open') rowLabels.push(cell);
    if (formatRating(cell, Token)) hasRating = true;
  }
  if (!hasRating) return;
  table.meta = { comparison: true, threeColumns: columns === 3 };
  for (const { children } of rowLabels) {
    const close = leadingBold(children);
    if (close === undefined) continue;
    const label = children[close - 1];
    if (label?.type !== 'text' || children.slice(close + 1).some(child => child.content || child.type !== 'text')) continue;
    const badge = /^(.+?)(?:（(第一候補|推奨)）|\((第一候補|推奨)\))$/u.exec(label.content);
    if (!badge) continue;
    label.content = badge[1].trimEnd();
    const text = new Token('text', '', 0);
    text.content = badge[2] ?? badge[3];
    children.push(text);
    wrapInlineDetail(children, children.length - 1, 'comparison-recommendation', Token);
  }
}

function formatNamedList(tokens, list, Token) {
  for (let index = 1; index < tokens.length; index++) {
    const item = tokens[index];
    if (item.type !== 'list_item_open' || item.level !== list.level + 1 || !matches(tokens, index + 1, paragraph)) continue;
    const { children } = tokens[index + 2];
    const close = leadingBold(children);
    if (close === undefined) continue;
    const detail = children[close + 1];
    if (detail?.type !== 'text' || !/^\s+—\s+/.test(detail.content)) continue;
    detail.content = detail.content.replace(/^\s+—\s+/, '');
    wrapInlineDetail(children, close + 1, 'list-item-detail', Token);
    list.attrSet('class', 'named-list');
  }
}

function timelineTable(tokens, inlineText) {
  const rows = [];
  for (const token of tokens) {
    if (token.type === 'tr_open') rows.push([]);
    if (token.type === 'inline') rows.at(-1).push(inlineText(token).trim());
  }
  const headings = rows.shift()?.join('|');
  if (!/^(?:日付\|出来事|時刻\|(?:出来事|予定))(?:\|補足)?$/.test(headings ?? '') || !rows.length) return;
  if (rows.some(([when, title]) => !when || !title)) return;
  return rows.map(([when, title, note]) => ({ when, title, note: note || undefined }));
}

function confirmation(tokens, inlineText) {
  if (!matches(tokens, 1, paragraph) || tokens[2].content !== '**確認事項**') return;
  let index = 4;
  const paragraphs = [];
  while (matches(tokens, index, paragraph)) {
    paragraphs.push(inlineText(tokens[index + 1]).trim());
    index += 3;
  }
  const [question, next, last] = paragraphs;
  if (!question) return;
  const list = tokens[index].type;
  if (list === 'blockquote_close' && paragraphs.length <= 3 && /^回答[：:]?$/.test(paragraphs.at(-1))
    && paragraphs.length > 1) {
    return { type: 'text', question, hint: last ? next : undefined };
  }
  if (paragraphs.length > 2 || !['ordered_list_open', 'bullet_list_open'].includes(list)) return;
  const multiple = list === 'bullet_list_open';
  const options = [];
  const item = ['list_item_open', ...paragraph, 'list_item_close'];
  index++;
  while (matches(tokens, index, item)) {
    let option = inlineText(tokens[index + 2]).trim();
    if (multiple) {
      if (!/^\[ \]\s+/.test(option)) return;
      option = option.replace(/^\[ \]\s+/, '');
    }
    options.push(option);
    index += item.length;
  }
  if (options.length >= 2 && tokens[index].type === list.replace('_open', '_close')
    && tokens[index + 1].type === 'blockquote_close') {
    return { type: multiple ? 'multiple' : 'single', question, hint: next, options };
  }
}

export function applyMarkdownComponents(state, inlineText) {
  const { tokens, Token } = state;
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    if (token.level !== 0) continue;
    let end, kind, meta;
    if (token.type === 'blockquote_open') {
      end = endOf(tokens, index);
      meta = confirmation(tokens.slice(index, end + 1), inlineText);
      if (meta) kind = 'confirmation_component';
    } else if (token.type === 'table_open') {
      end = endOf(tokens, index);
      formatComparisonTable(tokens.slice(index, end + 1), token, Token);
      index = end;
    } else if (token.type === 'bullet_list_open') {
      end = endOf(tokens, index);
      formatNamedList(tokens.slice(index, end + 1), token, Token);
      index = end;
    } else if (matches(tokens, index, paragraph)) {
      const marker = tokens[index + 1].content;
      if (marker === '**タイムライン**' && tokens[index + 3]?.type === 'table_open') {
        end = endOf(tokens, index + 3);
        const events = timelineTable(tokens.slice(index + 3, end + 1), inlineText);
        if (events) {
          kind = 'timeline_component';
          meta = { title: 'タイムライン', events };
        }
      } else if (marker === '**ディレクトリツリー**' && tokens[index + 3]?.type === 'bullet_list_open') {
        end = endOf(tokens, index + 3);
        const list = tokens.slice(index + 3, end + 1);
        kind = 'tree_component';
        meta = { list };
        for (const { type, children } of list) {
          if (type !== 'inline' || children.length !== 2 || children[0].type !== 'code_inline'
            || children[1].type !== 'text' || !children[1].content.startsWith(' — ')) continue;
          const note = new Token('tree_note_open', 'span', 1);
          note.attrSet('class', 'tree-note');
          children[1].content = children[1].content.slice(3);
          children.splice(1, 0, note);
          children.push(new Token('tree_note_close', 'span', -1));
        }
      }
    }
    if (!kind) continue;
    const component = new Token(kind, '', 0);
    component.map = token.map.slice();
    component.meta = meta;
    tokens.splice(index, end - index + 1, component);
  }
}
