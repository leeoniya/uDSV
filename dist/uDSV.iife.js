/**
* Copyright (c) 2026, Leon Sorokin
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
	const BOOL_RE = /^(?:t(?:rue)?|f(?:alse)?|y(?:es)?|n(?:o)?|0|1)$/i;

	const COL_DELIMS = [tab, pipe, semi, comma];

	function stripBOM(str) {
		return str.charCodeAt(0) === 0xFEFF ? str.slice(1) : str;
	}

	function boolTrue(v) {
		let [c0, c1 = ''] = v;

		return (
			c0 == '1' || c0 == '0' ? '1' :

			c0 == 't' || c0 == 'f' ? (c1 == '' ? 't' : 'true') :
			c0 == 'T' || c0 == 'F' ? (c1 == '' ? 'T' : c1 == 'R' || c1 === 'A' ? 'TRUE' : 'True') :

			c0 == 'y' || c0 == 'n' ? (c1 == '' ? 'y' : 'yes') :
			c0 == 'Y' || c0 == 'N' ? (c1 == '' ? 'Y' : c1 == 'E' || c1 === 'O' ? 'YES'  : 'Yes')  :

			''
		);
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

	function guessType(ci, rows) {
		// row with a value to analyze
		let row = rows.findLast(r =>
			r[ci] !== ''     &&
			r[ci] !== 'null' &&
			r[ci] !== 'Null' &&
			r[ci] !== 'NULL' &&
			r[ci] !== 'NaN'  &&
			r[ci] !== 'undefined' &&
			r[ci] !== 'Undefined' &&
			r[ci] !== 'UNDEFINED'
		);

		let t = T_STRING;

		if (row != null) {
			let v = row[ci];

			t = (
				ISO8601.test(v) ? T_DATE                        :
				+v === +v       ? T_NUMBER                      :
				BOOL_RE.test(v) ? T_BOOLEAN + ':' + boolTrue(v) :
				isJSON(v)       ? T_JSON                        :
				t
			);
		}

		return t;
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
			type[0] === T_BOOLEAN ? `${rv} === ${toJSON(type.slice(2))}` :
			rv;

		let nan   = type === T_NUMBER ? replExpr(repl.NaN) : void 0;
		let nil   = replExpr(repl.null);
		let empty = replExpr(repl.empty);

		if (nan !== void 0)
			parseExpr = `${rv} === 'NaN' ? ${nan} : ${parseExpr}`;
		if (nil !== void 0)
			parseExpr = `${rv} === 'null' || ${rv} === 'NULL' ? ${nil} : ${parseExpr}`;
		if (empty !== void 0)
			parseExpr = `${rv} === '' ? ${empty} : ${parseExpr}`;

		return parseExpr;
	}

	const segsRe = /\w+(?:\[|\]?[\.\[]?|$)/gm;
	const identity = row => row;

	function genToTypedRow(cols, objs = false, deep = false) {
		if (!objs && cols.every(c => c.type === T_STRING))
			return identity;

		let buf = '';

		if (objs && deep) {
			let tplObj = {};
			let colIdx = 0;

			let paths = cols.map(c => c.name.replace(/\.(\d+)\.?/gi, '[$1]'));

			do {
				let path = paths.shift();

				let segs = /\s/.test(path) ? [path] : [...path.matchAll(segsRe)].flatMap(m => m.map(m => m.replace(']', '')));

				let node = tplObj;
				do {
					let seg = segs.shift();

					let key = seg;
					let endChar = seg.at(-1);
					let hasKids = endChar == '.' || endChar == '[';

					if (hasKids) {
						key = seg.slice(0, -1);
						let nextNode = node[key] ?? (endChar == '.' ? {} : []);
						node = node[key] = nextNode;
					}
					else
						node[key] = `¦${colIdx}¦`;
				} while (segs.length > 0);

				colIdx++;
			} while (paths.length > 0);

			buf = toJSON(tplObj).replace(/"¦(\d+)¦"/g, (m, ci) => getValParseExpr(+ci, cols[+ci]));
		}
		else {
			buf = objs ? '{' : '[';

			cols.forEach((col, ci) => {
				if (objs)
					buf += toJSON(col.name) + ':';
				buf += getValParseExpr(ci, col) + ',';
			});

			buf += objs ? '}' : ']';
		}

		return new Function('c', `return r => (${buf});`)(cols);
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
		const rowRE         = new RegExp(`(.*)(${rowDelim ?? '\r\n|\r|\n'})`);
		const firstRowMatch = csvStr.match(rowRE);
		const firstRowStr   = firstRowMatch[1];

		rowDelim ??= firstRowMatch[2];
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
		parse(csvStr, schema, 0, row => {
			firstRows.push(row);
			return firstRows.length < maxRows;
		}, true, _maxCols);

		let headerRows = headerFn(firstRows) ?? [];

		let skip = schema.skip = headerRows.length;

		// first non-null row
		let colNames = headerRows.find(row => row != null) ?? [...Array(firstRows[0].length).keys()];

		firstRows.splice(0, skip);

		colNames.forEach((colName, colIdx) => {
			let type = guessType(colIdx, firstRows);

			let col = {
				name: colName,
				type,
				// this could be type-dependant (e.g. {empty: 0, null: 0, NaN: NaN} for numbers)
				repl: {
					empty: null,
					NaN: void 0,
					null: void 0,
				},
			};

			schema.cols.push(col);
		});

		return schema;
	}

	function initParser(schema) {
		let { skip, cols } = schema;

		let _toArr = null;
		let _toObj = null;
		let _toDeep = null;
		let _toObjS = null;

		let streamState = 0;
		let streamParse = null;
		let streamCb = null;
		let prevUnparsed = '';

		let buf = null;

		function reset() {
			streamState = 0;
			prevUnparsed = '';
			streamParse = streamCb = buf = null;
		}

		let accum    = (row, buf, add) => {
			add(buf, row);
			return true;
		};
		let initRows = () => [];
		let initCols = () => cols.map(c => []);
		let addRow   = (buf, row) => { buf.push(row); };
		let addCol   = (buf, row) => {
			for (let i = 0; i < cols.length; i++)
				buf[i].push(row[i]);
		};

		function gen(accInit, accAppend, genConvertRow) {
			let convertRow = null;

			return (csvStr, cb = accum) => {
				convertRow ??= genConvertRow();

				let _skip = buf == null ? skip : 0;

				buf ??= accInit();
				let out = buf;
				let withEOF = streamState === 0 || streamState === 2;

				let halted = false;

				if (Array.isArray(csvStr)) {
					for (let i = 0; i < csvStr.length; i++) {
						let row = csvStr[i];
						let res = cb(convertRow(row), out, accAppend);

						if (res === false) {
							halted = true;
							break;
						}
					}
				}
				else {
					// Only reuse the raw row when neither the output nor a callback can retain it.
					let reuseRow = convertRow !== identity || (cb === accum && accAppend === addCol);
					[prevUnparsed, halted] = parse(csvStr, schema, _skip, row => cb(convertRow(row), out, accAppend), withEOF, null, reuseRow);
				}

				if (halted && streamState !== 0)
					reset();

				if (withEOF)
					buf = null;

				return out;
			};
		}

		const _toStrGen = () => identity;

		const _toArrGen = () => {
			_toArr ??= genToTypedRow(cols, false, false);
			return _toArr;
		};

		const stringArrs = gen(initRows, addRow, _toStrGen);

		const stringObjs = gen(initRows, addRow, () => {
			_toObjS ??= genToTypedRow(cols.map(col => ({
				...col,
				type: 's',
				repl: {
					...col.repl,
					empty: void 0,
				}
			})), true, false);

			return _toObjS;
		});

		const typedArrs = gen(initRows, addRow, _toArrGen);

		const typedObjs = gen(initRows, addRow, () => {
			_toObj ??= genToTypedRow(cols, true, false);
			return _toObj;
		});

		const typedDeep = gen(initRows, addRow, () => {
			_toDeep ??= genToTypedRow(cols, true, true);
			return _toDeep;
		});

		const typedCols = gen(initCols, addCol, _toArrGen);

		const stringCols = gen(initCols, addCol, _toStrGen);

		return {
			schema,

			stringArrs,
			stringObjs,
			stringCols,

			typedArrs,
			typedObjs,
			typedDeep,
			typedCols,

			chunk(csvStr, parse = stringArrs, cb = accum) {
				streamParse ??= parse;
				streamCb    ??= cb;

				streamState = 1;
				streamParse(prevUnparsed + csvStr, streamCb);
			},
			end() {
				streamState = 2;
				let out = streamParse(prevUnparsed, streamCb);
				reset();
				return out;
			},
		};
	}

	// todo: allow schema to have col.skip: true
	// _maxCols is cols estimated by simple delimiter detection and split()
	// returns [unparsed tail, shouldHalt]
	function parse(csvStr, schema, skip = 0, each = () => true, withEOF = true, _maxCols, reuseRow = false) {
		csvStr = stripBOM(csvStr);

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
		escEncl ??= colEncl;

		let numCols = _maxCols ?? schema.cols.length;

		// uses a slower regexp path for schema probing
		let _probe = _maxCols != null;

		let rowDelimLen = rowDelim.length;
		let colDelimLen = colDelim.length;

		let colEnclChar  = colEncl.charCodeAt(0);
		let escEnclChar  = escEncl.charCodeAt(0);
		let rowDelimChar = rowDelim.charCodeAt(0);
		let colDelimChar = colDelim.charCodeAt(0);
		let spaceChar    = 32;

		let out = ['', false];

		let pos = 0;
		let endPos = csvStr.length - 1;
		let linePos = 0;

		let rowTpl = Array(numCols).fill('');
		let row = rowTpl.slice();

		let colIdx = 0;
		let lastColIdx = numCols - 1;

		if (colEncl === '') {
			while (pos <= endPos) {
				if (colIdx === lastColIdx) {
					let pos2 = csvStr.indexOf(rowDelim, pos);

					if (pos2 === -1) {
						if (!withEOF)
							break;

						pos2 = endPos + 1;
					}

					let s = csvStr.slice(pos, pos2);
					row[colIdx] = trim ? s.trim() : s;

					if (--skip < 0) {
						if (each(row) === false) {
							// if caller indicates an early exit, we dont return the unparsed tail
							out[1] = true;
							return out;
						}
					}

					if (!reuseRow)
						row = rowTpl.slice();
					colIdx = 0;
					pos = pos2 + rowDelimLen;
					linePos = pos;
				}
				else {
					// empty line
					if (colIdx === 0 && csvStr.charCodeAt(pos) === rowDelimChar) {
						pos += rowDelimLen;
						// TODO: callback here!
					}
					else {
						let pos2 = csvStr.indexOf(colDelim, pos);

						if (pos2 === -1) {
							if (!withEOF)
								break;

							pos2 = endPos + 1;
						}

						let s = csvStr.slice(pos, pos2);
						row[colIdx++] = trim ? s.trim() : s;
						pos = pos2 + colDelimLen;
					}
				}
			}

			if (withEOF && colIdx > 0 && colIdx === lastColIdx && --skip < 0) {
				row[colIdx] = '';
				each(row);
			}

			out[0] = !withEOF ? csvStr.slice(linePos) : '';
			return out;
		}

		// should this be * to handle ,, ?
		const takeToCommaOrEOL = _probe ? new RegExp(`[^${colDelim}${rowDelim}]+`, 'my') : null;

		// Look ahead for a doubled quote, or back for a custom escape.
		const doubled = colEnclChar === escEnclChar;
		const escOffset = doubled ? 1 : -1;
		let v = '';

		while (pos <= endPos) {
			let c = csvStr.charCodeAt(pos);

			if (c === colEnclChar) {
				let start = pos + 1;
				let end = csvStr.indexOf(colEncl, start);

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

				let s = csvStr.slice(start, end);
				v = v === '' ? s : v + s;
				pos = end + 1;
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

				if (_probe) {
					takeToCommaOrEOL.lastIndex = pos;
					v = takeToCommaOrEOL.exec(csvStr)[0];
					pos += v.length;
				}
				else {
					let end = csvStr.indexOf(colIdx === lastColIdx ? rowDelim : colDelim, pos);
					if (end === -1)
						end = endPos + 1;

					let s = csvStr.slice(pos, end);
					v = trim ? s.trim() : s;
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
					if (_probe && linePos === 0) {
						numCols = colIdx;
						lastColIdx = numCols - 1;
						row.length = rowTpl.length = numCols;
					}
					else if (reuseRow)
						row.fill('', colIdx);
				}

				if (--skip < 0 && each(row) === false) {
					out[1] = true;
					return out;
				}

				if (!reuseRow || colIdx > numCols)
					row = rowTpl.slice();
				colIdx = 0;
				pos += rowDelimLen - 1;
				linePos = pos;
			}
		}

		if (withEOF && colIdx === lastColIdx && linePos <= endPos) {
			row[colIdx] = v;

			if (--skip < 0)
				each(row);
		}

		out[0] = !withEOF ? csvStr.slice(linePos) : '';
		return out;
	}

	exports.inferSchema = inferSchema;
	exports.initParser = initParser;

	return exports;

})({});
