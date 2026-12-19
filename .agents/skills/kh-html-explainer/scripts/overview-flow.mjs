import { label } from './component-input.mjs';

// Only literal, bundled line drawings. Labels can select a shape, never supply SVG or a URL.
const icons = [
  [/判断|決め|承認|判定|approve|decide/i, 'M8 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3M8 2h8v5H8zM8 14l3 3 5-6'],
  [/利用者|担当者|ユーザ|開発者|管理者|顧客|依頼者|レビュー担当|\b(user|operator|human)\b/i, 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2'],
  [/エージェント|モデル|\b(ai|agent|llm)\b/i, 'M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM12 2v4m-2-4h4M9 11v2m6-2v2m-5 3h4M2 11v3m20-3v3'],
  [/認証|権限|機密|マスク|セキュリティ|暗号|\b(auth|iam|secret)\b/i, 'M4 10h16v11H4zM7 10V7a5 5 0 0 1 10 0v3m-5 5v2'],
  [/メトリクス|監視|モニタ|測定|metrics|monitor/i, 'M2 13h5l3-9 5 16 3-10 1 3h3'],
  [/キャッシュ|データベース|ストレージ|\b(cache|db|database|s3|rds)\b/i, 'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0'],
  [/ブラウザ|クライアント|画面|表示|\b(client|browser|html)\b/i, 'M2 4h20v16H2zM2 9h20M5 6.5h1m2 0h1'],
  [/サーバ|オリジン|\b(api|server|origin)\b/i, 'M3 3h18v7H3zM3 14h18v7H3zM6 6.5h2m-2 11h2'],
  [/文書|資料|ログ|ファイル|報告|レポート|原稿|markdown|report/i, 'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 5h6'],
  [/通知|メール|配信|送信|notify|mail/i, 'M2 5h20v14H2zM2 5l10 8L22 5'],
  [/検証|確認|テスト|調査|検索|check|test|search/i, 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6'],
];

function iconFor(lines) {
  const path = icons.find(([match]) => match.test(lines.join(' ')))?.[1]
    ?? 'M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5';
  return `<svg class="flow-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${path}"/></svg>`;
}

// A chain of solid arrows may have one group of secondary targets. For every
// other topology keep the original Mermaid rendering, including all branches.
export function overviewFromMermaid({ flow, title, description }) {
  if (!flow?.simple || flow.direction !== 'LR' || flow.groups.length
    || flow.nodes.length > 8 || flow.edges.length !== flow.nodes.length - 1) return;
  const nodes = new Map();
  for (const { id, name, icon } of flow.nodes) {
    if (icon || typeof name !== 'string' || nodes.has(id)) return;
    const lines = name.split(/<br\s*\/?>/i).map(line => line.trim());
    if (lines.length > 2 || lines.some(line => !label(line, 50) || /[<>]/.test(line))) return;
    nodes.set(id, { lines, targets: [] });
  }
  let branch;
  for (const [from, to, caption, stroke] of flow.edges) {
    const start = nodes.get(from);
    const end = nodes.get(to);
    if (!start || !end || end.incoming || start === end) return;
    end.incoming = true;
    if (stroke === 'normal') {
      if (start.next || (caption && !label(caption, 24))) return;
      start.next = end;
      end.caption = caption;
    } else if (stroke === 'dotted' && !caption && (!branch || branch === start)) {
      branch = start;
      start.targets.push(end.lines);
    } else return;
  }
  const steps = [];
  let step = [...nodes.values()].find(node => !node.incoming);
  while (step) {
    steps.push(step);
    step = step.next;
  }
  const targets = branch?.targets.length ?? 0;
  if (steps.length < 2 || steps.length > 5 || targets > 3 || (branch && !steps.includes(branch))
    || steps.length + targets !== nodes.size) return;
  return { steps, title, description };
}

export function renderOverviewFlow({ steps, title, description }, index, escape) {
  const items = steps.map(({ lines, caption, targets }, position) => {
    const arrow = position ? `<span class="flow-transition">${escape(caption || '')}</span>` : '';
    const secondary = targets.map(target =>
      `<li>${iconFor(target)}<div><strong>${escape(target[0])}</strong>${target[1] ? `<span>${escape(target[1])}</span>` : ''}</div></li>`);
    const focus = targets.length || (steps.length >= 3 && position === Math.floor(steps.length / 2));
    const action = lines.length === 2 ? `<span>${escape(lines[0])}</span>` : '';
    return `<li>${arrow}<div class="flow-step${focus ? ' flow-focus' : ''}">${iconFor(lines)}<div>${action}<strong>${escape(lines.at(-1))}</strong></div></div>
${secondary.length ? `<ul class="flow-targets">${secondary.join('')}</ul>` : ''}</li>`;
  });
  const summary = [title, description].filter(Boolean).join('　');
  return `<figure class="overview-flow" id="diagram-${index}"><figcaption class="visually-hidden">${escape(summary)}</figcaption>
<ol class="flow-path" data-steps="${steps.length}">${items.join('\n')}</ol></figure>`;
}
