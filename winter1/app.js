/* 차이수학 2027 윈터 주간미션 1회차 — 웹 5단계(l1~l5) 및 통합판(lab) 컨트롤러
 * data-level에 따라 해당 단계의 기능만 노출한다.
 * 원칙: 원본 읽기 전용, 선생님 승인 전 HTML 출력 차단, 미추출/실패 숨기지 않음, alert/confirm/prompt 0건.
 */
(function () {
  'use strict';

  const C = window.Winter1Core;
  const D = window.Winter1DeckBuilder;
  const esc = (v) => C.escHtml(v);

  const LEVEL = (() => {
    const bodyLv = (document.body.dataset.level || 'lab').toLowerCase();
    try {
      const q = new URLSearchParams(window.location.search).get('level');
      if (q && /^([1-5]|l[1-5]|lab)$/i.test(q)) {
        const ql = q.toLowerCase();
        return /^[1-5]$/.test(ql) ? `l${ql}` : ql;
      }
    } catch (_) { /* ignore */ }
    return bodyLv;
  })();
  const HAS = {
    unify: ['l2', 'l3', 'l4', 'l5', 'lab'].includes(LEVEL),
    multi: ['l3', 'l4', 'l5', 'lab'].includes(LEVEL),
    figures: ['l4', 'l5', 'lab'].includes(LEVEL),
    config: ['l5', 'lab'].includes(LEVEL),
    tabs: LEVEL === 'lab'
  };

  const state = {
    rawBytes: null,
    isSample: false,
    meta: null,
    parsed: null,
    problems: [],
    seqCheck: { missing: [], duplicate: [], outOfOrder: [] },
    selectedProblemId: null,
    unifyResult: null,
    config: C.defaultConfig(),
    activeTab: 1,
    lastError: '',
    lastConfigMsg: '',
    lastConfigOk: false,
    lastDeckHtml: ''
  };

  const $ = (id) => document.getElementById(id);

  function fmtBytes(n) {
    if (!Number.isFinite(n)) return '-';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  function fmtTime(ts) {
    if (!ts) return '기록 없음';
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? String(ts) : d.toLocaleString('ko-KR');
  }

  function getSelectedSingleProblem() {
    if (!state.problems.length) return null;
    return state.problems.find((p) => p.id === state.selectedProblemId) || state.problems[0];
  }

  function getCurrentTargetProblems() {
    if (!HAS.multi) {
      const p = getSelectedSingleProblem();
      return p ? [p] : [];
    }
    return state.problems;
  }

  function getBuildResult() {
    const targets = getCurrentTargetProblems();
    const res = C.buildDeckScenes(targets, {
      contChars: HAS.multi ? state.config.contChars : 5000,
      onlyApproved: true,
      zoomAllWithFigures: false
    });
    return res;
  }

  function applyEditedText(prob, newText) {
    if (typeof C.rebuildLinesFromTemplate === 'function') {
      C.rebuildLinesFromTemplate(prob, newText);
      return;
    }
    const rawLines = String(newText == null ? '' : newText).split(/\r?\n/);
    prob.plainText = rawLines.join('\n');
    prob.lines = rawLines
      .map((ln) => ({
        parts: ln ? [{ type: 'text', text: ln }] : [],
        plain: ln
      }))
      .filter((l) => l.parts.length);
  }

  function renderFileSection() {
    const box = $('w1-file-info');
    if (!box) return;
    if (state.lastError) {
      box.innerHTML = `<div class="w1-error-box" role="alert">${esc(state.lastError)}</div>`;
      return;
    }
    if (!state.meta || !state.parsed) {
      box.innerHTML = '<p class="note">아직 불러온 파일이 없습니다.</p>';
      return;
    }
    const badge = state.isSample
      ? '<span class="chip chip-demo">예시 데이터 · 직접 쓴 문항</span>'
      : '<span class="chip chip-ok">내 파일 복사본 작업 중</span>';
    const unexCount = state.parsed.unextracted.length;
    box.innerHTML =
      `<div class="row">${badge}<span class="chip">원본 읽기 전용</span></div>` +
      `<div class="w1-file-meta">` +
      `<span>파일: ${esc(state.meta.name)}</span>` +
      `<span>크기: ${esc(fmtBytes(state.meta.size))}</span>` +
      `<span>수정시각: ${esc(fmtTime(state.meta.lastModified))}</span>` +
      `<span>SHA-256: ${esc((state.meta.sha256 || '미지원').slice(0, 16))}…</span>` +
      `</div>` +
      `<p class="note">감지 결과: 문단 ${state.parsed.paragraphs.length}개 · 문항 후보 ${state.problems.length}개 · 수식 ${state.parsed.equations.length}개 · 그림 ${state.parsed.figures.length}개 · 추출 못 한 항목 <strong>${unexCount}건</strong></p>`;

    const unexBox = $('w1-unextracted');
    if (unexBox) {
      if (!unexCount) {
        unexBox.innerHTML = '<div class="w1-ok-box">추출하지 못한 항목이 없습니다. 그래도 식·조건·그림 라벨은 원본과 직접 대조해 주세요.</div>';
      } else {
        unexBox.innerHTML =
          `<div class="w1-honest-box"><strong>추출/확인 주의 항목 (${unexCount}건)</strong> — 숨기지 않고 그대로 보여 줍니다.<ul class="w1-eq-list">` +
          state.parsed.unextracted.map((u) => `<li>[${esc(u.kind)}] ${esc(u.location)} · ${esc(u.reason)}</li>`).join('') +
          `</ul></div>`;
      }
    }
  }

  function renderUnifySection() {
    if (!HAS.unify) return;
    const bodyInput = $('w1-body-pt');
    const eqInput = $('w1-eq-pt');
    const boldInput = $('w1-eq-bold');
    if (bodyInput) bodyInput.value = String(state.config.bodyPt);
    if (eqInput) eqInput.value = String(state.config.eqPt);
    if (boldInput) boldInput.checked = Boolean(state.config.eqBold);

    const out = $('w1-unify-out');
    if (!out) return;
    if (!state.unifyResult) {
      out.innerHTML = '<p class="note">실행 버튼을 누르면 복사본 .hwpx에서만 본문 글자 크기와 수식 기준 크기를 통일하고 전후 비교표를 보여 줍니다.</p>';
      return;
    }
    const r = state.unifyResult;
    if (!r.ok) {
      out.innerHTML = `<div class="w1-error-box" role="alert">${esc(r.error)}</div>`;
      return;
    }
    const notesHtml = r.notes.length
      ? `<div class="w1-honest-box">${r.notes.map((n) => `<div>${esc(n)}</div>`).join('')}</div>`
      : '';
    const failHtml = r.failed.length
      ? `<div class="w1-error-box"><strong>바꾸지 못한 개체 (${r.failed.length}건)</strong> — 성공으로 세지 않습니다.<ul class="w1-eq-list">` +
        r.failed.map((f) => `<li>[${esc(f.kind)}] ${esc(f.id)} · ${esc(f.reason)}</li>`).join('') +
        `</ul></div>`
      : '<div class="w1-ok-box">바꾸지 못한 개체가 없습니다.</div>';

    const rows = r.diffs.slice(0, 40).map((d) =>
      `<tr><td>${esc(d.kind)}</td><td class="mono">${esc(d.id)}</td><td>${esc(d.before)}</td><td>${esc(d.after)}</td><td><span class="chip ${d.status === '변경' ? 'chip-ok' : ''}">${esc(d.status)}</span></td></tr>`
    ).join('');

    out.innerHTML =
      `<div class="stack">` +
      `<div class="row"><span class="chip chip-ok">변경 ${r.changedCount}개</span><span class="chip">유지 ${r.unchangedCount}개</span><span class="chip ${r.failed.length ? 'chip-bad' : ''}">변경 실패 ${r.failed.length}개</span></div>` +
      notesHtml +
      failHtml +
      `<div class="table-wrap"><table><thead><tr><th>종류</th><th>ID</th><th>변경 전</th><th>변경 후</th><th>상태</th></tr></thead><tbody>${rows}</tbody></table></div>` +
      `<div class="row w1-btn-row"><button type="button" class="btn btn-primary" id="w1-dl-hwpx">수정 복사본 .hwpx 정보/내려받기</button></div>` +
      `<p class="note">원본 파일 해시는 그대로 유지됩니다. 수정본 SHA-256: <span class="mono">${esc((r.modifiedSha256 || '').slice(0, 16))}…</span></p>` +
      `</div>`;

    const dlBtn = $('w1-dl-hwpx');
    if (dlBtn) {
      dlBtn.addEventListener('click', () => {
        try {
          const blob = new Blob([r.modifiedBytes], { type: 'application/hwp+zip' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = (state.meta ? state.meta.name.replace(/\.hwpx$/i, '') : 'lesson') + '_unified_copy.hwpx';
          document.body.append(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 15000);
          Lab.toast('수정된 복사본 .hwpx 내려받기를 시도했습니다.');
        } catch (_) {
          Lab.toast('이 화면에서는 .hwpx 직접 내려받기가 막혀 있을 수 있습니다. 로컬 변환기를 이용해 주세요.');
        }
      });
    }
  }

  function renderProblemsSection() {
    const seqBox = $('w1-seq-check');
    if (seqBox && HAS.multi) {
      const s = state.seqCheck;
      const issues = [];
      if (s.missing.length) issues.push(`빠진 번호: ${s.missing.join(', ')}번`);
      if (s.duplicate.length) issues.push(`겹친 번호: ${s.duplicate.join(', ')}번`);
      if (s.outOfOrder.length) issues.push(`순서 뒤바뀜: ${s.outOfOrder.map((o) => `${o.prev}→${o.current}`).join(', ')}`);
      seqBox.innerHTML = issues.length
        ? `<div class="w1-honest-box"><strong>번호 순서 점검 경고</strong> · ${esc(issues.join(' / '))}</div>`
        : '<div class="w1-ok-box">번호 순서 이상 없음(빠진·겹친·거꾸로 된 번호 없음).</div>';
    }

    const contInput = $('w1-cont-chars');
    if (contInput && HAS.multi) contInput.value = String(state.config.contChars);

    const listEl = $('w1-prob-list');
    if (!listEl) return;
    if (!state.problems.length) {
      listEl.innerHTML = '<p class="note">감지된 문항 후보가 없습니다.</p>';
      return;
    }

    if (!HAS.multi) {
      // 개초보/초보: 한 문제만 선택
      const sel = getSelectedSingleProblem();
      const selOptions = state.problems.map((p) =>
        `<option value="${esc(p.id)}"${sel && sel.id === p.id ? ' selected' : ''}>원문항 ${esc(p.sourceNo)}번 · ${esc(p.topic)} (${esc(p.marker)})</option>`
      ).join('');
      const eqRows = sel.equations.length
        ? `<ul class="w1-eq-list">${sel.equations.map((eq) =>
          `<li><span class="mono">${esc(eq.script)}</span>${eq.locked ? ' <span class="chip chip-bad">잠금</span>' : ''}${eq.warnings.length ? ` <span class="chip chip-warn">${esc(eq.warnings.join(', '))}</span>` : ''}</li>`
        ).join('')}</ul>`
        : '<p class="note">감지된 수식이 없습니다.</p>';
      const figNote = sel.figures.length
        ? `<p class="note">포함 그림 ${sel.figures.length}개 (${esc(sel.figures.map((f) => f.label).join(', '))})</p>`
        : '';

      listEl.innerHTML =
        `<div class="stack">` +
        `<label class="field" for="w1-single-select">수업 화면으로 만들 한 문제 선택<select id="w1-single-select">${selOptions}</select></label>` +
        `<article class="w1-cand-card ${sel.approved ? 'approved' : ''}">` +
        `<div class="w1-cand-head"><strong>원문항 ${esc(sel.sourceNo)}번</strong><span class="chip">${esc(sel.topic)}</span><span class="chip chip-demo">후보</span></div>` +
        `<label class="field" for="w1-single-text">추출된 글({{EQ1}} 등 수식 자리표시는 유지하면 수식 렌더링이 보존됩니다)<textarea id="w1-single-text" class="w1-textarea-sm">${esc(sel.editTemplate || sel.plainText)}</textarea></label>` +
        `<div><strong>추출 수식 목록 (${sel.equations.length}개)</strong>${eqRows}</div>` +
        figNote +
        `<label class="w1-check-label"><input type="checkbox" id="w1-single-approve"${sel.approved ? ' checked' : ''}> 원본의 식·조건·기호·첨자와 대조했고, 이 문항을 수업 화면으로 만들겠습니다.</label>` +
        `</article></div>`;

      $('w1-single-select').addEventListener('change', (e) => {
        state.selectedProblemId = e.target.value;
        renderAll();
      });
      $('w1-single-text').addEventListener('input', (e) => {
        applyEditedText(sel, e.target.value);
        renderOutputSection();
      });
      $('w1-single-approve').addEventListener('change', (e) => {
        sel.approved = e.target.checked;
        renderAll();
      });
      return;
    }

    // 중수/고수/초고수/통합판: 다문항 후보 카드
    listEl.innerHTML = state.problems.map((p) => {
      const eqBadge = `<span class="chip">수식 ${p.equations.length}</span>`;
      const figBadge = p.figures.length ? `<span class="chip chip-demo">그림 ${p.figures.length}</span>` : '';
      const solBadge = (p.solutionLines && p.solutionLines.length) ? '<span class="chip chip-ok">정답·해설 연결됨</span>' : '';
      const unexBadge = p.unextracted.length ? `<span class="chip chip-warn">주의 ${p.unextracted.length}</span>` : '';
      const lockedCnt = p.equations.filter((eq) => eq.locked).length;
      const lockBadge = lockedCnt ? `<span class="chip chip-bad">잠금 수식 ${lockedCnt}</span>` : '';
      const statusBadge = p.approved ? '<span class="chip chip-ok">승인됨</span>' : '<span class="chip">제외(미확인)</span>';
      const eqList = p.equations.length
        ? `<details><summary>수식 스크립트 보기 (${p.equations.length}개)</summary><ul class="w1-eq-list">${p.equations.map((eq) => `<li class="mono">${esc(eq.script)}${eq.locked ? ' [잠금]' : ''}</li>`).join('')}</ul></details>`
        : '';
      return (
        `<article class="w1-cand-card ${p.approved ? 'approved' : ''}" data-prob-id="${esc(p.id)}">` +
        `<div class="w1-cand-head"><strong>원문항 ${esc(p.sourceNo)}번</strong><span class="chip">${esc(p.marker)}</span><span class="chip">${esc(p.topic)}</span>${eqBadge}${figBadge}${solBadge}${lockBadge}${unexBadge}${statusBadge}</div>` +
        `<label class="field" for="w1-txt-${esc(p.id)}">문항 본문({{EQ1}}·{{BOX1}} 토큰 유지 시 수식·상자 보존)<textarea id="w1-txt-${esc(p.id)}" class="w1-textarea-sm" data-prob-edit="${esc(p.id)}">${esc(p.editTemplate || p.plainText)}</textarea></label>` +
        eqList +
        `<div class="row"><label class="w1-check-label"><input type="checkbox" data-prob-approve="${esc(p.id)}"${p.approved ? ' checked' : ''}> 확인 완료(출력 포함)</label></div>` +
        `</article>`
      );
    }).join('');

    listEl.querySelectorAll('[data-prob-edit]').forEach((el) => {
      el.addEventListener('input', (e) => {
        const p = state.problems.find((x) => x.id === e.target.dataset.probEdit);
        if (p) { applyEditedText(p, e.target.value); renderOutputSection(); }
      });
    });
    listEl.querySelectorAll('[data-prob-approve]').forEach((el) => {
      el.addEventListener('change', (e) => {
        const p = state.problems.find((x) => x.id === e.target.dataset.probApprove);
        if (p) { p.approved = e.target.checked; renderAll(); }
      });
    });
  }

  function renderFiguresSection() {
    if (!HAS.figures) return;
    const minMmInput = $('w1-fig-min-mm');
    if (minMmInput) minMmInput.value = String(state.config.figureMinMm);

    const container = $('w1-fig-list');
    if (!container) return;
    const figs = C.analyzeFigures(state.problems, state.config.figureMinMm);
    if (!figs.length) {
      container.innerHTML = '<div class="w1-ok-box">그림이 포함된 문항이 없습니다. 빈 확대 화면은 만들지 않습니다.</div>';
      return;
    }

    container.innerHTML = `<div class="w1-fig-grid">` + figs.map((item) => {
      const p = state.problems.find((x) => x.id === item.problemId);
      const fig = p && p.figures.find((f) => f.id === item.figureId);
      const sizeText = `${item.widthMm || '?'}×${item.heightMm || '?'} mm`;
      const pxText = item.pxWidth ? `${item.pxWidth}×${item.pxHeight} px` : '픽셀 미확인';
      const blurBadge = item.blurry
        ? '<span class="chip chip-bad">확대 시 흐림 주의</span>'
        : '<span class="chip chip-ok">해상도 양호</span>';
      const candBadge = item.isLargeCandidate
        ? '<span class="chip chip-demo">큰 그림 후보</span>'
        : '<span class="chip">일반 크기</span>';
      return (
        `<article class="w1-fig-card">` +
        `<div class="w1-cand-head"><strong>원문항 ${esc(item.sourceNo)}번</strong>${candBadge}${blurBadge}</div>` +
        `<div class="w1-fig-thumb">${fig ? `<img src="${esc(fig.dataUri)}" alt="${esc(fig.label)}">` : ''}</div>` +
        `<div class="note">${esc(sizeText)} · ${esc(pxText)}</div>` +
        `<label class="w1-check-label"><input type="checkbox" data-fig-label="${esc(item.problemId)}::${esc(item.figureId)}"${item.labelsChecked ? ' checked' : ''}> 점 이름·축·눈금 숫자 보존 확인</label>` +
        `<label class="w1-check-label"><input type="checkbox" data-fig-zoom="${esc(item.problemId)}::${esc(item.figureId)}"${item.approvedZoom ? ' checked' : ''}> 문제 바로 다음에 확대 화면 추가</label>` +
        `</article>`
      );
    }).join('') + `</div>`;

    container.querySelectorAll('[data-fig-label]').forEach((el) => {
      el.addEventListener('change', (e) => {
        const [pid, fid] = e.target.dataset.figLabel.split('::');
        const p = state.problems.find((x) => x.id === pid);
        const f = p && p.figures.find((x) => x.id === fid);
        if (f) f.labelsChecked = e.target.checked;
      });
    });
    container.querySelectorAll('[data-fig-zoom]').forEach((el) => {
      el.addEventListener('change', (e) => {
        const [pid, fid] = e.target.dataset.figZoom.split('::');
        const p = state.problems.find((x) => x.id === pid);
        const f = p && p.figures.find((x) => x.id === fid);
        if (f) { f.approvedZoom = e.target.checked; renderOutputSection(); }
      });
    });
  }

  function renderConfigSection() {
    if (!HAS.config) return;
    const sigEl = $('w1-cfg-sig');
    if (sigEl && document.activeElement !== sigEl) sigEl.value = state.config.signature;
    const scaleEl = $('w1-cfg-scale');
    if (scaleEl) scaleEl.value = String(state.config.defaultScale);
    const marginEl = $('w1-cfg-margin');
    if (marginEl) marginEl.checked = Boolean(state.config.showMargin);
    const condEl = $('w1-cfg-cond');
    if (condEl) condEl.checked = Boolean(state.config.showCond);

    const status = $('w1-cfg-status');
    if (status) {
      if (!state.lastConfigMsg) status.innerHTML = '';
      else status.innerHTML = `<div class="${state.lastConfigOk ? 'w1-ok-box' : 'w1-error-box'}" role="status">${esc(state.lastConfigMsg)}</div>`;
    }
  }

  function renderOutputSection() {
    const { scenes, excluded } = getBuildResult();
    const seqOut = $('w1-scene-seq');
    const excludedOut = $('w1-excluded-out');
    const saveBtn = $('w1-save-html');
    const gateNote = $('w1-gate-note');
    const previewFrame = $('w1-preview-frame');

    if (seqOut) {
      if (!scenes.length) {
        seqOut.innerHTML = '<p class="note">아직 승인된 문항이 없어 생성할 화면이 없습니다.</p>';
      } else {
        seqOut.innerHTML = `<ol class="w1-seq-list">` + scenes.map((s) =>
          `<li class="w1-seq-item ${s.kind === 'figure' ? 'figure' : ''}">화면 ${s.screenNo} · 원문항 ${esc(s.sourceNo)}번 · ${esc(s.label)}</li>`
        ).join('') + `</ol>`;
      }
    }

    if (excludedOut) {
      if (!excluded.length) {
        excludedOut.innerHTML = '';
      } else {
        excludedOut.innerHTML =
          `<div class="w1-honest-box"><strong>제외된 문항 (${excluded.length}개)</strong> — 확인하지 않아 출력물에 포함되지 않습니다: ` +
          esc(excluded.map((e) => `원문항 ${e.sourceNo}번(${e.topic})`).join(', ')) +
          `</div>`;
      }
    }

    const canExport = scenes.length > 0;
    if (saveBtn) saveBtn.disabled = !canExport;
    if (gateNote) {
      gateNote.textContent = canExport
        ? `승인된 화면 ${scenes.length}장을 독립 오프라인 HTML로 저장할 수 있습니다.`
        : '선생님이 최소 1문항을 확인(승인)해야 수업 화면 HTML이 생성됩니다.';
    }

    if (previewFrame) {
      if (!canExport) {
        state.lastDeckHtml = '';
        previewFrame.srcdoc =
          '<!doctype html><html lang="ko"><meta charset="utf-8"><body style="font-family:sans-serif;padding:24px;color:#26365a;line-height:1.6">' +
          '<strong>미리보기 대기 중</strong><br>문항 후보에서 내용을 대조하고 승인 체크를 하면 16:9 수업 화면 미리보기가 열립니다.</body></html>';
      } else {
        const html = D.buildStandaloneDeckHtml(scenes, {
          title: state.isSample ? '수업 화면 예시 · 2027 윈터 1회차' : '차이수학 수업 화면',
          signature: state.config.signature || '차이수학 원표쌤',
          isSample: state.isSample,
          eqBold: state.config.eqBold,
          defaultScale: state.config.defaultScale,
          showMargin: state.config.showMargin,
          showCond: state.config.showCond
        });
        state.lastDeckHtml = html;
        previewFrame.srcdoc = html;
      }
    }
  }

  function renderTabs() {
    if (!HAS.tabs) return;
    document.querySelectorAll('[data-tab-btn]').forEach((btn) => {
      const n = Number(btn.dataset.tabBtn);
      btn.setAttribute('aria-selected', n === state.activeTab ? 'true' : 'false');
    });
    document.querySelectorAll('[data-tab-panel]').forEach((panel) => {
      const n = Number(panel.dataset.tabPanel);
      panel.classList.toggle('w1-hidden', n !== state.activeTab);
    });
  }

  function renderAll() {
    renderFileSection();
    renderUnifySection();
    renderProblemsSection();
    renderFiguresSection();
    renderConfigSection();
    renderOutputSection();
    renderTabs();
  }

  async function loadBytes(bytes, meta, isSample) {
    state.lastError = '';
    state.unifyResult = null;
    try {
      const parsed = await C.parseHwpxBytes(bytes, meta);
      if (!parsed.ok) {
        state.rawBytes = null;
        state.parsed = null;
        state.problems = [];
        state.meta = parsed.meta || meta;
        state.isSample = false;
        state.lastError = parsed.error;
        renderAll();
        return;
      }
      const detected = C.detectProblems(parsed, { figureMinMm: state.config.figureMinMm });
      state.rawBytes = parsed._bytes;
      state.isSample = !!isSample;
      state.meta = parsed.meta;
      state.parsed = parsed;
      state.problems = detected.problems;
      state.seqCheck = detected.seqCheck;
      state.selectedProblemId = detected.problems[0] ? detected.problems[0].id : null;
      renderAll();
    } catch (err) {
      state.lastError = `파일을 읽는 중 오류가 발생했습니다: ${err && err.message ? err.message : String(err)}`;
      renderAll();
    }
  }

  function bindEvents() {
    const fileInput = $('w1-file-input');
    if (fileInput) {
      fileInput.addEventListener('change', async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const buf = await f.arrayBuffer();
        await loadBytes(new Uint8Array(buf), { name: f.name, size: f.size, lastModified: f.lastModified }, false);
        fileInput.value = '';
      });
    }

    const drop = $('w1-drop');
    if (drop) {
      drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('dragover'); });
      drop.addEventListener('dragleave', () => drop.classList.remove('dragover'));
      drop.addEventListener('drop', async (e) => {
        e.preventDefault();
        drop.classList.remove('dragover');
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (!f) return;
        const buf = await f.arrayBuffer();
        await loadBytes(new Uint8Array(buf), { name: f.name, size: f.size, lastModified: f.lastModified }, false);
      });
    }

    const sampleBtn = $('w1-load-sample');
    if (sampleBtn) {
      sampleBtn.addEventListener('click', () => {
        const sampleBytes = C.createSampleHwpxBytes();
        loadBytes(sampleBytes, { name: '예시_수학4문항.hwpx', size: sampleBytes.length, lastModified: Date.now() }, true);
        Lab.toast('예시 HWPX(직접 쓴 수학 4문항)를 불러왔습니다.');
      });
    }

    const unifyBtn = $('w1-run-unify');
    if (unifyBtn) {
      unifyBtn.addEventListener('click', async () => {
        if (!state.rawBytes) { Lab.toast('먼저 .hwpx 파일을 불러오세요.'); return; }
        state.config.bodyPt = Number($('w1-body-pt').value) || 12;
        state.config.eqPt = Number($('w1-eq-pt').value) || 13;
        state.config.eqBold = Boolean($('w1-eq-bold').checked);
        state.unifyResult = await C.unifyHwpxStyles(state.rawBytes, {
          bodyPt: state.config.bodyPt,
          eqPt: state.config.eqPt,
          eqBold: state.config.eqBold
        });
        renderUnifySection();
        renderOutputSection();
      });
    }

    const contInput = $('w1-cont-chars');
    if (contInput) {
      contInput.addEventListener('change', (e) => {
        state.config.contChars = Math.min(500, Math.max(80, Number(e.target.value) || 180));
        renderOutputSection();
      });
    }

    const approveAllBtn = $('w1-approve-all');
    if (approveAllBtn) {
      approveAllBtn.addEventListener('click', () => {
        Lab.confirm('모든 문항 후보의 식·조건·기호를 직접 대조했나요? 확인을 누르면 전부 승인 상태로 표시합니다.', () => {
          state.problems.forEach((p) => { p.approved = true; });
          renderAll();
        });
      });
    }

    const clearAllBtn = $('w1-clear-all');
    if (clearAllBtn) {
      clearAllBtn.addEventListener('click', () => {
        state.problems.forEach((p) => { p.approved = false; });
        renderAll();
      });
    }

    const minMmInput = $('w1-fig-min-mm');
    if (minMmInput) {
      minMmInput.addEventListener('change', (e) => {
        state.config.figureMinMm = Math.min(150, Math.max(15, Number(e.target.value) || 35));
        renderFiguresSection();
      });
    }

    const cfgSig = $('w1-cfg-sig');
    if (cfgSig) cfgSig.addEventListener('input', (e) => { state.config.signature = e.target.value.slice(0, 40); renderOutputSection(); });
    const cfgScale = $('w1-cfg-scale');
    if (cfgScale) cfgScale.addEventListener('change', (e) => { state.config.defaultScale = Number(e.target.value) || 1; renderOutputSection(); });
    const cfgMargin = $('w1-cfg-margin');
    if (cfgMargin) cfgMargin.addEventListener('change', (e) => { state.config.showMargin = e.target.checked; renderOutputSection(); });
    const cfgCond = $('w1-cfg-cond');
    if (cfgCond) cfgCond.addEventListener('change', (e) => { state.config.showCond = e.target.checked; renderOutputSection(); });

    const cfgExportBtn = $('w1-cfg-export');
    if (cfgExportBtn) {
      cfgExportBtn.addEventListener('click', () => {
        const json = C.exportConfig(state.config);
        Lab.save('chaimath-lesson-config-v1.json', json, 'application/json;charset=utf-8');
      });
    }

    const cfgImportBtn = $('w1-cfg-import');
    const cfgImportText = $('w1-cfg-import-text');
    if (cfgImportBtn && cfgImportText) {
      cfgImportBtn.addEventListener('click', () => {
        const res = C.validateAndImportConfig(cfgImportText.value);
        if (!res.ok) {
          state.lastConfigOk = false;
          state.lastConfigMsg = `설정 거절: ${res.error}`;
          renderConfigSection();
          return;
        }
        state.config = res.config;
        // 불러오기 성공 시 이전 작업의 승인 상태는 모두 초기화!
        state.problems.forEach((p) => {
          p.approved = false;
          p.figures.forEach((f) => { f.approvedZoom = false; f.labelsChecked = false; });
        });
        state.lastConfigOk = true;
        state.lastConfigMsg = '설정을 불러왔습니다. 보안을 위해 이전 문항 승인 상태는 모두 초기화했습니다.';
        renderAll();
      });
    }

    const cfgFile = $('w1-cfg-file');
    if (cfgFile) {
      cfgFile.addEventListener('change', async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const txt = await f.text();
        if (cfgImportText) cfgImportText.value = txt;
        const res = C.validateAndImportConfig(txt);
        if (!res.ok) {
          state.lastConfigOk = false;
          state.lastConfigMsg = `설정 거절: ${res.error}`;
          renderConfigSection();
        } else {
          state.config = res.config;
          state.problems.forEach((p) => {
            p.approved = false;
            p.figures.forEach((fig) => { fig.approvedZoom = false; fig.labelsChecked = false; });
          });
          state.lastConfigOk = true;
          state.lastConfigMsg = '설정 파일을 불러왔습니다. 이전 문항 승인 상태는 모두 초기화했습니다.';
          renderAll();
        }
        cfgFile.value = '';
      });
    }

    const saveBtn = $('w1-save-html');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const { scenes } = getBuildResult();
        if (!scenes.length) {
          Lab.toast('선생님 승인 문항이 0개입니다. 먼저 승인 체크를 해 주세요.');
          return;
        }
        const html = state.lastDeckHtml || D.buildStandaloneDeckHtml(scenes, {
          title: state.isSample ? '수업 화면 예시 · 2027 윈터 1회차' : '차이수학 수업 화면',
          signature: state.config.signature || '차이수학 원표쌤',
          isSample: state.isSample,
          eqBold: state.config.eqBold,
          defaultScale: state.config.defaultScale,
          showMargin: state.config.showMargin,
          showCond: state.config.showCond
        });
        Lab.save(`chaimath-lesson-${LEVEL}.html`, html, 'text/html;charset=utf-8');
      });
    }

    document.querySelectorAll('[data-tab-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeTab = Number(btn.dataset.tabBtn);
        renderTabs();
      });
    });
  }

  function init() {
    Lab.fillHead();
    bindEvents();
    const sampleBytes = C.createSampleHwpxBytes();
    loadBytes(sampleBytes, { name: '예시_수학4문항.hwpx', size: sampleBytes.length, lastModified: Date.now() }, true);
  }

  init();
})();
