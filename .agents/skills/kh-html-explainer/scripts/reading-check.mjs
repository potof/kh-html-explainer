import { withOfflineChromium } from './mermaid-chromium.mjs';

// Serialized into an isolated browser. Only the renderer's own hashed page is loaded.
async function inspectPage() {
  await document.fonts.ready;
  const warnings = [];
  const overview = document.querySelector('.card--overview');
  const frame = overview?.querySelector('.overview-flow, .overview-figure .scroll, .diagram-scroll');
  if (document.documentElement.scrollWidth > innerWidth + 1) {
    warnings.push(`[表示 ${innerWidth}px] 文書全体が画面幅を超えています。`);
  }
  if (frame && frame.scrollWidth > frame.clientWidth + 1) {
    warnings.push(`[概要図 ${innerWidth}px] 主経路が横に収まりません。接続の詳細を下の図に移せるか確認してください。`);
  }
  if (innerWidth < 760) return warnings;
  if (document.querySelector('.document-tools').hidden) throw new Error('表示操作を初期化できません');

  const normalize = text => text.replace(/[\s。、.]/gu, '');
  const labels = new Set();
  for (const label of document.querySelectorAll('article figure :is(text, .flow-step strong, .flow-targets strong, .flow-targets span)')) {
    labels.add(normalize(label.textContent));
  }
  const seen = new Set();
  for (const paragraph of document.querySelectorAll('article .card:not(.card--references) :is(p[data-source-line], li)')) {
    if (paragraph.closest('figure, .confirmation-form, .timeline, .directory-tree') || paragraph.querySelector('p, ul, ol')) continue;
    const text = normalize((paragraph.querySelector('.list-item-detail') || paragraph).textContent);
    const position = paragraph.dataset.sourceLine ? `Markdown ${paragraph.dataset.sourceLine}行目`
      : `カード${paragraph.closest('.card').dataset.panelId || '導入'}のリスト`;
    if (text.length >= 12 && (labels.has(text) || seen.has(text))) {
      warnings.push(`${position} [重複] 図や他の段落と同じ内容です。判断に必要な条件や根拠を残してください。`);
    }
    if (/必要に応じて|適宜|基準を超えたら|適切なタイミング/.test(text)) {
      warnings.push(`${position} [判断条件] いつ、何を見て判断するかを確認してください。`);
    }
    seen.add(text);
  }
  if (!frame) return warnings;
  const textElements = [...frame.querySelectorAll('svg text, .flow-step strong, .flow-targets span, .flow-transition')]
    .filter(element => element.textContent.trim());
  const sizes = () => textElements.map(element => {
    const matrix = element.getScreenCTM?.();
    return parseFloat(getComputedStyle(element).fontSize) * (matrix ? Math.hypot(matrix.a, matrix.b) : 1);
  });
  const initial = sizes();
  if (initial.some(size => size < 11.9)) {
    warnings.push('[概要図] PC表示で12px未満の文字があります。主なラベルを大きくしてください。');
  }
  if (textElements.length < 2) {
    warnings.push('[概要図] 図の入口と結果をラベルから読み取れるか確認してください。');
  }
  for (const svg of overview.querySelectorAll('.scroll > svg')) {
    const box = svg.getBoundingClientRect();
    const name = svg.closest('.detail-figure') ? '詳細図' : '概要図';
    if ([...svg.querySelectorAll('text')].some(text => {
      const rect = text.getBoundingClientRect();
      return rect.width && (rect.left < box.left - 1 || rect.right > box.right + 1
        || rect.top < box.top - 1 || rect.bottom > box.bottom + 1);
    })) warnings.push(`[${name}] 図の外に文字がはみ出しています。`);
  }
  for (let i = 0; i < 3; i++) document.querySelector('[data-font-step="1"]').click();
  if (sizes().some((size, index) => size + 0.1 < initial[index])) {
    warnings.push('[概要図] 文字サイズを大きくすると、図中の文字が縮みます。');
  }
  return warnings;
}

export function checkReading(html) {
  return withOfflineChromium(async (evaluate, viewport) => {
    const warnings = [];
    for (const [width, height] of [[390, 844], [1280, 800]]) {
      await viewport(width, height);
      warnings.push(...await evaluate(`(${inspectPage.toString()})()`));
    }
    return warnings;
  }, html);
}
