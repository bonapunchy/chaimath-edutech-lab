/* 차이수학 2027 윈터 주간미션 1회차 v1.1 — 100% 오프라인 16:9 독립 HTML 수업 화면 생성기
 * 외부 URL/CDN 0개, Content-Security-Policy 적용, XSS 완전 방어(escHtml + textContent).
 * v1.1 추가: <보 기>/조건 상자(box)·표(table) MathML 렌더링, 객관식 선지 정돈, 전자칠판 흑판 반전(D), 즉석 펜 판서(P)/지우기(C).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.Winter1DeckBuilder = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderInlineParts(parts, eqBold) {
    const out = [];
    for (const part of (parts || [])) {
      if (part.type === 'text') {
        out.push(esc(part.text));
      } else if (part.type === 'eq') {
        const cls = eqBold ? 'w1s-eq w1s-eq-bold' : 'w1s-eq';
        out.push(`<span class="${cls}" title="${esc(part.script)}">${part.mathml}</span>`);
      } else if (part.type === 'unextracted') {
        out.push(`<span class="w1s-miss">${esc(part.label)}</span>`);
      } else if (part.type === 'box') {
        out.push(renderBoxPart(part, eqBold));
      }
    }
    return out.join('');
  }

  function renderBoxPart(boxPart, eqBold) {
    const rows = boxPart.rows || [];
    if (boxPart.isSingleBox) {
      const innerLines = [];
      for (const r of rows) {
        for (const c of r) {
          for (const ln of (c.lines || [])) {
            innerLines.push(`<div class="w1s-box-line">${renderInlineParts(ln.parts, eqBold)}</div>`);
          }
        }
      }
      return `<div class="w1s-box">${innerLines.join('')}</div>`;
    }
    const trs = rows.map((r) => {
      const tds = r.map((c) => {
        const cellHtml = (c.lines || []).map((ln) => `<div>${renderInlineParts(ln.parts, eqBold)}</div>`).join('');
        return `<td>${cellHtml}</td>`;
      }).join('');
      return `<tr>${tds}</tr>`;
    }).join('');
    return `<table class="w1s-tbl"><tbody>${trs}</tbody></table>`;
  }

  function renderLineHtml(line, eqBold) {
    const parts = line.parts || [];
    if (parts.length === 1 && parts[0].type === 'box') {
      return renderBoxPart(parts[0], eqBold);
    }
    const plainTrim = String(line.plain || '').trim();
    const isChoiceLine = /^[①②③④⑤]/.test(plainTrim);
    const cls = isChoiceLine ? ' class="w1s-choice"' : '';
    return `<p${cls}>${renderInlineParts(parts, eqBold)}</p>`;
  }

  function renderSceneHtml(scene, total, idx, options) {
    const opts = options || {};
    const signature = opts.signature || '차이수학 원표쌤';
    const isSample = !!opts.isSample;
    const eqBold = !!opts.eqBold;
    const hasFig = Array.isArray(scene.figures) && scene.figures.length > 0 && scene.kind === 'problem';
    const hasSol = scene.kind === 'problem' && Array.isArray(scene.solutionLines) && scene.solutionLines.length > 0;
    const footText = isSample
      ? `예시 데이터 · 직접 쓴 문항 · 수업 화면용 표시(편집 가능한 한글 수식 아님) · ${signature}`
      : `수업 화면용 표시(편집 가능한 한글 수식 아님) · ${signature}`;

    const head =
      `<header class="w1s-head">` +
      `<b class="w1s-no"><small>원문항</small>${esc(scene.sourceNo)}<small>번</small></b>` +
      `<span class="w1s-kind">${esc(scene.label)}</span>` +
      `<span class="w1s-topic">${esc(scene.topic)}</span>` +
      `<span class="w1s-screen">화면 ${idx + 1} / ${total}</span>` +
      `</header>`;

    let body;
    if (scene.kind === 'problem') {
      const textHtml = (scene.lines || []).map((l) => renderLineHtml(l, eqBold)).join('');
      const condsHtml = (scene.conds || []).length
        ? `<div class="w1s-cond-box"><strong>핵심 조건</strong><ul>${scene.conds.map((c) => `<li><mark class="w1s-cond">${esc(c)}</mark></li>`).join('')}</ul></div>`
        : '';
      const solHtml = hasSol
        ? `<div class="w1s-ans-box" hidden><strong>정답·해설 (교사 확인용 · 다음 화면 이동 시 자동 숨김)</strong>${scene.solutionLines.map((l) => renderLineHtml(l, eqBold)).join('')}</div>`
        : '';
      const figHtml = hasFig
        ? `<figure class="w1s-fig"><img src="${esc(scene.figures[0].dataUri)}" alt="${esc(scene.figures[0].label)}"></figure>`
        : '';
      body =
        `<div class="w1s-body">` +
        `<div class="w1s-text">${textHtml}${condsHtml}${solHtml}</div>` +
        `${figHtml}` +
        `<div class="w1s-margin" aria-hidden="true"><span>판서 여백</span></div>` +
        `</div>`;
    } else {
      const fig = scene.zoomFigure || (scene.figures && scene.figures[0]);
      const condItems = (scene.conds || []).length
        ? scene.conds.map((c) => `<li><mark class="w1s-cond">${esc(c)}</mark></li>`).join('')
        : '<li>원본 그림의 점 이름·축 이름·눈금 숫자를 확인하세요.</li>';
      body =
        `<div class="w1s-body">` +
        `<figure class="w1s-zoom">${fig ? `<img src="${esc(fig.dataUri)}" alt="${esc(fig.label)}">` : '<span class="w1s-miss">표시할 그림 없음</span>'}</figure>` +
        `<div class="w1s-conds"><h2>조건·라벨 확인</h2><ul>${condItems}</ul></div>` +
        `</div>`;
    }

    return `<section class="w1s-scene" data-scene="${idx}" data-kind="${esc(scene.kind)}" data-source="${esc(scene.sourceNo)}" data-label="${esc(scene.label)}" data-fig="${hasFig ? 1 : 0}" data-sol="${hasSol ? 1 : 0}" aria-label="화면 ${idx + 1}, 원문항 ${esc(scene.sourceNo)}번, ${esc(scene.label)}"${idx !== 0 ? ' hidden' : ''}>${head}${body}<footer class="w1s-foot">${esc(footText)}</footer></section>`;
  }

  const DECK_CSS = `
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#fff;color:#0d1b3e;font-family:"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif;line-height:1.55}
body{padding:14px}
main.w1d-main{max-width:1240px;margin:0 auto}
.w1d-title{font-size:20px;line-height:1.35;margin:0 0 4px}
.w1d-note{margin:0 0 12px;font-size:14px;font-weight:600;color:#26365a}
.w1s-stage{position:relative;aspect-ratio:16/9;width:100%;container-type:inline-size;background:#fff;color:#0d1b3e;overflow:hidden;border:2px solid #0d1b3e;border-radius:8px;--fs:1}
.w1s-stage[data-dark="on"]{background:#10241b;color:#f3f7f4;border-color:#4e7c66}
.w1s-scene{position:absolute;inset:0;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:1.3cqw;padding:2.2cqw 3.4cqw 1.4cqw}
.w1s-scene[hidden]{display:none}
.w1s-head{display:flex;align-items:center;gap:1.4cqw;border-bottom:.28cqw solid #0d1b3e;padding-bottom:.9cqw;min-width:0}
.w1s-stage[data-dark="on"] .w1s-head{border-bottom-color:#4e7c66}
.w1s-no{display:inline-flex;align-items:baseline;gap:.45cqw;background:#0047ab;color:#fff;padding:.4cqw 1.4cqw;border-radius:.7cqw;font-size:3cqw;font-weight:800;line-height:1.15;white-space:nowrap}
.w1s-stage[data-dark="on"] .w1s-no{background:#ffd966;color:#10241b}
.w1s-no small{font-size:1.55cqw;font-weight:700}
.w1s-kind{font-size:2cqw;font-weight:800;white-space:nowrap}
.w1s-topic{font-size:1.85cqw;font-weight:600;color:#26365a;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.w1s-stage[data-dark="on"] .w1s-topic{color:#b7d4c5}
.w1s-screen{margin-left:auto;font-size:1.75cqw;font-weight:800;color:#0047ab;border:.22cqw solid #0047ab;border-radius:99px;padding:.2cqw 1.2cqw;white-space:nowrap}
.w1s-stage[data-dark="on"] .w1s-screen{color:#ffd966;border-color:#ffd966}
.w1s-body{display:grid;grid-template-columns:minmax(0,1fr) 36cqw;grid-template-rows:minmax(0,1fr);gap:2.6cqw;min-height:0;align-items:center}
.w1s-scene[data-fig="0"] .w1s-body{grid-template-columns:minmax(0,1fr)}
.w1s-text{grid-column:1;font-size:calc(2.55cqw*var(--fs));line-height:1.52;font-weight:600;word-break:keep-all;overflow-wrap:anywhere;min-width:0}
.w1s-text p{margin:0 0 .45em}
.w1s-choice{margin:.25em 0 .3em !important;padding-left:.3em;letter-spacing:.01em}
.w1s-box{margin:.45em 0 .55em;padding:.55em .85em;border:.22cqw solid #0d1b3e;border-radius:.6cqw;background:#fafcff}
.w1s-stage[data-dark="on"] .w1s-box{border-color:#78a890;background:#163125}
.w1s-box-line{margin:.18em 0}
.w1s-tbl{border-collapse:collapse;margin:.45em 0;width:100%;font-size:.88em}
.w1s-tbl td{border:.18cqw solid #0d1b3e;padding:.35em .6em;vertical-align:middle}
.w1s-stage[data-dark="on"] .w1s-tbl td{border-color:#78a890}
.w1s-eq{color:#000}
.w1s-eq math{color:#000;font-size:1.16em;font-family:"Cambria Math","STIX Two Math","Latin Modern Math",math,serif}
.w1s-stage[data-dark="on"] .w1s-eq,.w1s-stage[data-dark="on"] .w1s-eq math{color:#fff}
.w1s-eq-bold math{font-weight:700}
.w1s-miss{display:inline-block;padding:.08em .45em;border:.18cqw dashed #b3402e;color:#b3402e;border-radius:.35cqw;font-size:.82em;font-weight:700}
.w1s-cond{background:none;color:inherit;padding:0}
.w1s-cond-box{margin-top:.65em;padding:.45em .7em;border-left:.32cqw solid #0047ab;background:#f4f7fd;font-size:.76em;line-height:1.45}
.w1s-stage[data-dark="on"] .w1s-cond-box{border-left-color:#ffd966;background:#163125}
.w1s-cond-box strong{color:#0047ab;display:block;margin-bottom:.2em}
.w1s-stage[data-dark="on"] .w1s-cond-box strong{color:#ffd966}
.w1s-cond-box ul{margin:0;padding-left:1.1em}
.w1s-ans-box{margin-top:.65em;padding:.5em .8em;border-left:.34cqw solid #1f7a4c;background:#eef8f2;border-radius:0 .5cqw .5cqw 0;font-size:.76em;line-height:1.48;max-height:24cqw;overflow:auto}
.w1s-ans-box[hidden]{display:none}
.w1s-ans-box strong{color:#1f7a4c;display:block;margin-bottom:.25em}
.w1s-stage[data-dark="on"] .w1s-ans-box{border-left-color:#7be0ad;background:#163628;color:#f3f7f4}
.w1s-stage[data-dark="on"] .w1s-ans-box strong{color:#7be0ad}
.w1s-stage[data-cond="off"] .w1s-cond-box{display:none}
.w1s-stage[data-cond="on"] .w1s-cond{background:#dce8ff;box-shadow:inset 0 -.28cqw 0 #0047ab;border-radius:.3cqw;padding:0 .2em}
.w1s-stage[data-dark="on"][data-cond="on"] .w1s-cond{background:rgba(255,217,102,.22);color:#fff;box-shadow:inset 0 -.28cqw 0 #ffd966}
.w1s-fig{grid-column:2;margin:0;display:flex;align-items:center;justify-content:center;min-height:0;border:.22cqw solid #c9d5ea;border-radius:.9cqw;padding:.8cqw;background:#fff;height:100%}
.w1s-fig img,.w1s-zoom img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain}
.w1s-margin{display:none}
.w1s-stage[data-margin="on"] .w1s-scene[data-kind="problem"] .w1s-body{grid-template-columns:minmax(0,1fr) 36cqw;grid-template-rows:auto minmax(0,1fr);align-items:start}
.w1s-stage[data-margin="on"] .w1s-scene[data-kind="problem"] .w1s-text{grid-row:1/span 2;align-self:center}
.w1s-stage[data-margin="on"] .w1s-scene[data-kind="problem"] .w1s-fig{grid-row:1;align-self:start;max-height:18cqw;height:auto}
.w1s-stage[data-margin="on"] .w1s-scene[data-kind="problem"] .w1s-fig img{max-height:16cqw}
.w1s-stage[data-margin="on"] .w1s-scene[data-kind="problem"] .w1s-margin{display:flex;grid-column:2;grid-row:2;align-self:stretch;align-items:flex-start;justify-content:flex-start;border:.28cqw dashed #0047ab;border-radius:.9cqw;padding:.7cqw 1.2cqw;font-size:1.7cqw;font-weight:800;color:#0047ab;min-height:0}
.w1s-stage[data-dark="on"][data-margin="on"] .w1s-scene[data-kind="problem"] .w1s-margin{border-color:#ffd966;color:#ffd966}
.w1s-stage[data-margin="on"] .w1s-scene[data-kind="problem"][data-fig="0"] .w1s-margin{grid-row:1/span 2}
.w1s-scene[data-kind="figure"] .w1s-body{grid-template-columns:minmax(0,1fr) 27cqw;align-items:stretch}
.w1s-zoom{grid-column:1;margin:0;display:flex;align-items:center;justify-content:center;min-height:0;min-width:0;border:.2cqw solid #e0e7f3;border-radius:.8cqw;padding:.6cqw;background:#fff}
.w1s-conds{grid-column:2;align-self:center;font-size:calc(2.1cqw*var(--fs));font-weight:700;line-height:1.48;border-left:.32cqw solid #0047ab;padding-left:1.8cqw;min-width:0;overflow-wrap:anywhere}
.w1s-stage[data-dark="on"] .w1s-conds{border-left-color:#ffd966}
.w1s-conds h2{margin:0 0 .45em;font-size:.88em;color:#0047ab;font-weight:800}
.w1s-stage[data-dark="on"] .w1s-conds h2{color:#ffd966}
.w1s-conds ul{margin:0;padding:0;list-style:none}
.w1s-conds li{margin:0 0 .45em}
.w1s-foot{font-size:1.45cqw;font-weight:600;color:#26365a;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.w1s-stage[data-dark="on"] .w1s-foot{color:#b7d4c5}
.w1s-ink{position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none;touch-action:none}
.w1s-stage[data-pen="on"] .w1s-ink{pointer-events:auto;cursor:crosshair}
.w1s-cover{position:absolute;inset:0;z-index:5;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.1cqw;font-size:3.4cqw;font-weight:800;border:.35cqw dashed #0047ab}
.w1s-stage[data-dark="on"] .w1s-cover{background:#10241b;color:#f3f7f4;border-color:#ffd966}
.w1s-cover[hidden]{display:none}
.w1s-cover small{font-size:1.95cqw;font-weight:600;color:#26365a}
.w1s-stage[data-dark="on"] .w1s-cover small{color:#b7d4c5}
.w1f{display:flex;flex-direction:column;gap:10px;background:#fff;outline:none}
.w1f:focus-visible{outline:3px solid #0047ab;outline-offset:4px}
.w1f:fullscreen{justify-content:center;align-items:center;padding:8px;overflow:auto;background:#fff}
.w1f[data-dark-frame="on"]:fullscreen{background:#091510;color:#f3f7f4}
.w1f:fullscreen .w1s-stage{width:min(100%,calc((100dvh - 150px)*16/9))}
.w1f:fullscreen .w1t-keys{display:none}
.w1t-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.w1t-group{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.w1t-btn{min-height:44px;padding:7px 14px;font:inherit;font-size:15px;font-weight:700;line-height:1.25;color:#0d1b3e;background:#fff;border:2px solid #0d1b3e;border-radius:8px;cursor:pointer}
.w1t-btn:hover:not(:disabled){background:#e3ecfb}
.w1t-btn.primary{background:#0047ab;border-color:#0047ab;color:#fff}
.w1t-btn.primary:hover:not(:disabled){background:#003a8f}
.w1t-btn[aria-pressed="true"]{background:#0047ab;border-color:#0047ab;color:#fff}
.w1t-btn:disabled{opacity:.42;cursor:not-allowed}
.w1t-btn:focus-visible{outline:3px solid #0d1b3e;outline-offset:2px;box-shadow:0 0 0 5px #fff,0 0 0 8px #0047ab}
.w1t-count,.w1t-size{font-size:15px;font-weight:800;text-align:center;min-width:5.2em}
.w1t-count{min-width:6.8em}
.w1t-status{display:block;font-size:14px;font-weight:700;line-height:1.5;min-height:1.5em;color:#0d1b3e}
.w1f[data-dark-frame="on"]:fullscreen .w1t-status,.w1f[data-dark-frame="on"]:fullscreen .w1t-count,.w1f[data-dark-frame="on"]:fullscreen .w1t-size{color:#f3f7f4}
.w1t-keys{font-size:13px;line-height:1.55;margin:0;color:#26365a}
@media (max-width:640px){
  body{padding:10px}
  .w1t-group{width:100%}
  .w1t-btn{flex:1 1 auto;padding:7px 10px;font-size:14px}
}
`;

  function buildDeckScript(opts) {
    const initScale = Math.round(Math.min(1.3, Math.max(0.8, Number(opts.defaultScale) || 1)) * 100) / 100;
    const initMargin = !!opts.showMargin;
    const initCond = !!opts.showCond;
    const initDark = !!opts.darkBoard;
    return `(function(){
'use strict';
var KEYS={"ArrowRight":"next","ArrowDown":"next","PageDown":"next"," ":"next","ArrowLeft":"prev","ArrowUp":"prev","PageUp":"prev","Home":"first","End":"last","Escape":"escape","m":"margin","h":"cond","b":"cover","a":"ans","d":"dark","p":"pen","c":"clearInk","f":"full","+":"bigger","=":"bigger","-":"smaller","_":"smaller"};
var MIN=0.8,MAX=1.3,STEP=0.1,FLOOR=0.55;
var MSG_NA='이 브라우저에서는 전체화면을 쓸 수 없어요. 지금 화면 그대로 발표할 수 있어요.';
var MSG_DENIED='브라우저가 전체화면을 허용하지 않았어요. 지금 화면 그대로 발표할 수 있어요.';
var doc=document;
var frame=doc.getElementById('w1-frame'),stage=doc.getElementById('w1-stage');
if(!frame||!stage)return;
var scenes=Array.prototype.slice.call(stage.querySelectorAll('.w1s-scene'));
if(!scenes.length)return;
var cover=doc.getElementById('w1-cover'),ink=doc.getElementById('w1-ink'),status=doc.getElementById('w1-status'),counter=doc.getElementById('w1-counter'),sizeLabel=doc.getElementById('w1-size');
var B={prev:doc.getElementById('w1-prev'),next:doc.getElementById('w1-next'),smaller:doc.getElementById('w1-smaller'),bigger:doc.getElementById('w1-bigger'),margin:doc.getElementById('w1-margin'),cond:doc.getElementById('w1-cond'),cover:doc.getElementById('w1-cover-btn'),ans:doc.getElementById('w1-ans'),dark:doc.getElementById('w1-dark'),pen:doc.getElementById('w1-pen'),clearInk:doc.getElementById('w1-clear-ink'),full:doc.getElementById('w1-full')};
var S={i:0,scale:${initScale},margin:${initMargin},cond:${initCond},cover:false,ans:false,dark:${initDark},pen:false,fit:${initScale},strokes:{}};
function say(t){if(status)status.textContent=t;}
function clamp(v){return Math.round(Math.min(MAX,Math.max(MIN,v))*100)/100;}
function over(sc){
  var body=sc.querySelector('.w1s-body');if(!body)return false;
  var b=body.getBoundingClientRect();
  var kids=Array.prototype.slice.call(body.children);
  for(var k=0;k<kids.length;k++){
    var c=kids[k];if(c.classList&&c.classList.contains('w1s-margin'))continue;
    var r=c.getBoundingClientRect();
    if(r.height>b.height+1||r.bottom>b.bottom+1||r.top<b.top-1||c.scrollWidth>c.clientWidth+1)return true;
  }
  return false;
}
function fit(){
  var s=S.scale;stage.style.setProperty('--fs',String(s));
  var sc=scenes[S.i];
  while(over(sc)&&s>FLOOR){s=Math.round((s-0.05)*100)/100;stage.style.setProperty('--fs',String(s));}
  S.fit=s;return s;
}
function redrawInk(){
  if(!ink||!ink.getContext)return;
  var rect=stage.getBoundingClientRect();
  var dpr=window.devicePixelRatio||1;
  var w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));
  if(ink.width!==w*dpr||ink.height!==h*dpr){ink.width=w*dpr;ink.height=h*dpr;}
  var ctx=ink.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,w,h);
  var list=S.strokes[S.i]||[];
  ctx.lineCap='round';ctx.lineJoin='round';
  for(var a=0;a<list.length;a++){
    var st=list[a];if(!st.pts||st.pts.length<2)continue;
    ctx.strokeStyle=S.dark?'#ffe066':'#c22525';
    ctx.lineWidth=Math.max(2.2,w*0.0032);
    ctx.beginPath();
    ctx.moveTo(st.pts[0][0]*w,st.pts[0][1]*h);
    for(var b=1;b<st.pts.length;b++)ctx.lineTo(st.pts[b][0]*w,st.pts[b][1]*h);
    ctx.stroke();
  }
}
function pressed(btn,on){if(btn)btn.setAttribute('aria-pressed',on?'true':'false');}
function render(){
  for(var k=0;k<scenes.length;k++){
    scenes[k].hidden=(k!==S.i);
    var ab=scenes[k].querySelector('.w1s-ans-box');
    if(ab)ab.hidden=!(k===S.i&&S.ans);
  }
  var curHasSol=scenes[S.i].getAttribute('data-sol')==='1';
  stage.setAttribute('data-margin',S.margin?'on':'off');
  stage.setAttribute('data-cond',S.cond?'on':'off');
  stage.setAttribute('data-dark',S.dark?'on':'off');
  stage.setAttribute('data-pen',S.pen?'on':'off');
  frame.setAttribute('data-dark-frame',S.dark?'on':'off');
  if(cover)cover.hidden=!S.cover;
  if(counter)counter.textContent='화면 '+(S.i+1)+' / '+scenes.length;
  if(sizeLabel)sizeLabel.textContent=Math.round(S.scale*100)+'%';
  pressed(B.margin,S.margin);pressed(B.cond,S.cond);pressed(B.cover,S.cover);pressed(B.ans,curHasSol&&S.ans);pressed(B.dark,S.dark);pressed(B.pen,S.pen);
  if(B.ans)B.ans.disabled=!curHasSol;
  if(B.prev)B.prev.disabled=(S.i===0);
  if(B.next)B.next.disabled=(S.i===scenes.length-1);
  if(B.smaller)B.smaller.disabled=(S.scale<=MIN);
  if(B.bigger)B.bigger.disabled=(S.scale>=MAX);
  fit();
  redrawInk();
}
function describe(){
  var sc=scenes[S.i];
  var m='화면 '+(S.i+1)+' / '+scenes.length+' · 원문항 '+sc.getAttribute('data-source')+'번 · '+sc.getAttribute('data-label');
  if(S.fit<S.scale)m+=' · 글자가 넘쳐서 '+Math.round(S.fit*100)+'%로 맞췄어요';
  return m;
}
function go(n){
  n=Math.min(scenes.length-1,Math.max(0,n));
  if(n!==S.i){S.i=n;S.cover=false;S.ans=false;}
  render();say(describe());
}
function size(d){S.scale=clamp(S.scale+d);render();say('글자 크기 '+Math.round(S.scale*100)+'%'+(S.fit<S.scale?' · 화면에 맞게 '+Math.round(S.fit*100)+'%로 줄였어요':''));}
function toggle(key,onMsg,offMsg){S[key]=!S[key];render();say(S[key]?onMsg:offMsg);}
function clearCurrentInk(){S.strokes[S.i]=[];redrawInk();say('현재 화면의 판서를 지웠어요.');}
function fullscreen(){
  var cur=doc.fullscreenElement||doc.webkitFullscreenElement;
  if(cur){var ex=doc.exitFullscreen||doc.webkitExitFullscreen;if(ex){try{var q=ex.call(doc);if(q&&q.catch)q.catch(function(){});}catch(e){}}return;}
  var req=frame.requestFullscreen||frame.webkitRequestFullscreen;
  if(!req||doc.fullscreenEnabled===false){say(MSG_NA);return;}
  try{var p=req.call(frame);if(p&&p.then){p.then(function(){},function(){say(MSG_DENIED);});}}
  catch(e){say(MSG_DENIED);}
}
function run(a){
  if(a==='next')go(S.i+1);
  else if(a==='prev')go(S.i-1);
  else if(a==='first')go(0);
  else if(a==='last')go(scenes.length-1);
  else if(a==='bigger')size(STEP);
  else if(a==='smaller')size(-STEP);
  else if(a==='margin')toggle('margin','판서 여백을 켰어요. 그림 확대 화면에는 여백을 두지 않아요.','판서 여백을 껐어요.');
  else if(a==='cond')toggle('cond','조건을 강조해서 보여 줘요.','조건 강조를 껐어요.');
  else if(a==='cover')toggle('cover','화면을 가렸어요. B 또는 Esc로 다시 보여 줘요.','화면을 다시 보여 줘요.');
  else if(a==='ans'){if(scenes[S.i].getAttribute('data-sol')!=='1'){say('이 화면에는 연결된 정답·해설이 없어요.');}else{toggle('ans','정답·해설을 열었어요. 다음 화면으로 이동하면 자동으로 닫혀요.','정답·해설을 닫았어요.');}}
  else if(a==='dark')toggle('dark','전자칠판용 흑판 반전(다크) 모드예요.','밝은 칠판 모드로 돌아왔어요.');
  else if(a==='pen')toggle('pen','펜 판서를 켰어요. 화면 위에 바로 필기하고 C로 지울 수 있어요.','펜 판서를 껐어요.');
  else if(a==='clearInk')clearCurrentInk();
  else if(a==='full')fullscreen();
  else if(a==='escape'){if(S.cover){S.cover=false;render();say('화면을 다시 보여 줘요.');}else if(S.pen){S.pen=false;render();say('펜 판서를 껐어요.');}else{say('Esc는 가림·펜을 풀어요. 전체화면에서는 Esc로 나올 수 있어요.');}}
}
function action(e){
  if(e.key===' '&&e.shiftKey)return 'prev';
  var k=e.key;if(typeof k!=='string')return undefined;
  var own=function(x){return Object.prototype.hasOwnProperty.call(KEYS,x)?KEYS[x]:undefined;};
  return own(k)||own(k.toLowerCase());
}
if(ink){
  var drawing=null;
  var normPt=function(ev){var r=stage.getBoundingClientRect();return [(ev.clientX-r.left)/Math.max(1,r.width),(ev.clientY-r.top)/Math.max(1,r.height)];};
  ink.addEventListener('pointerdown',function(ev){
    if(!S.pen)return;
    ev.preventDefault();
    try{ink.setPointerCapture(ev.pointerId);}catch(_){}
    var p=normPt(ev);drawing={pts:[p,p]};
    if(!S.strokes[S.i])S.strokes[S.i]=[];
    S.strokes[S.i].push(drawing);redrawInk();
  });
  ink.addEventListener('pointermove',function(ev){
    if(!drawing||!S.pen)return;
    ev.preventDefault();drawing.pts.push(normPt(ev));redrawInk();
  });
  var endDraw=function(){drawing=null;};
  ink.addEventListener('pointerup',endDraw);
  ink.addEventListener('pointercancel',endDraw);
}
if(B.prev)B.prev.addEventListener('click',function(){run('prev');});
if(B.next)B.next.addEventListener('click',function(){run('next');});
if(B.smaller)B.smaller.addEventListener('click',function(){run('smaller');});
if(B.bigger)B.bigger.addEventListener('click',function(){run('bigger');});
if(B.margin)B.margin.addEventListener('click',function(){run('margin');});
if(B.cond)B.cond.addEventListener('click',function(){run('cond');});
if(B.cover)B.cover.addEventListener('click',function(){run('cover');});
if(B.ans)B.ans.addEventListener('click',function(){run('ans');});
if(B.dark)B.dark.addEventListener('click',function(){run('dark');});
if(B.pen)B.pen.addEventListener('click',function(){run('pen');});
if(B.clearInk)B.clearInk.addEventListener('click',function(){run('clearInk');});
if(B.full)B.full.addEventListener('click',function(){run('full');});
doc.addEventListener('keydown',function(e){
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  var a=action(e);if(!a)return;
  var tag=e.target&&e.target.tagName;
  if(tag==='BUTTON'&&(e.key===' '||e.key==='Enter'))return;
  if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT')return;
  e.preventDefault();run(a);
});
doc.addEventListener('fullscreenchange',function(){
  var on=!!(doc.fullscreenElement||doc.webkitFullscreenElement);
  pressed(B.full,on);if(B.full)B.full.textContent=on?'전체화면 끝내기':'전체화면';
  say(on?'전체화면이에요. Esc를 누르면 나와요.':'전체화면을 끝냈어요.');fit();redrawInk();
});
window.addEventListener('resize',function(){fit();redrawInk();});
render();say('방향키나 스페이스로 화면을 넘겨요. '+describe());
})();`;
  }

  function buildStandaloneDeckHtml(scenes, options) {
    const opts = options || {};
    const title = opts.title || '수업 화면';
    const signature = opts.signature || '차이수학 원표쌤';
    const list = Array.isArray(scenes) ? scenes : [];
    const total = list.length;
    const scenesHtml = list.map((s, i) => renderSceneHtml(s, total, i, {
      signature,
      isSample: !!opts.isSample,
      eqBold: !!opts.eqBold
    })).join('');

    const toolbar =
      `<div class="w1t-bar" role="toolbar" aria-label="발표 조작">` +
      `<div class="w1t-group"><button type="button" class="w1t-btn" id="w1-prev">이전</button><span class="w1t-count" id="w1-counter" aria-hidden="true">화면 1 / ${total}</span><button type="button" class="w1t-btn primary" id="w1-next">다음</button></div>` +
      `<div class="w1t-group"><button type="button" class="w1t-btn" id="w1-smaller">글자 작게</button><span class="w1t-size" id="w1-size" aria-label="문제 글자 크기">${Math.round((opts.defaultScale || 1) * 100)}%</span><button type="button" class="w1t-btn" id="w1-bigger">글자 크게</button></div>` +
      `<div class="w1t-group"><button type="button" class="w1t-btn" id="w1-margin" aria-pressed="false">판서 여백</button><button type="button" class="w1t-btn" id="w1-cond" aria-pressed="false">조건 강조</button><button type="button" class="w1t-btn" id="w1-cover-btn" aria-pressed="false">잠깐 가리기</button><button type="button" class="w1t-btn" id="w1-ans" aria-pressed="false">정답·해설</button><button type="button" class="w1t-btn" id="w1-dark" aria-pressed="false">칠판 반전</button><button type="button" class="w1t-btn" id="w1-pen" aria-pressed="false">펜 판서</button><button type="button" class="w1t-btn" id="w1-clear-ink">판서 지우기</button><button type="button" class="w1t-btn" id="w1-full" aria-pressed="false">전체화면</button></div>` +
      `</div>`;

    const keysHint = '방향키·스페이스: 이동 · Shift+스페이스: 이전 · M 판서 여백 · H 조건 강조 · B 잠깐 가리기 · A 정답·해설 · D 칠판 반전 · P 펜 판서 · C 판서 지우기 · + / − 글자 크기 · F 전체화면 · Esc 가림/펜 해제';
    const noteText = opts.isSample
      ? `예시 데이터(직접 쓴 문항) · 인터넷 없이 열리는 수업 화면 파일입니다. 화면에 보이는 수식은 수업 화면용 표시이며 편집 가능한 한글 수식이 아닙니다.`
      : `인터넷 없이 열리는 수업 화면 파일입니다. 화면에 보이는 수식은 수업 화면용 표시이며 편집 가능한 한글 수식이 아닙니다.`;

    return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:">
<title>${esc(title)}</title>
<style>${DECK_CSS}</style>
</head>
<body>
<main class="w1d-main">
<h1 class="w1d-title">${esc(title)} · ${esc(signature)}</h1>
<p class="w1d-note">${esc(noteText)}</p>
<section class="w1f" id="w1-frame" tabindex="0" aria-roledescription="발표 화면" aria-label="수업 화면 ${total}장">
<div class="w1s-stage" id="w1-stage" data-margin="${opts.showMargin ? 'on' : 'off'}" data-cond="${opts.showCond ? 'on' : 'off'}" data-dark="${opts.darkBoard ? 'on' : 'off'}" data-pen="off">${scenesHtml}<canvas class="w1s-ink" id="w1-ink" aria-hidden="true"></canvas><div class="w1s-cover" id="w1-cover" hidden><span>잠깐, 화면을 가렸어요</span><small>B 또는 Esc를 누르면 다시 보여 줘요</small></div></div>
${toolbar}
<output class="w1t-status" id="w1-status" aria-live="polite"></output>
<p class="w1t-keys">${esc(keysHint)}</p>
</section>
<noscript><p class="w1d-note">화면 이동·확대·전체화면은 JavaScript가 필요합니다.</p></noscript>
</main>
<script>${buildDeckScript(opts)}</script>
</body>
</html>
`;
  }

  return {
    renderSceneHtml,
    buildStandaloneDeckHtml,
    DECK_CSS
  };
});
