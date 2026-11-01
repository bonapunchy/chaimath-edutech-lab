/* UI only: all mathematics, question wording, validation and exports use Week7. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./ineq.js'));
  else {root.Week7Lab=factory(root.Week7);root.Week7Lab.init();}
})(typeof window==='undefined'?globalThis:window,function(Q){
  'use strict';
  const clone=x=>JSON.parse(JSON.stringify(x));
  const labels=['풀기','조건 바꿔 비교','틀린 해 고치기','우리 반 과제 묶기','원본 저장·다음 수업'];
  function create(){return Q.defaults(5);}
  function init(){
    const $=id=>document.getElementById(id),esc=Lab.esc,math=s=>esc(s).replace(/x/g,'<i>x</i>');
    let state=create(),step=1,nextId=10,compare={...Q.BASE},compareValid=true;
    const selection={baseline:null,compare:null},revealed={baseline:false,compare:false};
    const reason={id:'reason',type:'reason',params:{...Q.BASE},note:'',checked:false};
    const tell=(message,error=false)=>{$('status').textContent=message;$('status').classList.toggle('error',error);};
    function safe(action){try{action();tell('');}catch(e){tell(e.message,true);}sync();}
    function select(id,label,values,current,key){return `<div class="field"><label for="${id}">${label}</label><select id="${id}" data-key="${key}">${values.map(v=>`<option value="${esc(v)}"${v===current?' selected':''}>${esc(typeof v==='number'?Q.num(v):Q.TYPES[v]||v)}</option>`).join('')}</select></div>`;}
    // Labels and allowed conditions mirror the level pages. No independent solver.
    function conditionControls(p,prefix){return select(prefix+'-a','최고차항 계수 a',[-3,-2,-1,1,2,3],p.a,'a')+select(prefix+'-r','왼쪽 근 r',[-4,-3,-2,-1,0,1,2,3],p.r,'r')+select(prefix+'-s','오른쪽 근 s',[-3,-2,-1,0,1,2,3,4],p.s,'s')+select(prefix+'-op','부등호',Q.OPS,p.op,'op');}
    function readConditions(prefix){const p={};for(const key of ['a','r','s','op'])p[key]=key==='op'?$(prefix+'-'+key).value:Number($(prefix+'-'+key).value);return p;}
    function answerHTML(p){return `<h3 class="formula">해: ${math(Q.solution(p))}</h3>${Q.numberLine(p)}<ol>${Q.explanation(p).map(s=>`<li>${math(s)}</li>`).join('')}</ol><p>검산: ${Q.checks(p).map(v=>math(`f(${Q.num(v.x)})=${Q.num(v.y)}`)).join(', ')}</p>`;}
    function choices(prefix,p){return `<fieldset><legend>해를 골라 보세요.</legend>${Q.options(p).map((text,i)=>`<label class="choice" for="${prefix}-choice-${i}"><input type="radio" id="${prefix}-choice-${i}" name="${prefix}-choice" value="${i}"><span class="choice-letter">${['①','②','③','④'][i]}</span><span>${math(text)}</span></label>`).join('')}</fieldset>`;}
    function reset(prefix){selection[prefix]=null;revealed[prefix]=false;$(prefix+'-answer').hidden=true;$(prefix+'-answer').innerHTML='';$(prefix+'-status').textContent='';$('check-'+prefix).setAttribute('aria-expanded','false');}
    function renderCompare(){
      $('compare-problem').innerHTML=math(Q.inequality(compare));
      $('compare-choices').innerHTML=choices('compare',compare);
    }
    for(const prefix of ['baseline','compare']){
      $(prefix+'-choices').addEventListener('change',e=>{if(e.target.name!==prefix+'-choice')return;selection[prefix]=Number(e.target.value);revealed[prefix]=false;$(prefix+'-answer').hidden=true;$(prefix+'-status').textContent='';$('check-'+prefix).setAttribute('aria-expanded','false');});
      $('check-'+prefix).addEventListener('click',()=>{
        if(prefix==='compare'&&!compareValid)return;
        if(selection[prefix]===null){$(prefix+'-status').textContent='먼저 해를 골라 주세요.';return;}
        const p=prefix==='baseline'?Q.BASE:compare,correct=Q.options(p)[selection[prefix]]===Q.solution(p);
        $(prefix+'-status').innerHTML=correct?'<span class="achievement" aria-hidden="true">✓</span>맞아요. 두 근의 포함 여부도 설명해 보세요.':'부호와 등호를 차례로 확인하고 다시 골라 보세요.';
        if(prefix==='baseline')$(prefix+'-answer').innerHTML=answerHTML(p);
        else {
          const pair=[p,Q.toggle(p)].sort((a,b)=>Number(!Q.derive(a).closed)-Number(!Q.derive(b).closed));
          $(prefix+'-answer').innerHTML=`<div class="comparison">${pair.map(v=>`<section><h3>${esc(v.op)} 0</h3><p class="formula">${math(Q.inequality(v))}</p><p class="formula">${math(Q.solution(v))}</p>${Q.numberLine(v)}</section>`).join('')}</div><p class="comparison-note">부호를 확인할 구간은 같고, 두 근의 포함 여부가 달라집니다.</p><ol>${Q.explanation(p).map(s=>`<li>${math(s)}</li>`).join('')}</ol>`;
        }
        revealed[prefix]=true;$(prefix+'-answer').hidden=false;$('check-'+prefix).setAttribute('aria-expanded','true');
      });
    }
    $('compare-controls').addEventListener('change',()=>{
      reset('compare');const p=readConditions('compare');
      try{Q.params(p);compare=p;compareValid=true;$('compare-error').textContent='';renderCompare();}
      catch(e){compareValid=false;$('compare-error').textContent=e.message;$('compare-problem').textContent='두 근의 순서를 확인해 주세요.';$('compare-choices').innerHTML='';}
      $('check-compare').disabled=!compareValid;
    });
    function fields(){for(const k of ['nickname','title','instructions','practice','reviewDate'])$(k).value=state[k];}
    function sync(){
      $('print-sheet').hidden=true;$('print-sheet').innerHTML='';
      const allowed=Q.canExport(state,5);
      document.querySelectorAll('[data-export]').forEach(el=>el.disabled=!allowed);
      $('export-status').textContent=`${state.questions.length}/9문제 · ${state.questions.filter(q=>q.checked).length}개 확인. 3문제 이상, 모두 확인해야 저장할 수 있어요.`;
      $('signature').textContent=state.nickname;
      $('review-label').textContent=state.reviewDate?'다시 풀어 볼 날짜: '+state.reviewDate:'복습 날짜를 선택해 주세요.';
      $('add-question').disabled=state.questions.length>=9;
    }
    function renderEditor(focus){
      $('questions').innerHTML=state.questions.map((q,i)=>{
        let content;try{Q.params(q.params);content=`<p class="formula">${Q.problemText(q)}</p><details><summary>교사용 계산 확인</summary>${Q.sheetBody({...state,questions:[q]},true,5).replace(/^.*?<article>/s,'<article>').replace(/<footer>.*$/s,'')}</details>`;}catch(e){content=`<p class="feedback error">${esc(e.message)}</p>`;}
        return `<article class="question-editor" data-id="${q.id}"><div class="editor-heading"><h3>${i+1}. ${esc(Q.TYPES[q.type])}</h3><span class="demo-badge">${q.checked?'확인함':'확인 전'}</span></div><div class="editor-actions"><button id="up-${q.id}" data-action="up" type="button" ${i===0?'disabled':''} aria-label="${i+1}번 위로">위로</button><button id="down-${q.id}" data-action="down" type="button" ${i===state.questions.length-1?'disabled':''} aria-label="${i+1}번 아래로">아래로</button><button id="delete-${q.id}" data-action="delete" type="button" class="danger" aria-label="${i+1}번 삭제">삭제</button></div><div class="conditions">${conditionControls(q.params,'edit-'+q.id)}${select('edit-'+q.id+'-type','문제 유형',Object.keys(Q.TYPES),q.type,'type')}</div>${content}<div class="field"><label for="memo-${q.id}">교사 메모 (1000자 이내)</label><textarea id="memo-${q.id}" data-memo maxlength="1000" rows="2">${esc(q.note)}</textarea></div><label class="check-row" for="checked-${q.id}"><input id="checked-${q.id}" type="checkbox" data-checked ${q.checked?'checked':''}>계산과 문장을 확인했어요.</label></article>`;
      }).join('');
      sync();if(focus)$(focus)?.focus();
    }
    for(const k of ['nickname','title','instructions','reviewDate'])$(k).addEventListener('input',()=>safe(()=>{state[k]=$(k).value;Q.validate(state);}));
    $('practice').addEventListener('change',()=>{state.practice=$('practice').value;state.questions=Q.bundle(state.practice);renderEditor();tell('새 묶음 3문제를 넣었어요. 계산과 문장을 다시 확인해 주세요.');});
    $('add-question').addEventListener('click',()=>{if(state.questions.length>=9)return;let id;do{id='q'+nextId++;}while(state.questions.some(q=>q.id===id));state.questions.push({...clone(Q.bundle()[0]),id});renderEditor('checked-'+id);});
    $('questions').addEventListener('click',e=>{
      const button=e.target.closest('[data-action]');if(!button)return;
      const i=state.questions.findIndex(q=>q.id===button.closest('[data-id]').dataset.id),action=button.dataset.action;
      if(action==='delete'){state.questions.splice(i,1);renderEditor('add-question');}
      else {const j=i+(action==='up'?-1:1);if(j<0||j>=state.questions.length)return;const q=state.questions[i];[state.questions[i],state.questions[j]]=[state.questions[j],state.questions[i]];renderEditor(action+'-'+q.id);}
    });
    $('questions').addEventListener('input',e=>{if(!e.target.hasAttribute('data-memo'))return;const q=state.questions.find(q=>q.id===e.target.closest('[data-id]').dataset.id);q.note=e.target.value;q.checked=false;$('checked-'+q.id).checked=false;e.target.closest('[data-id]').querySelector('.demo-badge').textContent='확인 전';sync();});
    $('questions').addEventListener('change',e=>{
      const row=e.target.closest('[data-id]');if(!row)return;const index=state.questions.findIndex(q=>q.id===row.dataset.id),q=state.questions[index];
      if(e.target.hasAttribute('data-checked')){try{Q.params(q.params);q.checked=e.target.checked;}catch{q.checked=false;e.target.checked=false;tell('두 근의 순서를 먼저 고쳐 주세요.',true);}row.querySelector('.demo-badge').textContent=q.checked?'확인함':'확인 전';sync();return;}
      if(!e.target.dataset.key)return;
      const p=readConditions('edit-'+q.id);q.type=$('edit-'+q.id+'-type').value;q.checked=false;
      try{Q.updateParams(state,index,p);tell('');}catch(err){q.params=p;tell(err.message,true);}
      renderEditor(e.target.id);
    });
    function output(teacher){if(!Q.canExport(state,5)){tell('3문제 이상을 담고 모든 문제를 확인해 주세요.',true);return null;}return Q.exportHTML(state,teacher,5);}
    for(const audience of ['student','teacher']){
      const teacher=audience==='teacher';
      const actions=[['save','HTML 저장'],['copy','HTML 복사'],['manual','직접 선택해 복사'],['print','인쇄']];
      document.querySelector(`[data-audience="${audience}"]`).innerHTML=actions.map(([key,label])=>`<button id="${key}-${audience}" type="button" data-export>${label}</button>`).join('');
      $('save-'+audience).addEventListener('click',()=>{const raw=output(teacher);if(raw)Lab.save('week7-lab-'+audience+'.html',raw,'text/html;charset=utf-8');});
      $('copy-'+audience).addEventListener('click',e=>{const raw=output(teacher);if(raw)Lab.copy(raw,e.currentTarget);});
      $('manual-'+audience).addEventListener('click',()=>{const raw=output(teacher);if(raw)Lab.showText('전체 내용을 직접 선택해 복사하세요',raw);});
      $('print-'+audience).addEventListener('click',()=>{if(output(teacher)){$('print-sheet').innerHTML=Q.sheetBody(state,teacher,5);$('print-sheet').hidden=false;Lab.print();}});
    }
    function raw(){Q.validate(state);return Q.encode(state);}
    function applyRaw(text){try{const candidate=Q.load(text);state=candidate;fields();renderEditor();$('reason-work').value='';$('reason-why').value='';$('reason-answer').closest('details').open=false;reset('baseline');reset('compare');$('baseline-choices').innerHTML=choices('baseline',Q.BASE);if(compareValid)renderCompare();document.querySelectorAll('#student-output,#teacher-output').forEach(el=>el.open=false);$('print-sheet').hidden=true;$('print-sheet').innerHTML='';tell('불러왔어요. 모든 문제의 확인 체크를 해제했으니 다시 확인해 주세요.');Lab.toast('원본을 불러왔어요. 과제의 확인 체크를 다시 해 주세요.');return true;}catch(e){tell('불러오기 거부: '+e.message,true);return false;}}
    $('save-json').addEventListener('click',()=>safe(()=>Lab.save('week7-practice.json',raw(),'application/json')));
    $('copy-json').addEventListener('click',e=>safe(()=>Lab.copy(raw(),e.currentTarget)));
    $('manual-json').addEventListener('click',()=>safe(()=>Lab.showText('원본 JSON 직접 복사',raw())));
    $('load-text').addEventListener('click',()=>applyRaw($('json-text').value));
    $('load-file').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;if(file.size>Q.LIMIT){tell('불러오기 거부: 원본 파일은 64KB 이하여야 합니다.',true);e.target.value='';return;}try{applyRaw(await file.text());}catch{tell('파일을 읽지 못했어요. JSON 내용을 붙여 넣어 주세요.',true);}e.target.value='';});
    $('store-save').addEventListener('click',()=>{try{const text=raw();tell(Lab.store.set('week7-practice',text)?'이 브라우저에 저장했어요. 다른 기기로 옮기려면 JSON도 저장해 주세요.':'브라우저 저장이 막혔어요. JSON 파일로 저장해 주세요.');}catch(e){tell(e.message,true);}});
    $('store-load').addEventListener('click',()=>{const text=Lab.store.get('week7-practice',null);if(text===null)tell('이 브라우저에 저장한 과제가 없어요.');else applyRaw(text);});
    $('step-dots').innerHTML=labels.map((label,i)=>`<button type="button" data-step="${i+1}" aria-label="${i+1}단계 ${label}">○</button>`).join('');
    $('step-list').innerHTML=labels.map((label,i)=>`<button type="button" data-step="${i+1}"><span>${i+1}</span>${label}</button>`).join('');
    function go(next,focus=true){step=Math.min(5,Math.max(1,next));document.querySelectorAll('.step-card').forEach((el,i)=>el.hidden=i!==step-1);document.querySelectorAll('[data-step]').forEach(el=>{const current=Number(el.dataset.step)===step;if(current)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');if(el.closest('#step-dots'))el.textContent=current?'●':'○';});$('step-count').textContent=step+'/5';$('nav-caption').textContent=labels[step-1];$('previous').disabled=step===1;$('next').disabled=step===5;window.scrollTo(0,0);if(focus)$('heading-'+step).focus({preventScroll:true});}
    document.querySelectorAll('[data-step]').forEach(el=>el.addEventListener('click',()=>go(Number(el.dataset.step))));
    document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();go(1);});
    $('previous').addEventListener('click',()=>go(step-1));$('next').addEventListener('click',()=>go(step+1));
    $('theme').addEventListener('click',()=>{const dark=document.documentElement.dataset.theme==='dark'||(!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme:dark)').matches);document.documentElement.dataset.theme=dark?'light':'dark';$('theme').textContent=dark?'다크 모드':'라이트 모드';});
    $('baseline-problem').innerHTML=math(Q.inequality(Q.BASE));$('baseline-choices').innerHTML=choices('baseline',Q.BASE);
    $('compare-controls').innerHTML=conditionControls(compare,'compare');renderCompare();
    $('reason-problem').innerHTML=Q.problemText(reason);$('reason-answer').innerHTML=answerHTML(reason.params);
    fields();renderEditor();go(1,false);
    api.ui={getState:()=>clone({state,step,compare,compareValid,selection,revealed}),load:applyRaw};
  }
  const api={create,labels,init};return api;
});
