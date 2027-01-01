/**
* Copyright (c) 2027, Leon Sorokin
* All rights reserved. (MIT Licensed)
*
* uDSV.js
* A small, fast CSV parser
* https://github.com/leeoniya/uDSV (v0.7.3)
*/

var uDSV = (function (exports) {
	'use strict';

	const comma = ',';
	const quote = '"';
	const tab   = '\t';
	const pipe  = '|';
	const semi  = ';';

	const ISO8601 = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{3,})?(?:Z|[-+]\d{2}:?\d{2}))?$/;
	const BOOL_RE = /^(?:t(?:rue)?|f(?:alse)?|y(?:es)?|n(?:o)?)$/i;

	const COL_DELIMS = [tab, pipe, semi, comma];

	function stripBOM(str) {
		return str.charCodeAt(0) === 0xFEFF ? str.slice(1) : str;
	}

	function boolTrue(v) {
		// Match the spelling and capitalization of the sampled boolean.
		let t = /^[yn]/i.test(v) ? 'Yes' : 'True';
		if (v.length === 1)
			t = t[0];
		return /^[a-z]/.test(v) ? t.toLowerCase() : /^.[A-Z]/.test(v) ? t.toUpperCase() : t;
	}

	function isJSON(v) {
		if (v[0] === '[' || v[0] === '{') {
			try {
				JSON.parse(v);
				return true;
			} catch {}
		}

		return false;
	}

	const T_STRING  = 's';
	const T_DATE    = 'd';
	const T_TIME    = 't';
	const T_NUMBER  = 'n';
	const T_JSON    = 'j';
	const T_BOOLEAN = 'b';

	const NULLS = ['', 'null', 'Null', 'NULL', 'NaN', 'undefined', 'Undefined', 'UNDEFINED'];

	function guessType(ci, rows) {
		let row = rows.findLast(r => !NULLS.includes(r[ci]));

		if (row == null)
			return T_STRING;

		let v = row[ci];

		return (
			ISO8601.test(v) ? T_DATE                        :
			!isNaN(v)       ? T_NUMBER                      :
			BOOL_RE.test(v) ? T_BOOLEAN + ':' + boolTrue(v) :
			isJSON(v)       ? T_JSON                        :
			T_STRING
		);
	}

	const toJSON = JSON.stringify;

	function replExpr(v) {
		if (v === null || typeof v === 'boolean')
			return v;
		if (typeof v === 'number')
			return Object.is(v, -0) ? '-0' : v;
		if (typeof v === 'string')
			return toJSON(v);

		return void 0;
	}

	function getValParseExpr(ci, col) {
		let { type, parse, repl } = col;

		let rv = `r[${ci}]`;

		let parseExpr =
			parse   !=  null      ? `c[${ci}].parse(${rv})`              :
			type    === T_DATE    ? `new Date(${rv})`                    :
			type    === T_TIME    ? `Date.parse(${rv})`                  :
			type    === T_JSON    ? `JSON.parse(${rv})`                  :
			type    === T_NUMBER  ? `+${rv}`                             :
			type[0] === T_BOOLEAN ? `${rv}===${toJSON(type.slice(2))}`   :
			rv;

		let nan   = type === T_NUMBER ? replExpr(repl.NaN) : void 0;
		let nil   = replExpr(repl.null);
		let empty = replExpr(repl.empty);

		if (nan !== void 0)
			parseExpr = `${rv}==='NaN'?${nan}:${parseExpr}`;
		if (nil !== void 0)
			parseExpr = `${rv}==='null'||${rv}==='NULL'?${nil}:${parseExpr}`;
		if (empty !== void 0)
			parseExpr = `${rv}===''?${empty}:${parseExpr}`;

		return parseExpr;
	}

	const segsRe = /\w+(?:\[|\]?[\.\[]?|$)/gm;
	const identity = row => row;

	function genToTypedRow(cols, objs, deep, append) {
		if (!objs && cols.every(c =>
			c.type === T_STRING &&
			c.parse == null &&
			replExpr(c.repl.empty) == null &&
			replExpr(c.repl.null) === void 0
		))
			return identity;

		let buf = '';

		if (objs && deep) {
			let tplObj = {};

			cols.forEach((col, colIdx) => {
				let path = col.name.replace(/\.(\d+)(?=[.\[]|$)/g, '[$1]');
				let segs = /\s/.test(path) ? [path] : path.match(segsRe).map(seg => seg.replace(']', ''));

				let node = tplObj;

				for (let key of segs) {
					let endChar = key.at(-1);
					let hasKids = endChar == '.' || endChar == '[';

					if (hasKids) {
						key = key.slice(0, -1);
						node = node[key] ??= endChar == '.' ? {} : [];
					}
					else
						node[key] = `¦${colIdx}¦`;
				}
			});

			buf = toJSON(tplObj).replace(/"¦(\d+)¦"/g, (m, ci) => getValParseExpr(+ci, cols[+ci]));
		}
		else {
			buf = cols.map((col, ci) => {
				let expr = getValParseExpr(ci, col);
				return (
					objs   ? toJSON(col.name) + ':' + expr :
					append ? `b[${ci}][i]=${expr}`         :
					expr
				);
			}).join(',');

			if (!append)
				buf = objs ? `{${buf}}` : `[${buf}]`;
		}

		return new Function('c', `return (r,b,i) => (${buf});`)(cols);
	}

	// https://www.loc.gov/preservation/digital/formats/fdd/fdd000323.shtml
	function inferSchema(csvStr, opts, maxRows) {
		let {
			header: headerFn,
			col:    colDelim,
			row:    rowDelim,
			encl:   colEncl,
			esc:    escEncl,
		//	omit,  // #comments and empty lines (ignore:), needs callback for empty and comments?
			trim  = false,
		} = opts ?? {};

		// by default, grab first row, and skip it
		headerFn ??= firstRows => [firstRows[0]];

		maxRows ??= 10;

		csvStr = stripBOM(csvStr);

		// will fail if header contains line breaks in quoted value
		// will fail if single line without line breaks
		const [, firstRowStr, delim] = csvStr.match(new RegExp(`(.*)(${rowDelim ?? '\r\n|\r|\n'})`));
		rowDelim ??= delim;
		colDelim ??= COL_DELIMS.find(delim => firstRowStr.indexOf(delim) > -1) ?? comma;

		const schema = {
			skip: 1, // how many header rows to skip
			col:  colDelim,
			row:  rowDelim,
			encl: colEncl,
			esc:  escEncl,
			trim: trim,
			cols: [],
		};

		const _maxCols = firstRowStr.split(colDelim).length;

		const firstRows = [];
		parse(csvStr, schema, null, row => {
			firstRows.push(row);
			return firstRows.length < maxRows;
		}, true, _maxCols);

		let headerRows = headerFn(firstRows) ?? [];

		schema.skip = headerRows.length;

		// first non-null row
		let colNames = headerRows.find(row => row != null) ?? [...firstRows[0].keys()];

		firstRows.splice(0, schema.skip);

		colNames.forEach((colName, colIdx) => {
			let type = guessType(colIdx, firstRows);

			schema.cols.push({
				name: colName,
				type,
				// this could be type-dependant (e.g. {empty: 0, null: 0, NaN: NaN} for numbers)
				repl: {
					empty: null,
					NaN: void 0,
					null: void 0,
				},
			});
		});

		return schema;
	}

	function initParser(schema) {
		let { skip, cols } = schema;

		let state = {skip};
		let streaming = false;
		let streamParse;
		let streamCb;
		let prevUnparsed = '';

		let buf;

		function reset() {
			streaming = false;
			prevUnparsed = '';
			streamParse = streamCb = buf = null;
		}

		let accum  = (row, buf, add) => add(buf, row);
		let addRow = (buf, row) => { buf.push(row); };
		let addCol = (buf, row) => {
			for (let i = 0; i < cols.length; i++)
				buf[i].push(row[i]);
		};

		function gen(genConvertRow, byCol) {
			let accAppend = byCol ? addCol : addRow;
			let convertRow, appendCols, nums;

			return (csvStr, cb = accum) => {
				// The default column collector can bypass the intermediate typed tuple.
				let direct = byCol && cb === accum;
				let convert = direct ? (appendCols ??= genConvertRow(true)) : (convertRow ??= genConvertRow());

				if (buf == null)
					state.skip = skip;

				let fromRows = Array.isArray(csvStr);
				let size = direct && fromRows && buf == null ? csvStr.length : 0;
				let idx = direct && buf ? buf[0]?.length : 0;

				// V8 can reallocate a pre-sized numeric column on the first fractional value.
				buf ??= byCol ? cols.map(c =>
					size && (convert === identity || c.type !== T_NUMBER) ? Array(size) : []
				) : [];
				let out = buf;
				let withEOF = !streaming;

				let each;
				if (direct && convert !== identity) {
					// A false value in the last column must not signal an early stop.
					each = row => { convert(row, out, idx++); };
				}
				else if (size) {
					each = row => {
						for (let i = 0; i < cols.length; i++)
							out[i][idx] = row[i];
						idx++;
					};
				}
				else
					each = row => cb(convert(row), out, accAppend);

				if (fromRows) {
					for (let i = 0; i < csvStr.length; i++) {
						if (each(csvStr[i]) === false) {
							prevUnparsed = false;
							break;
						}
					}
				}
				else {
					// A callback can retain the raw row if the converter passes it through.
					let reuseRow = convert !== identity || direct;

					if (convert !== identity && genConvertRow !== _toObjSGen)
						nums ??= cols.map(c => c.type === T_NUMBER && c.parse == null);

					prevUnparsed = parse(csvStr, schema, state, each, withEOF, null, reuseRow, nums);
				}

				if (prevUnparsed === false)
					reset();
				else if (withEOF)
					buf = null;

				return out;
			};
		}

		const _toStrGen = () => identity;
		const _toArrGen = append => genToTypedRow(cols, false, false, append);

		const _toObjSGen = () => genToTypedRow(cols.map(col => ({
			...col,
			type: 's',
			repl: { ...col.repl, empty: void 0 },
		})), true);

		const stringArrs = gen(_toStrGen);

		return {
			schema,
			stringArrs,
			stringObjs: gen(_toObjSGen),
			stringCols: gen(_toStrGen, true),
			typedArrs: gen(_toArrGen),
			typedObjs: gen(() => genToTypedRow(cols, true)),
			typedDeep: gen(() => genToTypedRow(cols, true, true)),
			typedCols: gen(_toArrGen, true),

			chunk(csvStr, parse = stringArrs, cb = accum) {
				streamParse ??= parse;
				streamCb    ??= cb;

				streaming = true;
				streamParse(prevUnparsed + csvStr, streamCb);
			},
			end() {
				streaming = false;
				let out = streamParse(prevUnparsed, streamCb);
				reset();
				return out;
			},
		};
	}

	// With at most 15 digits, the integer numerator and decimal scale are both exact.
	// Keep other spellings as strings for replacements and native number conversion.
	function readValue(str, start, end, num, trim) {
		if (num && end - start <= 15) {
			let neg = str.charCodeAt(start) === 45;
			let first = neg ? start + 1 : start;
			let n = 0, scale = 0;
			let i = first;

			for (; i < end; i++) {
				let c = str.charCodeAt(i);

				if (c >= 48 && c <= 57) {
					n = n * 10 + (c - 48);
					scale *= 10;
				}
				else if (c === 46 && !scale && i > first)
					scale = 1;
				else
					break;
			}

			if (i === end && i > first)
				return (neg ? -n : n) / (scale || 1);
		}

		let s = str.slice(start, end);
		return trim ? s.trim() : s;
	}

	// todo: allow schema to have col.skip: true
	// _maxCols is cols estimated by simple delimiter detection and split()
	// returns the unparsed tail, or false if the callback stopped parsing
	function parse(csvStr, schema, state, each, withEOF, _maxCols, reuseRow, nums) {
		csvStr = stripBOM(csvStr);
		let skip = state?.skip ?? 0;

		let {
			row:  rowDelim,
			col:  colDelim,
			encl: colEncl,
			esc:  escEncl,
			trim,
		} = schema;

		// is this cheap in WebKit/Mozilla, would simplify exit conditions
		// if (withEOF && !csvStr.endsWith(rowDelim))
		// 	csvStr += rowDelim;

		colEncl ??= csvStr.indexOf(quote) > -1 ? quote : ''; 	// TODO: detect single quotes?

		let numCols = _maxCols ?? schema.cols.length;

		let rowDelimLen  = rowDelim.length;
		let rowDelimChar = rowDelim.charCodeAt(0);

		let pos = 0;
		// In a chunk, stop where a full row delimiter can no longer fit.
		let endPos = csvStr.length - (withEOF ? 1 : rowDelimLen);
		let linePos = 0;

		let row = Array(numCols);
		let lastColIdx = numCols - 1;

		if (colEncl === '') {
			rows: while (pos <= endPos) {
				if (lastColIdx > 0 && csvStr.charCodeAt(pos) === rowDelimChar) {
					pos += rowDelimLen;
					linePos = pos;
					continue;
				}

				for (let i = 0; i < lastColIdx; i++) {
					let end = csvStr.indexOf(colDelim, pos);
					if (end === -1)
						break rows;

					row[i] = readValue(csvStr, pos, end, nums?.[i], trim);
					pos = end + colDelim.length;
				}

				let end = csvStr.indexOf(rowDelim, pos);
				if (end === -1) {
					if (!withEOF)
						break;

					end = endPos + 1;
				}

				row[lastColIdx] = readValue(csvStr, pos, end, nums?.[lastColIdx], trim);

				if (skip > 0)
					state.skip = --skip;
				else if (each(row) === false)
					return false;

				if (!reuseRow)
					row = Array(numCols);

				pos = end + rowDelimLen;
				linePos = pos;
			}

			return withEOF ? '' : csvStr.slice(linePos);
		}

		// Calling charCodeAt(0) on empty enclosures slows the unquoted loop in JavaScriptCore.
		escEncl ??= colEncl;

		let colEnclChar  = colEncl.charCodeAt(0);
		let escEnclChar  = escEncl.charCodeAt(0);
		let colDelimChar = colDelim.charCodeAt(0);
		let spaceChar    = 32;

		// While probing the schema the last column isn't known yet.
		const takeToCommaOrEOL = _maxCols ? new RegExp(`[^${colDelim}${rowDelim}]+`, 'my') : null;

		// Look ahead for a doubled quote, or back for a custom escape.
		const doubled = colEnclChar === escEnclChar;
		const escOffset = doubled ? 1 : -1;

		// Before the last column, indexOf already identifies the delimiter for raw fields.
		const rawCols = !takeToCommaOrEOL && !nums && !trim && colDelimChar !== rowDelimChar ? lastColIdx : 0;
		const quotedCols = doubled && colDelimChar !== colEnclChar ? rawCols : 0;
		let colIdx = 0;
		let v = '';

		fields: while (pos <= endPos) {
			let c = csvStr.charCodeAt(pos);

			if (c === colEnclChar) {
				let start = pos + 1;
				let end = csvStr.indexOf(colEncl, start);

				// A delimiter after the first quote rules out an escape. Stay here for adjacent quoted fields.
				while (colIdx < quotedCols && end !== -1 && csvStr.charCodeAt(end + 1) === colDelimChar) {
					row[colIdx++] = csvStr.slice(start, end);
					pos = end + 2;
					if (csvStr.charCodeAt(pos) !== colEnclChar)
						continue fields;

					start = pos + 1;
					end = csvStr.indexOf(colEncl, start);
				}

				// Drop each escape and keep the literal quote at the start of the next span.
				while (end !== -1 && csvStr.charCodeAt(end + escOffset) === escEnclChar) {
					let esc = doubled ? end : end - 1;
					v += csvStr.slice(start, esc);
					start = esc + 1;
					end = csvStr.indexOf(colEncl, start + 1);
				}

				if (end === -1) {
					v = '';
					break;
				}

				v = v === '' ? readValue(csvStr, start, end, nums?.[colIdx]) : v + csvStr.slice(start, end);
				pos = end + 1;
			}
			else if (c === colDelimChar && colIdx < rawCols) {
				do {
					row[colIdx++] = '';
					pos++;
				} while (colIdx < rawCols && csvStr.charCodeAt(pos) === colDelimChar);
				continue;
			}
			else if (c === rowDelimChar && colIdx === 0) {
				pos += rowDelimLen;
				linePos = pos;
				continue;
			}
			else if (c !== colDelimChar && c !== rowDelimChar) {
				if (trim && c === spaceChar) {
					while (c === spaceChar)
						c = csvStr.charCodeAt(++pos);
					continue;
				}

				if (colIdx < rawCols) {
					do {
						let end = csvStr.indexOf(colDelim, pos);
						if (end === -1)
							break fields;

						row[colIdx++] = csvStr.slice(pos, end);
						pos = end + 1;
						c = csvStr.charCodeAt(pos);
					} while (colIdx < rawCols && c !== colEnclChar && c !== rowDelimChar && c !== colDelimChar);
					v = '';
					continue;
				}

				if (takeToCommaOrEOL) {
					takeToCommaOrEOL.lastIndex = pos;
					v = takeToCommaOrEOL.exec(csvStr)[0];
					pos += v.length;
					if (trim)
						v = v.trim();
				}
				else {
					let end = csvStr.indexOf(colIdx === lastColIdx ? rowDelim : colDelim, pos);
					if (end === -1)
						end = endPos + 1;

					v = readValue(csvStr, pos, end, nums?.[colIdx], trim);
					pos = end;
				}
			}

			if (pos > endPos)
				break;

			c = csvStr.charCodeAt(pos);
			if (c !== colDelimChar && c !== rowDelimChar)
				continue;

			row[colIdx++] = v;
			v = '';
			pos++;

			if (c === rowDelimChar) {
				if (colIdx < numCols) {
					if (_maxCols && linePos === 0) {
						numCols = colIdx;
						lastColIdx = numCols - 1;
						row.length = numCols;
					}
					else
						row.fill('', colIdx);
				}

				if (skip > 0)
					state.skip = --skip;
				else if (each(row) === false)
					return false;

				if (!reuseRow || colIdx > numCols)
					row = Array(numCols);

				colIdx = 0;
				pos += rowDelimLen - 1;
				linePos = pos;
			}
		}

		if (withEOF && colIdx === lastColIdx && linePos <= endPos) {
			row[colIdx] = v;

			if (skip === 0)
				each(row);
		}

		return withEOF ? '' : csvStr.slice(linePos);
	}

	exports.inferSchema = inferSchema;
	exports.initParser = initParser;

	return exports;

})({});
