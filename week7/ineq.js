/* 이차부등식 과제 도구. 계산과 파일 검사는 브라우저와 Node에서 함께 사용한다. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.Week7 = api; if (document.body.hasAttribute('data-level')) api.init(); }
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';
  const SIGNATURE = '차이수학 원표쌤';
  const LEVELS = ['개초보','초보','중수','고수','초고수'];
  const TITLES = ['유사문제 한 장','풀고 비교하고 설명하기','조건 바꾸며 확인하기','우리 반 과제 만들기','다음 수업에도 쓰는 과제'];
  const OPS = ['<','≤','>','≥'];
  const TYPES = {solve:'직접 풀기',compare:'조건 비교',reason:'틀린 풀이 고치기'};
  const BASE = {a:-1,r:-3,s:2,op:'≥'};
  const LIMIT = 65536;
  const clone = x => JSON.parse(JSON.stringify(x));
  const esc = x => String(x ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num = n => { if(Object.is(n,-0))n=0; if(Number.isInteger(n))return String(n).replace(/-/g,'−'); const d=Number.isInteger(n*2)?2:4, k=Math.round(n*d); return (k<0?'−':'')+Math.abs(k)+'/'+d; }; // 반정수·4분의 값은 분수로
  const math = s => esc(s).replace(/x/g,'<i>x</i>');
  const bytes = s => new TextEncoder().encode(s).length;
  function keys(o, fields, label) {
    if (!o || typeof o!=='object' || Array.isArray(o) || Object.keys(o).length!==fields.length || fields.some(k=>!Object.hasOwn(o,k))) throw Error(label+'의 필드와 형식을 확인해 주세요.');
  }
  function text(s,max,label,empty=false) {
    if(typeof s!=='string'||s.length>max||(!empty&&!s.trim()))throw Error(`${label}: ${empty?'0':'1'}~${max}자로 입력해 주세요.`);
  }
  function params(p) {
    keys(p,['a','r','s','op'],'조건');
    if(![-3,-2,-1,1,2,3].includes(p.a)||!Number.isInteger(p.r)||!Number.isInteger(p.s)||p.r< -4||p.s>4||p.r>=p.s||!OPS.includes(p.op)) throw Error('a는 0을 뺀 −3~3, 두 근은 −4~4의 정수로 왼쪽 근보다 오른쪽 근이 커야 합니다.');
    return p;
  }
  const value = (p,x) => p.a*(x-p.r)*(x-p.s);
  function derive(p) {
    params(p);
    return {inner:(p.a>0)===(p.op==='<'||p.op==='≤'),closed:p.op==='≤'||p.op==='≥',r:p.r,s:p.s};
  }
  function contains(d,x) {
    return d.inner ? (d.closed?x>=d.r&&x<=d.s:x>d.r&&x<d.s) : (d.closed?x<=d.r||x>=d.s:x<d.r||x>d.s);
  }
  function solution(p) {
    const d=derive(p),l=d.closed?'≤':'<',g=d.closed?'≥':'>';
    return d.inner?`${num(p.r)}${l}x${l}${num(p.s)}`:`x${l}${num(p.r)} 또는 x${g}${num(p.s)}`;
  }
  function expression(p) {
    params(p);
    const factor = r => r===0?'x':`(x${r>0?'−':'+'}${Math.abs(r)})`;
    const fs=[p.r,p.s].sort((u,v)=>(u!==0)-(v!==0)); // 근이 0이면 x를 앞에: −3x(x+2)
    return (p.a===1?'':p.a===-1?'−':num(p.a))+factor(fs[0])+factor(fs[1]);
  }
  const inequality = p => expression(p)+p.op+'0';
  const toggle = p => ({...p,op:({'<':'≤','≤':'<','>':'≥','≥':'>'})[p.op]});
  function checks(p) {
    const mid=p.s-p.r>=2?p.r+1:(p.r+p.s)/2; // 사이에 정수가 있으면 정수로 대입
    return [p.r-1,mid,p.s+1,p.r,p.s].map(x=>({x,y:value(p,x)}));
  }
  function explanation(p) {
    const d=derive(p),v=checks(p);
    return [
      `f(x)=${expression(p)}에서 두 근은 x=${num(p.r)}, x=${num(p.s)}입니다.`,
      `두 근 바깥과 사이에 대입하면 ${v.slice(0,3).map(v=>`f(${num(v.x)})=${num(v.y)}`).join(', ')}입니다. 바깥은 ${p.a>0?'양수':'음수'}, 사이는 ${p.a>0?'음수':'양수'}입니다.`,
      `f(x)${p.op}0을 만족하는 ${d.inner?'두 근 사이':'두 근 바깥'}를 고릅니다.`,
      `두 근에서는 함숫값이 0입니다. ${d.closed?'등호가 있으므로 두 근을 해에 포함합니다.':'등호가 없으므로 두 근을 해에 포함하지 않습니다.'}`,
      `따라서 해는 ${solution(p)}입니다.`
    ];
  }
  function numberLine(p) {
    const d=derive(p),lo=p.r-2,hi=p.s+2,x=n=>40+(n-lo)/(hi-lo)*520,L=x(p.r),R=x(p.s);
    const line=(a,b)=>`<path d="M${a} 90H${b}" class="selected-range"/>`;
    return `<figure class="number-figure"><svg class="number-line" viewBox="0 0 600 150" role="img" aria-label="해의 수직선"><title>${esc('해의 수직선: '+solution(p))}</title><path class="axis" d="M24 90H576M24 90l9 -5m-9 5l9 5M576 90l-9 -5m9 5l-9 5"/>${d.inner?line(L,R):line(25,L)+line(R,575)}${[p.r-1,(p.r+p.s)/2,p.s+1].map((n,i)=>`<text x="${x(n)}" y="36" text-anchor="middle">${checks(p)[i].y>0?'+':'−'}</text>`).join('')}${[p.r,p.s].map(n=>`<circle class="endpoint${d.closed?' included':''}" cx="${x(n)}" cy="90" r="7"/><text x="${x(n)}" y="125" text-anchor="middle">${num(n)}</text>`).join('')}<text x="582" y="110" class="variable">x</text></svg><figcaption>${d.closed?'해에 포함하는 점(●)':'해에 포함하지 않는 점(○)'} · 굵은 선이 해의 범위입니다.</figcaption></figure>`;
  }
  function options(p) {
    const list=[solution(p),solution(toggle(p)),solution({...p,a:-p.a}),solution(toggle({...p,a:-p.a}))];
    const k=((p.a+p.r+p.s+OPS.indexOf(p.op))%4+4)%4; // 정답이 늘 ①에 오지 않게 조건마다 순서를 돌린다
    return list.slice(k).concat(list.slice(0,k));
  }
  function problemText(q) {
    const main=math(inequality(q.params));
    if(q.type==='compare')return `${main}과 ${math(inequality(toggle(q.params)))}의 해를 각각 쓰고, 달라지는 점을 설명하세요.`;
    if(q.type==='reason')return `${main}의 해를 “${math(solution(toggle(q.params)))}”라고 쓴 풀이가 있습니다. 두 근의 포함 여부를 확인해 해를 고치고 이유를 설명하세요.`;
    return `${main}의 해를 구하고 수직선에 나타내세요.`;
  }
  function question(id,type,p=BASE) { return {id,type,params:{...p},note:'',checked:false}; }
  function bundle(practice='basic') {
    return [question('q1','solve'),question('q2',practice==='basic'?'solve':'compare',{...BASE,op:'>'}),question('q3',practice==='basic'?'compare':'reason',{a:2,r:-2,s:3,op:'≤'})];
  }
  function defaults(level=5) {
    const questions=level===1||level===3?[question('q1','solve')]:level===2?[question('q1','solve'),question('q2','compare'),question('q3','reason',{...BASE,op:'>'})]:bundle();
    return {version:1,subject:'quadratic-practice',nickname:SIGNATURE,title:TITLES[level-1],instructions:'두 근의 바깥과 사이에 값을 넣어 부호를 확인하고, 두 근을 해에 포함하는지 설명해 보세요.',practice:'basic',reviewDate:'',questions};
  }
  function date(s) {
    if(s==='')return;
    if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s<'2000-01-01'||s>'2100-12-31'||new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s)throw Error('복습 날짜는 2000~2100년의 실제 날짜로 입력해 주세요.');
  }
  function validate(s) {
    keys(s,['version','subject','nickname','title','instructions','practice','reviewDate','questions'],'과제');
    if(s.version!==1||s.subject!=='quadratic-practice')throw Error('version=1, subject=quadratic-practice 파일만 불러올 수 있습니다.');
    text(s.nickname,40,'별명');text(s.title,100,'제목');text(s.instructions,1000,'안내');
    if(!['basic','explain'].includes(s.practice))throw Error('연습 종류를 확인해 주세요.');
    if(typeof s.reviewDate!=='string')throw Error('복습 날짜 형식을 확인해 주세요.');date(s.reviewDate);
    if(!Array.isArray(s.questions)||s.questions.length<1||s.questions.length>9)throw Error('문제는 1~9개를 담아 주세요.');
    const ids=new Set();
    s.questions.forEach(q=>{keys(q,['id','type','params','note','checked'],'문제');if(typeof q.id!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/.test(q.id)||ids.has(q.id))throw Error('문제 ID는 40자 이내이며 서로 달라야 합니다.');ids.add(q.id);if(!Object.hasOwn(TYPES,q.type))throw Error('문제 유형을 확인해 주세요.');params(q.params);text(q.note,1000,'교사 메모',true);if(typeof q.checked!=='boolean')throw Error('확인 체크 형식을 확인해 주세요.');});
    return s;
  }
  function encode(s) { validate(s);const raw=JSON.stringify(s,null,2);if(bytes(raw)>LIMIT)throw Error('원본 파일은 64KB 이하여야 합니다.');return raw; }
  function decode(raw) {
    if(typeof raw!=='string'||bytes(raw)>LIMIT)throw Error('원본 파일은 64KB 이하여야 합니다.');
    let s;try{s=JSON.parse(raw.replace(/^\uFEFF/,''));}catch{throw Error('JSON 문법을 확인해 주세요.');}return clone(validate(s));
  }
  function load(raw) {const s=decode(raw);s.questions.forEach(q=>q.checked=false);return s;}
  function canExport(s,level) {try{validate(s);return level<4||s.questions.length>=3&&s.questions.every(q=>q.checked);}catch{return false;}}
  function updateParams(s,index,p) {params(p);s.questions[index].params={...p};s.questions[index].checked=false;return {selection:null,revealed:false};}
  const SHEET_CSS=`:root{color-scheme:light;--surface:#fff;--ink:#15261f;--accent:#1e6a4c;--line:#b7c5bd}*{box-sizing:border-box}body{margin:0;background:#fff;color:var(--ink);font:17px/1.8 'Malgun Gothic',sans-serif;overflow-wrap:anywhere}main{max-width:850px;margin:auto;padding:32px 20px}header{border-bottom:2px solid var(--accent);margin-bottom:24px}h1{font-size:28px}article{padding:16px 0;border-bottom:1px solid var(--line);break-inside:avoid}.formula{font-family:Consolas,serif;font-size:1.15em}i,.variable{font-family:Georgia,serif;font-style:italic}.blank{min-height:100px;border-bottom:1px solid var(--line)}.number-line{display:block;width:100%;max-width:600px;color:var(--ink)}.axis{stroke:currentColor;fill:none}.selected-range{stroke:var(--accent);stroke-width:7;fill:none}.endpoint{stroke:var(--accent);stroke-width:3;fill:#fff}.endpoint.included{fill:var(--accent)}figure{margin:16px 0}figcaption{font-size:14px}.memo{white-space:pre-wrap}.choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}@media(max-width:500px){.choices{grid-template-columns:1fr}main{padding:20px 16px}}@media print{main{padding:0}article{break-inside:avoid}h1{font-size:22px}}`;
  function teacherAnswer(q) {
    const ps=q.type==='compare'?[q.params,toggle(q.params)]:[q.params];
    return ps.map(p=>`<section class="solution"><h4 class="formula">${math(inequality(p))} → ${math(solution(p))}</h4>${numberLine(p)}<ol>${explanation(p).map(x=>`<li>${math(x)}</li>`).join('')}</ol><p>검산: ${checks(p).map(v=>math(`f(${num(v.x)})=${num(v.y)}`)).join(', ')}</p></section>`).join('')+(q.type==='compare'?'<p>부호를 확인할 구간은 같고, 두 근의 포함 여부가 달라집니다.</p>':'')+(q.type==='reason'?'<p>제시한 풀이에서는 등호 유무를 잘못 보았습니다.</p>':'');
  }
  function sheetBody(s,teacher=false,level=5) {
    return `<header><p>7주차 · ${esc(s.nickname)}</p><h1>${esc(s.title)}</h1><p class="memo">${esc(s.instructions)}</p>${s.reviewDate?`<p>다시 풀어 볼 날짜: ${esc(s.reviewDate)} (날짜 표시만 합니다.)</p>`:''}<p>2022 개정 공통수학1 [10공수1-02-11] · 서로 다른 두 정수 근만 다룹니다. 중근·허근은 다루지 않습니다.</p></header>${s.questions.map((q,i)=>`<article><h3>${i+1}. ${esc(TYPES[q.type])}</h3><p class="formula">${problemText(q)}</p>${!teacher&&level===1?`<div class="choices">${options(q.params).map((t,j)=>`<p>${['①','②','③','④'][j]} ${math(t)}</p>`).join('')}</div>`:''}${teacher?`<h3>정답 · ${math(solution(q.params))}</h3>${teacherAnswer(q)}<p class="memo">교사 메모: ${esc(q.note)}</p>`:`<p>풀이를 적어 보세요.</p><div class="blank"></div><p>왜 이 범위가 되는지 이유를 적어 보세요.</p><div class="blank"></div>`}</article>`).join('')}<footer><p>가상 예시 · 실제 학생 정보 없음</p></footer>`;
  }
  function exportHTML(s,teacher=false,level=5) {
    validate(s);
    return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>${esc(s.title)} ${teacher?'교사용 해설':'학생 과제'}</title><style>${SHEET_CSS}</style></head><body><main>${sheetBody(s,teacher,level)}</main></body></html>`;
  }
  function init() {
    const level=Number(document.body.dataset.level),$=id=>document.getElementById(id);
    let state=defaults(level),selection=null,revealed=false,valid=true,nextId=10;
    state.instructions='두 근의 바깥과 사이에 값을 넣어 부호를 확인하고, 두 근을 해에 포함하는지 설명해 보세요.';
    const notify=message=>{$('status').textContent=message;};
    function fields() {for(const k of ['nickname','title','instructions','practice','reviewDate'])$(k).value=state[k];}
    function revealReset() {selection=null;revealed=false;$('answer').hidden=true;$('teacher-output').open=false;$('check-answer').setAttribute('aria-expanded','false');}
    function syncExports() {
      let ok=false;try{validate(state);ok=valid;}catch{}
      const allowed=ok&&canExport(state,level);
      for(const id of ['save-student','copy-student','save-teacher','copy-teacher','manual-student','manual-teacher','print-student','print-teacher'])$(id).disabled=!allowed;
      $('export-status').textContent=level>=4?`${state.questions.length}/9문제 · ${state.questions.filter(q=>q.checked).length}개 확인. 3문제 이상, 모두 확인하면 HTML을 저장할 수 있어요.`:'';
      $('student-preview').innerHTML=ok?sheetBody(state,false,level):'<p>입력한 내용을 확인해 주세요.</p>';
      $('teacher-preview').innerHTML=ok?sheetBody(state,true,level):'';
    }
    function renderExercise() {
      const q=state.questions[0];
      $('problem').innerHTML=level===2?state.questions.map((q,i)=>`<article><h3>${i+1}. ${TYPES[q.type]}</h3><p class="formula">${problemText(q)}</p><div class="field"><label for="work-${i}">풀이와 이유</label><textarea id="work-${i}" rows="4"></textarea></div></article>`).join(''):`<p class="formula">${problemText(q)}</p><fieldset><legend>해를 골라 보세요.</legend>${options(q.params).map((t,i)=>`<label class="choice" for="choice-${i}"><input id="choice-${i}" type="radio" name="answer-choice" value="${i}"><span>${math(t)}</span></label>`).join('')}</fieldset>`;
      $('answer').innerHTML=state.questions.map(teacherAnswer).join('');
      syncExports();
    }
    const paramSelect=(id,name,values,current)=>`<div class="field"><label for="${id}">${name}</label><select id="${id}" data-key="${id.split('-').at(-1)}">${values.map(v=>`<option value="${esc(v)}"${v===current?' selected':''}>${esc(typeof v==='number'?num(v):v)}</option>`).join('')}</select></div>`;
    function conditionControls(p,prefix) {
      return paramSelect(prefix+'-a','최고차항 계수 a',[-3,-2,-1,1,2,3],p.a)+paramSelect(prefix+'-r','왼쪽 근 r',[-4,-3,-2,-1,0,1,2,3],p.r)+paramSelect(prefix+'-s','오른쪽 근 s',[-3,-2,-1,0,1,2,3,4],p.s)+paramSelect(prefix+'-op','부등호',OPS,p.op);
    }
    function renderEditor(focusId) {
      $('questions').innerHTML=state.questions.map((q,i)=>`<article class="question-editor" data-index="${i}"><div class="row"><h3>${i+1}. ${TYPES[q.type]}</h3><button id="up-${q.id}" class="btn" data-action="up" ${i===0?'disabled':''} aria-label="${i+1}번 위로">위로</button><button id="down-${q.id}" class="btn" data-action="down" ${i===state.questions.length-1?'disabled':''} aria-label="${i+1}번 아래로">아래로</button><button id="delete-${q.id}" class="btn btn-danger" data-action="delete">삭제</button></div><div class="conditions">${conditionControls(q.params,q.id)}${paramSelect(q.id+'-type','문제 유형',Object.keys(TYPES),q.type).replace(/>solve</g,'>직접 풀기<').replace(/>compare</g,'>조건 비교<').replace(/>reason</g,'>틀린 풀이 고치기<')}</div><p class="formula">${problemText(q)}</p><details><summary>교사용 계산 확인</summary>${teacherAnswer(q)}</details><div class="field"><label for="memo-${q.id}">교사 메모 (1000자 이내)</label><textarea id="memo-${q.id}" data-memo maxlength="1000">${esc(q.note)}</textarea></div><label class="choice" for="checked-${q.id}"><input id="checked-${q.id}" data-checked type="checkbox"${q.checked?' checked':''}>이 문제의 계산과 문장을 확인했어요.</label></article>`).join('');
      $('add-question').disabled=state.questions.length>=9;
      try{validate(state);valid=true;}catch{valid=false;}
      syncExports();if(focusId)$(focusId)?.focus();
    }
    function renderAll() {
      if(level>=4)renderEditor();else{ $('conditions').innerHTML=conditionControls(state.questions[0].params,'current');renderExercise(); }
      fields();
    }
    function safe(action) {
      try {
        action();validate(state);
        const prefixes=level>=4?state.questions.map(q=>q.id):level===1||level===3?['current']:[];
        for(const prefix of prefixes){const p={};for(const k of ['a','r','s','op'])p[k]=k==='op'?$(prefix+'-'+k).value:Number($(prefix+'-'+k).value);params(p);}
        valid=true;notify('');
      } catch(e){valid=false;notify(e.message);}
      syncExports();
    }
    for(const k of ['nickname','title','instructions','reviewDate'])$(k).addEventListener('input',()=>safe(()=>{state[k]=$(k).value;}));
    $('conditions').addEventListener('change',e=>{
      if(!e.target.dataset.key)return;
      revealReset();const p={};for(const k of ['a','r','s','op'])p[k]=k==='op'?$('current-'+k).value:Number($('current-'+k).value);
      safe(()=>{updateParams(state,0,p);renderExercise();});
      if(!valid){$('problem').innerHTML='<p>두 근의 순서를 확인해 주세요.</p>';$('answer').innerHTML='';}
    });
    $('problem').addEventListener('change',e=>{if(e.target.name==='answer-choice'){selection=Number(e.target.value);revealed=false;$('answer').hidden=true;$('check-answer').setAttribute('aria-expanded','false');}});
    $('check-answer').addEventListener('click',()=>{if(!valid)return;if(level!==2&&selection===null){notify('먼저 해를 골라 주세요.');return;}revealed=true;$('answer').hidden=false;$('check-answer').setAttribute('aria-expanded','true');notify(level===2?'풀이와 이유를 교사용 해설과 비교해 보세요.':options(state.questions[0].params)[selection]===solution(state.questions[0].params)?'고른 해가 맞아요. 두 근을 포함하는 이유도 확인해 보세요.':'고른 해와 해설을 비교해 보세요. 부호와 등호를 차례로 확인하세요.');});
    $('practice').addEventListener('change',()=>{state.practice=$('practice').value;state.questions=bundle(state.practice);valid=true;notify('선택한 연습 3문제를 새로 넣었어요. 확인 체크를 다시 해 주세요.');renderEditor();});
    $('add-question').addEventListener('click',()=>{if(state.questions.length>=9)return;let id;do{id='q'+nextId++;}while(state.questions.some(q=>q.id===id));state.questions.push(question(id,'solve'));renderEditor('checked-'+id);});
    $('questions').addEventListener('click',e=>{
      const button=e.target.closest('[data-action]');if(!button)return;
      const i=Number(button.closest('[data-index]').dataset.index),action=button.dataset.action;
      if(action==='delete'){state.questions.splice(i,1);renderEditor('add-question');}
      else {const j=i+(action==='up'?-1:1);if(j<0||j>=state.questions.length)return;[state.questions[i],state.questions[j]]=[state.questions[j],state.questions[i]];renderEditor(`${action}-${state.questions[j].id}`);}
    });
    $('questions').addEventListener('input',e=>{if(!e.target.hasAttribute('data-memo'))return;const q=state.questions[Number(e.target.closest('[data-index]').dataset.index)];q.note=e.target.value;q.checked=false;$('checked-'+q.id).checked=false;syncExports();});
    $('questions').addEventListener('change',e=>{
      const row=e.target.closest('[data-index]');if(!row)return;const i=Number(row.dataset.index),q=state.questions[i];
      if(e.target.hasAttribute('data-checked')){q.checked=e.target.checked;syncExports();return;}
      if(!e.target.dataset.key)return;
      q.checked=false;$('checked-'+q.id).checked=false;
      // Gather every select so an invalid pair of roots can be corrected without retaining stale values.
      const p={};for(const k of ['a','r','s','op'])p[k]=k==='op'?$(q.id+'-'+k).value:Number($(q.id+'-'+k).value);
      safe(()=>{params(p);q.params=p;q.type=$(q.id+'-type').value;renderEditor(e.target.id);});
    });
    for(const audience of ['student','teacher']) {
      const teacher=audience==='teacher',output=()=>{if(!valid||!canExport(state,level)){notify('3문제 이상을 담고 모든 문제를 확인해 주세요.');return null;}return exportHTML(state,teacher,level);};
      $('save-'+audience).addEventListener('click',()=>{const raw=output();if(raw)Lab.save(`week7-l${level}-${audience}.html`,raw,'text/html;charset=utf-8');});
      $('copy-'+audience).addEventListener('click',e=>{const raw=output();if(raw)Lab.copy(raw,e.target);});
      $('manual-'+audience).addEventListener('click',()=>{const raw=output();if(raw)Lab.showText('전체 내용을 직접 선택해 복사하세요',raw);});
      $('print-'+audience).addEventListener('click',()=>{if(output()){document.body.dataset.print=audience;$(audience+'-output').open=true;Lab.print();}});
    }
    function applyRaw(raw) {
      try {const candidate=load(raw);state=candidate;valid=true;revealReset();renderAll();notify('불러왔어요. 모든 문제의 확인 체크를 해제했으니 다시 확인해 주세요.');}
      catch(e){notify('불러오기 거부: '+e.message);}
    }
    $('save-json').addEventListener('click',()=>{try{if(!valid)throw Error('입력한 조건을 먼저 고쳐 주세요.');Lab.save('week7-practice.json',encode(state),'application/json');}catch(e){notify(e.message);}});
    $('load-text').addEventListener('click',()=>applyRaw($('json-text').value));
    $('load-file').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;if(file.size>LIMIT){notify('불러오기 거부: 원본 파일은 64KB 이하여야 합니다.');e.target.value='';return;}try{applyRaw(await file.text());}catch{notify('파일을 읽지 못했어요. JSON 내용을 붙여 넣어 주세요.');}e.target.value='';});
    $('store-save').addEventListener('click',()=>{try{if(!valid)throw Error('입력한 조건을 먼저 고쳐 주세요.');const raw=encode(state);notify(Lab.store.set('week7-practice',raw)?'이 브라우저에 저장했어요. 다른 기기로 옮기려면 JSON도 저장해 주세요.':'브라우저 저장이 막혔어요. JSON 파일로 저장해 주세요.');}catch(e){notify(e.message);}});
    $('store-load').addEventListener('click',()=>{const raw=Lab.store.get('week7-practice',null);if(raw===null)notify('이 브라우저에 저장한 과제가 없어요.');else applyRaw(raw);});
    document.querySelectorAll('[data-level-min]').forEach(el=>el.hidden=level<Number(el.dataset.levelMin));
    $('exercise').hidden=level>=4;$('condition-section').hidden=level!==1&&level!==3;
    renderAll();
    const ui={getState:()=>clone({state,selection,revealed,valid}),load:applyRaw};
    api.ui=ui;
  }
  const api={SIGNATURE,LEVELS,TITLES,OPS,TYPES,BASE,LIMIT,params,num,derive,contains,value,solution,expression,inequality,toggle,checks,explanation,numberLine,options,problemText,bundle,defaults,validate,encode,decode,load,canExport,updateParams,sheetBody,exportHTML,SHEET_CSS,init};
  return api;
});
