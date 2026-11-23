(function () {
  'use strict';
  const Area = window.Area;
  const footer = '2022 개정 공통수학1 · 이차함수의 최대·최소 · 미분 없이 · 실제 학생 정보 없음';
  const maxBytes = 20 * 1024;
  const escape = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

  function packet(author, scenes) {
    return {
      version: 1, subject: 'moving-area', author,
      scenes: scenes.map(({ title, width, height, fraction, targetRatio }) => ({ title, width, height, fraction, targetRatio }))
    };
  }

  class SceneError extends Error {}

  function importScenes(text) {
    if (new TextEncoder().encode(text).length > maxBytes) throw new SceneError('장면 JSON은 20KB 이하로 준비해 주세요.');
    let record;
    try { record = JSON.parse(text.replace(/^\uFEFF/, '')); }
    catch { throw new SceneError('JSON을 읽을 수 없어요. 장면 JSON 파일이나 전체 내용을 확인해 주세요.'); }
    if (!record || record.version !== 1) throw new SceneError('장면 파일 버전은 숫자 1이어야 해요.');
    if (record.subject !== 'moving-area') throw new SceneError('움직이는 넓이 실험에서 저장한 장면 JSON을 열어 주세요.');
    if (typeof record.author !== 'string' || record.author.length > 30) throw new SceneError('별명은 30자 이하의 문자열이어야 해요.');
    if (!Array.isArray(record.scenes) || record.scenes.length < 1 || record.scenes.length > 4) throw new SceneError('장면은 1개부터 4개까지 담아 주세요.');
    const dimension = n => Number.isInteger(n) && n >= 2 && n <= 12;
    record.scenes.forEach((scene, index) => {
      const label = `${index + 1}번 장면`;
      if (!scene || typeof scene.title !== 'string' || scene.title.length > 40) throw new SceneError(`${label}의 제목은 40자 이하의 문자열이어야 해요.`);
      if (!dimension(scene.width) || !dimension(scene.height)) throw new SceneError(`${label}의 밑변과 높이는 2~12의 정수여야 해요.`);
      if (!Number.isFinite(scene.fraction) || scene.fraction < 0 || scene.fraction > 1) throw new SceneError(`${label}의 점 위치는 0부터 1 사이의 수여야 해요.`);
      if (!Area.ratios.includes(scene.targetRatio)) throw new SceneError(`${label}의 목표 비율은 25%, 50%, 75%, 100% 중 하나여야 해요.`);
    });
    return packet(record.author, record.scenes);
  }

  function worksheet(author, scene, teacher) {
    const { title, width: W, height: H, targetRatio } = scene;
    const m = Area.model(W, H);
    const target = m.target(targetRatio);
    const label = teacher ? '교사용 해설' : '학생용 탐구지';
    const scale = Math.min(205 / W, 110 / H);
    const right = 28 + W * scale;
    const top = 132 - H * scale;
    const trialX = Area.fraction(W, 4);
    const symmetricX = Area.fraction(3 * W, 4);
    const diagram = `<svg viewBox="0 0 263 152" role="img" aria-label="직각삼각형 OAB와 빗변 위 점 P">
      <path d="M28 ${top}V132H${right}Z" fill="none" stroke="#111" stroke-width="1.3"/>
      <rect x="28" y="${132 - H * scale * 0.68}" width="${W * scale * 0.32}" height="${H * scale * 0.68}" fill="#eee" stroke="#111"/>
      <g font-size="11" fill="#111"><text x="15" y="146">O</text><text x="${right + 5}" y="145">A</text><text x="16" y="${top - 4}">B</text>
      <text x="${33 + W * scale * 0.32}" y="${127 - H * scale * 0.68}">P</text></g></svg>`;
    const prompts = `<section><h2>01　예상</h2><p>넓이가 가장 클 때의 가로를 예상하고, 그렇게 생각한 이유를 쓰세요.</p><div class="space"></div></section>
      <section><h2>02　관찰</h2><p>x = ${trialX}와 x = ${symmetricX}일 때의 세로와 넓이를 각각 구하세요. 두 도형의 모양과 넓이는 어떻게 다른가요?</p><div class="space"></div></section>
      <section><h2>03　식으로 설명</h2><p>세로 y를 x의 식으로 나타내세요. 넓이 S(x)를 구해 완전제곱식으로 바꾸고, 넓이가 최대가 되는 가로와 그때의 넓이를 설명하세요.</p><div class="space"></div></section>
      <section><h2>04　목표 넓이</h2><p>넓이가 최대 넓이의 ${targetRatio * 100}%인 경우를 생각해 보세요. 이 넓이를 만드는 가로 x를 모두 구하세요. 반올림한 값에는 ≈를 쓰세요.</p><div class="space"></div></section>`;
    const rows = [0, 1, 2, 3, 4].map(i => `<tr><td>${Area.fraction(W * i, 4)}</td><td>${Area.fraction(H * (4 - i), 4)}</td><td>${Area.fraction(W * i, 4)} × ${Area.fraction(H * (4 - i), 4)} = ${Area.fraction(W * H * i * (4 - i), 16)}</td></tr>`).join('');
    const teacherNotes = `<section><h2>01　관찰한 결과</h2><p>x와 W−x에서 가로와 세로가 각각 다를 수 있어도 넓이는 같습니다. x = W/2에서 두 직사각형이 겹칩니다.</p></section>
      <section><h2>02　식으로 설명한 결과</h2><p>빗변 위의 P에서 왼쪽 변에 내린 수평선을 생각하면, 위쪽 작은 직각삼각형과 OAB가 닮습니다. 따라서 x/${W} = (${H}−y)/${H}, 즉 y = ${H}(1−x/${W})입니다.</p>
      <p data-answer>${m.general}<br>${m.completed}</p><p data-answer>제곱항은 0 이상이므로 x = ${m.middle}에서 넓이가 가장 큽니다. 최댓값은 ${m.maximum}입니다. x와 W−x는 대칭축 x = ${m.middle}에서 같은 거리만큼 떨어져 있습니다.</p></section>
      <section><h2>03　좌표로 검산</h2><table><thead><tr><th scope="col">가로 x</th><th scope="col">세로 y</th><th scope="col">가로 × 세로</th></tr></thead><tbody>${rows}</tbody></table></section>
      <section><h2>04　목표 넓이 정답</h2><p>최대 넓이의 ${targetRatio * 100}%는 ${target.exactArea}입니다. 목표 비율을 r이라 하면 완전제곱식에서 (x−W/2)² = (W²/4)(1−r)를 얻습니다.</p>
      <p data-answer>해 ${target.solutions.length}개 · ${target.solutions.map(Area.solutionText).join(' 또는 ')}</p></section>`;
    return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>${label} · ${escape(title)}</title><style>
@page{size:A4;margin:16mm 18mm}*{box-sizing:border-box}body{background:#fff;color:#141414;margin:0 auto;max-width:210mm;padding:16mm 18mm;font:10.5pt/1.55 'Malgun Gothic',sans-serif;overflow-wrap:anywhere}h1,h2{font-family:'Nanum Myeongjo','Batang',serif;color:#111}h1{font-size:25pt;margin:.15em 0 .22em}h2{font-size:13pt;margin:.2em 0}p{margin:.35em 0}header{border-bottom:1px solid #222;padding-bottom:4mm}header p:first-child,footer{color:#444;font-size:9pt}.intro{display:grid;grid-template-columns:1.15fr 1fr;align-items:center;gap:7mm;margin:2mm 0}.intro svg{width:100%;max-height:34mm}section{border-top:1px solid #aaa;padding:2.5mm 0;break-inside:avoid}.space{height:19mm;background:repeating-linear-gradient(to bottom,transparent 0 8.7mm,#ccc 8.7mm 8.9mm,transparent 8.9mm 9.4mm);print-color-adjust:exact}.space:after{display:block;content:'';height:100%;border-bottom:1px solid #ccc}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #bbb;text-align:left;padding:1mm 2mm}footer{border-top:1px solid #222;padding-top:3mm}button{font:inherit;min-height:44px;padding:0 12px;margin-top:10px}button:focus-visible{outline:2px solid;outline-offset:3px}@media(max-width:540px){body{padding:16px}.intro{grid-template-columns:1fr}.intro svg{max-height:135px}}@media print{body{padding:0;margin:0;max-width:none}.no-print{display:none}.intro{grid-template-columns:1.15fr 1fr}}
</style></head><body>
<header><p>9주차 · ${label}</p><h1>${escape(title)}</h1><p>${escape(author)} · 직각삼각형 안의 직사각형</p></header>
<div class="intro"><p>O(0, 0), A(${W}, 0), B(0, ${H})인 직각삼각형 안에 직사각형을 놓습니다. 오른쪽 위 꼭짓점 P는 빗변 AB 위에 있습니다. 가로 x의 범위는 0 ≤ x ≤ ${W}입니다.</p>${diagram}</div>
<main>${teacher ? teacherNotes : prompts}</main><footer>${footer}</footer>
<button class="no-print" id="print" type="button">인쇄·PDF 저장</button><p class="no-print" id="print-status" role="status"></p>
<script>const Lab={print(){let done=false;window.addEventListener('afterprint',()=>{done=true},{once:true});window.print();setTimeout(()=>{if(!done)document.getElementById('print-status').textContent='브라우저의 인쇄 메뉴에서도 인쇄하거나 PDF로 저장할 수 있어요.'},600)}};document.getElementById('print').onclick=()=>Lab.print();</script>
</body></html>`;
  }

  const lightStyles = `
:root{--paper:#000;--ink:#f6f7ff;--muted:#b3b6c4;--line:#41424a;--guide:#373946;--accent:#ffb24d;--secondary:#6fb6ff;--surface:#090909;color-scheme:dark}
body{font-family:'Malgun Gothic','Apple SD Gothic Neo',sans-serif}h1{font-family:'Malgun Gothic Semilight','Apple SD Gothic Neo',sans-serif;font-weight:300;letter-spacing:.01em}header,footer{border-width:1px;border-color:var(--line)}.kicker,figcaption{letter-spacing:.09em}
.visuals{gap:clamp(12px,4vw,56px);border:0}figure{background:none;border-top:1px solid var(--line)}figure+figure{border-left:0;border-top:1px solid var(--line)}figcaption,.graph-cover p{background:transparent;border:0;padding-inline:0}.graph-cover{letter-spacing:.06em}
.triangle{stroke:#f3f6ff;stroke-width:1.3}.tube-halo{display:block;fill:none;stroke:#d8e5ff;stroke-width:3;opacity:.8}.rect-glow{display:block;fill:var(--accent);stroke:var(--accent);stroke-width:4;opacity:.62}
.rectangle,.companion{mix-blend-mode:screen;stroke-width:1.2}.rectangle{fill:#ffb24d83}.companion{fill:#6fb6ffa8;filter:drop-shadow(0 0 6px #6fb6ff99)}.current-point{stroke:#000;stroke-width:1}.curve{filter:drop-shadow(0 0 4px #ffad4f)}.target-line{stroke:#ffe0aa}#target-line{stroke-dasharray:none;filter:drop-shadow(0 0 4px #ffab4d)}.target-text{fill:#ffe0aa}
.trail{fill:#ffb24d16;stroke:var(--accent);pointer-events:none;animation:offline-fade 1.2s ease-out both}@keyframes offline-fade{from{opacity:.26}to{opacity:0}}
#measure-area{font-family:'Segoe UI Light','Helvetica Neue',sans-serif;font-weight:200;letter-spacing:-.055em;text-shadow:0 0 28px #ff9c3870}.measurements{border-color:var(--line)}.interaction{border-top:1px solid var(--line)}.status{min-height:0}
button{background:var(--surface);color:#ffe0ad;border-color:#775833}:is(input,select){border-color:var(--line)}
@media(prefers-reduced-motion:reduce){.trail{display:none;animation:none}}
@media print{:root{--paper:#fff;--ink:#111;--muted:#333;--line:#888;--surface:#fff;--guide:#bbb;--accent:#242424;--secondary:#555;color-scheme:light}.triangle,.current-point{stroke:#222}.tube-halo,.rect-glow,.trail{display:none}.rectangle,.companion{mix-blend-mode:normal;filter:none}.rectangle{fill:#eee}.companion{fill:#8884}.curve,#target-line{filter:none}.target-line{stroke:#777}.target-text{fill:#333}#measure-area{text-shadow:none}}
`;

  function offline(data, { light = false } = {}) {
    const serialized = JSON.stringify(data).replace(/[<@]/g, ch => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`).replace(/h(?=ttp)/gi, ch => `\\u00${ch.charCodeAt(0).toString(16)}`);
    const title = light ? '빛의 방' : '펜 플로터';
    const edition = light ? '9주차 · 다섯 개의 방 · 오프라인' : '9주차 · 초고수 · 펜 플로터';
    return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>${light ? '9주차 · 빛의 방 · 오프라인' : edition}</title>
<style>
:root{--paper:#f0ecdc;--ink:#191913;--accent:#213fbd;--secondary:#625e4d;--line:#a49d8a;--guide:#c2b99e;--surface:#f7f2e4;--muted:#514d3e;color-scheme:light}*{box-sizing:border-box}[hidden]{display:none!important}
body{max-width:1240px;margin:0 auto;padding:24px max(16px,4vw);background:var(--paper);color:var(--ink);font:16px/1.55 'D2Coding','Cascadia Mono',Consolas,'Malgun Gothic',monospace;overflow-wrap:anywhere}h1{margin:.1em 0;font-size:clamp(2.55rem,9vw,7rem);letter-spacing:-.085em;line-height:1.05}header,footer{border-block:2px solid var(--ink);padding:12px 0}.kicker,p,figure{margin:0}#title{margin:.6em 0 0}.setup,.interaction,.measurements{display:flex;flex-wrap:wrap;gap:12px 30px;align-items:center;padding:12px 0}.setup label,.movement label,#prediction label{display:block}.measurements{border-top:1px solid var(--ink);gap:14px 28px}.measurements span{display:inline-block;margin-right:6px}.area-meter{color:var(--accent)}#measure-area{font-size:clamp(2rem,7vw,4.5rem);font-weight:700;line-height:1.1}.coordinates{color:var(--accent)}
.visuals{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));border:1px solid var(--ink)}figure{min-width:0;background:linear-gradient(to right,var(--guide) 1px,transparent 1px),linear-gradient(to bottom,var(--guide) 1px,transparent 1px),var(--surface);background-size:20px 20px}figure+figure{border-left:1px solid var(--ink)}figcaption{display:flex;justify-content:space-between;gap:8px;padding:8px 10px;background:var(--surface);border-bottom:1px solid var(--ink);font-size:.88rem}svg{display:block;width:100%;height:auto;overflow:hidden;color:var(--ink)}svg text{fill:currentColor;font-size:15px}.axis-text{font-size:12px}.triangle,.right-angle,.axes,.tick,.guides,.curve,.target-line{fill:none;stroke:currentColor}.guides{stroke:var(--guide);stroke-dasharray:4 4}.triangle,.curve{stroke-width:2}.tube-halo,.rect-glow{display:none}.rectangle{fill:url(#plot-hatch);stroke:var(--accent);stroke-width:2}.companion{fill:url(#plot-cross);stroke:var(--secondary);stroke-width:1.3}.current-point{fill:var(--accent);stroke:var(--paper);stroke-width:1.4}.accent-text,.curve{color:var(--accent)}.target-line{stroke:var(--secondary);stroke-dasharray:6 4}.target-text{fill:var(--secondary)}#point-handle{touch-action:none;cursor:grab}.dragging #point-handle{cursor:grabbing}.graph-cover{aspect-ratio:420/292;display:grid;place-items:center;text-align:center;padding:20px;color:var(--muted)}.graph-cover p{background:var(--surface);padding:3px 8px}
button,input,select{max-width:100%;min-height:44px;border:1px solid var(--ink);border-radius:0;background:var(--surface);color:inherit;font:inherit;padding:4px 9px}select{width:min(100%,28em)}button{cursor:pointer;background:var(--ink);color:var(--surface)}:focus-visible{outline:3px solid var(--accent);outline-offset:3px}input[type=range]{margin:0;padding:0;min-width:0;width:100%;accent-color:var(--accent)}#guess{width:8ch}.interaction{align-items:flex-start}.movement,#prediction{flex:1 1 240px;max-width:100%;min-width:0}.range-row,.prediction-row{display:flex;gap:8px;align-items:center;margin-top:4px}.range-row button,.prediction-row button{flex:none}.status{min-height:1.55em}.reading-note,footer{color:var(--muted);font-size:.86rem}.reading-note{margin:0 0 20px}
@media(max-width:899px){.visuals{grid-template-columns:1fr}figure+figure{border-left:0;border-top:1px solid var(--ink)}}@media(prefers-color-scheme:dark){:root{--paper:#1b1b17;--ink:#f2eddf;--accent:#a3b3ff;--secondary:#ccc2a8;--line:#7c7666;--guide:#434134;--surface:#25241e;--muted:#ddd4b9;color-scheme:dark}}@media print{:root{--paper:white;--ink:black;--surface:white;--guide:#ddd;--muted:#333;--accent:#213fbd}.no-print,.setup{display:none}body{padding:0}}
${light ? lightStyles : ''}</style></head><body>
<header><p class="kicker">${edition}</p><h1>${title}</h1><p id="author"></p></header>
<main><div class="setup"><label for="scene">저장 장면</label><select id="scene"></select></div><h2 id="title"></h2><p id="scene-target"></p><div id="stage"></div></main><footer>${footer}</footer>
<script>
'use strict';
const Area = (${Area.source})();
const mount = (${window.AreaStage.mount.toString()});
const data = ${serialized};
const get = id => document.getElementById(id);
const container = get('stage');
container.innerHTML = ${JSON.stringify(window.AreaStage.markup())};
const stage = mount(container, Area, { compare: true, target: true, light: ${light}, manualMotion: ${light} });
get('author').textContent = data.author || '차이수학 원표쌤';
data.scenes.forEach((scene, i) => get('scene').add(new Option(String(i + 1).padStart(2, '0') + ' / ' + (scene.title || '제목 없는 장면'), i)));
function selectScene() {
  const scene = data.scenes[Number(get('scene').value)];
  get('title').textContent = scene.title || '제목 없는 장면';
  get('scene-target').textContent = '목표 · 최대 넓이의 ' + scene.targetRatio * 100 + '%';
  stage.reset(scene);
}
get('scene').addEventListener('change', selectScene);
selectScene();
</script></body></html>`;
  }

  window.AreaFiles = { footer, maxBytes, packet, importScenes, worksheet, offline, SceneError };
})();
