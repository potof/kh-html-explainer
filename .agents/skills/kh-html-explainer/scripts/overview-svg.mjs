import { withOfflineChromium } from './mermaid-chromium.mjs';

// This function is serialized to the isolated Chromium process. The source is
// parsed as XML and only validated nodes are copied into a new SVG document.
function inspectOverview(source, prefix) {
  const ns = 'http://www.w3.org/2000/svg';
  const parse = new DOMParser().parseFromString(source, 'image/svg+xml');
  const root = parse.documentElement;
  if (root.namespaceURI !== ns || root.localName !== 'svg' || parse.querySelector('parsererror')
    || [...parse.childNodes].some(node => ![Node.ELEMENT_NODE, Node.COMMENT_NODE].includes(node.nodeType))) {
    throw new Error('概要図は外部参照を含まない単一のSVGにしてください');
  }
  const tags = new Set('g rect circle ellipse line path polygon polyline defs text tspan title desc marker clipPath'.split(' '));
  const length = /^(?:-?\d+(?:\.\d+)?|-?\.\d+)(?:px|em|%)?$/;
  const list = /^[+\d.,\s-]+$/;
  const lengths = new Set(('x y x1 x2 y1 y2 cx cy r rx ry dx dy width height refX refY markerWidth markerHeight '
    + 'font-size letter-spacing stroke-width stroke-dashoffset opacity fill-opacity stroke-opacity').split(' '));
  const paint = /^(?:none|transparent|currentColor|#[0-9a-f]{3,8}|rgba?\([+\d.%,\s/-]+\))$/i;
  const localReference = /^url\(#([A-Za-z_][\w.:-]*)\)$/;
  const enums = new Map([
    ['role', /^(?:img|presentation)$/], ['aria-hidden', /^(?:true|false)$/],
    ['text-anchor', /^(?:start|middle|end)$/],
    ['dominant-baseline', /^(?:auto|middle|central|alphabetic|hanging|text-before-edge)$/],
    ['font-weight', /^(?:normal|bold|[1-9]00)$/], ['font-style', /^(?:normal|italic)$/],
    ['font-family', /^[\w ',"-]+$/], ['fill-rule', /^(?:nonzero|evenodd)$/], ['clip-rule', /^(?:nonzero|evenodd)$/],
    ['stroke-linecap', /^(?:butt|round|square)$/], ['stroke-linejoin', /^(?:miter|round|bevel)$/],
    ['stroke-dasharray', /^(?:none|[+\d.,\s-]+)$/], ['orient', /^(?:auto|auto-start-reverse|-?[\d.]+)$/],
    ['markerUnits', /^(?:strokeWidth|userSpaceOnUse)$/], ['clipPathUnits', /^(?:userSpaceOnUse|objectBoundingBox)$/],
    ['transform', /^(?:(?:translate|rotate|scale|matrix|skewX|skewY)\([+\d.,\s-]+\)[\s,]*)+$/],
    ['points', list], ['viewBox', list], ['d', /^[MmLlHhVvCcSsQqTtAaZzEe+\d.,\s-]+$/],
  ]);
  const box = root.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
  if (box?.length !== 4 || !box.every(n => Number.isFinite(n) && Math.abs(n) <= 4096)
    || box[2] < 1 || box[3] < 1) throw new Error('概要図のviewBoxは最大4096 × 4096です');
  const title = root.querySelector(':scope > title');
  const desc = root.querySelector(':scope > desc');
  if (!title?.textContent.trim() || !desc?.textContent.trim()) throw new Error('概要図にtitleとdescを指定してください');

  const elements = [root, ...root.querySelectorAll('*')];
  if (elements.length > 512) throw new Error('概要図の要素は512件までです');
  const ids = new Map();
  for (const element of elements) {
    if (element.namespaceURI !== ns || (element !== root && !tags.has(element.localName))) {
      throw new Error('概要図に使用できないSVG要素があります');
    }
    if (!element.hasAttribute('id')) continue;
    if (ids.has(element.id) || !/^[A-Za-z_][\w.:-]*$/.test(element.id)) throw new Error('概要図のidが不正です');
    ids.set(element.id, { id: prefix + ids.size, tag: element.localName });
  }

  const output = document.implementation.createDocument(ns, 'svg');
  function copy(from, to) {
    for (const attr of from.attributes) {
      const { name, value, namespaceURI } = attr;
      if (from === root && name === 'xmlns' && value === ns) continue;
      if (namespaceURI) throw new Error('概要図に使用できない名前空間の属性があります');
      if (name === 'aria-labelledby' && from === root) continue;
      if (name === 'id') to.setAttribute(name, ids.get(value).id);
      else if (name === 'marker-end' || name === 'marker-start' || name === 'clip-path') {
        if (value === 'none') continue;
        const target = ids.get(localReference.exec(value)?.[1]);
        if (target?.tag !== (name === 'clip-path' ? 'clipPath' : 'marker')) throw new Error('概要図の参照は同じSVG内に限ります');
        to.setAttribute(name, 'url(#' + target.id + ')');
      } else if ((['fill', 'stroke'].includes(name) && paint.test(value))
        || (lengths.has(name) && length.test(value)) || enums.get(name)?.test(value)) {
        to.setAttribute(name, value);
      } else throw new Error('概要図に使用できないSVG属性があります');
    }
    for (const child of from.childNodes) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const target = output.createElementNS(ns, child.localName);
        copy(child, target);
        if (child === title) target.setAttribute('id', prefix + 'title');
        if (child === desc) target.setAttribute('id', prefix + 'desc');
        to.append(target);
      } else if ([Node.TEXT_NODE, Node.CDATA_SECTION_NODE].includes(child.nodeType)) {
        if (['text', 'tspan', 'title', 'desc'].includes(from.localName)) to.append(output.createTextNode(child.textContent));
      } else if (child.nodeType !== Node.COMMENT_NODE) throw new Error('概要図にはSVGの図形とテキストだけを使用できます');
    }
  }

  copy(root, output.documentElement);
  // Theme only drawings using the complete local color vocabulary. Never
  // recolor one part of a custom diagram, or accept CSS from the source.
  const palette = new Map([
    ['#ffffff', 'paper'], ['#f5f7f9', 'soft'], ['#e8f6f1', 'tint'], ['#25394b', 'ink'],
    ['#466078', 'muted'], ['#526e84', 'muted'], ['#385c76', 'link'], ['#087462', 'accent'],
    ['#086654', 'accent'], ['#63af9b', 'accent-line'], ['#adc0d0', 'border'], ['#d9e2e9', 'line'],
  ]);
  const colors = [...output.querySelectorAll('[fill], [stroke]')].flatMap(element =>
    [...element.attributes].filter(attr => ['fill', 'stroke'].includes(attr.name)
      && !['none', 'transparent', 'currentColor'].includes(attr.value)));
  if (colors.some(attr => attr.value === '#25394b') && colors.every(attr => palette.has(attr.value))) {
    output.documentElement.setAttribute('class', 'theme-graphic');
    for (const attr of colors) attr.value = 'var(--drawing-' + palette.get(attr.value) + ', ' + attr.value + ')';
  }
  for (const [name, value] of Object.entries({ role: 'img', 'aria-labelledby': prefix + 'title ' + prefix + 'desc',
    width: box[2], height: box[3] })) output.documentElement.setAttribute(name, String(value));
  return { title: title.textContent.trim(), svg: new XMLSerializer().serializeToString(output.documentElement) };
}

export async function readDiagrams(overview, detail) {
  if (overview === undefined && detail === undefined) return {};
  return withOfflineChromium(async evaluate => {
    async function inspect(source, prefix) {
      if (source === undefined) return;
      if (/<!DOCTYPE\b/i.test(source)) throw new Error('図にDOCTYPEは指定できません');
      return evaluate(`(${inspectOverview.toString()})(${JSON.stringify(source)},${JSON.stringify(prefix)})`);
    }
    const first = await inspect(overview, 'overview-svg-');
    try {
      return { overview: first, detail: await inspect(detail, 'detail-svg-') };
    } catch (error) {
      throw new Error(error.message.replaceAll('概要図', '詳細図'), { cause: error });
    }
  });
}
