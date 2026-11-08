/* 화면과 편집 상태만 담당한다. 수학·파일 검사·출력은 Week8을 함께 쓴다. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./ineq.js'));
  else {root.Week8Lab=factory(root.Week8);if(!document.body.hasAttribute('data-level'))root.Week8Lab.init(0);}
})(typeof window==='undefined'?globalThis:window,function(Q){
  'use strict';
  const labels=['풀기','자기 점검·등호 비교','조건 바꾸기·과제 담기','반 묶음·번호별 변형본','원본·복습판·누적 테스트'];
  const quick=['종이에 풀이를 쓰고 사진으로 보내 주세요.','두 근을 해에 포함하는지 이유를 한 문장으로 적어 주세요.','다음 수업 전에 풀고, 헷갈리는 문제에 표시해 주세요.'];
  const ideas=[];
  const clone=x=>JSON.parse(JSON.stringify(x));
  function create(){return Q.defaults(5);}
  function init(level=0){
    const $=id=>document.getElementById(id),esc=Lab.esc,math=s=>esc(s).replace(/x/g,'<i>x</i>'),integrated=level===0;
    let state=Q.defaults(level||5),step=level||1,current={...(level===1?state.questions[0].params:Q.BASE)},valid=true;
    let basket=[],selection=null,revealed=false,nextId=10,variants=null,variantsReviewed=false,pastSource=null;
    const classes=[{id:'class1',name:'A반',state}];let activeClass='class1';
    const meta=Q.defaults(2).questions;
    const tell=(message,error=false)=>{$('status').textContent=message;$('status').classList.toggle('error',error);};
    const select=(id,label,values,v,key)=>`<div class="field"><label for="${id}">${label}</label><select id="${id}" data-key="${key}">${values.map(x=>`<option value="${esc(x)}"${x===v?' selected':''}>${esc(typeof x==='number'?Q.num(x):Q.TYPES[x]||x)}</option>`).join('')}</select></div>`;
    const controls=(p,prefix)=>select(prefix+'-a','최고차항 계수 a',[-3,-2,-1,1,2,3],p.a,'a')+select(prefix+'-r','왼쪽 근 r',[-4,-3,-2,-1,0,1,2,3],p.r,'r')+select(prefix+'-s','오른쪽 근 s',[-3,-2,-1,0,1,2,3,4],p.s,'s')+select(prefix+'-op','부등호',Q.OPS,p.op,'op');
    const read=p=>Object.fromEntries(['a','r','s','op'].map(k=>[k,k==='op'?$(p+'-'+k).value:Number($(p+'-'+k).value)]));
    const answer=p=>`<h3 class="formula">해: ${math(Q.solution(p))}</h3>${Q.numberLine(p)}<ol>${Q.explanation(p).map(s=>`<li>${math(s)}</li>`).join('')}</ol><p>검산: ${Q.checks(p).map(v=>math(`f(${Q.num(v.x)})=${Q.num(v.y)}`)).join(', ')}</p>`;
    const heading=(n,title,description)=>`<header class="card-heading"><span class="step-label">${integrated?n+'단계':Q.LEVELS[level-1]}</span><h1 id="heading-${n}" tabindex="-1">${title}</h1><p>${description}</p></header>`;
    const actions=(prefix,caption)=>`<section class="export-group"><h2>${caption}</h2><div class="export-actions">${['student','teacher'].map(a=>`<button id="${prefix}-${a}" type="button" data-export>${a==='student'?'학생용':'교사용'} HTML 저장</button>`).join('')}</div></section>`;
    $('lesson').innerHTML=`
      <div class="lesson-meta"><span id="signature">차이수학 원표쌤</span><span class="demo-badge">가상 예시</span></div>
      <details class="settings"><summary>별명과 과제 안내 바꾸기</summary>
        <div class="field"><label for="nickname">선생님 별명 (40자 이내)</label><input id="nickname" maxlength="40"></div>
        <div class="field"><label for="title">과제 제목 (100자 이내)</label><input id="title" maxlength="100"></div>
        <div class="field"><label for="instructions">학생에게 줄 안내 (1000자 이내)</label><textarea id="instructions" rows="3" maxlength="1000"></textarea></div>
        <p class="hint">빠른 안내를 누른 뒤 고쳐 쓸 수 있어요.</p><div class="quick-row">${quick.map((t,i)=>`<button id="quick-${i}" type="button">${['풀이 사진 안내','이유 설명 안내','다음 수업 안내'][i]}</button>`).join('')}</div>
      </details>
      <section id="step-1" class="step-card">${heading(1,level===1?Q.TITLES[0]:'먼저 한 문제 풀어 봐요.','두 근 바깥과 사이의 부호를 보고, 등호를 확인해요.')}
        <p id="baseline-label" class="hint">${level===1?`기준 문제 <span class="formula">${math(Q.inequality(Q.BASE))}</span>에서 숫자를 바꿨어요.`:'기준 문제'}</p>
        <div id="l1-controls" class="conditions" ${level===1?'':'hidden'}></div>
        <div id="baseline-problem" class="hero-formula"></div><div id="baseline-choices"></div>
        <button id="check-baseline" class="primary wide" aria-expanded="false" aria-controls="baseline-answer">확인하고 해설 보기</button><p id="baseline-status" class="feedback" role="status"></p><div id="baseline-answer" class="answer" hidden></div>
      </section>
      <section id="step-2" class="step-card" hidden>${heading(2,Q.TITLES[1],'풀고, 등호를 비교하고, 잘못 쓴 해를 고쳐 보세요.')}
        <div id="meta-problems">${meta.map((q,i)=>`<article class="meta-question"><h2>${i+1}. ${Q.TYPES[q.type]}</h2><p class="formula">${Q.problemText(q)}</p><div class="field"><label for="work-${i}">풀이</label><textarea id="work-${i}" rows="3"></textarea></div><div class="field"><label for="why-${i}">이유</label><textarea id="why-${i}" rows="2"></textarea></div>${Q.selfCheck('self-'+i)}</article>`).join('')}</div>
        <p class="hint">자기 점검과 풀이 입력은 이 화면에서만 사용해요. 저장하거나 수집하지 않아요.</p>
        <details id="meta-answers"><summary>교사용 해설과 다시 짚을 곳</summary>${Q.sheetBody({...state,questions:meta},true,2)}</details>
      </section>
      <section id="step-3" class="step-card" hidden>${heading(3,Q.TITLES[2],'조건을 바꾸고, 다음 수업에 쓸 문제를 골라 담아요.')}
        <div id="current-controls" class="conditions"></div><p id="current-error" class="feedback error" role="status"></p><div id="current-problem" class="hero-formula compact"></div><div id="current-choices"></div>
        <button id="check-current" class="primary wide" aria-expanded="false" aria-controls="current-answer">확인하고 해설 보기</button><p id="current-status" class="feedback" role="status"></p><div id="current-answer" class="answer" hidden></div>
        <button id="collect" class="wide">지금 조건 과제에 담기</button><div id="basket" aria-live="polite"></div><button id="clear-basket">담은 문제 비우기</button>
        <details id="week-comparison"><summary>7주차 기준 문제와 나란히 보기</summary><div class="comparison">${[{a:-1,r:-3,s:2,op:'≥'},Q.BASE].map((p,i)=>`<section><h2>${i+7}주차</h2><p class="formula">${math(Q.inequality(p))}</p><p class="formula">${math(Q.solution(p))}</p>${Q.numberLine(p)}</section>`).join('')}</div><p>7주차는 음수 계수·등호 있음, 8주차는 양수 계수·등호 없음입니다. 두 식 모두 두 근 사이가 해이며, 이번 주는 두 근을 해에 포함하지 않습니다.</p></details>
        ${integrated?'<button id="use-basket" class="wide">담은 문제를 반 묶음으로 옮기기</button>':''}
      </section>
      <section id="step-4" class="step-card" hidden>${heading(4,Q.TITLES[3],'반별로 묶고, 번호마다 숫자를 바꿔 준비해요.')}
        <div class="field"><label for="class-select">반 묶음 (최대 4개)</label><select id="class-select"></select></div><div class="field"><label for="class-name">반 이름 (40자 이내)</label><input id="class-name" maxlength="40"></div>
        <div class="row"><button id="class-add">새 반 묶음</button><button id="class-copy">묶음 복제</button><button id="class-rename">이름 바꾸기</button><button id="class-delete" class="danger">이 묶음 삭제</button></div>
        <p class="hint">반마다 위의 ‘별명과 과제 안내 바꾸기’에서 안내를 고쳐 주세요. 반 묶음은 현재 화면에서만 보관해요. 원본 JSON은 선택한 반만 저장해요.</p>
        <div id="class-delete-check" class="inline-confirm" hidden><p>이 반 묶음을 삭제할까요?</p><button id="class-delete-yes" class="danger">삭제하기</button><button id="class-delete-no">취소</button></div>
        <div class="field"><label for="practice">새 묶음으로 바꾸기 (현재 문제 교체)</label><select id="practice"><option value="basic">기본 연습 · 풀기 2 + 비교 1</option><option value="explain">설명 연습 · 풀기·비교·이유 각 1</option></select></div>
        <div id="questions"></div><button id="add-question" class="wide">문제 추가 (최대 9개)</button><p class="hint">3문제 이상, 모두 확인한 뒤 저장해요. 학생을 자동으로 분류하지 않아요.</p>
        <details id="variant-tools"><summary>번호별 변형본 만들기</summary><div class="conditions"><div class="field"><label for="student-count">학생 수 (2~30)</label><input id="student-count" type="number" min="2" max="30" value="10"></div><div class="field"><label for="variant-seed">시드 (같으면 같은 결과)</label><input id="variant-seed" maxlength="80" value="week8-A"></div></div><button id="generate-variants" class="wide">번호별 변형본 만들기</button><p id="variant-status" class="hint" role="status"></p><details id="variant-preview"><summary>변형본 계산과 문장 확인</summary><div id="variant-content"></div></details><label class="check-row" for="variants-reviewed"><input id="variants-reviewed" type="checkbox">변형본의 계산과 문장도 확인했어요.</label>${actions('variant-save','번호별 한 파일로 저장')}</details>
      </section>
      <section id="step-5" class="step-card" hidden>${heading(5,Q.TITLES[4],'지난 원본을 열고, 복습판과 누적 테스트로 이어 가요.')}
        <p id="review-round" class="review-label"></p><div class="field"><label for="reviewDate">다시 풀어 볼 날짜</label><input id="reviewDate" type="date" min="2000-01-01" max="2100-12-31"></div><p class="hint">날짜만 표시해요. 알림이나 예약은 만들지 않아요.</p>
        <div class="action-stack"><button id="save-json" class="primary">원본 JSON 저장</button><button id="copy-json">원본 JSON 복사</button><button id="manual-json">원본 직접 선택해 복사</button><button id="save-legacy">7주차 호환 JSON 저장</button><button id="store-save">이 브라우저에 저장</button><button id="store-load">브라우저에서 불러오기</button></div>
        <div class="field"><label for="load-file">7·8주차 JSON 파일 불러오기 (최대 64KB)</label><input id="load-file" type="file" accept=".json,application/json"></div><div class="field"><label for="json-text">JSON 전체 붙여 넣기</label><textarea id="json-text" rows="5" maxlength="65536"></textarea></div><button id="load-text">붙여 넣은 원본 불러오기</button><p class="hint">불러오면 현재 반의 과제를 교체하고 확인 체크를 해제해요. 8주차 복습 이력을 7주차에서 쓰려면 ‘7주차 호환 JSON’을 저장해 주세요.</p>
        <div class="conditions"><div class="field"><label for="review-stamp">복습판을 만든 날짜</label><input id="review-stamp" type="date" min="2000-01-01" max="2100-12-31"></div><div class="field"><label for="review-seed">복습·누적 테스트 시드</label><input id="review-seed" value="week8-review" maxlength="80"></div></div><button id="make-review" class="wide">복습판 만들기 (회차 +1)</button><ol id="review-log" class="hint"></ol>
        <details id="cumulative-tools"><summary>누적 테스트 만들기</summary><p class="hint">직전 원본에서 남길 문제를 직접 고르세요. 새 문제와 합쳐 최대 9개예요.</p><div id="past-questions"></div><div class="field"><label for="new-count">새 변형 문제 수 (1~9)</label><input id="new-count" type="number" min="1" max="9" value="3"></div><button id="make-cumulative" class="wide">고른 문제 + 새 문제로 만들기</button></details>
        <details id="review-editor"><summary>현재 묶음 편집·확인</summary><div id="review-questions"></div></details>
      </section>
      <p id="status" class="feedback" role="status" aria-live="polite"></p><p id="export-status" class="hint" role="status"></p>
      <section class="sheet-tools"><h2>수업에 쓸 파일 준비</h2><p class="hint">학생에게는 학생용 HTML만 전해 주세요. 제작 화면에는 교사용 해설도 있어요.</p>
        ${['student','teacher'].map(a=>`<details id="${a}-output"><summary>${a==='student'?'학생용 과제':'교사용 해설'} 미리보기·저장</summary><div class="export-actions">${[['save','HTML 저장'],['copy','HTML 복사'],['manual','직접 선택해 복사'],['print','인쇄']].map(([k,t])=>`<button id="${k}-${a}" data-export>${t}</button>`).join('')}</div><div id="${a}-preview" class="sheet"></div></details>`).join('')}
        <p class="hint">자동 복사가 안 되면 열리는 글을 직접 선택해 복사하세요. 저장한 파일을 브라우저에서 열면 인쇄할 수 있어요.</p>
      </section>
      <p class="curriculum">2022 개정 공통수학1 [10공수1-02-11]. 서로 다른 두 정수 근만 다루며 중근·허근은 다루지 않습니다.</p><p class="privacy">가상 예시 · 실제 학생 정보 없음. 학생의 제출·점수를 자동 수집하지 않아요.</p>`;

    function fields(){for(const k of ['nickname','title','instructions','practice','reviewDate'])$(k).value=state[k];$('review-stamp').value=new Date().toLocaleDateString('sv-SE');}
    function invalidate(){variants=null;variantsReviewed=false;$('variants-reviewed').checked=false;$('variant-content').innerHTML='';$('print-sheet').hidden=true;$('print-sheet').innerHTML='';}
    function context(){
      if(step===1)return {s:{...state,questions:[{id:'single',type:'solve',params:current,note:'',checked:false}]},level:1};
      if(step===2)return {s:{...state,questions:clone(meta)},level:2};
      if(step===3)return {s:{...state,questions:clone(basket)},level:3};
      return {s:state,level:5};
    }
    function sync(){
      classes.find(c=>c.id===activeClass).state=state;
      const c=context(),ok=(step!==1&&step!==3||valid)&&Q.canExport(c.s,c.level);
      for(const a of ['student','teacher'])for(const k of ['save','copy','manual','print'])$(k+'-'+a).disabled=!ok;
      $('export-status').textContent=step>=4?`${state.questions.length}/9문제 · ${state.questions.filter(q=>q.checked).length}개 확인. 3문제 이상, 모두 확인해야 저장할 수 있어요.`:step===3?`${basket.length}/3개 담음. 담은 문제만 저장해요.`:'학생용과 교사용을 따로 저장해요.';
      $('signature').textContent=state.nickname;$('add-question').disabled=state.questions.length>=9;
      $('class-add').disabled=$('class-copy').disabled=classes.length>=4;$('class-delete').disabled=classes.length<=1;
      $('review-round').textContent=`복습 ${state.reviewRound||0}회차 · ${state.reviewDate||'복습 날짜 미정'}`;
      $('review-log').innerHTML=(state.reviewLog||[]).map(l=>`<li>${esc(l.date)} · ${esc(l.title)}</li>`).join('');
      $('variant-status').textContent=variants?`${variants.rows.length}개 번호 · 번호마다 ${state.questions.length}문제. ${variants.repeats?'조건 범위가 부족해 일부 조건이 다른 번호와 겹쳐요.':'모든 조건이 서로 달라요.'}`:'원본을 확인한 뒤 변형본을 만들어 주세요.';
      $('variants-reviewed').disabled=!variants;
      for(const a of ['student','teacher'])$('variant-save-'+a).disabled=!variants||!variantsReviewed||!Q.canExport(state,5);
      for(const a of ['student','teacher'])if($(a+'-output').open)preview(a);
    }
    function preview(a){const c=context();try{Q.validate(c.s);$(a+'-preview').innerHTML=Q.sheetBody(c.s,a==='teacher',c.level);}catch{$(a+'-preview').textContent='입력한 내용이나 담은 문제를 확인해 주세요.';}}
    function safe(action){tell('');try{action();}catch(e){tell(e.message,true);}sync();}
    function reset(){selection=null;revealed=false;for(const p of ['baseline','current']){$(p+'-answer').hidden=true;$(p+'-answer').innerHTML='';$(p+'-status').textContent='';$(p+'-choices').querySelectorAll('input').forEach(e=>e.checked=false);$('check-'+p).setAttribute('aria-expanded','false');}for(const a of ['student','teacher'])$(a+'-output').open=false;$('print-sheet').hidden=true;$('print-sheet').innerHTML='';}
    function renderChoice(prefix){
      $(prefix+'-problem').innerHTML=math(Q.inequality(current));
      $(prefix+'-choices').innerHTML=`<fieldset><legend>해를 골라 보세요.</legend>${Q.options(current).map((t,i)=>`<label class="choice" for="${prefix}-choice-${i}"><input id="${prefix}-choice-${i}" name="${prefix}-choice" type="radio" value="${i}"><span class="choice-letter">${['①','②','③','④'][i]}</span><span>${math(t)}</span></label>`).join('')}</fieldset>`;
    }
    for(const prefix of ['baseline','current']){
      $(prefix+'-choices').addEventListener('change',e=>{selection=Number(e.target.value);revealed=false;$(prefix+'-answer').hidden=true;$(prefix+'-status').textContent='';$('check-'+prefix).setAttribute('aria-expanded','false');});
      $('check-'+prefix).addEventListener('click',()=>{
        if(!valid)return;if(selection===null){$(prefix+'-status').textContent='먼저 해를 골라 주세요.';return;}
        const correct=Q.options(current)[selection]===Q.solution(current);
        $(prefix+'-status').innerHTML=correct?'<span class="achievement" aria-hidden="true">✓</span>맞아요. 두 근을 포함하는지도 확인해요.':'부호와 등호를 차례로 확인해 보세요.';
        $(prefix+'-answer').innerHTML=answer(current);$(prefix+'-answer').hidden=false;$('check-'+prefix).setAttribute('aria-expanded','true');revealed=true;
      });
    }
    function conditionChanged(prefix){reset();const p=read(prefix);try{Q.params(p);current=p;valid=true;$('current-error').textContent='';renderChoice(step===1?'baseline':'current');}catch(e){valid=false;$('current-error').textContent=e.message;$(step===1?'baseline-problem':'current-problem').textContent='두 근의 순서를 확인해 주세요.';$(step===1?'baseline-choices':'current-choices').innerHTML='';tell(e.message,true);}sync();}
    $('l1-controls').innerHTML=controls(current,'single');$('current-controls').innerHTML=controls(current,'current');
    $('l1-controls').addEventListener('change',()=>conditionChanged('single'));$('current-controls').addEventListener('change',()=>conditionChanged('current'));
    for(const k of ['nickname','title','instructions','reviewDate'])$(k).addEventListener('input',()=>safe(()=>{state[k]=$(k).value;invalidate();Q.validate(state);}));
    quick.forEach((t,i)=>$('quick-'+i).addEventListener('click',()=>{$('instructions').value=state.instructions=t;invalidate();tell('안내를 넣었어요. 필요한 부분을 고쳐 주세요.');sync();}));
    function renderBasket(){ $('basket').innerHTML=basket.map((q,i)=>`<p>${i+1}. <span class="formula">${math(Q.inequality(q.params))}</span></p>`).join('');sync();}
    $('collect').addEventListener('click',()=>safe(()=>{if(!valid)throw Error('조건을 먼저 고쳐 주세요.');Q.collect(basket,current);renderBasket();}));
    $('clear-basket').addEventListener('click',()=>{basket=[];renderBasket();tell('담은 문제를 비웠어요.');});
    $('use-basket')?.addEventListener('click',()=>safe(()=>{if(!basket.length)throw Error('먼저 조건을 담아 주세요.');state.questions=clone(basket);invalidate();renderEditor();go(4);tell('반 묶음에 옮겼어요. 3문제를 담고 확인해 주세요.');}));
    function renderClasses(){ $('class-select').innerHTML=classes.map(c=>`<option value="${c.id}"${c.id===activeClass?' selected':''}>${esc(c.name)}</option>`).join('');$('class-name').value=classes.find(c=>c.id===activeClass).name;$('class-delete-check').hidden=true; }
    function switchClass(id){activeClass=id;state=classes.find(c=>c.id===id).state;pastSource=null;invalidate();fields();renderClasses();renderEditor();renderPast();sync();}
    $('class-select').addEventListener('change',()=>switchClass($('class-select').value));
    for(const kind of ['add','copy'])$('class-'+kind).addEventListener('click',()=>safe(()=>{
      let n=1;while(classes.some(c=>c.name==='새 반 '+n))n++;
      const c=Q.addClass(classes,kind==='copy'?state:Q.defaults(5),'새 반 '+n);switchClass(c.id);tell('반 묶음을 만들었어요. 이름과 안내를 고쳐 주세요.');
    }));
    $('class-rename').addEventListener('click',()=>safe(()=>{const name=$('class-name').value.trim();if(!name||name.length>40||classes.some(c=>c.id!==activeClass&&c.name===name))throw Error('겹치지 않는 반 이름을 1~40자로 적어 주세요.');classes.find(c=>c.id===activeClass).name=name;renderClasses();}));
    $('class-delete').addEventListener('click',()=>{if(classes.length>1)$('class-delete-check').hidden=false;});
    $('class-delete-no').addEventListener('click',()=>{$('class-delete-check').hidden=true;});
    $('class-delete-yes').addEventListener('click',()=>{if(classes.length<=1)return;classes.splice(classes.findIndex(c=>c.id===activeClass),1);switchClass(classes[0].id);tell('반 묶음을 삭제했어요.');});
    function editorHTML(prefix){return state.questions.map((q,i)=>`<article class="question-editor" data-id="${q.id}"><div class="editor-heading"><h2>${i+1}. ${esc(Q.TYPES[q.type])}</h2><span class="demo-badge">${q.checked?'확인함':'확인 전'}</span></div><div class="editor-actions"><button id="${prefix}-up-${q.id}" data-action="up" ${i===0?'disabled':''} aria-label="${i+1}번 위로">위로</button><button id="${prefix}-down-${q.id}" data-action="down" ${i===state.questions.length-1?'disabled':''} aria-label="${i+1}번 아래로">아래로</button><button id="${prefix}-delete-${q.id}" data-action="delete" class="danger">삭제</button></div><div class="conditions">${controls(q.params,prefix+'-'+q.id)}${select(prefix+'-'+q.id+'-type','문제 유형',Object.keys(Q.TYPES),q.type,'type')}</div><p class="formula">${validQuestion(q)?Q.problemText(q):'두 근의 순서를 확인해 주세요.'}</p><details><summary>교사용 계산 확인</summary>${validQuestion(q)?Q.sheetBody({...state,questions:[q]},true,5):''}</details><div class="field"><label for="${prefix}-memo-${q.id}">교사 메모 (1000자 이내)</label><textarea id="${prefix}-memo-${q.id}" data-memo maxlength="1000" rows="2">${esc(q.note)}</textarea></div><label class="check-row" for="${prefix}-checked-${q.id}"><input id="${prefix}-checked-${q.id}" data-checked type="checkbox"${q.checked?' checked':''}>계산과 문장을 확인했어요.</label></article>`).join('');}
    function validQuestion(q){try{Q.params(q.params);return true;}catch{return false;}}
    function renderEditor(focus){$('questions').innerHTML=editorHTML('edit');$('review-questions').innerHTML=editorHTML('review');sync();if(focus)$(focus)?.focus();}
    for(const [container,prefix]of [['questions','edit'],['review-questions','review']]){
      $(container).addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;const i=state.questions.findIndex(q=>q.id===b.closest('[data-id]').dataset.id),action=b.dataset.action;if(action==='delete')state.questions.splice(i,1);else{const j=i+(action==='up'?-1:1);if(j<0||j>=state.questions.length)return;[state.questions[i],state.questions[j]]=[state.questions[j],state.questions[i]];}invalidate();renderEditor();renderPast();});
      $(container).addEventListener('input',e=>{if(!e.target.hasAttribute('data-memo'))return;const q=state.questions.find(q=>q.id===e.target.closest('[data-id]').dataset.id);q.note=e.target.value;q.checked=false;for(const p of ['edit','review'])$(p+'-checked-'+q.id).checked=false;invalidate();sync();});
      $(container).addEventListener('change',e=>{const row=e.target.closest('[data-id]');if(!row)return;const i=state.questions.findIndex(q=>q.id===row.dataset.id),q=state.questions[i];safe(()=>{
        if(e.target.hasAttribute('data-checked')){q.checked=e.target.checked;if(!validQuestion(q)){q.checked=false;throw Error('두 근의 순서를 먼저 고쳐 주세요.');}}
        else if(e.target.dataset.key){q.params=read(prefix+'-'+q.id);q.type=$(prefix+'-'+q.id+'-type').value;q.checked=false;invalidate();Q.updateParams(state,i,q.params);}
      });renderEditor(e.target.id);if(!pastSource)renderPast();});
    }
    $('practice').addEventListener('change',()=>{state.practice=$('practice').value;state.questions=Q.bundle(state.practice);invalidate();pastSource=null;renderEditor();renderPast();tell('새 묶음을 넣었어요. 모든 문제를 다시 확인해 주세요.');});
    $('add-question').addEventListener('click',()=>{if(state.questions.length>=9)return;let id;do{id='q'+nextId++;}while(state.questions.some(q=>q.id===id));state.questions.push({...clone(Q.bundle()[0]),id});invalidate();renderEditor();renderPast();});
    $('generate-variants').addEventListener('click',()=>safe(()=>{
      if(!Q.canExport(state,5))throw Error('3문제 이상, 모든 문제를 먼저 확인해 주세요.');
      variants=Q.makeVariants(state,Number($('student-count').value),$('variant-seed').value);variantsReviewed=false;$('variants-reviewed').checked=false;
      $('variant-content').innerHTML=variants.rows.map(row=>`<details><summary>${row.number}번 · ${row.questions.length}문제</summary>${Q.sheetBody({...state,questions:row.questions},true,4)}</details>`).join('');
    }));
    $('variants-reviewed').addEventListener('change',()=>{variantsReviewed=$('variants-reviewed').checked;sync();});
    for(const a of ['student','teacher'])$('variant-save-'+a).addEventListener('click',()=>safe(()=>{if(!variants||!variantsReviewed||!Q.canExport(state,5))throw Error('원본과 변형본을 먼저 확인해 주세요.');Lab.save('week8-numbered-'+a+'.html',Q.variantsHTML(state,variants,a==='teacher'),'text/html;charset=utf-8');}));
    function renderPast(){const source=pastSource||state;$('past-questions').innerHTML=source.questions.map((q,i)=>`<label class="check-row" for="past-${q.id}"><input id="past-${q.id}" data-past="${q.id}" type="checkbox">${i+1}. <span class="formula">${validQuestion(q)?math(Q.inequality(q.params)):'조건 확인 필요'}</span></label>`).join('');}
    function applyRaw(raw){try{const loaded=Q.load(raw);state=loaded;pastSource=null;invalidate();reset();document.querySelectorAll('#meta-problems textarea').forEach(e=>e.value='');document.querySelectorAll('#meta-problems input').forEach(e=>e.checked=false);$('meta-answers').open=false;fields();renderEditor();renderPast();tell('불러왔어요. 모든 문제의 확인 체크를 해제했으니 다시 확인해 주세요.');return true;}catch(e){tell('불러오기 거부: '+e.message,true);return false;}}
    const raw=()=>Q.encode(state);
    $('save-json').addEventListener('click',()=>safe(()=>Lab.save('week8-practice.json',raw(),'application/json')));
    $('copy-json').addEventListener('click',e=>safe(()=>Lab.copy(raw(),e.currentTarget)));
    $('manual-json').addEventListener('click',()=>safe(()=>Lab.showText('원본 JSON 직접 선택해 복사',raw())));
    $('save-legacy').addEventListener('click',()=>safe(()=>Lab.save('week8-compatible-week7.json',Q.encode(Q.legacy(state)),'application/json')));
    $('load-text').addEventListener('click',()=>applyRaw($('json-text').value));
    $('load-file').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;if(f.size>Q.LIMIT)tell('불러오기 거부: 원본 파일은 64KB 이하여야 합니다.',true);else try{applyRaw(await f.text());}catch{tell('파일을 읽지 못했어요. JSON을 붙여 넣어 주세요.',true);}e.target.value='';});
    $('store-save').addEventListener('click',()=>safe(()=>{const text=raw();tell(Lab.store.set('week8-practice',text)?'이 브라우저에 저장했어요. 다른 기기로 옮기려면 JSON도 저장해 주세요.':'브라우저 저장이 막혔어요. JSON으로 저장해 주세요.');}));
    $('store-load').addEventListener('click',()=>{const text=Lab.store.get('week8-practice',null);if(text===null)tell('이 브라우저에 저장한 과제가 없어요.');else applyRaw(text);});
    $('make-review').addEventListener('click',()=>safe(()=>{const previous=clone(state),next=Q.review(state,$('review-seed').value,$('review-stamp').value);state=next;pastSource=previous;invalidate();fields();renderEditor();renderPast();$('review-editor').open=true;tell('복습판을 만들었어요. 바뀐 숫자와 해설을 다시 확인해 주세요.');}));
    $('make-cumulative').addEventListener('click',()=>safe(()=>{const ids=[...document.querySelectorAll('[data-past]:checked')].map(e=>e.dataset.past),source=pastSource||state;const next=Q.cumulative(source,ids,Number($('new-count').value),$('review-seed').value);next.nickname=state.nickname;next.title=state.title;next.instructions=state.instructions;next.reviewDate=state.reviewDate;if(Object.hasOwn(state,'reviewRound'))next.reviewRound=state.reviewRound;if(state.reviewLog)next.reviewLog=clone(state.reviewLog);state=next;invalidate();fields();renderEditor();$('review-editor').open=true;tell('누적 테스트를 만들었어요. 출처 표시는 교사용에만 넣어요. 모든 문제를 다시 확인해 주세요.');}));
    function output(a){const c=context();if((step===1||step===3)&&!valid||!Q.canExport(c.s,c.level))throw Error('조건과 문제 수를 확인하고 모든 문제를 검토해 주세요.');return Q.exportHTML(c.s,a==='teacher',c.level);}
    for(const a of ['student','teacher']){
      $(a+'-output').addEventListener('toggle',()=>{if($(a+'-output').open)preview(a);});
      $('save-'+a).addEventListener('click',()=>safe(()=>Lab.save('week8-'+(integrated?'lab':'l'+level)+'-'+a+'.html',output(a),'text/html;charset=utf-8')));
      $('copy-'+a).addEventListener('click',e=>safe(()=>Lab.copy(output(a),e.currentTarget)));
      $('manual-'+a).addEventListener('click',()=>safe(()=>Lab.showText('전체 내용을 직접 선택해 복사하세요',output(a))));
      $('print-'+a).addEventListener('click',()=>safe(()=>{output(a);const c=context();$('print-sheet').innerHTML=Q.sheetBody(c.s,a==='teacher',c.level);$('print-sheet').hidden=false;Lab.print();}));
    }
    function go(n,focus=true){
      const previous=step;step=integrated?Math.max(1,Math.min(5,n)):level;
      if(previous!==step){reset();if(step===1)current={...Q.BASE};else if(step===3)current=read('current');try{Q.params(current);valid=true;}catch{valid=false;}}
      document.querySelectorAll('.step-card').forEach((e,i)=>e.hidden=level===5?i!==3&&i!==4:i!==step-1);
      document.querySelectorAll('[data-step]').forEach(e=>{const on=Number(e.dataset.step)===step;if(on)e.setAttribute('aria-current','step');else e.removeAttribute('aria-current');if(e.closest('#step-dots'))e.textContent=on?'●':'○';});
      $('step-count').textContent=integrated?step+'/5':Q.LEVELS[level-1];$('nav-caption').textContent=labels[step-1];$('previous').disabled=step===1;$('next').disabled=step===5;
      if(step===1&&valid)renderChoice('baseline');if(step===3&&valid)renderChoice('current');sync();window.scrollTo(0,0);if(focus)$('heading-'+step).focus({preventScroll:true});
    }
    $('step-dots').innerHTML=labels.map((s,i)=>`<button data-step="${i+1}" aria-label="${i+1}단계 ${s}">○</button>`).join('');
    $('step-list').innerHTML=labels.map((s,i)=>`<button data-step="${i+1}"><span>${i+1}</span>${s}</button>`).join('');
    document.querySelectorAll('[data-step]').forEach(e=>e.addEventListener('click',()=>go(Number(e.dataset.step))));
    $('previous').addEventListener('click',()=>go(step-1));$('next').addEventListener('click',()=>go(step+1));
    $('theme').addEventListener('click',()=>{const dark=document.documentElement.dataset.theme==='dark'||(!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme:dark)').matches);document.documentElement.dataset.theme=dark?'light':'dark';$('theme').textContent=dark?'다크 모드':'라이트 모드';});
    if(!integrated){document.body.classList.add('level-page');document.querySelector('.side-nav').hidden=true;document.querySelector('.bottom-bar').hidden=true;$('step-dots').hidden=true;}
    fields();renderClasses();renderEditor();renderPast();renderBasket();renderChoice('baseline');renderChoice('current');go(step,false);
    api.ui={getState:()=>clone({state,step,current,valid,basket,selection,revealed,classes,activeClass,variants,variantsReviewed,pastSource}),load:applyRaw,go};Q.ui=api.ui;
  }
  const api={create,labels,init};return api;
});
