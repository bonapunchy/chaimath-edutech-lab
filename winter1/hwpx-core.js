/* 차이수학 2027 윈터 주간미션 1회차 — HWPX 파싱·수식 변환·스타일 통일·설정 검증 공용 코어
 * 외부 라이브러리 0개. 브라우저(window.Winter1Core) 및 Node(module.exports) 겸용.
 * 원칙: 원본 파일은 읽기 전용(항상 복사본 배열에서만 작업), 실패/미추출 항목 숨기지 않음.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.Winter1Core = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const HWPUNIT_PER_MM = 283.4645;
  const HWPUNIT_PER_PT = 100;
  const CONFIG_SCHEMA = 'chaimath-lesson-screen-config';
  const CONFIG_VERSION = 1;
  const CONFIG_MAX_BYTES = 16 * 1024;
  const ALLOWED_CONFIG_KEYS = new Set([
    'version', 'schema', 'bodyPt', 'eqPt', 'eqBold',
    'contChars', 'defaultScale', 'showMargin', 'showCond',
    'figureMinMm', 'signature'
  ]);
  const FORBIDDEN_PRIVACY_KEYS = /path|file|dir|folder|name|student|phone|email|tel|addr|memo|id$/i;

  const BINARY_HWP_MSG =
    '브라우저에서는 바이너리 .hwp 파일을 직접 열 수 없습니다. ' +
    '로컬 변환기(winter1/local-tool/hwp_lesson_cli.py, Windows + 한글 2024)를 사용하거나 ' +
    '한글에서 .hwpx 형식으로 다시 저장한 뒤 올려 주세요.';

  const MIME_BY_EXT = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    bmp: 'image/bmp',
    webp: 'image/webp',
    svg: 'image/svg+xml'
  };

  const CIRCLED_NUMS = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';

  function escHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function decodeXmlEntities(str) {
    return String(str == null ? '' : str)
      .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#([0-9]+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
  }

  function parseAttrs(attrText) {
    const attrs = {};
    const re = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let m;
    while ((m = re.exec(attrText))) {
      attrs[m[1]] = decodeXmlEntities(m[2] !== undefined ? m[2] : m[3]);
    }
    return attrs;
  }

  function textEncoder(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    return Buffer.from(str, 'utf8');
  }

  function textDecoder(bytes) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    return Buffer.from(bytes).toString('utf8');
  }

  function bytesToBase64(bytes) {
    if (typeof Buffer !== 'undefined' && !bytes._forceBrowserB64) {
      return Buffer.from(bytes).toString('base64');
    }
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function base64ToBytes(b64) {
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(b64, 'base64'));
    }
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function cloneBytes(input) {
    if (input instanceof Uint8Array) return new Uint8Array(input);
    if (input instanceof ArrayBuffer) return new Uint8Array(input.slice(0));
    if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength));
    throw new TypeError('바이트 배열(Uint8Array/ArrayBuffer)이 필요합니다.');
  }

  function isBinaryHwp(bytes) {
    const b = cloneBytes(bytes);
    if (b.length < 8) return false;
    const sig = [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1];
    return sig.every((v, i) => b[i] === v);
  }

  function isZipBytes(bytes) {
    return bytes && bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4B && (bytes[2] === 0x03 || bytes[2] === 0x05);
  }

  async function sha256Hex(bytes) {
    const copy = cloneBytes(bytes);
    try {
      if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
        const digest = await crypto.subtle.digest('SHA-256', copy);
        return Array.from(new Uint8Array(digest)).map((x) => x.toString(16).padStart(2, '0')).join('');
      }
    } catch (_) { /* Node fallback below */ }
    try {
      if (typeof require === 'function') {
        const nodeCrypto = require('node:crypto');
        return nodeCrypto.createHash('sha256').update(copy).digest('hex');
      }
    } catch (_) { /* Unavailable */ }
    return null;
  }

  // CRC32 table for ZIP writer
  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function u16le(view, off) { return view.getUint16(off, true); }
  function u32le(view, off) { return view.getUint32(off, true); }
  function wu16le(arr, off, v) { arr[off] = v & 0xFF; arr[off + 1] = (v >>> 8) & 0xFF; }
  function wu32le(arr, off, v) {
    arr[off] = v & 0xFF;
    arr[off + 1] = (v >>> 8) & 0xFF;
    arr[off + 2] = (v >>> 16) & 0xFF;
    arr[off + 3] = (v >>> 24) & 0xFF;
  }

  async function inflateRawBytes(comp) {
    if (typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('deflate-raw');
      const writer = ds.writable.getWriter();
      writer.write(comp);
      writer.close();
      const reader = ds.readable.getReader();
      const chunks = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        total += value.length;
      }
      const out = new Uint8Array(total);
      let pos = 0;
      for (const ch of chunks) { out.set(ch, pos); pos += ch.length; }
      return out;
    }
    if (typeof require === 'function') {
      const zlib = require('node:zlib');
      return new Uint8Array(zlib.inflateRawSync(comp));
    }
    throw new Error('이 환경에서는 deflate 압축 해제를 지원하지 않습니다.');
  }

  async function readZip(inputBytes) {
    const bytes = cloneBytes(inputBytes);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    // Find EOCD record from end (max comment 65535 + 22)
    let eocdOff = -1;
    const minOff = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minOff; i--) {
      if (u32le(view, i) === 0x06054B50) { eocdOff = i; break; }
    }
    if (eocdOff < 0) throw new Error('유효한 ZIP/HWPX 파일이 아닙니다(EOCD 없음).');
    const entryCount = u16le(view, eocdOff + 10);
    const cdOffset = u32le(view, eocdOff + 16);
    const entries = new Map();
    const order = [];
    let pos = cdOffset;
    for (let i = 0; i < entryCount; i++) {
      if (pos + 46 > bytes.length || u32le(view, pos) !== 0x02014B50) {
        throw new Error('ZIP 중앙 디렉터리 손상이 감지되었습니다.');
      }
      const method = u16le(view, pos + 10);
      const compSize = u32le(view, pos + 20);
      const nameLen = u16le(view, pos + 28);
      const extraLen = u16le(view, pos + 30);
      const commentLen = u16le(view, pos + 32);
      const localOff = u32le(view, pos + 42);
      const name = textDecoder(bytes.subarray(pos + 46, pos + 46 + nameLen));
      pos += 46 + nameLen + extraLen + commentLen;
      if (name.endsWith('/')) continue;
      if (localOff + 30 > bytes.length || u32le(view, localOff) !== 0x04034B50) {
        throw new Error(`ZIP 로컬 헤더 손상: ${name}`);
      }
      const lNameLen = u16le(view, localOff + 26);
      const lExtraLen = u16le(view, localOff + 28);
      const dataStart = localOff + 30 + lNameLen + lExtraLen;
      const compData = bytes.subarray(dataStart, dataStart + compSize);
      let raw;
      if (method === 0) raw = new Uint8Array(compData);
      else if (method === 8) raw = await inflateRawBytes(compData);
      else throw new Error(`지원하지 않는 ZIP 압축 방식(${method}): ${name}`);
      entries.set(name, raw);
      order.push(name);
    }
    return { entries, order };
  }

  function writeZip(entriesMap, orderedNames) {
    const names = orderedNames || Array.from(entriesMap.keys());
    const localParts = [];
    const cdParts = [];
    let offset = 0;
    for (const name of names) {
      if (!entriesMap.has(name)) continue;
      const data = cloneBytes(entriesMap.get(name));
      const nameBytes = textEncoder(name);
      const crc = crc32(data);
      const local = new Uint8Array(30 + nameBytes.length);
      wu32le(local, 0, 0x04034B50);
      wu16le(local, 4, 20);
      wu16le(local, 6, 0x0800); // UTF-8
      wu16le(local, 8, 0); // Stored
      wu16le(local, 10, 0);
      wu16le(local, 12, 0x5421);
      wu32le(local, 14, crc);
      wu32le(local, 18, data.length);
      wu32le(local, 22, data.length);
      wu16le(local, 26, nameBytes.length);
      wu16le(local, 28, 0);
      local.set(nameBytes, 30);
      localParts.push(local, data);

      const cd = new Uint8Array(46 + nameBytes.length);
      wu32le(cd, 0, 0x02014B50);
      wu16le(cd, 4, 20);
      wu16le(cd, 6, 20);
      wu16le(cd, 8, 0x0800);
      wu16le(cd, 10, 0);
      wu16le(cd, 12, 0);
      wu16le(cd, 14, 0x5421);
      wu32le(cd, 16, crc);
      wu32le(cd, 20, data.length);
      wu32le(cd, 24, data.length);
      wu16le(cd, 28, nameBytes.length);
      wu16le(cd, 30, 0);
      wu16le(cd, 32, 0);
      wu16le(cd, 34, 0);
      wu16le(cd, 36, 0);
      wu32le(cd, 38, 0);
      wu32le(cd, 42, offset);
      cd.set(nameBytes, 46);
      cdParts.push(cd);

      offset += local.length + data.length;
    }
    const cdSize = cdParts.reduce((s, p) => s + p.length, 0);
    const eocd = new Uint8Array(22);
    wu32le(eocd, 0, 0x06054B50);
    wu16le(eocd, 4, 0);
    wu16le(eocd, 6, 0);
    wu16le(eocd, 8, cdParts.length);
    wu16le(eocd, 10, cdParts.length);
    wu32le(eocd, 12, cdSize);
    wu32le(eocd, 16, offset);
    wu16le(eocd, 20, 0);

    const total = offset + cdSize + eocd.length;
    const out = new Uint8Array(total);
    let pos = 0;
    for (const p of localParts) { out.set(p, pos); pos += p.length; }
    for (const p of cdParts) { out.set(p, pos); pos += p.length; }
    out.set(eocd, pos);
    return out;
  }

  function getImagePixelSize(bytes, mime) {
    if (!bytes || bytes.length < 10) return null;
    // PNG IHDR
    if (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      return { width: view.getUint32(16, false), height: view.getUint32(20, false) };
    }
    // JPEG SOF
    if (bytes[0] === 0xFF && bytes[1] === 0xD8) {
      let i = 2;
      while (i + 9 < bytes.length) {
        if (bytes[i] !== 0xFF) { i++; continue; }
        const marker = bytes[i + 1];
        if (marker === 0xC0 || marker === 0xC1 || marker === 0xC2 || marker === 0xC3) {
          return {
            height: (bytes[i + 5] << 8) | bytes[i + 6],
            width: (bytes[i + 7] << 8) | bytes[i + 8]
          };
        }
        const len = (bytes[i + 2] << 8) | bytes[i + 3];
        if (len < 2) break;
        i += 2 + len;
      }
    }
    // GIF
    if (bytes.length >= 10 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
      return { width: bytes[6] | (bytes[7] << 8), height: bytes[8] | (bytes[9] << 8) };
    }
    // BMP
    if (bytes.length >= 26 && bytes[0] === 0x42 && bytes[1] === 0x4D) {
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      return { width: view.getInt32(18, true), height: Math.abs(view.getInt32(22, true)) };
    }
    // SVG viewBox / width height
    if (mime === 'image/svg+xml') {
      const s = textDecoder(bytes.subarray(0, Math.min(bytes.length, 2000)));
      const vb = s.match(/viewBox\s*=\s*["'][\d.\s-]+?([\d.]+)\s+([\d.]+)["']/i);
      if (vb) return { width: Math.round(Number(vb[1])), height: Math.round(Number(vb[2])) };
    }
    return null;
  }

  // 한글 수식 스크립트 -> 수업 화면용 MathML (편집 가능한 한글 수식 아님)
  const SYM_MAP = {
    rarrow: '→', RARROW: '⇒', larrow: '←', LARROW: '⇐', lrarrow: '↔', LRARROW: '⇔',
    times: '×', cdot: '·', div: '÷', '+-': '±', '-+': '∓', pm: '±', mp: '∓',
    '<=': '≤', '>=': '≥', '!=': '≠', le: '≤', ge: '≥', ne: '≠', neq: '≠',
    leq: '≤', geq: '≥', equiv: '≡', approx: '≈', sim: '∼', propto: '∝',
    angle: '∠', deg: '°', circ: '°', triangle: '△', perp: '⊥', parallel: '∥',
    inf: '∞', infty: '∞', partial: '∂', nabla: '∇',
    in: '∈', notin: '∉', subset: '⊂', supset: '⊃', subseteq: '⊆', supseteq: '⊇',
    cup: '∪', cap: '∩', emptyset: '∅', forall: '∀', exists: '∃',
    therefore: '∴', because: '∵', cdots: '⋯', ldots: '…', vdots: '⋮', ddots: '⋱',
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', zeta: 'ζ',
    eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ',
    nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ',
    upsilon: 'υ', phi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
    Alpha: 'Α', Beta: 'Β', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ',
    Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
    ALPHA: 'Α', BETA: 'Β', GAMMA: 'Γ', DELTA: 'Δ', THETA: 'Θ', LAMBDA: 'Λ',
    PI: 'Π', SIGMA: 'Σ', PHI: 'Φ', PSI: 'Ψ', OMEGA: 'Ω',
    sum: '∑', prod: '∏', int: '∫', oint: '∮', prime: '′', dprime: '″'
  };

  const FUNC_NAMES = new Set([
    'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan',
    'sinh', 'cosh', 'tanh', 'log', 'ln', 'lg', 'exp', 'lim', 'max', 'min', 'det', 'mod'
  ]);

  const STYLE_CMDS = new Set(['rm', 'it', 'bold', 'bf', 'up', 'roman', 'italic']);
  const SKIP_CMDS = new Set(['left', 'right', 'LEFT', 'RIGHT', 'SCALE', 'COLOR', 'FONT', 'SIZE', 'rel']);

  function tokenizeEq(script) {
    const tokens = [];
    let i = 0;
    const s = String(script == null ? '' : script);
    while (i < s.length) {
      const ch = s[i];
      if (ch === '`' || ch === '~' || ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') { i++; continue; }
      if (ch === '{' || ch === '}' || ch === '^' || ch === '_' || ch === '#' || ch === '&') { tokens.push({ t: ch, v: ch }); i++; continue; }
      if (ch === "'") { tokens.push({ t: 'op', v: '′' }); i++; continue; }
      if (ch === '"') {
        let j = i + 1;
        while (j < s.length && s[j] !== '"') j++;
        tokens.push({ t: 'str', v: s.slice(i + 1, j) });
        i = j + 1;
        continue;
      }
      const two = s.slice(i, i + 2);
      if (['+-', '-+', '<=', '>=', '!=', '==', '->'].includes(two)) {
        tokens.push({ t: 'op', v: two === '->' ? '→' : (SYM_MAP[two] || two) });
        i += 2;
        continue;
      }
      if (/[0-9]/.test(ch)) {
        let j = i;
        while (j < s.length && /[0-9.]/.test(s[j])) j++;
        tokens.push({ t: 'num', v: s.slice(i, j) });
        i = j;
        continue;
      }
      if (/[A-Za-z]/.test(ch)) {
        let j = i;
        while (j < s.length && /[A-Za-z]/.test(s[j])) j++;
        tokens.push({ t: 'word', v: s.slice(i, j) });
        i = j;
        continue;
      }
      if ('+-=<>(),[]|/\\:;.!?*−×÷·°∠△±≤≥≠→←↔⇒⇔∞∈∉⊂⊃∪∩'.includes(ch)) {
        const v = ch === '-' ? '−' : ch;
        tokens.push({ t: 'op', v });
        i++;
        continue;
      }
      tokens.push({ t: 'char', v: ch });
      i++;
    }
    return tokens;
  }

  function eqScriptToMathML(script) {
    const raw = String(script == null ? '' : script).trim();
    if (!raw) return { mathml: '', plain: '', warnings: ['수식 스크립트가 비어 있습니다.'], raw };
    const warnings = [];
    const tokens = tokenizeEq(raw);
    let pos = 0;

    function peek() { return tokens[pos]; }
    function next() { return tokens[pos++]; }

    function wrapMrow(nodes) {
      if (!nodes.length) return { mml: '<mrow></mrow>', plain: '' };
      if (nodes.length === 1) return nodes[0];
      return {
        mml: '<mrow>' + nodes.map((n) => n.mml).join('') + '</mrow>',
        plain: nodes.map((n) => n.plain).join('')
      };
    }

    function parseAtom() {
      const tok = peek();
      if (!tok) return null;
      if (tok.t === '{') {
        next();
        const inner = parseSeq('}');
        if (peek() && peek().t === '}') next();
        return wrapMrow(inner);
      }
      if (tok.t === '}') return null;
      next();
      if (tok.t === 'num') return { mml: `<mn>${escHtml(tok.v)}</mn>`, plain: tok.v };
      if (tok.t === 'str') return { mml: `<mtext>${escHtml(tok.v)}</mtext>`, plain: tok.v };
      if (tok.t === 'op') return { mml: `<mo>${escHtml(tok.v)}</mo>`, plain: tok.v === '−' ? '−' : tok.v };
      if (tok.t === 'char') return { mml: `<mtext>${escHtml(tok.v)}</mtext>`, plain: tok.v };
      if (tok.t === 'word') {
        const w = tok.v;
        if (w === 'sqrt') {
          const arg = parseAtom() || { mml: '<mrow></mrow>', plain: '' };
          return { mml: `<msqrt>${arg.mml}</msqrt>`, plain: `√(${arg.plain})` };
        }
        if (w === 'root') {
          const idx = parseAtom() || { mml: '<mn></mn>', plain: '' };
          if (peek() && peek().t === 'word' && peek().v === 'of') next();
          const base = parseAtom() || { mml: '<mrow></mrow>', plain: '' };
          return { mml: `<mroot>${base.mml}${idx.mml}</mroot>`, plain: `${idx.plain}√(${base.plain})` };
        }
        if (w === 'rm' || w === 'roman' || w === 'up') {
          const arg = parseAtom();
          if (!arg) return { mml: '', plain: '' };
          return { mml: arg.mml.replace(/<mi>/g, '<mi mathvariant="normal">'), plain: arg.plain };
        }
        if (w === 'bold' || w === 'bf') {
          const arg = parseAtom();
          if (!arg) return { mml: '', plain: '' };
          return { mml: `<mstyle mathvariant="bold">${arg.mml}</mstyle>`, plain: arg.plain };
        }
        if (w === 'it' || w === 'italic') {
          const arg = parseAtom();
          return arg || { mml: '', plain: '' };
        }
        if (w === 'bar' || w === 'overline') {
          const arg = parseAtom() || { mml: '<mrow></mrow>', plain: '' };
          return { mml: `<mover accent="true">${arg.mml}<mo>¯</mo></mover>`, plain: `overline(${arg.plain})` };
        }
        if (w === 'vec') {
          const arg = parseAtom() || { mml: '<mrow></mrow>', plain: '' };
          return { mml: `<mover accent="true">${arg.mml}<mo>→</mo></mover>`, plain: `vec(${arg.plain})` };
        }
        if (w === 'hat') {
          const arg = parseAtom() || { mml: '<mrow></mrow>', plain: '' };
          return { mml: `<mover accent="true">${arg.mml}<mo>^</mo></mover>`, plain: `hat(${arg.plain})` };
        }
        if (w === 'left' || w === 'LEFT' || w === 'right' || w === 'RIGHT') {
          const nextTok = peek();
          if (nextTok && nextTok.t === 'op') {
            next();
            const v = nextTok.v === '.' ? '' : nextTok.v;
            return v ? { mml: `<mo>${escHtml(v)}</mo>`, plain: v } : { mml: '', plain: '' };
          }
          return { mml: '', plain: '' };
        }
        if (w === 'COLOR' || w === 'FONT' || w === 'SIZE' || w === 'SCALE') {
          parseAtom();
          warnings.push(`서식 명령(${w})은 수업 화면 기본 스타일로 표시했습니다.`);
          return { mml: '', plain: '' };
        }
        if (w === 'PILE' || w === 'pile' || w === 'matrix' || w === 'pmatrix' || w === 'bmatrix' || w === 'cases') {
          if (peek() && peek().t === '{') {
            next(); // consume '{'
            const rows = [];
            let curRow = [];
            while (pos < tokens.length && peek().t !== '}') {
              const cellNodes = parseSeq(new Set(['&', '#', '}']));
              curRow.push(wrapMrow(cellNodes));
              if (peek() && peek().t === '&') {
                next();
              } else if (peek() && peek().t === '#') {
                next();
                rows.push(curRow);
                curRow = [];
              } else {
                break;
              }
            }
            if (curRow.length) rows.push(curRow);
            if (peek() && peek().t === '}') next();
            const alignAttr = w === 'cases' ? ' columnalign="left"' : '';
            const mtable = '<mtable' + alignAttr + '>' +
              rows.map((r) => '<mtr>' + r.map((c) => `<mtd>${c.mml}</mtd>`).join('') + '</mtr>').join('') +
              '</mtable>';
            const plainRows = rows.map((r) => r.map((c) => c.plain).join(', ')).join('; ');
            if (w === 'cases') {
              return { mml: `<mrow><mo>{</mo>${mtable}</mrow>`, plain: `{ ${plainRows} }` };
            }
            if (w === 'pmatrix') {
              return { mml: `<mrow><mo>(</mo>${mtable}<mo>)</mo></mrow>`, plain: `(${plainRows})` };
            }
            if (w === 'bmatrix') {
              return { mml: `<mrow><mo>[</mo>${mtable}<mo>]</mo></mrow>`, plain: `[${plainRows}]` };
            }
            return { mml: mtable, plain: `[${plainRows}]` };
          }
          warnings.push(`복합 수식 명령(${w})은 원문 스크립트 대조가 필요합니다.`);
          return { mml: `<mtext>${escHtml(w)}</mtext>`, plain: w };
        }
        if (w === 'over' || w === 'OVER') {
          return { mml: '__OVER__', plain: '/', isOver: true };
        }
        if (FUNC_NAMES.has(w)) {
          return { mml: `<mi mathvariant="normal">${escHtml(w)}</mi>`, plain: w };
        }
        if (Object.prototype.hasOwnProperty.call(SYM_MAP, w)) {
          const sym = SYM_MAP[w];
          const isIdent = /^[α-ωΑ-Ω]$/.test(sym);
          const tag = isIdent ? 'mi' : 'mo';
          return { mml: `<${tag}>${escHtml(sym)}</${tag}>`, plain: sym };
        }
        if (STYLE_CMDS.has(w) || SKIP_CMDS.has(w)) return { mml: '', plain: '' };
        if (w.length === 1) {
          return { mml: `<mi>${escHtml(w)}</mi>`, plain: w };
        }
        if (/^[A-Z]+$/.test(w) && w.length <= 4) {
          return { mml: `<mi mathvariant="normal">${escHtml(w)}</mi>`, plain: w };
        }
        if (/^[a-z]+$/.test(w) && w.length <= 5) {
          // e.g. ax, xy -> keep intact as identifiers
          return {
            mml: w.split('').map((c) => `<mi>${escHtml(c)}</mi>`).join(''),
            plain: w
          };
        }
        warnings.push(`미지원 수식 명령 후보: ${w}`);
        return { mml: `<mtext>${escHtml(w)}</mtext>`, plain: w };
      }
      return null;
    }

    function parseScripted() {
      let base = parseAtom();
      if (!base || base.isOver) return base;
      let sub = null;
      let sup = null;
      while (peek() && (peek().t === '^' || peek().t === '_')) {
        const kind = next().t;
        const val = parseAtom() || { mml: '<mrow></mrow>', plain: '' };
        if (kind === '_') sub = val;
        else sup = val;
      }
      if (sub && sup) {
        return {
          mml: `<msubsup>${base.mml}${sub.mml}${sup.mml}</msubsup>`,
          plain: `${base.plain}_(${sub.plain})^(${sup.plain})`
        };
      }
      if (sub) {
        return {
          mml: `<msub>${base.mml}${sub.mml}</msub>`,
          plain: `${base.plain}_${sub.plain}`
        };
      }
      if (sup) {
        return {
          mml: `<msup>${base.mml}${sup.mml}</msup>`,
          plain: `${base.plain}^${sup.plain}`
        };
      }
      return base;
    }

    function parseSeq(stopSet) {
      const isStop = (tok) => {
        if (!tok || !stopSet) return false;
        return typeof stopSet === 'string' ? tok.t === stopSet : stopSet.has(tok.t);
      };
      const items = [];
      while (pos < tokens.length) {
        if (isStop(peek())) break;
        const tk = peek();
        if (tk && (tk.t === '&' || tk.t === '#')) {
          next();
          items.push({ mml: `<mo>${escHtml(tk.v === '#' ? ',' : ' ')}</mo>`, plain: tk.v === '#' ? ' / ' : ' ' });
          continue;
        }
        const node = parseScripted();
        if (!node) break;
        if (node.mml === '' && node.plain === '') continue;
        items.push(node);
      }
      // 한글 수식 `A over B`: 인접 단일 항목(중괄호 블록/원자)끼리만 순서대로 결합
      let safety = 0;
      while (safety++ < 200) {
        const overIdx = items.findIndex((x) => x && x.isOver);
        if (overIdx < 0) break;
        const hasLeft = overIdx > 0 && !items[overIdx - 1].isOver;
        const hasRight = overIdx + 1 < items.length && !items[overIdx + 1].isOver;
        const num = hasLeft ? items[overIdx - 1] : { mml: '<mrow></mrow>', plain: '' };
        const den = hasRight ? items[overIdx + 1] : { mml: '<mrow></mrow>', plain: '' };
        const fracNode = {
          mml: `<mfrac>${num.mml}${den.mml}</mfrac>`,
          plain: `(${num.plain})/(${den.plain})`
        };
        const start = hasLeft ? overIdx - 1 : overIdx;
        const delCount = (hasLeft ? 1 : 0) + 1 + (hasRight ? 1 : 0);
        items.splice(start, delCount, fracNode);
      }
      return items;
    }

    const seq = parseSeq(null);
    const body = seq.map((n) => n.mml).join('');
    const plain = seq.map((n) => n.plain).join(' ').replace(/\s+/g, ' ').trim();
    const mathml = `<math alttext="${escHtml(raw)}">${body}</math>`;
    return {
      mathml,
      plain: plain || raw,
      warnings: Array.from(new Set(warnings)),
      raw
    };
  }

  // 경량 XML 파싱 도우미 (브라우저/Node 동일 결과)
  function extractTopTags(xml, tagName) {
    const results = [];
    const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`<${escaped}(\\s[^>]*?)?(/?)>`, 'g');
    let m;
    while ((m = re.exec(xml))) {
      const start = m.index;
      const attrs = parseAttrs(m[1] || '');
      if (m[2] === '/') {
        results.push({ start, end: re.lastIndex, attrs, inner: '', raw: xml.slice(start, re.lastIndex) });
        continue;
      }
      let depth = 1;
      const scan = new RegExp(`<(\\/?)${escaped}(?=\\s|>|\\/)[^>]*?>`, 'g');
      scan.lastIndex = re.lastIndex;
      let sm;
      let end = xml.length;
      while ((sm = scan.exec(xml))) {
        const isClose = sm[1] === '/';
        const selfClose = /\/>$/.test(sm[0]);
        if (isClose) depth--;
        else if (!selfClose) depth++;
        if (depth === 0) { end = scan.lastIndex; break; }
      }
      const innerStart = re.lastIndex;
      const closeLen = `</${tagName}>`.length;
      const inner = xml.slice(innerStart, Math.max(innerStart, end - closeLen));
      results.push({ start, end, attrs, inner, raw: xml.slice(start, end) });
      re.lastIndex = end;
    }
    return results;
  }

  function parseManifest(hpfXml) {
    const items = new Map();
    const re = /<(?:opf:)?item\b([^>]*?)\/?>/g;
    let m;
    while ((m = re.exec(hpfXml))) {
      const a = parseAttrs(m[1]);
      if (a.id && a.href) items.set(a.id, { id: a.id, href: a.href, mediaType: a['media-type'] || '' });
    }
    return items;
  }

  function parseHeaderCharProps(headerXml) {
    const props = [];
    const blocks = extractTopTags(headerXml, 'hh:charPr');
    for (const b of blocks) {
      const hasBold = /<hh:bold\b/.test(b.inner);
      const height = b.attrs.height ? Number(b.attrs.height) : null;
      props.push({
        id: b.attrs.id || '',
        height,
        pt: height ? Math.round((height / HWPUNIT_PER_PT) * 100) / 100 : null,
        textColor: b.attrs.textColor || '#000000',
        bold: hasBold
      });
    }
    return props;
  }

  function parseParagraphInline(pInner, ctx, pIndex) {
    const parts = [];
    const equations = [];
    const figures = [];
    const unextracted = [];
    const tokenRe = /<(hp:t|hp:equation|hp:pic|hp:tbl|hp:ole|hp:container)\b([^>]*?)(\/?)>/g;
    let m;
    while ((m = tokenRe.exec(pInner))) {
      const tag = m[1];
      const attrs = parseAttrs(m[2] || '');
      const selfClose = m[3] === '/';
      let end = tokenRe.lastIndex;
      let inner = '';
      if (!selfClose) {
        let depth = 1;
        const scan = new RegExp(`<(\\/?)${tag}(?=\\s|>|\\/)[^>]*?>`, 'g');
        scan.lastIndex = tokenRe.lastIndex;
        let sm;
        while ((sm = scan.exec(pInner))) {
          const isClose = sm[1] === '/';
          const sc = /\/>$/.test(sm[0]);
          if (isClose) depth--;
          else if (!sc) depth++;
          if (depth === 0) { end = scan.lastIndex; break; }
        }
        const closeLen = `</${tag}>`.length;
        inner = pInner.slice(tokenRe.lastIndex, Math.max(tokenRe.lastIndex, end - closeLen));
        tokenRe.lastIndex = end;
      }

      if (tag === 'hp:t') {
        const cleaned = inner
          .replace(/<hp:tab[^>]*\/>/g, ' ')
          .replace(/<hp:lineBreak[^>]*\/>/g, '\n')
          .replace(/<hp:fwSpace[^>]*\/>/g, ' ')
          .replace(/<hp:nbSpace[^>]*\/>/g, ' ')
          .replace(/<[^>]+>/g, '');
        const txt = decodeXmlEntities(cleaned);
        if (txt) parts.push({ type: 'text', text: txt });
      } else if (tag === 'hp:equation') {
        const scMatch = inner.match(/<hp:script\b[^>]*>([\s\S]*?)<\/hp:script>/);
        const script = scMatch ? decodeXmlEntities(scMatch[1]).trim() : '';
        const locked = attrs.lock === '1' || attrs.lock === 'true';
        const baseUnit = attrs.baseUnit ? Number(attrs.baseUnit) : null;
        const eqId = attrs.id || `eq-${ctx.eqSeq + 1}`;
        ctx.eqSeq++;
        if (!script) {
          unextracted.push({
            kind: '수식',
            id: eqId,
            location: `${ctx.sectionName} 문단 ${pIndex + 1}`,
            reason: '수식 스크립트(<hp:script>)가 비어 있어 추출하지 못했습니다.'
          });
          parts.push({ type: 'unextracted', label: '추출 못 한 수식' });
        } else {
          const conv = eqScriptToMathML(script);
          const eqObj = {
            id: eqId,
            sectionName: ctx.sectionName,
            pIndex,
            script,
            mathml: conv.mathml,
            plain: conv.plain,
            warnings: conv.warnings,
            baseUnit,
            pt: baseUnit ? Math.round((baseUnit / HWPUNIT_PER_PT) * 100) / 100 : null,
            textColor: attrs.textColor || '#000000',
            locked
          };
          equations.push(eqObj);
          ctx.allEquations.push(eqObj);
          parts.push({ type: 'eq', eq: eqObj });
        }
      } else if (tag === 'hp:pic') {
        const picId = attrs.id || `pic-${ctx.figSeq + 1}`;
        ctx.figSeq++;
        const imgM = inner.match(/<hc:img\b([^>]*?)\/?>/);
        const imgAttrs = imgM ? parseAttrs(imgM[1]) : {};
        const binId = imgAttrs.binaryItemIDRef || '';
        const curSzM = inner.match(/<hp:curSz\b([^>]*?)\/?>/) || inner.match(/<hp:sz\b([^>]*?)\/?>/);
        const orgSzM = inner.match(/<hp:orgSz\b([^>]*?)\/?>/);
        const curSz = curSzM ? parseAttrs(curSzM[1]) : {};
        const orgSz = orgSzM ? parseAttrs(orgSzM[1]) : {};
        const widthUnit = Number(curSz.width || orgSz.width || 0);
        const heightUnit = Number(curSz.height || orgSz.height || 0);
        const widthMm = widthUnit ? Math.round((widthUnit / HWPUNIT_PER_MM) * 10) / 10 : 0;
        const heightMm = heightUnit ? Math.round((heightUnit / HWPUNIT_PER_MM) * 10) / 10 : 0;
        const manifestItem = ctx.manifest.get(binId);
        const href = manifestItem ? manifestItem.href : (binId ? `BinData/${binId}` : '');
        const entryKey = ctx.findBinEntry(href, binId);
        if (!entryKey) {
          unextracted.push({
            kind: '그림',
            id: picId,
            location: `${ctx.sectionName} 문단 ${pIndex + 1}`,
            reason: `이미지 파일(${binId || 'ID 없음'})을 BinData에서 찾지 못했습니다.`
          });
          parts.push({ type: 'unextracted', label: '추출 못 한 그림' });
        } else {
          const binBytes = ctx.entries.get(entryKey);
          const ext = (entryKey.split('.').pop() || 'png').toLowerCase();
          const mime = (manifestItem && manifestItem.mediaType) || MIME_BY_EXT[ext] || 'application/octet-stream';
          const px = getImagePixelSize(binBytes, mime);
          const dataUri = `data:${mime};base64,${bytesToBase64(binBytes)}`;
          const blurry = px ? (px.width < 320 || px.height < 220) : false;
          const figObj = {
            id: picId,
            binId: binId || entryKey,
            href: entryKey,
            mime,
            dataUri,
            widthUnit,
            heightUnit,
            widthMm,
            heightMm,
            pxWidth: px ? px.width : null,
            pxHeight: px ? px.height : null,
            blurry,
            label: `그림 ${ctx.figSeq} (${widthMm || '?'}×${heightMm || '?'}mm)`,
            sectionName: ctx.sectionName,
            pIndex
          };
          figures.push(figObj);
          ctx.allFigures.push(figObj);
          parts.push({ type: 'fig', fig: figObj });
        }
      } else if (tag === 'hp:tbl') {
        const trBlocks = extractTopTags(inner, 'hp:tr');
        const tableRows = [];
        let totalCells = 0;
        for (const tr of trBlocks) {
          const tcBlocks = extractTopTags(tr.inner, 'hp:tc');
          const rowCells = [];
          for (const tc of tcBlocks) {
            totalCells++;
            const cellParas = extractTopTags(tc.inner, 'hp:p');
            const cellLines = [];
            for (let cpIdx = 0; cpIdx < cellParas.length; cpIdx++) {
              const sub = parseParagraphInline(cellParas[cpIdx].inner, ctx, pIndex);
              if (sub.equations.length) equations.push(...sub.equations);
              if (sub.figures.length) figures.push(...sub.figures);
              if (sub.unextracted.length) unextracted.push(...sub.unextracted);
              if (sub.parts.length) cellLines.push({ parts: sub.parts, plain: sub.plain });
            }
            rowCells.push({
              lines: cellLines,
              plain: cellLines.map((l) => l.plain).filter(Boolean).join('\n')
            });
          }
          if (rowCells.length) tableRows.push(rowCells);
        }
        if (tableRows.length) {
          const boxPlain = tableRows.map((r) => r.map((c) => c.plain).filter(Boolean).join(' | ')).filter(Boolean).join('\n');
          parts.push({
            type: 'box',
            isSingleBox: totalCells <= 2,
            rows: tableRows,
            plain: boxPlain
          });
        } else {
          unextracted.push({
            kind: '표',
            id: attrs.id || `tbl-${pIndex + 1}`,
            location: `${ctx.sectionName} 문단 ${pIndex + 1}`,
            reason: '빈 표 또는 인식할 수 없는 표 구조입니다.'
          });
        }
      } else if (tag === 'hp:ole') {
        unextracted.push({
          kind: 'OLE 개체',
          id: attrs.id || `ole-${pIndex + 1}`,
          location: `${ctx.sectionName} 문단 ${pIndex + 1}`,
          reason: 'OLE 포함 개체는 브라우저/XML에서 추출할 수 없습니다.'
        });
        parts.push({ type: 'unextracted', label: '추출 못 한 OLE 개체' });
      } else if (tag === 'hp:container') {
        unextracted.push({
          kind: '묶음 도형',
          id: attrs.id || `grp-${pIndex + 1}`,
          location: `${ctx.sectionName} 문단 ${pIndex + 1}`,
          reason: '묶음 도형(container)은 확대 시 라벨 보존을 위해 직접 확인이 필요합니다.'
        });
      }
    }

    const plain = parts
      .map((p) => {
        if (p.type === 'text') return p.text;
        if (p.type === 'eq') return p.eq.plain;
        if (p.type === 'box') return p.plain;
        if (p.type === 'fig') return '';
        return `[${p.label}]`;
      })
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    return { index: pIndex, sectionName: ctx.sectionName, parts, equations, figures, unextracted, plain };
  }

  async function parseHwpxBytes(inputBytes, meta) {
    const rawCopy = cloneBytes(inputBytes);
    const fileMeta = {
      name: (meta && meta.name) || '문서.hwpx',
      size: rawCopy.length,
      lastModified: (meta && meta.lastModified) || null,
      sha256: await sha256Hex(rawCopy),
      readOnly: true
    };
    if (isBinaryHwp(rawCopy)) {
      return {
        ok: false,
        code: 'BINARY_HWP',
        error: BINARY_HWP_MSG,
        meta: fileMeta
      };
    }
    if (!isZipBytes(rawCopy)) {
      return {
        ok: false,
        code: 'NOT_HWPX',
        error: '유효한 .hwpx(ZIP 기반) 파일이 아닙니다. 파일 형식을 확인해 주세요.',
        meta: fileMeta
      };
    }

    const zip = await readZip(rawCopy);
    const hpfRaw = zip.entries.get('Contents/content.hpf');
    const headerRaw = zip.entries.get('Contents/header.xml');
    const sectionNames = zip.order.filter((n) => /^Contents\/section\d+\.xml$/i.test(n)).sort();

    if (!sectionNames.length) {
      return {
        ok: false,
        code: 'NO_SECTION',
        error: 'HWPX 안에 본문(Contents/section*.xml)이 없습니다.',
        meta: fileMeta
      };
    }

    const manifest = hpfRaw ? parseManifest(textDecoder(hpfRaw)) : new Map();
    const charProps = headerRaw ? parseHeaderCharProps(textDecoder(headerRaw)) : [];
    const findBinEntry = (href, binId) => {
      if (href && zip.entries.has(href)) return href;
      const lower = (binId || '').toLowerCase();
      for (const k of zip.order) {
        if (!/^BinData\//i.test(k)) continue;
        const base = k.split('/').pop().toLowerCase();
        if (lower && (base === lower || base.startsWith(lower + '.'))) return k;
      }
      return null;
    };

    const ctx = {
      manifest,
      entries: zip.entries,
      findBinEntry,
      sectionName: '',
      eqSeq: 0,
      figSeq: 0,
      allEquations: [],
      allFigures: []
    };

    const paragraphs = [];
    const unextracted = [];
    for (const secName of sectionNames) {
      ctx.sectionName = secName;
      const secXml = textDecoder(zip.entries.get(secName));
      const pBlocks = extractTopTags(secXml, 'hp:p');
      for (let i = 0; i < pBlocks.length; i++) {
        const parsedP = parseParagraphInline(pBlocks[i].inner, ctx, i);
        paragraphs.push(parsedP);
        if (parsedP.unextracted.length) unextracted.push(...parsedP.unextracted);
      }
    }

    return {
      ok: true,
      meta: fileMeta,
      sectionNames,
      charProps,
      paragraphs,
      equations: ctx.allEquations,
      figures: ctx.allFigures,
      unextracted,
      zipOrder: zip.order,
      _bytes: rawCopy
    };
  }

  function matchProblemStart(text, allowCircled) {
    const t = String(text || '').trim();
    if (!t) return null;
    let m;
    if ((m = t.match(/^\[(\d{1,3})\]\s*(.*)$/))) return { sourceNo: Number(m[1]), marker: `[${m[1]}]`, rest: m[2], kind: 'arabic' };
    if ((m = t.match(/^문제\s*(\d{1,3})[.)\s:]+(.*)$/))) return { sourceNo: Number(m[1]), marker: `문제 ${m[1]}`, rest: m[2], kind: 'arabic' };
    if ((m = t.match(/^(\d{1,3})\.\s+([\s\S]*)$/))) return { sourceNo: Number(m[1]), marker: `${m[1]}.`, rest: m[2], kind: 'arabic' };
    if ((m = t.match(/^(\d{1,3})\)\s+([\s\S]*)$/))) return { sourceNo: Number(m[1]), marker: `${m[1]})`, rest: m[2], kind: 'arabic' };
    if (allowCircled !== false) {
      const first = t[0];
      const cIdx = CIRCLED_NUMS.indexOf(first);
      // 한 줄에 ① ... ② ... 객관식 선지가 나열된 경우는 문항 시작이 아님
      const hasMultipleChoicesOnLine = first === '①' && /[②③④⑤]/.test(t);
      if (cIdx >= 0 && !hasMultipleChoicesOnLine && (!t[1] || /\s/.test(t[1]))) {
        return { sourceNo: cIdx + 1, marker: first, rest: t.slice(1).trim(), kind: 'circled' };
      }
    }
    return null;
  }

  function checkNumberSequence(problems) {
    const nums = problems
      .filter((p) => p.detectedSourceNo !== false)
      .map((p) => p.sourceNo)
      .filter((n) => Number.isFinite(n) && n > 0);
    const missing = [];
    const duplicate = [];
    const outOfOrder = [];
    const seen = new Set();
    for (let i = 0; i < nums.length; i++) {
      const n = nums[i];
      if (seen.has(n) && !duplicate.includes(n)) duplicate.push(n);
      seen.add(n);
      if (i > 0 && n < nums[i - 1]) {
        outOfOrder.push({ prev: nums[i - 1], current: n, index: i });
      }
    }
    if (nums.length >= 2) {
      const sorted = Array.from(new Set(nums)).sort((a, b) => a - b);
      const min = sorted[0];
      const max = sorted[sorted.length - 1];
      if (max - min <= 200) {
        for (let k = min; k <= max; k++) {
          if (!seen.has(k)) missing.push(k);
        }
      }
    }
    return { missing, duplicate, outOfOrder };
  }

  function mapPartForLine(part, eqTokenState) {
    if (part.type === 'text') return { type: 'text', text: part.text };
    if (part.type === 'eq') {
      const tok = eqTokenState ? `{{EQ${++eqTokenState.seq}}}` : null;
      const eqNode = {
        type: 'eq',
        token: tok,
        id: part.eq.id,
        script: part.eq.script,
        mathml: part.eq.mathml,
        plain: part.eq.plain,
        warnings: part.eq.warnings,
        locked: part.eq.locked
      };
      if (eqTokenState && tok) eqTokenState.map[tok] = eqNode;
      return eqNode;
    }
    if (part.type === 'box') {
      const tok = eqTokenState ? `{{BOX${++eqTokenState.boxSeq}}}` : null;
      const mappedRows = part.rows.map((row) => row.map((cell) => ({
        plain: cell.plain,
        lines: cell.lines.map((ln) => ({
          plain: ln.plain,
          parts: ln.parts.map((sp) => mapPartForLine(sp, null)).filter(Boolean)
        }))
      })));
      const boxNode = {
        type: 'box',
        token: tok,
        isSingleBox: part.isSingleBox,
        rows: mappedRows,
        plain: part.plain
      };
      if (eqTokenState && tok) eqTokenState.map[tok] = boxNode;
      return boxNode;
    }
    if (part.type === 'unextracted') return { type: 'unextracted', label: part.label };
    return null;
  }

  function rebuildLinesFromTemplate(prob, editedTemplate) {
    const map = prob.tokenMap || {};
    const rawLines = String(editedTemplate == null ? '' : editedTemplate).split(/\r?\n/);
    const tokenRe = /(\{\{(?:EQ|BOX)\d+\}\})/g;
    const nextLines = [];
    for (const ln of rawLines) {
      if (!ln.trim()) continue;
      const segs = ln.split(tokenRe).filter((s) => s !== '');
      const parts = [];
      const plainSegs = [];
      for (const seg of segs) {
        if (Object.prototype.hasOwnProperty.call(map, seg)) {
          const item = map[seg];
          parts.push(item);
          plainSegs.push(item.plain || '');
        } else {
          parts.push({ type: 'text', text: seg });
          plainSegs.push(seg);
        }
      }
      if (parts.length) {
        nextLines.push({ parts, plain: plainSegs.join('').trim() });
      }
    }
    prob.editTemplate = String(editedTemplate == null ? '' : editedTemplate);
    prob.lines = nextLines;
    prob.plainText = nextLines.map((l) => l.plain).filter(Boolean).join('\n');
    return prob;
  }

  function isAnswerSectionHeader(text) {
    const t = String(text || '').trim();
    if (!t || t.length > 40) return false;
    return /^(?:\[|\(|<|〈|【)?\s*(?:정답\s*(?:및|과|·)?\s*해설|빠른\s*정답|정답표)\s*(?:\]|\)|>|〉|】)?$/.test(t);
  }

  function isSolutionItemStart(text) {
    const t = String(text || '').trim();
    if (!t) return false;
    return /^(?:\[\d{1,3}\]|문제\s*\d{1,3}[.)\s:]+|\d{1,3}[.)]\s*|[①-⑳]\s+)\s*(?:\[정답\]|\(정답\)|〈정답〉|<정답>|【정답】|\[해설\]|\(해설\)|〈해설〉|<해설>|정답\s*[:：])/.test(t);
  }

  function detectProblems(parsed, opts) {
    const options = opts || {};
    const figureMinMm = Number.isFinite(options.figureMinMm) ? options.figureMinMm : 35;
    // 아라비아 번호 문항(1., 1), [1], 문제 1)이 하나라도 있으면 ①~⑤는 객관식 선지로 취급한다.
    const hasArabicProblems = parsed.paragraphs.some((p) => matchProblemStart(p.plain, false) !== null);
    const allowCircledAsProblem = !hasArabicProblems;
    const groups = [];
    let current = null;
    let inAnswerSection = false;

    for (const p of parsed.paragraphs) {
      const start = matchProblemStart(p.plain, allowCircledAsProblem);
      const hasContent = p.plain || p.figures.length || p.equations.length;
      if (!hasContent) continue;
      if (!start && isAnswerSectionHeader(p.plain)) {
        if (current) {
          groups.push(current);
          current = null;
        }
        inAnswerSection = true;
        continue;
      }
      if (start) {
        if (current) groups.push(current);
        current = {
          id: `cand-${groups.length + 1}`,
          sourceNo: start.sourceNo,
          marker: start.marker,
          isSolution: inAnswerSection || isSolutionItemStart(p.plain),
          paragraphs: [p],
          equations: [...p.equations],
          figures: [...p.figures],
          unextracted: [...p.unextracted],
          solutionParagraphs: [],
          solutionEquations: [],
          solutionFigures: []
        };
      } else {
        if (!current) {
          current = {
            id: `cand-${groups.length + 1}`,
            sourceNo: null,
            marker: '머리말/번호 없음',
            isSolution: inAnswerSection,
            paragraphs: [],
            equations: [],
            figures: [],
            unextracted: [],
            solutionParagraphs: [],
            solutionEquations: [],
            solutionFigures: []
          };
        }
        current.paragraphs.push(p);
        current.equations.push(...p.equations);
        current.figures.push(...p.figures);
        current.unextracted.push(...p.unextracted);
      }
    }
    if (current) groups.push(current);

    // 번호 있는 문항이 이미 존재할 때 앞쪽 시험지 제목/로고 머리말(수식이 없는 순수 헤더)은 제외해 1번 중복 오경보를 막는다.
    const numbered = groups.filter((g) => g.sourceNo !== null);
    const rawGroups = numbered.length
      ? groups.filter((g) => g.sourceNo !== null || g.equations.length > 0)
      : groups;

    // 뒤쪽 [정답]/[해설] 블록을 앞쪽 동일 번호 원문항에 연결해 중복 문항 오분리를 방지한다.
    const useGroups = [];
    const firstProblemByNo = new Map();
    for (const g of rawGroups) {
      const hasSecondLineSolTag = !g.isSolution && g.sourceNo !== null && firstProblemByNo.has(g.sourceNo) &&
        g.paragraphs.slice(0, 2).some((pp) => /^\s*(?:\[정답\]|\(정답\)|〈정답〉|<정답>|【정답】|\[해설\]|\(해설\))/.test(String(pp.plain || '')));
      if ((g.isSolution || hasSecondLineSolTag) && g.sourceNo !== null && firstProblemByNo.has(g.sourceNo)) {
        const target = firstProblemByNo.get(g.sourceNo);
        target.solutionParagraphs.push(...g.paragraphs);
        target.solutionEquations.push(...g.equations);
        target.solutionFigures.push(...g.figures);
        if (g.unextracted.length) target.unextracted.push(...g.unextracted);
      } else {
        useGroups.push(g);
        if (g.sourceNo !== null && !firstProblemByNo.has(g.sourceNo)) {
          firstProblemByNo.set(g.sourceNo, g);
        }
      }
    }

    const problems = useGroups.map((g, idx) => {
      const isDetected = g.sourceNo !== null;
      const sourceNo = isDetected ? g.sourceNo : idx + 1;
      const tokenState = { seq: 0, boxSeq: 0, map: {} };
      const lines = g.paragraphs.map((p) => {
        const lineParts = p.parts.map((part) => mapPartForLine(part, tokenState)).filter(Boolean);
        const templateLine = lineParts.map((lp) => {
          if (lp.type === 'text') return lp.text;
          if (lp.type === 'eq' || lp.type === 'box') return lp.token || lp.plain;
          if (lp.type === 'unextracted') return `[${lp.label}]`;
          return '';
        }).join('');
        return { parts: lineParts, plain: p.plain, templateLine };
      }).filter((l) => l.parts.length);

      const solutionLines = (g.solutionParagraphs || []).map((p) => {
        const lineParts = p.parts.map((part) => mapPartForLine(part, null)).filter(Boolean);
        return { parts: lineParts, plain: p.plain };
      }).filter((l) => l.parts.length);
      const solutionPlainText = solutionLines.map((l) => l.plain).filter(Boolean).join('\n');

      const plainText = lines.map((l) => l.plain).filter(Boolean).join('\n');
      const editTemplate = lines.map((l) => l.templateLine).filter(Boolean).join('\n');
      const conds = extractConditions(plainText);
      const analyzedFigs = g.figures.map((f) => ({
        ...f,
        isLargeCandidate: Math.max(f.widthMm, f.heightMm) >= figureMinMm || (f.pxWidth && f.pxWidth >= 320),
        approvedZoom: false,
        labelsChecked: false
      }));

      return {
        id: `prob-${idx + 1}`,
        sourceNo,
        detectedSourceNo: isDetected,
        marker: g.marker,
        topic: isDetected ? inferTopic(plainText) : '문서 머리말',
        lines,
        plainText,
        editTemplate,
        tokenMap: tokenState.map,
        solutionLines,
        solutionPlainText,
        solutionEquations: g.solutionEquations || [],
        conds,
        equations: g.equations,
        figures: analyzedFigs,
        unextracted: g.unextracted,
        approved: false, // 반드시 선생님 승인 후에만 출력
        note: ''
      };
    });

    const seqCheck = checkNumberSequence(problems);
    return { problems, seqCheck };
  }

  function extractConditions(text) {
    const conds = [];
    const lines = String(text || '').split(/\n+/);
    for (const ln of lines) {
      const m = ln.match(/(\([가나다라마]\)\s*[^.\n]+|∠[A-Z]\s*=\s*\d+°|[A-Z]{2}\s*=\s*\d+(?:\.\d+)?|y\s*=\s*[^,.\n]+|구하시오\.?)/g);
      if (m) conds.push(...m.map((s) => s.trim()));
    }
    return Array.from(new Set(conds)).slice(0, 6);
  }

  function inferTopic(text) {
    const s = String(text || '');
    if (/이차함수/.test(s)) return '이차함수';
    if (/이차방정식/.test(s)) return '이차방정식';
    if (/이차부등식/.test(s)) return '이차부등식';
    if (/직각삼각형|피타고라스/.test(s)) return '직각삼각형';
    if (/극한|lim/.test(s)) return '함수의 극한';
    if (/미분|도함수/.test(s)) return '미분';
    if (/행렬/.test(s)) return '행렬';
    if (/수열/.test(s)) return '수열';
    if (/확률/.test(s)) return '확률과 통계';
    return '수학 문항';
  }

  function analyzeFigures(problems, figureMinMm) {
    const threshold = Number.isFinite(figureMinMm) ? figureMinMm : 35;
    const items = [];
    for (const p of problems) {
      for (const f of p.figures) {
        const isLarge = Math.max(f.widthMm, f.heightMm) >= threshold || (f.pxWidth && f.pxWidth >= 320);
        items.push({
          problemId: p.id,
          sourceNo: p.sourceNo,
          figureId: f.id,
          label: f.label,
          widthMm: f.widthMm,
          heightMm: f.heightMm,
          pxWidth: f.pxWidth,
          pxHeight: f.pxHeight,
          blurry: f.blurry,
          isLargeCandidate: !!isLarge,
          approvedZoom: !!f.approvedZoom,
          labelsChecked: !!f.labelsChecked
        });
      }
    }
    return items;
  }

  async function unifyHwpxStyles(inputBytes, options) {
    const opts = options || {};
    const bodyPt = Math.min(24, Math.max(8, Number(opts.bodyPt) || 12));
    const eqPt = Math.min(28, Math.max(8, Number(opts.eqPt) || 13));
    const eqBold = !!opts.eqBold;
    const bodyHeight = Math.round(bodyPt * HWPUNIT_PER_PT);
    const eqBaseUnit = Math.round(eqPt * HWPUNIT_PER_PT);

    const copyBytes = cloneBytes(inputBytes);
    if (isBinaryHwp(copyBytes)) {
      return { ok: false, error: BINARY_HWP_MSG };
    }
    const zip = await readZip(copyBytes);
    const entriesOut = new Map(zip.entries);
    const diffs = [];
    const failed = [];
    let changedCount = 0;
    let unchangedCount = 0;

    // 1. header.xml charPr height
    if (entriesOut.has('Contents/header.xml')) {
      let headerXml = textDecoder(entriesOut.get('Contents/header.xml'));
      headerXml = headerXml.replace(/<hh:charPr\b([^>]*)>/g, (full, attrStr) => {
        const attrs = parseAttrs(attrStr);
        const hMatch = attrStr.match(/\bheight="(\d+)"/);
        const id = attrs.id || '?';
        if (!hMatch) {
          failed.push({ kind: '본문 글자 스타일', id: `charPr#${id}`, reason: 'height 속성이 없어 변경하지 못했습니다.' });
          return full;
        }
        const before = Number(hMatch[1]);
        if (before === bodyHeight) {
          unchangedCount++;
          diffs.push({ kind: '본문 스타일', id: `charPr#${id}`, before: `${before / 100}pt`, after: `${bodyPt}pt`, status: '유지' });
          return full;
        }
        changedCount++;
        diffs.push({ kind: '본문 스타일', id: `charPr#${id}`, before: `${before / 100}pt`, after: `${bodyPt}pt`, status: '변경' });
        return full.replace(/\bheight="\d+"/, `height="${bodyHeight}"`);
      });
      entriesOut.set('Contents/header.xml', textEncoder(headerXml));
    } else {
      failed.push({ kind: '스타일 헤더', id: 'Contents/header.xml', reason: 'header.xml 파일이 없어 본문 크기를 통일하지 못했습니다.' });
    }

    // 2. section*.xml equation baseUnit (수식 내용은 절대 수정하지 않음!)
    const secNames = zip.order.filter((n) => /^Contents\/section\d+\.xml$/i.test(n)).sort();
    for (const secName of secNames) {
      let secXml = textDecoder(entriesOut.get(secName));
      secXml = secXml.replace(/<hp:equation\b([^>]*)>([\s\S]*?)<\/hp:equation>/g, (full, attrStr, inner) => {
        const attrs = parseAttrs(attrStr);
        const eqId = attrs.id || '?';
        const locked = attrs.lock === '1' || attrs.lock === 'true';
        const scM = inner.match(/<hp:script\b[^>]*>([\s\S]*?)<\/hp:script>/);
        const script = scM ? decodeXmlEntities(scM[1]).trim() : '';

        if (locked) {
          failed.push({ kind: '수식', id: eqId, reason: '잠금(lock="1")된 수식 개체라서 크기를 바꾸지 않았습니다.' });
          return full;
        }
        if (!script) {
          failed.push({ kind: '수식', id: eqId, reason: '수식 스크립트가 비어 있어 변경 대상에서 제외했습니다.' });
          return full;
        }
        const buMatch = attrStr.match(/\bbaseUnit="(\d+)"/);
        const before = buMatch ? Number(buMatch[1]) : null;
        if (before === eqBaseUnit) {
          unchangedCount++;
          diffs.push({ kind: '수식', id: eqId, before: `${before / 100}pt`, after: `${eqPt}pt`, status: '유지', sample: script.slice(0, 36) });
          return full;
        }
        changedCount++;
        const nextAttrs = buMatch
          ? attrStr.replace(/\bbaseUnit="\d+"/, `baseUnit="${eqBaseUnit}"`)
          : `${attrStr} baseUnit="${eqBaseUnit}"`;
        diffs.push({
          kind: '수식',
          id: eqId,
          before: before !== null ? `${before / 100}pt` : '미지정',
          after: `${eqPt}pt`,
          status: '변경',
          sample: script.slice(0, 36)
        });
        return `<hp:equation${nextAttrs}>${inner}</hp:equation>`;
      });

      // Report OLE objects as cannot-modify
      const oleMatches = secXml.match(/<hp:ole\b[^>]*>/g) || [];
      oleMatches.forEach((m, idx) => {
        const a = parseAttrs(m.replace(/^<hp:ole|>$/g, ''));
        failed.push({ kind: 'OLE 개체', id: a.id || `ole-${idx + 1}`, reason: 'OLE 포함 개체는 자동 크기 통일을 지원하지 않습니다.' });
      });

      entriesOut.set(secName, textEncoder(secXml));
    }

    const notes = [];
    if (eqBold) {
      notes.push('수식 굵기는 원본 수식 스크립트 내용을 보존하기 위해 HWPX XML 안의 식은 고치지 않고, 수업 화면 HTML 표시에서만 굵게 적용합니다.');
    }

    const modifiedBytes = writeZip(entriesOut, zip.order);
    return {
      ok: true,
      bodyPt,
      eqPt,
      eqBold,
      changedCount,
      unchangedCount,
      failed,
      diffs,
      notes,
      modifiedBytes,
      modifiedSha256: await sha256Hex(modifiedBytes)
    };
  }

  function splitTextForContinuation(lines, contChars) {
    const maxChars = Math.max(80, Math.min(500, Number(contChars) || 180));
    const totalLen = lines.reduce((s, l) => s + (l.plain || '').length, 0);
    if (lines.length <= 1 || totalLen <= maxChars) return [lines];
    const chunks = [];
    let cur = [];
    let curLen = 0;
    for (const ln of lines) {
      const len = (ln.plain || '').length;
      if (cur.length && curLen + len > maxChars) {
        chunks.push(cur);
        cur = [ln];
        curLen = len;
      } else {
        cur.push(ln);
        curLen += len;
      }
    }
    if (cur.length) chunks.push(cur);
    return chunks;
  }

  function buildDeckScenes(problems, options) {
    const opts = options || {};
    const contChars = Number.isFinite(opts.contChars) ? opts.contChars : 180;
    const onlyApproved = opts.onlyApproved !== false;
    const zoomAllWithFigures = !!opts.zoomAllWithFigures;
    const scenes = [];
    const excluded = [];

    for (const p of problems) {
      if (onlyApproved && !p.approved) {
        excluded.push({ id: p.id, sourceNo: p.sourceNo, topic: p.topic, reason: '선생님 확인(승인) 전' });
        continue;
      }
      const chunks = splitTextForContinuation(p.lines || [], contChars);
      const figOnProblem = (p.figures || []).slice(0, 1);
      for (let i = 0; i < chunks.length; i++) {
        const isCont = chunks.length > 1;
        const isLastChunk = i === chunks.length - 1;
        scenes.push({
          screenNo: scenes.length + 1,
          sourceNo: p.sourceNo,
          problemId: p.id,
          topic: p.topic || '수학 문항',
          kind: 'problem',
          label: isCont ? (i === 0 ? `문제 (1/${chunks.length})` : `이어보기 (${i + 1}/${chunks.length})`) : '문제',
          lines: chunks[i],
          solutionLines: (isLastChunk && opts.includeSolutions !== false && Array.isArray(p.solutionLines)) ? p.solutionLines : [],
          plainText: chunks[i].map((l) => l.plain).join(' '),
          conds: p.conds || [],
          figures: i === 0 ? figOnProblem : []
        });
      }
      const zoomFigs = (p.figures || []).filter((f) => f.approvedZoom || (zoomAllWithFigures && f.isLargeCandidate));
      for (let z = 0; z < zoomFigs.length; z++) {
        const fig = zoomFigs[z];
        scenes.push({
          screenNo: scenes.length + 1,
          sourceNo: p.sourceNo,
          problemId: p.id,
          topic: p.topic || '수학 문항',
          kind: 'figure',
          label: zoomFigs.length > 1 ? `그림 확대 (${z + 1}/${zoomFigs.length})` : '그림 확대',
          lines: [],
          plainText: `${fig.label} 확대 화면`,
          conds: p.conds || [],
          figures: [fig],
          zoomFigure: fig
        });
      }
    }
    return { scenes, excluded };
  }

  function defaultConfig() {
    return {
      version: CONFIG_VERSION,
      schema: CONFIG_SCHEMA,
      bodyPt: 12,
      eqPt: 13,
      eqBold: false,
      contChars: 180,
      defaultScale: 1,
      showMargin: false,
      showCond: false,
      figureMinMm: 35,
      signature: '차이수학 원표쌤'
    };
  }

  function exportConfig(raw) {
    const base = defaultConfig();
    const src = raw || {};
    const out = {
      version: CONFIG_VERSION,
      schema: CONFIG_SCHEMA,
      bodyPt: Math.min(24, Math.max(8, Number(src.bodyPt ?? base.bodyPt))),
      eqPt: Math.min(28, Math.max(8, Number(src.eqPt ?? base.eqPt))),
      eqBold: Boolean(src.eqBold ?? base.eqBold),
      contChars: Math.min(500, Math.max(80, Math.round(Number(src.contChars ?? base.contChars)))),
      defaultScale: Math.round(Math.min(1.3, Math.max(0.8, Number(src.defaultScale ?? base.defaultScale))) * 100) / 100,
      showMargin: Boolean(src.showMargin ?? base.showMargin),
      showCond: Boolean(src.showCond ?? base.showCond),
      figureMinMm: Math.min(150, Math.max(15, Math.round(Number(src.figureMinMm ?? base.figureMinMm)))),
      signature: String(src.signature ?? base.signature).slice(0, 40)
    };
    return JSON.stringify(out, null, 2);
  }

  function validateAndImportConfig(jsonText) {
    if (typeof jsonText !== 'string' || !jsonText.trim()) {
      return { ok: false, error: '설정 JSON 내용이 비어 있습니다.' };
    }
    const byteLen = textEncoder(jsonText).length;
    if (byteLen > CONFIG_MAX_BYTES) {
      return { ok: false, error: `설정 파일 크기(${byteLen}B)가 허용 한도(16KB)를 초과합니다.` };
    }
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch (_) {
      return { ok: false, error: '유효한 JSON 형식이 아닙니다.' };
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: '설정 JSON 최상위는 객체({})여야 합니다.' };
    }
    if (parsed.schema !== CONFIG_SCHEMA) {
      return { ok: false, error: `지원하지 않는 schema입니다: ${String(parsed.schema || '없음')}` };
    }
    if (parsed.version !== CONFIG_VERSION) {
      return { ok: false, error: `지원하지 않는 설정 version입니다: ${String(parsed.version)}` };
    }
    const keys = Object.keys(parsed);
    for (const k of keys) {
      if (FORBIDDEN_PRIVACY_KEYS.test(k) && !ALLOWED_CONFIG_KEYS.has(k)) {
        return { ok: false, error: `개인정보/경로로 보이는 금지 키(${k})가 포함되어 있어 거절했습니다.` };
      }
      if (!ALLOWED_CONFIG_KEYS.has(k)) {
        return { ok: false, error: `알 수 없는 설정 키(${k})가 포함되어 있어 거절했습니다.` };
      }
    }
    const numInRange = (key, min, max) => {
      if (parsed[key] === undefined) return true;
      return typeof parsed[key] === 'number' && Number.isFinite(parsed[key]) && parsed[key] >= min && parsed[key] <= max;
    };
    if (!numInRange('bodyPt', 8, 24)) return { ok: false, error: 'bodyPt는 8~24 숫자여야 합니다.' };
    if (!numInRange('eqPt', 8, 28)) return { ok: false, error: 'eqPt는 8~28 숫자여야 합니다.' };
    if (!numInRange('contChars', 80, 500)) return { ok: false, error: 'contChars는 80~500 숫자여야 합니다.' };
    if (!numInRange('defaultScale', 0.8, 1.3)) return { ok: false, error: 'defaultScale은 0.8~1.3 숫자여야 합니다.' };
    if (!numInRange('figureMinMm', 15, 150)) return { ok: false, error: 'figureMinMm은 15~150 숫자여야 합니다.' };
    for (const bk of ['eqBold', 'showMargin', 'showCond']) {
      if (parsed[bk] !== undefined && typeof parsed[bk] !== 'boolean') {
        return { ok: false, error: `${bk}는 true 또는 false여야 합니다.` };
      }
    }
    if (parsed.signature !== undefined) {
      if (typeof parsed.signature !== 'string' || parsed.signature.length > 40) {
        return { ok: false, error: 'signature는 40자 이하 문자열이어야 합니다.' };
      }
      if (/[<>]/.test(parsed.signature)) {
        return { ok: false, error: 'signature에 꺾쇠(<, >) 문자는 넣을 수 없습니다.' };
      }
    }
    const clean = {
      ...defaultConfig(),
      ...parsed
    };
    return { ok: true, config: clean, resetApprovals: true };
  }

  function makeFallbackSvgDataUri(kind) {
    const svg = kind === 'quad'
      ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 470 420" width="470" height="420">` +
        `<rect width="470" height="420" fill="#ffffff"/>` +
        `<g stroke="#0d1b3e" stroke-width="2" fill="none">` +
        `<line x1="12" y1="168" x2="454" y2="168"/><line x1="165" y1="400" x2="165" y2="14"/>` +
        `<path d="M454 168l-12 -6v12z" fill="#0d1b3e"/><path d="M165 14l-6 12h12z" fill="#0d1b3e"/></g>` +
        `<path d="M95 168L375 168L165 312z" fill="#e3ecfb" fill-opacity=".8" stroke="#0047ab" stroke-width="2" stroke-dasharray="7 5"/>` +
        `<path d="M53 35Q235 450 417 35" fill="none" stroke="#0d1b3e" stroke-width="4" stroke-linecap="round"/>` +
        `<g fill="#0047ab"><circle cx="95" cy="168" r="6"/><circle cx="375" cy="168" r="6"/><circle cx="165" cy="312" r="6"/></g>` +
        `<g font-family="sans-serif" font-size="22" font-weight="800" fill="#0047ab"><text x="68" y="156">A</text><text x="384" y="156">B</text><text x="132" y="340">C</text></g>` +
        `<g font-family="serif" font-size="17" font-weight="600" fill="#0d1b3e"><text x="142" y="192">O</text><text x="444" y="152" font-style="italic">x</text><text x="178" y="28" font-style="italic">y</text>` +
        `<text x="86" y="192">−1</text><text x="370" y="192">3</text><text x="134" y="317">−3</text><text x="295" y="42">y = x² − 2x − 3</text></g></svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 330" width="400" height="330">` +
        `<rect width="400" height="330" fill="#ffffff"/>` +
        `<path d="M68 150L328 274H68z" fill="#e3ecfb" fill-opacity=".8" stroke="#0d1b3e" stroke-width="4" stroke-linejoin="round"/>` +
        `<path d="M68 254H88V274" fill="none" stroke="#0d1b3e" stroke-width="3"/>` +
        `<g font-family="sans-serif" font-size="24" font-weight="800" fill="#0047ab"><text x="334" y="294">A</text><text x="52" y="138">B</text><text x="36" y="292">C</text></g>` +
        `<g font-family="serif" font-size="21" font-weight="700" fill="#0d1b3e"><text x="34" y="220">5</text><text x="202" y="198">13</text></g></svg>`;
    return textEncoder(svg);
  }

  function createSampleHwpxBytes(optionalAssets) {
    const assets = optionalAssets || (typeof window !== 'undefined' && window.Winter1SampleAssets) || {};
    const quadBytes = assets.quadPngBase64 ? base64ToBytes(assets.quadPngBase64) : makeFallbackSvgDataUri('quad');
    const triBytes = assets.triPngBase64 ? base64ToBytes(assets.triPngBase64) : makeFallbackSvgDataUri('tri');
    const quadExt = assets.quadPngBase64 ? 'png' : 'svg';
    const triExt = assets.triPngBase64 ? 'png' : 'svg';
    const quadMime = assets.quadPngBase64 ? 'image/png' : 'image/svg+xml';
    const triMime = assets.triPngBase64 ? 'image/png' : 'image/svg+xml';

    const headerXml = `<?xml version="1.0" encoding="UTF-8"?>
<hh:head xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head">
  <hh:refList>
    <hh:charProperties>
      <hh:charPr id="0" height="1000" textColor="#000000"/>
      <hh:charPr id="1" height="1100" textColor="#000000"><hh:bold/></hh:charPr>
    </hh:charProperties>
  </hh:refList>
</hh:head>`;

    const hpfXml = `<?xml version="1.0" encoding="UTF-8"?>
<opf:package xmlns:opf="http://www.idpf.org/2007/opf/">
  <opf:manifest>
    <opf:item id="fig_quad" href="BinData/fig_quad.${quadExt}" media-type="${quadMime}" isEmbeded="1"/>
    <opf:item id="fig_tri" href="BinData/fig_tri.${triExt}" media-type="${triMime}" isEmbeded="1"/>
  </opf:manifest>
</opf:package>`;

    const sectionXml = `<?xml version="1.0" encoding="UTF-8"?>
<hs:sec xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section"
        xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph"
        xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core">
  <hp:p id="1" charPrIDRef="0"><hp:run><hp:t>12. 그림은 다음 이차함수의 그래프이다.</hp:t></hp:run></hp:p>
  <hp:p id="2" charPrIDRef="0"><hp:run><hp:equation id="eq1" lock="0" baseUnit="1000" textColor="#000000"><hp:script>y=x^2-2x-3</hp:script></hp:equation></hp:run></hp:p>
  <hp:p id="3" charPrIDRef="0"><hp:run><hp:t>그래프가 </hp:t><hp:equation id="eq2" lock="0" baseUnit="1100" textColor="#000000"><hp:script>x</hp:script></hp:equation><hp:t>축과 만나는 두 점을 A, B, </hp:t><hp:equation id="eq3" lock="0" baseUnit="1100" textColor="#000000"><hp:script>y</hp:script></hp:equation><hp:t>축과 만나는 점을 C라 할 때, 삼각형 ABC의 넓이를 구하시오.</hp:t></hp:run></hp:p>
  <hp:p id="4" charPrIDRef="0"><hp:run><hp:pic id="pic1"><hp:orgSz width="18700" height="16700"/><hp:curSz width="18700" height="16700"/><hc:img binaryItemIDRef="fig_quad"/></hp:pic></hp:run></hp:p>
  <hp:p id="5" charPrIDRef="0"><hp:run><hp:t>13. 그림과 같이 </hp:t><hp:equation id="eq4" lock="0" baseUnit="1000" textColor="#000000"><hp:script>angle C = 90 deg</hp:script></hp:equation><hp:t>인 직각삼각형 ABC에서 </hp:t><hp:equation id="eq5" lock="0" baseUnit="1000" textColor="#000000"><hp:script>AB = 13</hp:script></hp:equation><hp:t>, </hp:t><hp:equation id="eq6" lock="0" baseUnit="1000" textColor="#000000"><hp:script>BC = 5</hp:script></hp:equation><hp:t>일 때, 선분 AC의 길이를 구하시오.</hp:t></hp:run></hp:p>
  <hp:p id="6" charPrIDRef="0"><hp:run><hp:pic id="pic2"><hp:orgSz width="15900" height="13100"/><hp:curSz width="15900" height="13100"/><hc:img binaryItemIDRef="fig_tri"/></hp:pic></hp:run></hp:p>
  <hp:p id="7" charPrIDRef="0"><hp:run><hp:t>14. 다음 이차방정식의 두 근을 구하시오.</hp:t></hp:run></hp:p>
  <hp:p id="8" charPrIDRef="0"><hp:run><hp:equation id="eq7" lock="0" baseUnit="1000" textColor="#000000"><hp:script>x^2-5x+6=0</hp:script></hp:equation></hp:run></hp:p>
  <hp:p id="9" charPrIDRef="0"><hp:run><hp:t>(참고: 아래 수식은 잠금 상태 테스트용입니다.) </hp:t><hp:equation id="eq8_locked" lock="1" baseUnit="900" textColor="#000000"><hp:script>alpha + beta = 5</hp:script></hp:equation></hp:run></hp:p>
  <hp:p id="10" charPrIDRef="0"><hp:run><hp:t>16. (15번 누락·이어보기 점검용 예시) 어떤 수열에서 첫째항부터 제n항까지의 합을 </hp:t><hp:equation id="eq9" lock="0" baseUnit="1000" textColor="#000000"><hp:script>S_n = n^2 + 2n</hp:script></hp:equation><hp:t>이라 하자.</hp:t></hp:run></hp:p>
  <hp:p id="11" charPrIDRef="0"><hp:run><hp:t>(가) 자연수 n에 대하여 제n항과 제1항의 관계를 먼저 구하고, 그 식이 첫째항부터 성립하는지 반드시 대입으로 확인하시오.</hp:t></hp:run></hp:p>
  <hp:p id="12" charPrIDRef="0"><hp:run><hp:t>(나) 이 수열의 제10항과 제1항부터 제10항까지의 짝수 번째 항들의 합을 각각 구하고, 풀이 과정을 학생에게 설명할 수 있도록 단계별로 적으시오.</hp:t></hp:run></hp:p>
  <hp:p id="13" charPrIDRef="0"><hp:run><hp:t>(다) 첫째항과 공차가 서로 같은 등차수열과 비교하여, 두 수열이 어떤 조건에서 같은 일반항을 갖게 되는지 근거와 함께 서술하시오.</hp:t></hp:run></hp:p>
</hs:sec>`;

    const entries = new Map();
    entries.set('mimetype', textEncoder('application/hwp+zip'));
    entries.set('Contents/header.xml', textEncoder(headerXml));
    entries.set('Contents/content.hpf', textEncoder(hpfXml));
    entries.set('Contents/section0.xml', textEncoder(sectionXml));
    entries.set(`BinData/fig_quad.${quadExt}`, quadBytes);
    entries.set(`BinData/fig_tri.${triExt}`, triBytes);
    return writeZip(entries, Array.from(entries.keys()));
  }

  return {
    HWPUNIT_PER_MM,
    CONFIG_SCHEMA,
    CONFIG_VERSION,
    BINARY_HWP_MSG,
    escHtml,
    sha256Hex,
    isBinaryHwp,
    isZipBytes,
    readZip,
    writeZip,
    eqScriptToMathML,
    parseHwpxBytes,
    detectProblems,
    rebuildLinesFromTemplate,
    checkNumberSequence,
    analyzeFigures,
    unifyHwpxStyles,
    buildDeckScenes,
    defaultConfig,
    exportConfig,
    validateAndImportConfig,
    createSampleHwpxBytes
  };
});
