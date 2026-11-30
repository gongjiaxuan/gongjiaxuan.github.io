// Align whole words and punctuation so that both readings remain intact.
function compareWording(original, current, language) {
  const segmenter = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(language, { granularity: 'word' }) : null;
  function tokenize(text) {
    if (segmenter) return Array.from(segmenter.segment(text), item => item.segment);
    return text.match(/\p{Script=Han}|[\p{L}\p{N}]+|\s+|[^\s]/gu) || [];
  }
  const before = tokenize(original);
  const after = tokenize(current);
  const oldMarks = new Set();
  const newMarks = new Set();
  let first = 0, oldEnd = before.length, newEnd = after.length;
  while (first < oldEnd && first < newEnd && before[first] === after[first]) first++;
  while (oldEnd > first && newEnd > first && before[oldEnd-1] === after[newEnd-1]) {
    oldEnd--; newEnd--;
  }
  const rows = oldEnd - first, cols = newEnd - first;
  // A long rewritten passage can still be read in full without an expensive diff.
  if (rows * cols <= 100000) {
    const stride = cols + 1;
    const lengths = new Uint16Array((rows + 1) * stride);
    for (let i = rows - 1; i >= 0; i--) {
      for (let j = cols - 1; j >= 0; j--) {
        const index = i * stride + j;
        lengths[index] = before[first+i] === after[first+j]
          ? 1 + lengths[index+stride+1] : Math.max(lengths[index+stride], lengths[index+1]);
      }
    }
    let i = 0, j = 0;
    while (i < rows || j < cols) {
      if (i < rows && j < cols && before[first+i] === after[first+j]) { i++; j++; }
      else if (j === cols || (i < rows && lengths[(i+1)*stride+j] >= lengths[i*stride+j+1])) oldMarks.add(first+i++);
      else newMarks.add(first+j++);
    }
  }
  function passage(tokens, marked) {
    const fragment = document.createDocumentFragment();
    let run = null;
    for (let i = 0; i < tokens.length; i++) {
      if (marked.has(i)) {
        if (!run) { run = document.createElement('mark'); fragment.append(run); }
        run.append(tokens[i]);
      } else {
        run = null;
        fragment.append(tokens[i]);
      }
    }
    return fragment;
  }
  return [passage(before, oldMarks), passage(after, newMarks)];
}
