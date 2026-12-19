import assert from 'node:assert/strict';
import { test } from 'node:test';
import { overviewFromMermaid, renderOverviewFlow } from '../.agents/skills/kh-html-explainer/scripts/overview-flow.mjs';
import { renderMermaid } from '../.agents/skills/kh-html-explainer/scripts/mermaid.mjs';

function graph(edges, settings = {}) {
  const ids = new Set(edges.flatMap(([from, to]) => [from, to]));
  return {
    simple: true, direction: 'LR', groups: [], nodes: [...ids].map(id => ({ id, name: id })),
    edges: edges.map(([from, to, caption = '', style = 'normal']) => [from, to, caption, style]),
    ...settings,
  };
}

test('orders overview steps by arrows, preserving edge labels and all secondary targets', () => {
  const flow = graph([
    ['b', 'd', '', 'dotted'], ['b', 'c', '結果'], ['a', 'b', '手動'],
    ['b', 'e', '', 'dotted'], ['b', 'f', '', 'dotted'],
  ]);
  const overview = overviewFromMermaid({ flow });
  assert.deepEqual(overview.steps.map(step => [step.lines[0], step.caption]), [['a', undefined], ['b', '手動'], ['c', '結果']]);
  assert.deepEqual(overview.steps[1].targets, [['d'], ['e'], ['f']]);
});

test('avoids simplifying unrelated, ambiguous, styled or incomplete paths', () => {
  const chain = [['a', 'b'], ['b', 'c']];
  const branch = ['b', 'd', '', 'dotted'];
  for (const flow of [
    graph(chain, { simple: false }), graph(chain, { direction: 'TB' }), graph(chain, { groups: [{}] }),
    graph([...chain, ['c', 'a']]), graph([...chain, ['a', 'd']]), graph([...chain, ['b', 'a']]),
    graph([...chain, branch, ['c', 'e', '', 'dotted']]), graph([...chain, branch, ['d', 'e']]),
    graph([...chain, ['b', 'd', '条件', 'dotted']]), graph([['a', 'b', '', 'thick']]),
    graph([...chain, ['x', 'y'], ['y', 'x']]), graph([...chain, ['c', 'd'], ['d', 'e'], ['e', 'f']]),
    graph([['a', 'b']], { nodes: [{ id: 'a', name: 'A', icon: 's3' }, { id: 'b', name: 'B' }] }),
  ]) assert.equal(overviewFromMermaid({ flow }), undefined);
});

test('chooses only literal local icons and escapes titles, labels and descriptions', () => {
  const flow = graph([['a', 'b', '<img src=remote>']], {
    nodes: [{ id: 'a', name: '担当者<br/>記事を確認' }, { id: 'b', name: 'CloudWatch Logs' }],
  });
  const data = overviewFromMermaid({ flow, title: '入力 & 出力', description: '<script>alert(1)</script>' });
  const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const html = renderOverviewFlow(data, 1, escape);
  assert.match(html, /入力 &amp; 出力/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /&lt;img src=remote&gt;/);
  assert.match(html, /<span>担当者<\/span><strong>記事を確認<\/strong>/);
  assert.equal((html.match(/<svg class="flow-icon"/g) ?? []).length, 2);
  assert.doesNotMatch(html, /<(img|use|image|script)\b|\bhref=|url\(/);
});

test('service names never request a download in the overview, even for explicit AWS icons', {
  skip: process.env.KH_HTML_EXPLAINER_TEST_MERMAID !== '1' && 'enable with KH_HTML_EXPLAINER_TEST_MERMAID=1',
}, async () => {
  const job = { kind: 'flowchart', overview: true, line: 1 };
  const simple = { ...job, index: 1, source: 'flowchart LR\nA[利用者] --> B[S3]' };
  const grouped = { ...job, index: 2, source: 'flowchart TB\nsubgraph VPC\nC[Lambda] --> D[DynamoDB]\nend' };
  const explicit = { ...job, index: 3, source: 'flowchart LR\nE[利用者] --> F@{ icon: "aws:ecs", label: "ECS" }' };
  const miss = new Error('simulated local cache miss');
  await assert.rejects(renderMermaid([simple, grouped, explicit], async (ids, cachedOnly) => {
    assert.deepEqual([...ids], ['ecs']);
    assert.equal(cachedOnly, true);
    throw miss;
  }), error => error === miss);
});
