const Diff = require('diff');

function parseLines(text) {
  const lines = [];
  let start = 0;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (char === '\r') {
      const newline = text[index + 1] === '\n' ? '\r\n' : '\r';
      lines.push({
        raw: text.slice(start, index) + newline,
        body: text.slice(start, index),
        newline
      });

      if (newline === '\r\n') {
        index += 1;
      }

      start = index + 1;
    } else if (char === '\n') {
      lines.push({
        raw: text.slice(start, index) + '\n',
        body: text.slice(start, index),
        newline: '\n'
      });
      start = index + 1;
    }
  }

  if (start < text.length) {
    lines.push({
      raw: text.slice(start),
      body: text.slice(start),
      newline: ''
    });
  }

  return lines;
}

function splitRawLine(raw) {
  if (raw.endsWith('\r\n')) {
    return {
      body: raw.slice(0, -2),
      newline: '\r\n'
    };
  }

  if (raw.endsWith('\n')) {
    return {
      body: raw.slice(0, -1),
      newline: '\n'
    };
  }

  if (raw.endsWith('\r')) {
    return {
      body: raw.slice(0, -1),
      newline: '\r'
    };
  }

  return {
    body: raw,
    newline: ''
  };
}

function diffToSegments(leftRaw, rightRaw) {
  const parts = Diff.diffChars(leftRaw, rightRaw);
  const leftSegments = [];
  const rightSegments = [];

  for (const part of parts) {
    if (part.added) {
      rightSegments.push({ text: part.value, type: 'insert' });
    } else if (part.removed) {
      leftSegments.push({ text: part.value, type: 'delete' });
    } else {
      leftSegments.push({ text: part.value, type: 'equal' });
      rightSegments.push({ text: part.value, type: 'equal' });
    }
  }

  return { leftSegments, rightSegments };
}

function createLine(raw, lineNo, status, segments) {
  const split = splitRawLine(raw);

  return {
    lineNo,
    raw,
    body: split.body,
    newline: split.newline,
    status,
    segments
  };
}

function createEqualRow(raw, leftNo, rightNo) {
  return {
    type: 'equal',
    left: createLine(raw, leftNo, 'equal', [{ text: raw, type: 'equal' }]),
    right: createLine(raw, rightNo, 'equal', [{ text: raw, type: 'equal' }])
  };
}

function createChangedRow(leftRaw, rightRaw, leftNo, rightNo) {
  const segments = diffToSegments(leftRaw, rightRaw);

  return {
    type: 'changed',
    left: createLine(leftRaw, leftNo, 'changed', segments.leftSegments),
    right: createLine(rightRaw, rightNo, 'changed', segments.rightSegments)
  };
}

function createRemovedRow(leftRaw, leftNo) {
  return {
    type: 'removed',
    left: createLine(leftRaw, leftNo, 'removed', [{ text: leftRaw, type: 'delete' }]),
    right: null
  };
}

function createAddedRow(rightRaw, rightNo) {
  return {
    type: 'added',
    left: null,
    right: createLine(rightRaw, rightNo, 'added', [{ text: rightRaw, type: 'insert' }])
  };
}

function countWhitespace(value) {
  const matches = value.match(/[ \t\r\n]/g);
  return matches ? matches.length : 0;
}

function createStats(leftText, rightText, rows, leftLines, rightLines) {
  const charParts = Diff.diffChars(leftText, rightText);
  let addedChars = 0;
  let removedChars = 0;
  let whitespaceChanges = 0;

  for (const part of charParts) {
    if (part.added) {
      addedChars += part.value.length;
      whitespaceChanges += countWhitespace(part.value);
    } else if (part.removed) {
      removedChars += part.value.length;
      whitespaceChanges += countWhitespace(part.value);
    }
  }

  return {
    exactEqual: leftText === rightText,
    leftLines: leftLines.length,
    rightLines: rightLines.length,
    rows: rows.length,
    changedLines: rows.filter((row) => row.type === 'changed').length,
    addedLines: rows.filter((row) => row.type === 'added').length,
    removedLines: rows.filter((row) => row.type === 'removed').length,
    addedChars,
    removedChars,
    whitespaceChanges,
    diffRows: rows.filter((row) => row.type !== 'equal').length
  };
}

function compareTexts(leftText, rightText) {
  const leftLines = parseLines(leftText);
  const rightLines = parseLines(rightText);
  const leftRawLines = leftLines.map((line) => line.raw);
  const rightRawLines = rightLines.map((line) => line.raw);
  const parts = Diff.diffArrays(leftRawLines, rightRawLines);
  const rows = [];
  let leftNo = 1;
  let rightNo = 1;

  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index];

    if (!part.added && !part.removed) {
      for (const raw of part.value) {
        rows.push(createEqualRow(raw, leftNo, rightNo));
        leftNo += 1;
        rightNo += 1;
      }
      continue;
    }

    if (part.removed && parts[index + 1]?.added) {
      const removed = part.value;
      const added = parts[index + 1].value;
      const pairCount = Math.min(removed.length, added.length);

      for (let pairIndex = 0; pairIndex < pairCount; pairIndex += 1) {
        rows.push(createChangedRow(removed[pairIndex], added[pairIndex], leftNo, rightNo));
        leftNo += 1;
        rightNo += 1;
      }

      for (let removeIndex = pairCount; removeIndex < removed.length; removeIndex += 1) {
        rows.push(createRemovedRow(removed[removeIndex], leftNo));
        leftNo += 1;
      }

      for (let addIndex = pairCount; addIndex < added.length; addIndex += 1) {
        rows.push(createAddedRow(added[addIndex], rightNo));
        rightNo += 1;
      }

      index += 1;
      continue;
    }

    if (part.removed) {
      for (const raw of part.value) {
        rows.push(createRemovedRow(raw, leftNo));
        leftNo += 1;
      }
      continue;
    }

    if (part.added) {
      for (const raw of part.value) {
        rows.push(createAddedRow(raw, rightNo));
        rightNo += 1;
      }
    }
  }

  return {
    rows,
    stats: createStats(leftText, rightText, rows, leftLines, rightLines)
  };
}

module.exports = {
  compareTexts,
  parseLines
};
