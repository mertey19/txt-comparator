const state = {
  left: null,
  right: null,
  result: null,
  diffIndexes: [],
  diffIndexByRow: new Map(),
  activeDiff: -1,
  showWhitespace: true,
  onlyDiffs: false
};

const elements = {
  statusText: document.querySelector('#statusText'),
  summaryBar: document.querySelector('#summaryBar'),
  diffBody: document.querySelector('#diffBody'),
  leftHeading: document.querySelector('#leftHeading'),
  rightHeading: document.querySelector('#rightHeading'),
  leftPick: document.querySelector('#leftPick'),
  rightPick: document.querySelector('#rightPick'),
  leftFolder: document.querySelector('#leftFolder'),
  rightFolder: document.querySelector('#rightFolder'),
  leftName: document.querySelector('#leftName'),
  rightName: document.querySelector('#rightName'),
  leftPath: document.querySelector('#leftPath'),
  rightPath: document.querySelector('#rightPath'),
  leftMeta: document.querySelector('#leftMeta'),
  rightMeta: document.querySelector('#rightMeta'),
  showWhitespace: document.querySelector('#showWhitespace'),
  onlyDiffs: document.querySelector('#onlyDiffs'),
  prevDiff: document.querySelector('#prevDiff'),
  nextDiff: document.querySelector('#nextDiff'),
  swapFiles: document.querySelector('#swapFiles'),
  clearAll: document.querySelector('#clearAll')
};

function formatNumber(value) {
  return new Intl.NumberFormat('en-US').format(value);
}

function formatBytes(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function lineEndingText(lineEndings) {
  const parts = [];

  if (lineEndings.crlf) {
    parts.push(`CRLF ${lineEndings.crlf}`);
  }

  if (lineEndings.lf) {
    parts.push(`LF ${lineEndings.lf}`);
  }

  if (lineEndings.cr) {
    parts.push(`CR ${lineEndings.cr}`);
  }

  return parts.length ? parts.join(' / ') : 'None';
}

function createChip(text, className = 'meta-chip') {
  const chip = document.createElement('span');
  chip.className = className;
  chip.textContent = text;
  return chip;
}

function setStatus(text) {
  elements.statusText.textContent = text;
}

function renderFile(side) {
  const file = state[side];
  const isLeft = side === 'left';
  const name = isLeft ? elements.leftName : elements.rightName;
  const path = isLeft ? elements.leftPath : elements.rightPath;
  const meta = isLeft ? elements.leftMeta : elements.rightMeta;
  const folder = isLeft ? elements.leftFolder : elements.rightFolder;
  const heading = isLeft ? elements.leftHeading : elements.rightHeading;

  meta.replaceChildren();

  if (!file) {
    name.textContent = 'No file selected';
    path.textContent = '-';
    path.title = '';
    heading.textContent = isLeft ? 'Left' : 'Right';
    folder.disabled = true;
    return;
  }

  name.textContent = file.name;
  path.textContent = file.path;
  path.title = file.path;
  heading.textContent = file.name;
  heading.title = file.path;
  folder.disabled = false;

  meta.append(
    createChip(`${formatBytes(file.meta.bytes)}`),
    createChip(`${formatNumber(file.meta.chars)} characters`),
    createChip(`${formatNumber(file.meta.lines)} lines`),
    createChip(file.meta.encoding),
    createChip(`Line endings: ${lineEndingText(file.meta.lineEndings)}`)
  );
}

function renderAllFiles() {
  renderFile('left');
  renderFile('right');
  elements.swapFiles.disabled = !(state.left && state.right);
}

function visualizeText(value) {
  let output = '';

  for (const char of value) {
    if (char === ' ') {
      output += state.showWhitespace ? '·' : ' ';
    } else if (char === '\t') {
      output += state.showWhitespace ? '⇥' : '\t';
    } else if (char === '\r') {
      output += state.showWhitespace ? '␍' : '';
    } else if (char === '\n') {
      output += state.showWhitespace ? '␊' : '';
    } else {
      output += char;
    }
  }

  return output;
}

function createLineNumber(line) {
  const cell = document.createElement('div');
  cell.className = 'line-no';
  cell.textContent = line ? line.lineNo : '';
  return cell;
}

function createCodeCell(line, sideStatus) {
  const cell = document.createElement('div');
  cell.className = `code-cell code-cell--${sideStatus}`;

  if (!line) {
    cell.classList.add('empty');
    return cell;
  }

  for (const segment of line.segments) {
    const span = document.createElement('span');
    span.className = `token token--${segment.type}`;
    span.textContent = visualizeText(segment.text);
    cell.append(span);
  }

  return cell;
}

function renderDiff() {
  elements.diffBody.replaceChildren();

  if (!state.result) {
    elements.diffBody.append(createEmptyState('Waiting for comparison'));
    return;
  }

  const rowsWithIndex = state.result.rows
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => !state.onlyDiffs || row.type !== 'equal');

  if (rowsWithIndex.length === 0) {
    elements.diffBody.append(createEmptyState('No differences'));
    return;
  }

  const fragment = document.createDocumentFragment();

  for (const { row, index } of rowsWithIndex) {
    const rowElement = document.createElement('div');
    rowElement.className = `diff-row diff-row--${row.type}`;
    rowElement.dataset.rowIndex = String(index);

    if (state.diffIndexByRow.has(index)) {
      rowElement.dataset.diffOrder = String(state.diffIndexByRow.get(index));
    }

    const leftStatus = row.left?.status ?? 'empty';
    const rightStatus = row.right?.status ?? 'empty';

    rowElement.append(
      createLineNumber(row.left),
      createCodeCell(row.left, leftStatus),
      createLineNumber(row.right),
      createCodeCell(row.right, rightStatus)
    );

    fragment.append(rowElement);
  }

  elements.diffBody.append(fragment);
  highlightActiveDiff();
}

function createEmptyState(text) {
  const node = document.createElement('div');
  node.className = 'empty-state';
  node.textContent = text;
  return node;
}

function buildDiffIndex() {
  state.diffIndexes = [];
  state.diffIndexByRow = new Map();

  if (!state.result) {
    return;
  }

  state.result.rows.forEach((row, index) => {
    if (row.type !== 'equal') {
      state.diffIndexByRow.set(index, state.diffIndexes.length);
      state.diffIndexes.push(index);
    }
  });
}

function highlightActiveDiff() {
  document.querySelectorAll('.diff-row.is-active').forEach((row) => {
    row.classList.remove('is-active');
  });

  if (state.activeDiff < 0) {
    return;
  }

  const active = elements.diffBody.querySelector(`[data-diff-order="${state.activeDiff}"]`);

  if (active) {
    active.classList.add('is-active');
    active.scrollIntoView({ block: 'center' });
  }
}

function renderSummary() {
  elements.summaryBar.replaceChildren();

  if (!state.left || !state.right) {
    elements.summaryBar.append(createChip('Select two files to compare', 'summary-state muted'));
    elements.prevDiff.disabled = true;
    elements.nextDiff.disabled = true;
    return;
  }

  const stats = state.result.stats;
  const sameBytes = state.left.meta.hash === state.right.meta.hash;
  const stateChip = document.createElement('span');
  stateChip.className = 'summary-state';

  if (stats.exactEqual && sameBytes) {
    stateChip.classList.add('same');
    stateChip.textContent = 'Exactly identical';
  } else if (stats.exactEqual) {
    stateChip.classList.add('bytes');
    stateChip.textContent = 'Text matches, file bytes differ';
  } else {
    stateChip.classList.add('diff');
    stateChip.textContent = 'Differences found';
  }

  const chips = [
    stateChip,
    summaryMetric('Diff rows', stats.diffRows),
    summaryMetric('Changed', stats.changedLines),
    summaryMetric('Added', stats.addedLines),
    summaryMetric('Removed', stats.removedLines),
    summaryMetric('Whitespace changes', stats.whitespaceChanges),
    summaryMetric('+ Characters', stats.addedChars),
    summaryMetric('- Characters', stats.removedChars)
  ];

  elements.summaryBar.append(...chips);
  elements.prevDiff.disabled = state.diffIndexes.length === 0;
  elements.nextDiff.disabled = state.diffIndexes.length === 0;
}

function summaryMetric(label, value) {
  const chip = document.createElement('span');
  chip.className = 'summary-chip';
  chip.append(document.createTextNode(label));

  const strong = document.createElement('strong');
  strong.textContent = formatNumber(value);
  chip.append(strong);

  return chip;
}

function compareIfReady() {
  renderAllFiles();

  if (!state.left || !state.right) {
    state.result = null;
    state.activeDiff = -1;
    buildDiffIndex();
    renderSummary();
    renderDiff();
    setStatus('Waiting for comparison');
    return;
  }

  setStatus('Comparing...');
  state.result = window.txtCompare.compareTexts(state.left.text, state.right.text);
  buildDiffIndex();
  state.activeDiff = state.diffIndexes.length > 0 ? 0 : -1;
  renderSummary();
  renderDiff();

  if (state.result.stats.exactEqual) {
    setStatus('File contents match');
  } else {
    setStatus(`${formatNumber(state.result.stats.diffRows)} difference rows found`);
  }
}

async function pickFile(side) {
  try {
    setStatus(side === 'left' ? 'Choosing left file...' : 'Choosing right file...');
    const result = await window.txtCompare.selectTextFile(side);

    if (!result.canceled) {
      state[side] = result.file;
      compareIfReady();
    } else {
      setStatus('Waiting for comparison');
    }
  } catch (error) {
    setStatus(`Could not read file: ${error.message}`);
  }
}

async function loadDroppedFile(side, file) {
  try {
    const filePath = window.txtCompare.getPathForFile(file) || file.path;

    if (!filePath) {
      throw new Error('Could not resolve the file path.');
    }

    setStatus('Reading file...');
    state[side] = await window.txtCompare.readTextFile(filePath);
    compareIfReady();
  } catch (error) {
    setStatus(`Could not read file: ${error.message}`);
  }
}

function jumpDiff(delta) {
  if (state.diffIndexes.length === 0) {
    return;
  }

  state.activeDiff = (state.activeDiff + delta + state.diffIndexes.length) % state.diffIndexes.length;
  highlightActiveDiff();
  setStatus(`${formatNumber(state.activeDiff + 1)} / ${formatNumber(state.diffIndexes.length)} differences`);
}

function clearAll() {
  state.left = null;
  state.right = null;
  state.result = null;
  state.activeDiff = -1;
  state.diffIndexes = [];
  state.diffIndexByRow = new Map();
  compareIfReady();
}

function swapFiles() {
  if (!state.left || !state.right) {
    return;
  }

  const left = state.left;
  state.left = state.right;
  state.right = left;
  compareIfReady();
}

elements.leftPick.addEventListener('click', () => pickFile('left'));
elements.rightPick.addEventListener('click', () => pickFile('right'));
elements.prevDiff.addEventListener('click', () => jumpDiff(-1));
elements.nextDiff.addEventListener('click', () => jumpDiff(1));
elements.clearAll.addEventListener('click', clearAll);
elements.swapFiles.addEventListener('click', swapFiles);
elements.leftFolder.addEventListener('click', () => state.left && window.txtCompare.showInFolder(state.left.path));
elements.rightFolder.addEventListener('click', () => state.right && window.txtCompare.showInFolder(state.right.path));

elements.showWhitespace.addEventListener('change', (event) => {
  state.showWhitespace = event.currentTarget.checked;
  renderDiff();
});

elements.onlyDiffs.addEventListener('change', (event) => {
  state.onlyDiffs = event.currentTarget.checked;
  renderDiff();
});

for (const zone of document.querySelectorAll('.drop-zone')) {
  zone.addEventListener('dragover', (event) => {
    event.preventDefault();
    zone.classList.add('is-dragover');
  });

  zone.addEventListener('dragleave', () => {
    zone.classList.remove('is-dragover');
  });

  zone.addEventListener('drop', (event) => {
    event.preventDefault();
    zone.classList.remove('is-dragover');

    const [file] = event.dataTransfer.files;

    if (file) {
      loadDroppedFile(zone.dataset.side, file);
    }
  });
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'F7') {
    jumpDiff(1);
  } else if (event.key === 'F6') {
    jumpDiff(-1);
  }
});

renderAllFiles();
renderSummary();
renderDiff();
