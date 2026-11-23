(function () {
  'use strict';
  const Area = window.Area;
  const files = window.AreaFiles;
  const level = Number(document.body.dataset.level);
  const integrated = document.body.hasAttribute('data-lab');
  const get = id => document.getElementById(id);
  const defaultAuthor = '차이수학 원표쌤';
  const defaultTitle = document.body.dataset.lesson;
  const initialFraction = 0.25;
  const inputTitle = get('lesson-title');
  const inputAuthor = get('nickname');
  const stageRoot = get('stage');
  const higher = get('level-controls');
  const work = get('level-work');
  const observations = [];
  let scenes = [];
  let selected = -1;
  let state;
  let answerVisible = false;
  let explanationKey = '';
  let challengeKey = '';
  let importRequest = 0;

  inputAuthor.value = defaultAuthor;
  inputTitle.value = defaultTitle;
  stageRoot.innerHTML = window.AreaStage.markup();

  if (level >= 3) {
    const dimensionOptions = Array.from({ length: 11 }, (_, i) => `<option>${i + 2}</option>`).join('');
    higher.innerHTML = `<label for="width">삼각형 밑변 <b>W</b><select id="width">${dimensionOptions}</select></label>
      <label for="height">삼각형 높이 <b>H</b><select id="height">${dimensionOptions}</select></label>`;
  }
  if (level >= 4) {
    higher.insertAdjacentHTML('beforeend', `<label for="target-ratio">목표 넓이<select id="target-ratio">${Area.ratios.map(r => `<option value="${r}">최대 넓이의 ${r * 100}%</option>`).join('')}</select></label>`);
  }
  if (level >= 2) {
    work.insertAdjacentHTML('beforeend', `<section class="work-section observation" aria-labelledby="observe-heading">
      <h2 id="observe-heading">두 직사각형 비교</h2>
      <div class="comparison"><p class="primary-reading" id="reading-one"></p><p class="secondary-reading" id="reading-two"></p></div>
      <p class="equivalence" id="equivalence"></p><p id="compare-question"></p>
      <div class="note-row no-print"><label for="memo">관찰 메모 <span class="muted">선택</span><input id="memo" maxlength="80" placeholder="모양이 어떻게 달라졌나요?"></label><button id="record" type="button">현재 관찰 기록</button></div>
      <p class="status" id="log-status" role="status"></p><ol id="observations" aria-label="관찰 기록"></ol>
    </section>`);
  }
  if (level >= 3) {
    work.insertAdjacentHTML('beforeend', `<p class="scale-note">† 조건에 따라 축의 눈금과 축척이 달라집니다. 그래프의 화면 높이 대신 최댓값의 수를 비교하세요.</p>
      <section class="work-section explanation" id="explanation" aria-labelledby="explanation-heading" hidden>
      <h2 id="explanation-heading">식으로 설명하기</h2><div id="explanation-body"></div></section>`);
  }
  if (level >= 4) {
    work.insertAdjacentHTML('beforeend', `<section class="work-section challenge" id="challenge" aria-labelledby="challenge-heading" hidden>
      <h2 id="challenge-heading">관람자 참여 · 목표 넓이</h2><p id="target-prompt"></p>
      <div class="target-row no-print"><label for="target-attempt">내가 구한 모든 x<input id="target-attempt" maxlength="120" placeholder="가로 길이를 적어 보세요."></label>
      <button id="answer" type="button" aria-expanded="false" aria-controls="answer-notes">정답 확인</button></div>
      <div id="answer-notes" hidden><h3>학예사 노트</h3><p id="answer-count"></p><ul id="answer-list"></ul>
      <p>완전제곱식에서 (x−W/2)² = (W²/4)(1−r)입니다. r은 최댓값에 대한 목표 넓이의 비율입니다.</p></div>
      </section>`);
  }
  if (level >= 3) {
    work.insertAdjacentHTML('beforeend', `<section class="work-section teacher no-print" aria-labelledby="review-heading"><h2 id="review-heading">원표쌤 수업 검토</h2>
      <label class="check-row" for="review"><input id="review" type="checkbox">이 수업의 조건과 설명을 확인했어요.</label>
      ${level >= 4 ? '<div class="actions"><button id="save-student" type="button" disabled>학생용 탐구지 저장</button><button id="save-teacher" type="button" disabled>교사용 해설 저장</button></div>' : ''}
    </section>`);
  }
  if (level === 5) {
    work.insertAdjacentHTML('beforeend', `<section class="work-section notebook no-print" aria-labelledby="scene-heading">
      <h2 id="scene-heading">수업 장면</h2><p>조건이나 점 위치, 목표 넓이가 다른 장면을 최대 4개 담을 수 있어요.</p>
      <ol id="scene-slots" aria-label="저장 장면 네 자리"></ol>
      <div class="actions"><button id="add-scene" type="button">현재 장면 담기</button><button id="remove-scene" type="button" disabled>선택 장면 빼기</button></div>
      <div class="scene-io"><div class="actions"><button id="save-json" type="button" disabled>장면 JSON 저장</button><button id="save-offline" type="button" disabled>오프라인 HTML 저장</button></div>
      <div class="import-row"><label for="import-file">장면 JSON 파일 불러오기</label><input id="import-file" type="file" accept=".json,application/json"></div>
      <details><summary>JSON 붙여넣기</summary><label class="visually-hidden" for="import-text">장면 JSON 내용</label><textarea id="import-text" rows="4" spellcheck="false"></textarea>
      <button id="import-button" type="button">붙여넣은 장면 불러오기</button></details></div>
      <p id="scene-status" class="status" role="status"></p></section>
      <dialog id="file-dialog" class="dialog" aria-labelledby="file-heading"><h2 id="file-heading"></h2><p id="copy-status" role="status"></p>
        <textarea id="file-text" readonly aria-label="저장할 파일 내용"></textarea><form method="dialog" class="actions">
        <button id="copy-file" type="button">복사</button><button type="submit">닫기</button></form></dialog>`);
  }

  function reading(value) {
    const number = Area.measurement(value);
    return (number.approximate ? '≈ ' : '') + number.text;
  }

  function updateComparison() {
    const { math, x, y, area } = state;
    const other = math.W - x;
    get('reading-one').textContent = `가로 x ${reading(x)} · 세로 ${reading(y)} · 넓이 ${reading(area)}`;
    get('reading-two').textContent = `가로 W−x ${reading(other)} · 세로 ${reading(math.y(other))} · 넓이 ${reading(math.S(other))}`;
    get('equivalence').textContent = '넓이는 같다';
    get('compare-question').textContent = Math.abs(x - other) < 1e-10
      ? '지금 두 직사각형이 겹쳤어요. 가로가 W/2일 때 왜 두 도형이 같을까요?'
      : '두 도형의 넓이를 비교해 보세요. 어떤 가로에서 두 도형이 정확히 겹칠까요?';
  }

  function renderObservations() {
    get('observations').replaceChildren(...observations.map(entry => {
      const item = document.createElement('li');
      const values = document.createElement('span');
      const memo = document.createElement('span');
      values.textContent = `x ${reading(entry.x)} / W−x ${reading(entry.other)} · 넓이 ${reading(entry.a)} / ${reading(entry.b)}`;
      memo.textContent = entry.memo;
      item.append(values, memo);
      return item;
    }));
  }

  function explain() {
    const { math } = state;
    const { W, H } = math;
    get('explanation-body').innerHTML = `<div><h3>관찰한 결과</h3><p>점 P는 직선 위를 움직이고 넓이 그래프는 포물선이 됩니다. 가로가 x와 W−x인 두 직사각형의 넓이는 같아요.</p></div>
      <div><h3>식으로 설명한 결과</h3><p>빗변 위의 P에서 왼쪽 변에 내린 수평선으로 생기는 위쪽 직각삼각형은 OAB와 닮아요. 대응하는 변을 비교하면 x/${W} = (${H}−y)/${H}이므로 y = ${H}(1−x/${W})입니다.</p>
      <p>넓이는 가로와 세로의 곱입니다.</p><p class="formula">${math.general}<br>${math.completed}</p>
      <p>제곱항이 0인 x = ${math.middle}에서 넓이가 가장 큽니다. 최댓값은 ${math.maximum}입니다.</p>
      <p>x와 W−x는 대칭축 x = ${math.middle}에서 같은 거리만큼 떨어져 있으므로 넓이가 같습니다. 가운데에서는 가로가 같아 두 직사각형이 겹칩니다.</p></div>`;
  }

  function updateChallenge() {
    const { math, targetRatio, revealed } = state;
    get('challenge').hidden = !revealed;
    get('answer-notes').hidden = !answerVisible;
    get('answer').setAttribute('aria-expanded', String(answerVisible));
    get('answer').textContent = integrated
      ? (answerVisible ? '학예사 노트 닫기' : '학예사 노트 · 정답 확인')
      : (answerVisible ? '정답 가리기' : '정답 확인');
    const target = math.target(targetRatio);
    get('target-prompt').textContent = `목표 넓이는 최대 넓이의 ${targetRatio * 100}%, 즉 ${target.exactArea}입니다. 수평선과 넓이 그래프가 만나는 곳을 찾아 이 넓이를 만드는 가로 x를 모두 구해 보세요.`;
    get('answer-count').textContent = answerVisible ? (target.solutions.length === 1
      ? '수평선이 꼭짓점에서 만나므로 해가 1개입니다.'
      : '수평선이 대칭축의 양쪽에서 만나므로 해가 2개입니다.') : '';
    if (!answerVisible) { get('answer-list').replaceChildren(); return; }
    get('answer-list').replaceChildren(...target.solutions.map(solution => {
      const item = document.createElement('li');
      item.textContent = Area.solutionText(solution);
      return item;
    }));
  }

  function currentScene() {
    return {
      title: inputTitle.value.trim() || defaultTitle,
      width: state.math.W, height: state.math.H,
      fraction: state.fraction, targetRatio: state.targetRatio
    };
  }

  function defaultScene() {
    return { title: defaultTitle, width: 8, height: 6, fraction: initialFraction, targetRatio: 0.5 };
  }

  const stage = window.AreaStage.mount(stageRoot, Area, {
    light: integrated || level === 1,
    manualMotion: integrated,
    compare: !integrated && level >= 2,
    target: !integrated && level >= 4,
    onDraw(next) {
      state = next;
      if (level >= 2) updateComparison();
      if (level >= 3) {
        get('explanation').hidden = !state.revealed;
        const key = state.revealed ? `${state.math.W}/${state.math.H}` : '';
        if (key !== explanationKey) {
          explanationKey = key;
          if (key) explain();
          else get('explanation-body').replaceChildren();
        }
      }
      if (level >= 4) {
        const key = `${state.math.W}/${state.math.H}/${state.targetRatio}/${state.revealed}/${answerVisible}`;
        if (key !== challengeKey) {
          challengeKey = key;
          updateChallenge();
        }
      }
    }
  });

  if (integrated) {
    document.addEventListener('area-room', ({ detail: room }) => stage.setView({ compare: room >= 2, target: room >= 4 }));
    document.addEventListener('area-project', stage.stop);
  }

  function syncSave() {
    const reviewed = get('review').checked;
    if (level >= 4) {
      get('save-student').disabled = !reviewed;
      get('save-teacher').disabled = !reviewed;
    }
    if (level === 5) {
      get('save-json').disabled = !reviewed || !scenes.length;
      get('save-offline').disabled = !reviewed || !scenes.length;
    }
  }

  function clearReview() {
    get('review').checked = false;
    syncSave();
  }

  function reset(scene) {
    if (level >= 2) {
      observations.length = 0;
      renderObservations();
      get('memo').value = '';
      get('log-status').textContent = '';
    }
    if (level >= 3) {
      get('width').value = scene.width;
      get('height').value = scene.height;
      clearReview();
    }
    if (level >= 4) {
      answerVisible = false;
      get('target-attempt').value = '';
      get('target-ratio').value = scene.targetRatio;
    }
    stage.reset(scene);
  }

  function saveLocal(filename, content, mime) {
    // The same content stays available when an embedded browser blocks downloads or clipboard access.
    try {
      const url = URL.createObjectURL(new Blob([content], { type: mime }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch { /* The file text is available in the dialog below. */ }
    get('file-heading').textContent = filename;
    const field = get('file-text');
    field.value = content;
    get('copy-status').textContent = '다운로드가 막혀 있으면 아래 내용을 복사해 파일로 저장하세요.';
    get('file-dialog').showModal();
    field.focus();
    field.select();
  }

  const Lab = window.Lab || { save: saveLocal };
  const save = (filename, content, type = 'text/html') => Lab.save(filename, content, type + ';charset=utf-8');

  if (level >= 2) {
    get('record').addEventListener('click', () => {
      if (observations.length === 6) {
        get('log-status').textContent = '관찰 기록은 6개까지 남길 수 있어요. 여섯 기록을 비교해 보세요.';
        return;
      }
      const { math, x, area } = state;
      observations.push({ x, other: math.W - x, a: area, b: math.S(math.W - x), memo: get('memo').value.trim() });
      get('memo').value = '';
      renderObservations();
      get('log-status').textContent = `관찰 ${observations.length}/6 기록했어요.`;
    });
  }
  if (level >= 3) {
    for (const id of ['width', 'height']) {
      get(id).addEventListener('change', () => {
        const scene = currentScene();
        reset({ ...scene, width: +get('width').value, height: +get('height').value, fraction: initialFraction });
        if (level === 5) { selected = -1; renderSlots(); }
      });
    }
    get('review').addEventListener('change', syncSave);
    inputAuthor.addEventListener('input', clearReview);
    inputTitle.addEventListener('input', clearReview);
  }
  if (level >= 4) {
    get('target-ratio').addEventListener('change', () => {
      answerVisible = false;
      get('target-attempt').value = '';
      clearReview();
      stage.setTarget(+get('target-ratio').value);
    });
    get('answer').addEventListener('click', () => {
      answerVisible = !answerVisible;
      stage.setTarget(state.targetRatio, answerVisible);
    });
    for (const [id, filename, teacher] of [['save-student', '학생용-탐구지.html', false], ['save-teacher', '교사용-해설.html', true]]) {
      get(id).addEventListener('click', () => save(`9주차-${filename}`, files.worksheet(inputAuthor.value.trim() || defaultAuthor, currentScene(), teacher)));
    }
  }

  function renderSlots() {
    get('scene-slots').replaceChildren(...Array.from({ length: 4 }, (_, index) => {
      const scene = scenes[index];
      const item = document.createElement('li');
      const plate = document.createElement(scene ? 'button' : 'span');
      const number = document.createElement('b');
      const title = document.createElement('span');
      number.textContent = String(index + 1).padStart(2, '0');
      title.textContent = scene ? scene.title || '제목 없는 장면' : '비어 있음';
      plate.append(number, title);
      if (scene) {
        const summary = document.createElement('small');
        summary.textContent = `${scene.width} × ${scene.height} · x ${reading(scene.width * scene.fraction)} · ${scene.targetRatio * 100}%`;
        plate.append(summary);
        plate.type = 'button';
        plate.setAttribute('aria-pressed', String(index === selected));
        plate.addEventListener('click', () => activate(index, true));
      }
      item.append(plate);
      return item;
    }));
    get('remove-scene').disabled = selected < 0;
    syncSave();
  }

  function activate(index, focus = false) {
    selected = index;
    const scene = scenes[index];
    inputTitle.value = scene.title;
    reset(scene);
    renderSlots();
    if (focus) get('scene-slots').children[index].querySelector('button').focus();
  }

  function sameExperiment(a, b) {
    return a.width === b.width && a.height === b.height && Math.abs(a.fraction - b.fraction) < 1e-12 && a.targetRatio === b.targetRatio;
  }

  function loadScenes(text) {
    const data = files.importScenes(text);
    scenes = data.scenes;
    inputAuthor.value = data.author;
    activate(0);
    get('import-text').value = '';
    get('scene-status').textContent = `${scenes.length}개 장면을 불러왔어요. 첫 장면에서 다시 예상해 보세요.`;
  }

  function showImportError(error) {
    get('scene-status').textContent = error instanceof files.SceneError ? error.message : '파일을 읽을 수 없어요. 다른 장면 파일을 선택해 주세요.';
  }

  if (level === 5) {
    const status = get('scene-status');
    get('add-scene').addEventListener('click', () => {
      const scene = currentScene();
      if (scenes.some(saved => sameExperiment(saved, scene))) { status.textContent = '같은 조건과 점 위치의 장면이 이미 있어요.'; return; }
      if (scenes.length === 4) { status.textContent = '장면은 4개까지 담을 수 있어요. 한 장면을 빼고 다시 담아 주세요.'; return; }
      scenes.push(scene);
      selected = scenes.length - 1;
      renderSlots();
      status.textContent = `${scenes.length}번 장면을 담았어요. (${scenes.length}/4)`;
    });
    get('remove-scene').addEventListener('click', () => {
      if (selected < 0) return;
      scenes.splice(selected, 1);
      selected = -1;
      renderSlots();
      get('add-scene').focus();
      status.textContent = '선택 장면을 목록에서 뺐어요.';
    });
    get('save-json').addEventListener('click', () => save('9주차-수업-장면.json', JSON.stringify(files.packet(inputAuthor.value, scenes), null, 2), 'application/json'));
    get('save-offline').addEventListener('click', () => {
      const name = integrated ? '빛의-방' : '펜-플로터';
      const data = files.packet(inputAuthor.value, scenes);
      save(`9주차-${name}-오프라인.html`, files.offline(data, { light: integrated }));
    });
    get('import-button').addEventListener('click', () => {
      ++importRequest;
      try { loadScenes(get('import-text').value); }
      catch (error) { showImportError(error); }
    });
    get('import-file').addEventListener('change', async event => {
      const field = event.currentTarget;
      const file = field.files[0];
      if (!file) return;
      const request = ++importRequest;
      field.value = '';
      try {
        if (file.size > files.maxBytes) throw new files.SceneError('장면 JSON은 20KB 이하로 준비해 주세요.');
        const text = await file.text();
        if (request === importRequest) loadScenes(text);
      } catch (error) { if (request === importRequest) showImportError(error); }
    });
    get('copy-file').addEventListener('click', async () => {
      const field = get('file-text');
      try {
        await navigator.clipboard.writeText(field.value);
        get('copy-status').textContent = '복사했어요.';
      } catch {
        field.focus();
        field.select();
        get('copy-status').textContent = '내용을 선택했어요. 직접 복사해 주세요.';
      }
    });
    renderSlots();
  }

  reset(defaultScene());
})();
