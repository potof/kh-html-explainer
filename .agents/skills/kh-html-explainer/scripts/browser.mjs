export function initializePage() {
  const article = document.querySelector('article');
  const header = document.querySelector('.document-header');
  const displayToggle = document.querySelector('#display-toggle');
  const displayPanel = document.querySelector('#display-panel');
  const overview = article.querySelector('.card--overview');
  const back = header.querySelector('.overview-back');

  function setDisplayOpen(open) {
    displayPanel.hidden = !open;
    displayToggle.setAttribute('aria-expanded', String(open));
    if (open) setPreviewOpen(false);
  }
  displayToggle.addEventListener('click', () => setDisplayOpen(displayPanel.hidden));
  function dismissDisplay(event) {
    if (!displayPanel.hidden && !displayPanel.contains(event.target) && !displayToggle.contains(event.target)) {
      setDisplayOpen(false);
    }
  }
  document.addEventListener('click', dismissDisplay);
  document.addEventListener('focusin', dismissDisplay);

  const themes = document.querySelectorAll('[data-theme-choice]');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  for (const button of themes) {
    button.addEventListener('click', () => {
      const mode = button.dataset.themeChoice;
      document.documentElement.dataset.htmlExplainerMode = mode;
      themeColor?.setAttribute('content', mode === 'dark' ? '#121619' : '#f6f7f8');
      for (const choice of themes) choice.setAttribute('aria-pressed', String(choice === button));
    });
  }

  const layouts = document.querySelectorAll('[data-layout-choice]');
  for (const button of layouts) {
    button.addEventListener('click', () => {
      document.documentElement.dataset.htmlExplainerLayout = button.dataset.layoutChoice;
      for (const choice of layouts) choice.setAttribute('aria-pressed', String(choice === button));
    });
  }

  const sizes = [90, 100, 110, 120, 130];
  let selectedSize = sizes.indexOf(100);
  const fontButtons = document.querySelectorAll('[data-font-step]');
  const sizeStatus = document.querySelector('#font-size-status');
  const diagrams = article.querySelectorAll('figure .scroll > svg[viewBox]');
  const resizableCards = [...article.querySelectorAll(':scope > section.card:not(.card--references, .card--overview)')];

  function sizeCards() {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const range = document.createRange();
    const widths = resizableCards.map((card) => {
      const body = card.querySelector('.card-body');
      let contentWidth = 0;

      for (const table of body.querySelectorAll('table')) {
        const columns = table.rows[0]?.cells.length ?? 0;
        const columnWidth = 10 * parseFloat(getComputedStyle(table).fontSize);
        contentWidth = Math.max(contentWidth, columns * columnWidth);
      }
      for (const diagram of body.querySelectorAll('.diagram-scroll > svg[viewBox]')) {
        contentWidth = Math.max(contentWidth, Number(diagram.getAttribute('width')) * 0.9);
      }
      for (const code of body.querySelectorAll('pre > code')) {
        range.selectNodeContents(code);
        const width = range.getBoundingClientRect().width + 28;
        contentWidth = Math.max(contentWidth, Math.min(width, 30 * rem));
      }

      const padding = getComputedStyle(body);
      return Math.ceil(contentWidth + parseFloat(padding.paddingLeft) + parseFloat(padding.paddingRight) + 2);
    });
    resizableCards.forEach((card, index) => {
      card.style.setProperty('--preferred-card-width', `${widths[index]}px`);
    });
    article.classList.add('cards-fit');
  }

  function updateFontButtons() {
    for (const control of fontButtons) {
      const next = selectedSize + Number(control.dataset.fontStep);
      control.setAttribute('aria-disabled', String(sizes[next] === undefined));
    }
  }
  for (const button of fontButtons) {
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') === 'true') return;
      selectedSize += Number(button.dataset.fontStep);
      const size = sizes[selectedSize];
      document.documentElement.dataset.htmlExplainerSize = String(size);
      for (const diagram of diagrams) {
        // Updating just width changes the intrinsic ratio and shrinks text in a constrained container.
        for (const dimension of ['width', 'height']) {
          diagram.setAttribute(dimension, String(diagram.viewBox.baseVal[dimension] * size / 100));
        }
      }
      sizeCards();
      sizeStatus.textContent = `${size}%`;
      updateFontButtons();
    });
  }
  updateFontButtons();
  sizeCards();

  const viewer = document.querySelector('#diagram-viewer');
  const viewerBody = viewer.querySelector('#viewer-body');
  const zoom = viewer.querySelector('#viewer-zoom');
  function setZoom(enlarged) {
    const panel = viewerBody.firstElementChild;
    const center = (panel.scrollLeft + panel.clientWidth / 2) / panel.scrollWidth;
    viewer.classList.toggle('zoomed', enlarged);
    zoom.textContent = enlarged ? '全体を表示' : '拡大';
    zoom.setAttribute('aria-pressed', String(enlarged));
    panel.scrollLeft = center * panel.scrollWidth - panel.clientWidth / 2;
    panel.scrollTop = 0;
  }
  zoom.addEventListener('click', () => setZoom(!viewer.classList.contains('zoomed')));
  viewer.querySelector('#viewer-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  if (viewer.showModal) {
    for (const diagram of diagrams) {
      const panel = diagram.parentElement;
      const figure = panel.closest('figure');
      const caption = figure.querySelector('figcaption');
      const heading = caption || figure.closest('.card').querySelector('h2');
      const title = heading.textContent.trim();
      const expand = document.createElement('button');
      expand.type = 'button';
      expand.className = 'expand-diagram';
      expand.textContent = '拡大';
      expand.setAttribute('aria-label', title + 'を拡大');
      expand.setAttribute('aria-haspopup', 'dialog');
      if (caption) caption.append(expand);
      else heading.after(expand);
      expand.addEventListener('click', () => {
        setPreviewOpen(false);
        const left = panel.scrollLeft;
        // Move the original SVG. Cloning would duplicate marker, clip-path and icon IDs.
        const placeholder = document.createElement('div');
        placeholder.style.height = panel.offsetHeight + 'px';
        panel.replaceWith(placeholder);
        viewer.querySelector('#viewer-title').textContent = title;
        viewerBody.className = figure.className;
        viewerBody.style.setProperty('--native-width', diagram.viewBox.baseVal.width + 'px');
        viewerBody.append(panel);
        viewer.showModal();
        setZoom(false);
        viewer.addEventListener('close', () => {
          placeholder.replaceWith(panel);
          panel.scrollLeft = left;
          panel.scrollTop = 0;
          expand.focus({ preventScroll: true });
        }, { once: true });
      });
    }
  }

  for (const table of article.querySelectorAll('.comparison-table--three-columns table')) {
    const columns = [...table.tHead.rows[0].cells].map(cell => cell.textContent.trim());
    for (const row of table.tBodies[0].rows) {
      for (const cell of row.cells) cell.dataset.label = columns[cell.cellIndex];
    }
    table.classList.add('has-labels');
  }

  const cards = [...document.querySelectorAll('article .card')];
  const collect = document.querySelector('#collect-comments');
  const preview = document.querySelector('#agent-instructions');
  const output = document.querySelector('#instructions-text');
  const status = document.querySelector('#comment-status');
  let count = 0;

  function setPreviewOpen(open) {
    preview.hidden = !open;
    collect.setAttribute('aria-expanded', String(open));
    collect.textContent = open ? '指示文を閉じる' : `指示文 ${count}`;
    if (open) setDisplayOpen(false);
  }

  function quote(value) {
    return value.split(/\r?\n/).map((line) => `> ${line}`).join('\n');
  }

  function refreshInstructions() {
    count = 0;
    const entries = cards.flatMap((card) => {
      const answers = [...card.querySelectorAll('.confirmation-form')].flatMap((confirmation) => {
        const values = [...confirmation.querySelectorAll('[data-confirmation-answer]')]
          .filter((input) => input.tagName === 'TEXTAREA' || input.checked)
          .map((input) => input.value.trim())
          .filter(Boolean);
        if (!values.length) return [];
        const question = confirmation.querySelector('.confirmation-question').textContent;
        return [`確認事項：${question}\n${quote(values.join('\n'))}`];
      });
      const note = card.querySelector('.comment-input').value.trim();
      if (note) answers.push(note);
      for (const input of card.querySelectorAll('.paragraph-note-input')) {
        if (!input.value.trim()) continue;
        const paragraph = input.closest('.paragraph-review').previousElementSibling;
        const text = paragraph.textContent.trim().replace(/\s+/g, ' ');
        answers.push(`段落への注記（原稿 ${paragraph.dataset.sourceLine}行目）\n${quote(text)}\n\n修正メモ\n${quote(input.value.trim())}`);
      }
      if (!answers.length) return [];
      count += answers.length;
      const heading = card.querySelector('.card-header h2');
      const section = heading ? `${card.dataset.panelId} — ${heading.textContent.trim()} (${heading.id})` : '導入・本文';
      return [`## ${section}\n\n${answers.join('\n\n')}`];
    });
    collect.disabled = entries.length === 0;
    collect.hidden = collect.disabled;
    output.value = entries.length
      ? [`# ${document.title}\n\n以下の回答、コメント、注記を資料に反映してください。`, ...entries].join('\n\n')
      : '';
    if (preview.hidden || !entries.length) setPreviewOpen(false);
    status.textContent = '';
  }

  const reviewToggle = document.querySelector('#toggle-paragraph-review');
  const paragraphs = article.querySelectorAll('p[data-source-line]');
  let addedParagraphControls = false;
  reviewToggle.hidden = paragraphs.length === 0;
  reviewToggle.addEventListener('click', () => {
    const enabled = article.classList.toggle('is-reviewing');
    reviewToggle.setAttribute('aria-pressed', String(enabled));
    if (addedParagraphControls) return;

    for (const paragraph of paragraphs) {
      const control = document.createElement('div');
      control.className = 'paragraph-review';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'paragraph-note-toggle';
      button.textContent = 'この段落に注記';
      button.setAttribute('aria-label', `原稿 ${paragraph.dataset.sourceLine}行目の段落に注記`);
      button.setAttribute('aria-expanded', 'false');
      control.append(button);
      paragraph.after(control);

      let field;
      let input;
      button.addEventListener('click', () => {
        if (!field) {
          field = document.createElement('label');
          field.textContent = '修正メモ';
          field.hidden = true;
          input = document.createElement('textarea');
          input.className = 'paragraph-note-input';
          input.rows = 2;
          field.append(input);
          control.append(field);
          input.addEventListener('input', () => {
            button.classList.toggle('has-comment', Boolean(input.value.trim()));
            refreshInstructions();
          });
        }
        field.hidden = !field.hidden;
        button.setAttribute('aria-expanded', String(!field.hidden));
        if (!field.hidden) input.focus();
      });
    }
    addedParagraphControls = true;
  });

  for (const card of cards) {
    const toggle = card.querySelector('.card-comment-toggle');
    const field = card.querySelector('.card-comment');
    const input = field.querySelector('.comment-input');
    toggle.addEventListener('click', () => {
      const open = field.hidden;
      field.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) {
        input.focus({ preventScroll: true });
        const rect = field.getBoundingClientRect();
        if (rect.bottom > innerHeight - 20 || rect.top < header.offsetHeight) {
          field.scrollIntoView({ block: 'center' });
        }
      }
    });
    const markDraft = () => toggle.classList.toggle('has-comment', Boolean(input.value.trim()));
    input.addEventListener('input', markDraft);
    markDraft();
  }

  for (const input of document.querySelectorAll('.comment-input, [data-confirmation-answer]')) {
    input.addEventListener('input', refreshInstructions);
  }
  collect.addEventListener('click', () => {
    if (!preview.hidden) {
      setPreviewOpen(false);
      return;
    }
    refreshInstructions();
    if (collect.disabled) return;
    setPreviewOpen(true);
    output.focus({ preventScroll: true });
  });
  function closePreview() {
    setPreviewOpen(false);
    collect.focus({ preventScroll: true });
  }
  document.querySelector('#dismiss-instructions').addEventListener('click', closePreview);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || viewer.open) return;
    if (!displayPanel.hidden) {
      setDisplayOpen(false);
      displayToggle.focus({ preventScroll: true });
    } else if (!preview.hidden) closePreview();
  });
  document.querySelector('#copy-instructions').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(output.value);
      status.textContent = '指示文をコピーしました。';
    } catch {
      output.focus();
      output.select();
      status.textContent = '選択した指示文をコピーしてください。';
    }
  });

  refreshInstructions();
  document.querySelectorAll('[data-enhanced]').forEach((element) => { element.hidden = false; });
  if (back) {
    const heading = overview.querySelector('.card-header');
    const updateBack = () => { back.hidden = heading.getBoundingClientRect().bottom > 0; };
    if (window.IntersectionObserver) new IntersectionObserver(updateBack).observe(heading);
    else window.addEventListener('scroll', updateBack, { passive: true });
    updateBack();
  }
  const measureHeader = () => {
    // Offset article anchors only. Root scroll padding also moves sticky controls on focus.
    article.style.setProperty('--header-height', header.offsetHeight + 'px');
  };
  measureHeader();
  if (window.ResizeObserver) new ResizeObserver(measureHeader).observe(header);
  else window.addEventListener('resize', measureHeader);
}
