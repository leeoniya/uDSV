const ISO8601 = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{3,})?(?:Z|[-+]\d{2}:?\d{2}))?$/;

function parseJSON(value) {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function parseDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date;
}

function infer(value) {
  if (value === '')
    return null;

  // ASCII characters above '9' cannot start a finite number or ISO date.
  const c = value.charCodeAt(0);
  if (c > 57 && c < 128) {
    if (c === 123 || c === 91)
      return parseJSON(value);
    if (c === 84 || c === 116)
      return value === 'TRUE' || value === 'true' ? true : value;
    if (c === 70 || c === 102)
      return value === 'FALSE' || value === 'false' ? false : value;
    return value;
  }

  if (value.length >= 10 && value[4] === '-' && ISO8601.test(value))
    return parseDate(value);

  const num = +value;
  return Number.isFinite(num) && (num !== 0 || value === '0' || value.trim() !== '') ? num : value;
}

// A sampled type is a hint, not a constraint on the header or subsequent rows.
function numeric(value) {
  const num = +value;
  return Number.isFinite(num) && (num !== 0 || value === '0') ? num : infer(value);
}

function boolean(value) {
  if (value === 'TRUE' || value === 'true')
    return true;
  if (value === 'FALSE' || value === 'false')
    return false;
  return infer(value);
}

function date(value) {
  return ISO8601.test(value) ? parseDate(value) : infer(value);
}

function json(value) {
  return value[0] === '{' || value[0] === '[' ? parseJSON(value) : infer(value);
}

const SAMPLE_ROWS = 10;

function selectCast(values) {
  let cast;
  for (let i = 0; i < values.length && i < SAMPLE_ROWS; i++) {
    if (values[i] == null || values[i] === '')
      continue;

    const value = infer(values[i]);
    const next = typeof value === 'number' ? numeric :
                 typeof value === 'boolean' ? boolean :
                 typeof value === 'string' ? infer :
                 value instanceof Date ? date : json;
    if (next === infer || (cast && cast !== next))
      return infer;
    cast = next;
  }
  return cast ?? infer;
}

function sample(csvStr) {
  // Some parsers reject a prefix that ends inside a quoted field. Count records,
  // not physical lines. The two quotes in an escaped pair cancel each other.
  const boundary = /"|\r\n?|\n/g;
  let quoted = false;
  let rows = 0;
  while (boundary.test(csvStr)) {
    if (csvStr[boundary.lastIndex - 1] === '"')
      quoted = !quoted;
    else if (!quoted && ++rows === SAMPLE_ROWS + 1)
      return csvStr.slice(0, boundary.lastIndex);
  }
  return csvStr;
}

function columnCasts([header = [], ...rows]) {
  return header.map((_, i) => selectCast(rows.map(row => row[i])));
}

function byIndex(casts) {
  return (value, index) => (casts[index] ?? infer)(value);
}

function byRowColumn(casts) {
  return (value, row, col) => (casts[col] ?? infer)(value);
}

function byName(casts, header) {
  const fields = Object.create(null);
  header.forEach((name, i) => fields[name] = casts[i]);
  return (value, name) => (fields[name] ?? infer)(value);
}

function fieldCast(rows, bind = byIndex) {
  const casts = columnCasts(rows);
  // Homogeneous inputs need neither a column lookup nor an indirect call.
  if (casts.every(cast => cast === casts[0]))
    return casts[0] ?? infer;
  return bind(casts, rows[0]);
}

function objectCast(rows) {
  const header = Object.keys(rows[0] ?? {});
  return fieldCast([header, ...rows.map(row => header.map(key => row[key]))], byName);
}

module.exports = { infer, sample, selectCast, columnCasts, fieldCast, objectCast, byRowColumn, byName };
