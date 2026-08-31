// ════════════════════════════════════════
// SUPABASE CLIENT + DATA LAYER
// ════════════════════════════════════════
const SUPABASE_URL  = 'https://lqyesezymqcvacrjldzl.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxxeWVzZXp5bXFjdmFjcmpsZHpsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc4NTY0OTcsImV4cCI6MjEwMzQzMjQ5N30.XRDFm637VuKnouo1gQJoUUgP-3fsKqsZh-LbB8mLa70';
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON);
 
const SK='aeroops_v2';
let DB={users:[{id:'u1',username:'admin',pass:'admin123',role:'admin',name:'Administrador',cargo:'Gestor de Operações',lastLogin:new Date().toISOString(),active:true},{id:'u2',username:'user',pass:'user123',role:'user',name:'Operador',cargo:'Inspetor de Segurança',lastLogin:'',active:true}],inspections:[],risks:[],notifs:[]};
 
async function lDB() {
  const [u, r, i, n] = await Promise.all([
    sb.from('users').select('*'),
    sb.from('occurrences').select('*').order('created_at',{ascending:false}),
    sb.from('inspections').select('*').order('created_at',{ascending:false}),
    sb.from('notifications').select('*').limit(40)
  ]);
  if(u.error) console.warn('users:', u.error.message);
  if(r.error) console.warn('occurrences:', r.error.message);
  if(i.error) console.warn('inspections:', i.error.message);
  if(n.error) console.warn('notifications:', n.error.message);
  DB.users       = u.data && u.data.length ? u.data : DB.users;
  DB.risks       = r.data || [];
  DB.inspections = i.data || [];
  DB.notifs      = n.data || [];
}
 
 
 
// ── Supabase write helpers ──────────────────────────────────────────────────
async function sbUpsertOcc(r){
  const row={
    id:r.id, title:r.titulo, agent:r.agente, description:r.desc,
    occurrence_date:r.data||null, company:r.empresa||null,
    status:r.status||'Aberta', status_edit:r.statusEdit||null,
    priority:r.prioridade||null, library:r.biblioteca||null,
    classification:r.classificacao||null, typification:r.tipificacao||null,
    type:r.tipo||null, risk:r.risco||null, location:r.local||null,
    involved_company:r.empresa_env||null, involved_parties:r.envolvidos||null,
    oc_number:r.numOc||null, origin:r.origem||null,
    received_at:r.dataReceb||null,
    event_datetime:r.dataHoraEvento||null,
    detail:r.detalhamento||null, actions_taken:r.tratativas||null,
    action_plan:r.plano||[], deadline:r.prazo||null,
    responsible:r.responsavel||null, resolved:r.resolvida||false,
    created_by:r.createdBy||null
  };
  const {error}=await sb.from('occurrences').upsert(row);
  if(error) console.warn('upsert occ:', error.message);
}
 
async function sbUpsertInsp(ins){
  const row={
    id:ins.id, responsible:ins.responsavel, inspection_date:ins.data||null,
    shift:ins.turno||null, location:ins.local||null,
    motivator:ins.motivador||null, company:ins.empresa||null,
    observations:ins.obs||null, category:ins.categoria,
    checklist:ins.cl||{}, questions:ins.qs||[],
    conformity_rate:ins.cr||0, status:ins.status||'Em andamento',
    created_by:ins.createdBy||null
  };
  const {error}=await sb.from('inspections').upsert(row);
  if(error) console.warn('upsert insp:', error.message);
}
 
async function sbDeleteOcc(id){
  const {error}=await sb.from('occurrences').delete().eq('id',id);
  if(error) console.warn('delete occ:', error.message);
}
 
async function sbDeleteInsp(id){
  const {error}=await sb.from('inspections').delete().eq('id',id);
  if(error) console.warn('delete insp:', error.message);
}
 
async function sbUpsertUser(u){
  const row={
    id:u.id, username:u.username, password_hash:u.pass||'',
    role:u.role, full_name:u.name, position:u.cargo||null,
    active:u.active!==false, last_login:u.lastLogin||null
  };
  const {error}=await sb.from('users').upsert(row);
  if(error) console.warn('upsert user:', error.message);
}
 
// sDB mantido como fallback localStorage para compatibilidade
function sDB(){try{localStorage.setItem(SK,JSON.stringify(DB));}catch{}}
 
function gId(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
function esc(s){if(!s)return'';return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function fmt(d){try{return new Date(d).toLocaleDateString('pt-BR');}catch{return d||'—';}}
function fmtDT(d){try{return new Date(d).toLocaleString('pt-BR');}catch{return d||'—';}}
 
let CU=null,selCatName=null,clState={},curII=null,curRI=null,editUID=null,loginRole='admin';
 
const CLS={
  FOD:['Pistas de táxi livres de objetos estranhos (parafusos, metais, plásticos)?','Posições de estacionamento varridas antes da operação?','Grades de escoamento limpas e sem objetos?','Técnicos recolheram ferramentas após serviço?','Bordas de pista livres de pedras e detritos?','Veículos de rampa inspecionados quanto à perda de peças?','Áreas de manobra inspecionadas após manutenção?','Registros FOD do turno anterior foram revisados?','Iluminação adequada nas áreas de inspeção noturna?','Funcionários treinados sobre notificação de FOD?'],
  Fauna:['Inspeção perimetral para fauna na pista foi realizada?','Armadilhas e afugentadores de aves estão operacionais?','Telas e barreiras anti-fauna estão íntegras?','Há registro de avistamento de fauna nas últimas 24h?','Vegetação ao redor aparada (altura < 15cm)?','Reservatórios próximos cobertos ou tratados?','Equipamento de biocontrole acionado conforme cronograma?','Carcaças de animais nas proximidades da área operacional?','Repelentes sonoros funcionando e calibrados?','Relatório de risco fauna do turno anterior revisado?'],
  'Incêndio':['Extintores nos locais designados com carga válida?','Hidrantes aeroportuários testados e operacionais?','Acesso das viaturas de bombeiros desobstruído?','Detectores de fumaça testados recentemente?','Sistemas de sprinklers pressurizados e funcionais?','Colaboradores treinados no plano de emergência?','Saídas de emergência sinalizadas e desobstruídas?','Materiais inflamáveis armazenados incorretamente?','Plano de emergência aeroportuária (PEA) atualizado?','Rotas de evacuação verificadas e livres?'],
  Obras:['Área de obras sinalizada e demarcada adequadamente?','Barreiras impedem acesso não autorizado?','Equipamentos fora das áreas de segurança das aeronaves?','Plano de obras (PPAO) aprovado e sendo seguido?','FOD gerado pelas obras monitorado e recolhido?','Trabalhadores portam identificação e credencial válidas?','Iluminação noturna atende requisitos de sinalização aérea?','Comunicações entre torre e encarregado estabelecidas?','Veículos de obras em áreas não autorizadas?','Cronograma respeita janelas operacionais do aeroporto?'],
  'Operações de Aeronaves':['Marshalling realizado por pessoal credenciado com equipamentos adequados?','Pontes de embarque inspecionadas antes das operações?','Veículos de rampa respeitam área de segurança (5m) das aeronaves?','Calços posicionados corretamente em todas as rodas?','Abastecimento segue procedimentos de segurança (aterramento, PPE)?','Operações de reboque utilizam equipamentos adequados?','Pessoal de rampa usa EPI (colete, protetor auricular)?','Comunicação entre tripulação e equipe de rampa estabelecida?','Registros de inspeção pré-voo concluídos para todas as aeronaves?','Catering e manuseio de bagagens seguem procedimentos de segurança?','Verificação de weight and balance realizada antes da partida?']
};
 
function catIco(c){return{FOD:'🔩',Fauna:'🦅','Incêndio':'🔥',Obras:'🏗️','Operações de Aeronaves':'✈️'}[c]||'▪';}
function stB(s){return{Concluída:'b-green','Em andamento':'b-amber',Pendente:'b-red'}[s]||'b-gray';}
 
// AUTH
function setRole(r){loginRole=r;document.querySelectorAll('.role-btn').forEach(t=>t.classList.toggle('on',t.dataset.role===r));}
async function doLogin(){
  const u   = document.getElementById('li-u').value.trim();
  const p   = document.getElementById('li-p').value;
  const err = document.getElementById('li-err');
  const btn = document.querySelector('.lp-btn');
  err.style.display='none';
  btn.textContent='Verificando…'; btn.disabled=true;
 
  // ── 1. Try Supabase first (password stored as plaintext in 'password' column) ──
  let f = null;
  try {
    const {data, error} = await sb
      .from('users')
      .select('*')
      .eq('username', u)
      .eq('password', p)
      .eq('role', loginRole)
      .maybeSingle();
    if(!error && data) f = data;
  } catch(e){ /* network error — fall through to local */ }
 
  // ── 2. Fallback: local demo users (pass field) ──
  if(!f){
    f = DB.users.find(x=>
      x.username===u && x.pass===p &&
      (x.role||'user')===loginRole && x.active!==false
    );
  }
 
  btn.textContent='Entrar'; btn.disabled=false;
 
  if(!f){ err.style.display='block'; return; }
 
  // Normalise field names
  CU = f;
  CU.name  = CU.name  || CU.full_name  || CU.username;
  CU.cargo = CU.cargo || CU.position   || '';
  CU.role  = CU.role  || loginRole;
 
  // Update last login
  CU.lastLogin = new Date().toISOString();
  sDB();
  try { await sb.from('users').update({last_login: CU.lastLogin}).eq('id', CU.id); } catch(e){}
 
  initApp();
}
function doLogout(){
  CU=null;
  document.getElementById('lp').style.display='flex';
  document.getElementById('shell').classList.remove('active');
}
 
async function initApp(){
  document.getElementById('lp').style.display='none';
  document.getElementById('shell').classList.add('active');
  ['ta','pf-av'].forEach(id=>document.getElementById(id).textContent=CU.name[0].toUpperCase());
  document.getElementById('tn').textContent=CU.name;
  document.getElementById('tr').textContent=CU.role==='admin'?'Administrador':'Usuário';
  document.getElementById('pf-nm').textContent=CU.name;
  document.getElementById('pf-rl').textContent=CU.role==='admin'?'Administrador':'Usuário';
  document.getElementById('pf-fn').value=CU.name||'';
  document.getElementById('pf-cg').value=CU.cargo||'';
  document.querySelectorAll('.admin-only').forEach(e=>e.style.display=CU.role==='admin'?'':'none');
  updBadges();SV('riscos');startClock();renderNL();
}
 
function startClock(){
  function t(){document.getElementById('tb-clk').textContent=new Date().toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});}
  t();setInterval(t,1000);
}
 
const VL={dashboard:'Dashboard',inspecao:'Inspeção de Segurança',riscos:'Gerenciamento de Riscos',usuarios:'Usuários',perfil:'Meu Perfil'};
function SV(v){
  document.querySelectorAll('.view').forEach(e=>e.classList.remove('active'));
  document.querySelectorAll('.ni').forEach(e=>e.classList.remove('on'));
  const el=document.getElementById('view-'+v);if(el)el.classList.add('active');
  document.getElementById('tb-pg').textContent=VL[v]||v;
  document.querySelectorAll('.ni').forEach(b=>{if(b.getAttribute('onclick')&&b.getAttribute('onclick').includes("'"+v+"'"))b.classList.add('on');});
  CDD();
  if(v==='dashboard')renderDash();
  if(v==='inspecao'){setIT('list');renderIL();}
  if(v==='riscos'){setRT('list');renderRL();}
  if(v==='usuarios')renderUT();
}
function toggleSB(){const s=document.getElementById('sidebar');s.classList.toggle('collapsed');const c=document.getElementById('sb-tgl');if(c)c.checked=s.classList.contains('collapsed');}
function toggleDD(id){const el=document.getElementById(id);const wasOpen=el.classList.contains('on');document.querySelectorAll('.dm').forEach(d=>d.classList.remove('on'));if(!wasOpen)el.classList.add('on');}
function CDD(){document.querySelectorAll('.dm').forEach(d=>d.classList.remove('on'));}
document.addEventListener('click',e=>{if(!e.target.closest('.dp'))CDD();});
function toggleTheme(){const c=document.documentElement.getAttribute('data-theme'),n=c==='dark'?'light':'dark';document.documentElement.setAttribute('data-theme',n);document.getElementById('th-tgl').checked=n==='dark';localStorage.setItem('aeroops_theme',n);}
(()=>{const t=localStorage.getItem('aeroops_theme');if(t)document.documentElement.setAttribute('data-theme',t);})();
 
function toast(msg,type='info'){
  const w=document.getElementById('tw'),t=document.createElement('div');
  t.className='tst t'+type[0];t.innerHTML='<span>'+msg+'</span>';
  w.appendChild(t);setTimeout(()=>t.style.opacity='0',3200);setTimeout(()=>t.remove(),3500);
}
function OM(id){document.getElementById(id).classList.add('on');}
function CM(id){document.getElementById(id).classList.remove('on');}
document.querySelectorAll('.mo').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('on');}));
 
function addNotif(msg,type='info'){DB.notifs.unshift({id:gId(),msg,type,ts:new Date().toISOString(),read:false});if(DB.notifs.length>40)DB.notifs.pop();sDB();updBadges();renderNL();}
function renderNL(){
  const unread=DB.notifs.filter(n=>!n.read).length;
  document.getElementById('nd').style.display=unread?'block':'none';
  const el=document.getElementById('nl');
  if(!DB.notifs.length){el.innerHTML='<div class="empty" style="padding:16px;"><div class="es">Sem notificações.</div></div>';return;}
  el.innerHTML=DB.notifs.slice(0,8).map(n=>`<div class="dmi" style="flex-direction:column;gap:1px;border-left:2px solid ${n.type==='error'?'var(--red)':n.type==='success'?'var(--green)':'var(--accent)'};align-items:flex-start;"><span style="font-size:.75rem;font-weight:500;">${esc(n.msg)}</span><span style="font-size:.63rem;color:var(--ink3);">${fmtDT(n.ts)}</span></div>`).join('');
  DB.notifs.forEach(n=>n.read=true);sDB(); // notifs: local only
}
function updBadges(){
  const bi=document.getElementById('bi'),br=document.getElementById('br');
  bi.textContent=DB.inspections.length;bi.style.display=DB.inspections.length?'':'none';
  const or=DB.risks.filter(r=>r.status==='Aberta').length;br.style.display=or?'':'none';
}
 
// DASHBOARD
function renderDash(){
  const ins=DB.inspections,rs=DB.risks,now=new Date();
  document.getElementById('ds-sub').textContent='Atualizado: '+now.toLocaleString('pt-BR');
  const okR=ins.length?Math.round(ins.reduce((a,i)=>a+(i.cr||0),0)/ins.length):0;
  document.getElementById('ds-stats').innerHTML=`
    <div class="sc"><div class="sc-label">Inspeções realizadas</div><div class="sc-row"><div class="sc-val" style="color:var(--ink);">${ins.length}</div><div class="sc-ico">🛡️</div></div><div class="sc-foot"><span class="sc-pill pill-nt">${ins.filter(i=>i.status==='Concluída').length} concluídas</span></div></div>
    <div class="sc"><div class="sc-label">Ocorrências abertas</div><div class="sc-row"><div class="sc-val" style="color:var(--red);">${rs.filter(r=>r.status==='Aberta').length}</div><div class="sc-ico">⚠️</div></div><div class="sc-foot"><span class="sc-pill ${rs.filter(r=>r.status==='Aberta').length>2?'pill-up':'pill-dn'}">${rs.length} total</span></div></div>
    <div class="sc"><div class="sc-label">Conformidade média</div><div class="sc-row"><div class="sc-val" style="color:${okR>=80?'var(--green)':'var(--amber)'};">${okR}%</div><div class="sc-ico">✅</div></div><div class="sc-foot"><span class="sc-pill ${okR>=80?'pill-dn':'pill-up'}">${okR>=80?'Adequado':'Atenção'}</span></div></div>
    <div class="sc"><div class="sc-label">Em tratamento</div><div class="sc-row"><div class="sc-val" style="color:var(--amber);">${rs.filter(r=>r.status==='Em tratamento').length}</div><div class="sc-ico">🔧</div></div><div class="sc-foot"><span class="sc-pill pill-dn">${rs.filter(r=>r.status==='Resolvida').length} resolvidas</span></div></div>
  `;
  const months=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  const vals=Array(6).fill(0);rs.forEach(r=>{const d=new Date(r.data),df=(now.getMonth()-d.getMonth()+12)%12;if(df<6)vals[5-df]++;});
  const mx=Math.max(...vals,1),cm=now.getMonth();
  document.getElementById('ds-chart').innerHTML=vals.map((v,i)=>`<div class="bar-c"><div class="bar-f" style="height:${Math.max(3,Math.round(v/mx*100))}px;" title="${v} ocorrência(s)"></div><div class="bar-l">${months[(cm-5+i+12)%12]}</div></div>`).join('');
  const evts=[...ins.map(i=>({ts:i.createdAt,txt:'Inspeção '+i.categoria+' — '+i.local,ico:catIco(i.categoria)})),...rs.map(r=>({ts:r.data,txt:r.titulo,ico:'⚠️'}))].sort((a,b)=>new Date(b.ts)-new Date(a.ts)).slice(0,5);
  document.getElementById('ds-tl').innerHTML=evts.length?evts.map(e=>`<div class="tl-item"><div class="tl-dot">${e.ico}</div><div class="tl-body"><div class="tl-t">${esc(e.txt)}</div><div class="tl-m">${fmtDT(e.ts)}</div></div></div>`).join(''):'<div class="empty"><div class="ei">◼</div><div class="es">Nenhuma atividade registrada.</div></div>';
  const ri=[...ins].sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).slice(0,4);
  document.getElementById('ds-il').innerHTML=ri.length?ri.map(i=>`<div class="rr"><div class="rr-ico">${catIco(i.categoria)}</div><div style="flex:1;"><div class="rr-t">${esc(i.categoria)} — ${esc(i.local)}</div><div class="rr-s">${fmt(i.createdAt)} · ${esc(i.responsavel)}</div></div><span class="badge ${stB(i.status)}">${i.status}</span></div>`).join(''):'<div class="empty"><div class="ei">◼</div><div class="es">Nenhuma inspeção realizada ainda.</div></div>';
  const rr=[...rs].filter(r=>r.status!=='Resolvida').sort((a,b)=>new Date(b.data)-new Date(a.data)).slice(0,4);
  document.getElementById('ds-rl').innerHTML=rr.length?rr.map(r=>`<div class="rr"><div class="rr-ico">⚠️</div><div style="flex:1;"><div class="rr-t">${esc(r.titulo)}</div><div class="rr-s">${fmt(r.data)} · ${esc(r.agente)}</div></div>${r.prioridade?'<span class="rp-'+r.prioridade.toLowerCase()+'">'+esc(r.prioridade)+'</span>':'<span class="badge b-gray">—</span>'}</div>`).join(''):'<div class="empty"><div class="ei">◼</div><div class="et" style="color:var(--green);">Sem pendências</div><div class="es">Nenhuma ocorrência em aberto.</div></div>';
}
 
// INSPEÇÃO
function setIT(t){document.getElementById('il-v').style.display=t==='list'?'block':'none';document.getElementById('in-v').style.display=t==='new'?'block':'none';if(t==='new'){backS1();resetIF();}}
function resetIF(){['i-r','i-ob'].forEach(id=>document.getElementById(id).value='');document.getElementById('i-lo').value='';document.getElementById('i-mo').value='Rotina';document.getElementById('i-em').value='';document.getElementById('i-dt').value=new Date().toISOString().slice(0,16);selCatName=null;clState={};document.querySelectorAll('.cat-card').forEach(c=>c.classList.remove('on'));document.getElementById('cat-info').style.display='none';}
function selCat(c){selCatName=c;document.querySelectorAll('.cat-card').forEach(e=>e.classList.toggle('on',e.dataset.cat===c));const ci=document.getElementById('cat-info');ci.style.display='flex';ci.innerHTML='<span>'+CLS[c].length+' perguntas serão geradas para a categoria "'+c+'".</span>';}
function goCheck(){
  const r=document.getElementById('i-r').value.trim(),l=document.getElementById('i-lo').value;
  if(!r){toast('Informe o responsável pela inspeção.','error');return;}
  if(!l){toast('Selecione o local da inspeção.','error');return;}
  if(!selCatName){toast('Selecione uma categoria.','error');return;}
  clState={};
  document.getElementById('is1').style.display='none';document.getElementById('is2').style.display='block';
  document.getElementById('cl-ttl').textContent='Checklist — '+selCatName;
  document.getElementById('cl-sub').textContent=l+' · '+r+' · '+new Date().toLocaleDateString('pt-BR');
  renderCL();
}
function backS1(){document.getElementById('is1').style.display='block';document.getElementById('is2').style.display='none';}
function renderCL(){
  const qs=CLS[selCatName]||[];
  document.getElementById('cl-items').innerHTML=qs.map((q,i)=>{
    const st=clState[i]||{val:null,obs:''};
    return`<div class="ci ${st.val==='ok'?'ok':st.val==='nok'?'nok':st.val==='na'?'na':''}" id="ci-${i}"><div class="ctrls"><div class="cr ${st.val==='ok'?'s-ok':''}" onclick="sC(${i},'ok')" title="Conforme">✓</div><div class="cr ${st.val==='nok'?'s-nok':''}" onclick="sC(${i},'nok')" title="Não conforme">✗</div><div class="cr ${st.val==='na'?'s-na':''}" onclick="sC(${i},'na')" title="N/A">–</div></div><div class="cq"><div class="cqt">${i+1}. ${esc(q)}</div><textarea class="cobs" placeholder="Observação (opcional)..." onchange="sO(${i},this.value)">${esc(st.obs)}</textarea></div></div>`;
  }).join('');updCL();
}
function sC(i,val){if(!clState[i])clState[i]={val:null,obs:''};clState[i].val=clState[i].val===val?null:val;renderCL();}
function sO(i,v){if(!clState[i])clState[i]={val:null,obs:''};clState[i].obs=v;}
function markAll(val){(CLS[selCatName]||[]).forEach((_,i)=>{if(!clState[i])clState[i]={val:null,obs:''};clState[i].val=val;});renderCL();}
function updCL(){
  const qs=CLS[selCatName]||[];let ok=0,nok=0,na=0,p=0;
  qs.forEach((_,i)=>{const v=(clState[i]||{}).val;if(v==='ok')ok++;else if(v==='nok')nok++;else if(v==='na')na++;else p++;});
  document.getElementById('cn-ok').textContent=ok;document.getElementById('cn-nok').textContent=nok;document.getElementById('cn-na').textContent=na;document.getElementById('cn-p').textContent=p;
  const done=ok+nok+na;document.getElementById('cl-pb').style.width=qs.length?Math.round(done/qs.length*100)+'%':'0%';
}
function finishInsp(){
  const qs=CLS[selCatName]||[],p=qs.filter((_,i)=>!(clState[i]||{}).val).length;
  if(p>0&&!confirm(p+' pergunta(s) sem resposta. Finalizar mesmo assim?'))return;
  const ok=qs.filter((_,i)=>(clState[i]||{}).val==='ok').length;
  const ans=qs.filter((_,i)=>{const v=(clState[i]||{}).val;return v&&v!=='na';}).length;
  const cr=ans?Math.round(ok/ans*100):100;
  const ins={id:gId(),responsavel:document.getElementById('i-r').value.trim(),data:document.getElementById('i-dt').value||new Date().toISOString(),turno:document.getElementById('i-tu').value,local:document.getElementById('i-lo').value,motivador:document.getElementById('i-mo').value,empresa:document.getElementById('i-em').value,obs:document.getElementById('i-ob').value,categoria:selCatName,cl:JSON.parse(JSON.stringify(clState)),qs:CLS[selCatName],cr,status:p>0?'Em andamento':'Concluída',createdAt:new Date().toISOString(),createdBy:CU.id};
  DB.inspections.unshift(ins);sDB();sbUpsertInsp(ins);updBadges();
  addNotif('Inspeção de '+selCatName+' '+ins.status.toLowerCase()+' — conformidade '+cr+'%',cr<80?'error':'success');
  toast('Inspeção '+(ins.status==='Concluída'?'concluída':'salva em andamento')+'. Conformidade: '+cr+'%',cr<80?'error':'success');
  setIT('list');renderIL();
}
function renderIL(){
  const cat=document.getElementById('if-cat').value,st=document.getElementById('if-st').value;
  const list=DB.inspections.filter(i=>(!cat||i.categoria===cat)&&(!st||i.status===st));
  const tb=document.getElementById('il-tb');
  if(!list.length){tb.innerHTML='<tr><td colspan="8"><div class="empty"><div class="ei">◼</div><div class="et">Nenhuma inspeção encontrada</div><div class="es">Registre uma nova inspeção para começar.</div></div></td></tr>';return;}
  tb.innerHTML=list.map(i=>`<tr>
    <td><span style="font-family:var(--mono);font-size:.68rem;color:var(--ink3);">${String(DB.inspections.indexOf(i)+1).padStart(3,'0')}</span></td>
    <td>${fmt(i.createdAt)}</td><td>${esc(i.responsavel)}</td>
    <td style="font-size:.75rem;max-width:140px;">${esc(i.local)}</td>
    <td><span class="badge b-blue">${esc(i.categoria)}</span></td>
    <td><div style="display:flex;align-items:center;gap:7px;"><div class="progress" style="width:52px;"><div class="pbar" style="width:${i.cr}%;background:${i.cr>=80?'var(--green)':i.cr>=60?'var(--amber)':'var(--red)'};"></div></div><span style="font-size:.68rem;font-weight:600;font-family:var(--mono);color:${i.cr>=80?'var(--green)':i.cr>=60?'var(--amber)':'var(--red)'};">${i.cr}%</span></div></td>
    <td><span class="badge ${stB(i.status)}">${i.status}</span></td>
    <td><div class="ta"><button class="btn btn-s btn-sm btn-ico" onclick="viewInsp('${i.id}')">↗</button><button class="btn btn-d btn-sm btn-ico" onclick="curII='${i.id}';delInsp()">✕</button></div></td>
  </tr>`).join('');
}
function viewInsp(id){
  const i=DB.inspections.find(x=>x.id===id);if(!i)return;curII=id;
  document.getElementById('mo-i-t').textContent='Inspeção — '+i.categoria+' · '+i.local;
  const rows=(i.qs||[]).map((q,idx)=>{const st=(i.cl[idx]||{}).val;const obs=(i.cl[idx]||{}).obs||'';const bc=st==='ok'?'b-green':st==='nok'?'b-red':'b-gray';const lb=st==='ok'?'Conforme':st==='nok'?'Não conforme':st==='na'?'N/A':'Pendente';return`<tr><td style="color:var(--ink3);font-family:var(--mono);font-size:.65rem;width:30px;">${idx+1}</td><td style="font-size:.76rem;">${esc(q)}</td><td><span class="badge ${bc}">${lb}</span></td><td style="font-size:.68rem;color:var(--ink3);">${esc(obs)}</td></tr>`;}).join('');
  document.getElementById('mo-i-b').innerHTML=`<div class="g2" style="margin-bottom:12px;gap:10px;"><div><div class="fl">Responsável</div><div style="font-weight:600;margin-top:3px;font-size:.82rem;">${esc(i.responsavel)}</div></div><div><div class="fl">Data</div><div style="font-weight:600;margin-top:3px;font-size:.82rem;">${fmtDT(i.createdAt)}</div></div><div><div class="fl">Local</div><div style="font-weight:600;margin-top:3px;font-size:.82rem;">${esc(i.local)}</div></div><div><div class="fl">Motivador</div><div style="font-weight:600;margin-top:3px;font-size:.82rem;">${esc(i.motivador)}</div></div></div><div style="display:flex;gap:8px;align-items:center;margin-bottom:12px;"><span class="badge ${stB(i.status)}">${i.status}</span><span style="font-size:.78rem;font-weight:600;font-family:var(--mono);color:${i.cr>=80?'var(--green)':i.cr>=60?'var(--amber)':'var(--red)'};">${i.cr}% de conformidade</span></div>${i.obs?'<div class="alert al-b" style="margin-bottom:12px;">'+esc(i.obs)+'</div>':''}<div class="tw"><table class="tbl"><thead><tr><th>#</th><th>Verificação</th><th>Resultado</th><th>Observação</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  OM('mo-i');
}
function delInsp(){if(!curII)return;if(!confirm('Excluir esta inspeção?'))return;sbDeleteInsp(curII);DB.inspections=DB.inspections.filter(x=>x.id!==curII);sDB();updBadges();CM('mo-i');renderIL();toast('Inspeção excluída.','info');}
 
// RISCOS — módulo completo
let editingId=null,planoRows=[];
 
function setRT(t){
  document.getElementById('rl-v').style.display=t==='list'?'block':'none';
  document.getElementById('rn-v').style.display=t==='new'?'block':'none';
  if(t==='new'){['rn-ti','rn-ag','rn-ds'].forEach(id=>document.getElementById(id).value='');document.getElementById('rn-dt').value=new Date().toISOString().slice(0,10);document.getElementById('rn-em').value='';}
  if(t==='list') renderRL();
}
 
function clearRLFilters(){
  ['rs-txt','rs-cat'].forEach(id=>document.getElementById(id).value='');
  ['rs-st','rs-pr'].forEach(id=>document.getElementById(id).value='');
  renderRL();
}
 
function saveRisk(){
  const ti=document.getElementById('rn-ti').value.trim(),ag=document.getElementById('rn-ag').value.trim(),ds=document.getElementById('rn-ds').value.trim();
  if(!ti||!ag||!ds){toast('Preencha todos os campos obrigatórios.','error');return;}
  const r={id:gId(),titulo:ti,agente:ag,desc:ds,
    data:document.getElementById('rn-dt').value||new Date().toISOString().slice(0,10),
    empresa:document.getElementById('rn-em').value,
    status:'Aberta',statusEdit:'',prioridade:'',biblioteca:'',classificacao:'',
    tipificacao:'',tipo:'',risco:'',local:'',empresa_env:'',envolvidos:'',
    numOc:'',origem:'',dataReceb:'',dataHoraEvento:'',
    detalhamento:'',tratativas:'',plano:[],prazo:'',responsavel:'',
    resolvida:false,criadoEm:new Date().toISOString(),createdAt:new Date().toISOString(),createdBy:CU.id};
  DB.risks.unshift(r);sDB();sbUpsertOcc(r);updBadges();
  addNotif('Nova ocorrência: '+ti,'info');
  toast('Ocorrência registrada.','success');
  setRT('list');
}
 
function computeStatus(r){
  if(r.resolvida||r.statusEdit==='Resolvida') return 'Resolvida';
  if(r.tratativas&&r.tratativas.trim()) return 'Em tratamento';
  if(r.statusEdit==='Em tratamento') return 'Em tratamento';
  return 'Aberta';
}
 
function renderRL(){
  const txt=(document.getElementById('rs-txt')?document.getElementById('rs-txt').value||'':'').toLowerCase();
  const st=document.getElementById('rs-st')?document.getElementById('rs-st').value||'':'';
  const pr=document.getElementById('rs-pr')?document.getElementById('rs-pr').value||'':'';
  const cat=document.getElementById('rs-cat')?document.getElementById('rs-cat').value||'':'';
  const list=DB.risks.filter(r=>{
    const s=computeStatus(r);
    return(!txt||[r.titulo,r.agente,r.desc].join(' ').toLowerCase().includes(txt))
      &&(!st||s===st)&&(!pr||r.prioridade===pr)&&(!cat||r.classificacao===cat);
  });
  const wrap=document.getElementById('occ-cards-wrap');
  if(!wrap)return;
  if(!list.length){wrap.innerHTML='<div class="empty"><div class="ei">◼</div><div class="et">Nenhuma ocorrência encontrada</div><div class="es">Ajuste os filtros ou registre uma nova ocorrência.</div></div>';return;}
  wrap.innerHTML='';
  list.forEach(r=>wrap.appendChild(buildOccCard(r)));
}
 
function buildOccCard(r){
  const div=document.createElement('div');
  const s=computeStatus(r);
  const stCls=s==='Resolvida'?'resolvida':s==='Em tratamento'?'tratamento':'aberta';
  const prCls=(r.prioridade||'').toLowerCase().replace('é','e');
  div.className='occ-card'+(r.resolvida?' resolved':'');
  div.innerHTML=
    '<div class="occ-top">'+
      '<div>'+
        '<div class="occ-title">'+esc(r.titulo)+(r.numOc?'<span class="badge-pill cat" style="margin-left:6px;font-size:.6rem;">#'+esc(r.numOc)+'</span>':'')+'</div>'+
        '<div class="occ-meta">'+esc(r.data)+' · '+esc(r.agente)+(r.empresa?' · '+esc(r.empresa):'')+'</div>'+
      '</div>'+
      '<div class="occ-badges">'+
        '<span class="badge-pill '+stCls+'">'+s+'</span>'+
        (r.prioridade?'<span class="badge-pill '+prCls+'">'+esc(r.prioridade)+'</span>':'')+
        (r.classificacao?'<span class="badge-pill cat">'+esc(r.classificacao)+'</span>':'')+
        (r.local?'<span class="badge-pill cat">'+esc(r.local)+'</span>':'')+
      '</div>'+
    '</div>'+
    '<div class="occ-desc">'+esc(r.desc)+'</div>'+
    (r.tratativas?'<div class="occ-treat"><strong>Tratativa</strong>'+esc(r.tratativas)+'</div>':'')+
    (r.plano&&r.plano.length?'<div class="occ-treat" style="border-left-color:var(--green);"><strong>Plano de ação</strong>'+r.plano.length+' ação(ões) registrada(s)</div>':'')+
    '<div class="occ-actions">'+
      '<button class="occ-act-btn" onclick="openRiskModal(\''+r.id+'\')">Tratar</button>'+
      '<button class="occ-act-btn resolve" onclick="toggleResolve(\''+r.id+'\')">'+( r.resolvida?'Reabrir':'Marcar como resolvida')+'</button>'+
      '<button class="occ-act-btn del" onclick="deleteOcc(\''+r.id+'\')">Excluir</button>'+
    '</div>';
  return div;
}
 
function openRiskModal(id){
  const r=DB.risks.find(x=>x.id===id);if(!r)return;
  editingId=id;curRI=id;
  document.getElementById('mo-r-t').textContent='Tratar: '+r.titulo;
  document.getElementById('mTitulo').value=r.titulo||'';
  document.getElementById('mData').value=r.data||'';
  document.getElementById('mAgente').value=r.agente||'';
  document.getElementById('mStatus').value=computeStatus(r);
  document.getElementById('mDesc').value=r.desc||'';
  document.getElementById('mStatusEdit').value=r.statusEdit||'';
  document.getElementById('mNumOc').value=r.numOc||'';
  document.getElementById('mOrigem').value=r.origem||'';
  document.getElementById('mDataReceb').value=r.dataReceb||'';
  document.getElementById('mDataHoraEvento').value=r.dataHoraEvento||'';
  document.getElementById('mPrioridade').value=r.prioridade||'';
  document.getElementById('mBiblioteca').value=r.biblioteca||'';
  document.getElementById('mClassificacao').value=r.classificacao||'';
  document.getElementById('mTipificacao').value=r.tipificacao||'';
  document.getElementById('mTipo').value=r.tipo||'';
  document.getElementById('mRisco').value=r.risco||'';
  document.getElementById('mLocal').value=r.local||'';
  document.getElementById('mEmpresa').value=r.empresa_env||r.empresa||'';
  document.getElementById('mEnvolvidos').value=r.envolvidos||'';
  document.getElementById('mDetalhamento').value=r.detalhamento||'';
  document.getElementById('mTratativas').value=r.tratativas||'';
  planoRows=Array.isArray(r.plano)?JSON.parse(JSON.stringify(r.plano)):[];
  renderPlanoTable();
  document.getElementById('mPrazo').value=r.prazo||'';
  document.getElementById('mResponsavel').value=r.responsavel||'';
  OM('mo-r');
}
 
function salvarTratativa(){
  const r=DB.risks.find(x=>x.id===editingId);if(!r)return;
  r.statusEdit=document.getElementById('mStatusEdit').value;
  r.numOc=document.getElementById('mNumOc').value;
  r.origem=document.getElementById('mOrigem').value;
  r.dataReceb=document.getElementById('mDataReceb').value;
  r.dataHoraEvento=document.getElementById('mDataHoraEvento').value;
  r.prioridade=document.getElementById('mPrioridade').value;
  r.biblioteca=document.getElementById('mBiblioteca').value;
  r.classificacao=document.getElementById('mClassificacao').value;
  r.tipificacao=document.getElementById('mTipificacao').value;
  r.tipo=document.getElementById('mTipo').value;
  r.risco=document.getElementById('mRisco').value;
  r.local=document.getElementById('mLocal').value;
  r.empresa_env=document.getElementById('mEmpresa').value;
  r.envolvidos=document.getElementById('mEnvolvidos').value;
  r.detalhamento=document.getElementById('mDetalhamento').value;
  r.tratativas=document.getElementById('mTratativas').value;
  r.plano=JSON.parse(JSON.stringify(planoRows));
  r.prazo=document.getElementById('mPrazo').value;
  r.responsavel=document.getElementById('mResponsavel').value;
  if(r.statusEdit==='Resolvida') r.resolvida=true;
  else if(r.statusEdit==='Aberta') r.resolvida=false;
  r.status=computeStatus(r);
  const _sr=DB.risks.find(x=>x.id===editingId);if(_sr)sbUpsertOcc(_sr);sDB();CM('mo-r');renderRL();updBadges();toast('Tratativa salva.','success');
}
 
function resolverModal(){
  const r=DB.risks.find(x=>x.id===editingId);if(!r)return;
  salvarTratativa();
  r.resolvida=true;r.statusEdit='Resolvida';
  const _rr=DB.risks.find(x=>x.id===editingId);if(_rr)sbUpsertOcc(_rr);sDB();renderRL();updBadges();toast('Ocorrência marcada como resolvida.','success');
}
 
function toggleResolve(id){
  const r=DB.risks.find(x=>x.id===id);if(!r)return;
  r.resolvida=!r.resolvida;r.statusEdit=r.resolvida?'Resolvida':'Em tratamento';
  sbUpsertOcc(r);sDB();renderRL();updBadges();
  toast(r.resolvida?'Ocorrência resolvida.':'Ocorrência reaberta.','success');
}
 
function deleteOcc(id){
  if(!confirm('Excluir esta ocorrência permanentemente?'))return;
  sbDeleteOcc(id);DB.risks=DB.risks.filter(x=>x.id!==id);sDB();renderRL();updBadges();toast('Excluída.','info');
}
 
function resolveRisk(){resolverModal();}
function saveRT(){salvarTratativa();}
function viewRisk(id){openRiskModal(id);}
function delRisk(){if(!curRI)return;if(!confirm('Excluir?'))return;sbDeleteOcc(curRI);DB.risks=DB.risks.filter(x=>x.id!==curRI);sDB();CM('mo-r');renderRL();updBadges();toast('Excluída.','info');}
 
function addPlanoRow(){planoRows.push({oq:'',porq:'',como:'',quem:'',onde:'',quando:'',status:'Pendente'});renderPlanoTable();}
function deletePlanoRow(i){planoRows.splice(i,1);renderPlanoTable();}
function updatePlanoField(i,f,v){planoRows[i][f]=v;if(f==='status'){const s=document.querySelector('.plano-status-sel[data-idx="'+i+'"]');if(s)applyPlanoCls(s,v);}}
function applyPlanoCls(sel,val){sel.className='plano-status-sel';const m={'Pendente':'s-pendente','Em andamento':'s-andamento','Concluído':'s-concluido','Cancelado':'s-cancelado'};if(m[val])sel.classList.add(m[val]);}
function escH(s){if(!s)return'';return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function renderPlanoTable(){
  const w=document.getElementById('planoTable');if(!w)return;
  if(!planoRows.length){w.innerHTML='<div style="color:var(--ink3);font-size:.72rem;padding:8px 0;">Nenhuma ação adicionada. Clique em &ldquo;+ Adicionar linha&rdquo; para começar.</div>';return;}
  const m={'Pendente':'s-pendente','Em andamento':'s-andamento','Concluído':'s-concluido','Cancelado':'s-cancelado'};
  let h='<div class="plano-table-wrap"><table class="plano-table"><thead><tr><th>#</th><th>O quê?</th><th>Por quê?</th><th>Como?</th><th>Quem?</th><th>Onde?</th><th>Quando?</th><th>Status</th><th></th></tr></thead><tbody>';
  planoRows.forEach(function(r,i){
    const sc=m[r.status]||'s-pendente';
    h+='<tr>'+
      '<td style="color:var(--ink3);font-family:var(--mono);text-align:center;width:24px;">'+(i+1)+'</td>'+
      '<td><textarea class="plano-td-input" rows="2" oninput="updatePlanoField('+i+',\'oq\',this.value)">'+escH(r.oq)+'</textarea></td>'+
      '<td><textarea class="plano-td-input" rows="2" oninput="updatePlanoField('+i+',\'porq\',this.value)">'+escH(r.porq)+'</textarea></td>'+
      '<td><textarea class="plano-td-input" rows="2" oninput="updatePlanoField('+i+',\'como\',this.value)">'+escH(r.como)+'</textarea></td>'+
      '<td><textarea class="plano-td-input" rows="2" oninput="updatePlanoField('+i+',\'quem\',this.value)">'+escH(r.quem)+'</textarea></td>'+
      '<td><textarea class="plano-td-input" rows="2" oninput="updatePlanoField('+i+',\'onde\',this.value)">'+escH(r.onde)+'</textarea></td>'+
      '<td><input type="date" class="plano-td-input" style="min-height:unset;" value="'+escH(r.quando)+'" onchange="updatePlanoField('+i+',\'quando\',this.value)"/></td>'+
      '<td style="min-width:110px;"><select class="plano-status-sel '+sc+'" data-idx="'+i+'" onchange="updatePlanoField('+i+',\'status\',this.value)">'+
        '<option '+(r.status==='Pendente'?'selected':'')+'>Pendente</option>'+
        '<option '+(r.status==='Em andamento'?'selected':'')+'>Em andamento</option>'+
        '<option '+(r.status==='Concluído'?'selected':'')+'>Concluído</option>'+
        '<option '+(r.status==='Cancelado'?'selected':'')+'>Cancelado</option>'+
      '</select></td>'+
      '<td><button class="btn-del-row" onclick="deletePlanoRow('+i+')" title="Remover">✕</button></td>'+
    '</tr>';
  });
  h+='</tbody></table></div>';w.innerHTML=h;
}
 
// USUÁRIOS
const UC=['#374151','#1E40AF','#065F46','#92400E','#7C2D12','#1E3A5F'];
function uClr(u){let h=0;for(let c of u)h=c.charCodeAt(0)+((h<<5)-h);return UC[Math.abs(h)%UC.length];}
function renderUT(){
  document.getElementById('ut-tb').innerHTML=DB.users.map(u=>`<tr>
    <td><div style="display:flex;align-items:center;gap:7px;"><div style="width:26px;height:26px;border-radius:var(--r);background:${uClr(u.username)};display:flex;align-items:center;justify-content:center;font-size:.65rem;font-weight:700;color:#fff;">${u.name[0].toUpperCase()}</div><span style="font-family:var(--mono);font-size:.72rem;">${esc(u.username)}</span></div></td>
    <td>${esc(u.name)}</td>
    <td><span class="badge ${u.role==='admin'?'b-blue':'b-gray'}">${u.role==='admin'?'Administrador':'Usuário'}</span></td>
    <td style="font-size:.75rem;color:var(--ink3);">${esc(u.cargo||'—')}</td>
    <td><span class="badge ${u.active!==false?'b-green':'b-gray'}">${u.active!==false?'Ativo':'Inativo'}</span></td>
    <td style="font-size:.72rem;color:var(--ink3);font-family:var(--mono);">${u.lastLogin?fmtDT(u.lastLogin):'Nunca'}</td>
    <td><div class="ta"><button class="btn btn-s btn-sm" onclick="openUM('${u.id}')">Editar</button>${u.id!==CU.id?'<button class="btn btn-d btn-sm" onclick="togUA(\''+u.id+'\')">'+(u.active!==false?'Desativar':'Ativar')+'</button>':''}</div></td>
  </tr>`).join('');
}
function openUM(id){
  editUID=id||null;document.getElementById('mo-u-t').textContent=id?'Editar Usuário':'Novo Usuário';
  if(id){const u=DB.users.find(x=>x.id===id);if(u){document.getElementById('u-nm').value=u.name||'';document.getElementById('u-un').value=u.username||'';document.getElementById('u-pw').value='';document.getElementById('u-ro').value=u.role||'user';document.getElementById('u-cg').value=u.cargo||'';}}
  else{['u-nm','u-un','u-pw','u-cg'].forEach(id=>document.getElementById(id).value='');document.getElementById('u-ro').value='user';}
  OM('mo-u');
}
function togUA(id){const u=DB.users.find(x=>x.id===id);if(!u)return;u.active=!u.active;sbUpsertUser(u);sDB();renderUT();toast('Usuário '+(u.active?'ativado':'desativado')+'.','info');}
function saveUser(){
  const nm=document.getElementById('u-nm').value.trim(),un=document.getElementById('u-un').value.trim(),pw=document.getElementById('u-pw').value,ro=document.getElementById('u-ro').value,cg=document.getElementById('u-cg').value.trim();
  if(!nm||!un){toast('Nome e usuário são obrigatórios.','error');return;}
  if(editUID){const u=DB.users.find(x=>x.id===editUID);if(!u)return;u.name=nm;u.username=un;u.role=ro;u.cargo=cg;if(pw)u.pass=pw;}
  else{if(!pw){toast('Informe uma senha.','error');return;}if(DB.users.find(x=>x.username===un)){toast('Esse nome de usuário já existe.','error');return;}DB.users.push({id:gId(),username:un,pass:pw,name:nm,role:ro,cargo:cg,active:true,lastLogin:''});}
  const _nu=DB.users.find(x=>x.id===(editUID||x.id));if(_nu)sbUpsertUser(_nu);sDB();CM('mo-u');renderUT();toast('Usuário salvo.','success');
}
function savePerfil(){
  CU.name=document.getElementById('pf-fn').value||CU.name;CU.cargo=document.getElementById('pf-cg').value;
  const u=DB.users.find(x=>x.id===CU.id);if(u){u.name=CU.name;u.cargo=CU.cargo;sbUpsertUser(u);}sDB();
  document.getElementById('tn').textContent=CU.name;['ta','pf-av'].forEach(id=>document.getElementById(id).textContent=CU.name[0].toUpperCase());document.getElementById('pf-nm').textContent=CU.name;
  toast('Perfil atualizado.','success');
}
 
// BOOT — async IIFE so we can await lDB properly
(async()=>{
  await lDB();
  // Seed demo data only if occurrences table is empty
  if(!DB.risks.length){
    DB.risks=[
      {id:gId(),titulo:'Avistamento de ave de grande porte na pista 10/28',agente:'Carlos Lima',
       desc:'Garça-branca avistada durante procedimento de pouso. Afugentamento realizado.',
       data:'2025-05-10',empresa:'BHA - FAUNA',status:'Em tratamento',prioridade:'Alta',
       classificacao:'RISCO FAUNA',tratativas:'Afugentamento realizado imediatamente.',
       responsavel:'Maria Souza',resolvida:false,plano:[],
       createdAt:new Date().toISOString(),createdBy:'u1'},
      {id:gId(),titulo:'FOD identificado na posição P2 BOX 127',agente:'João Mendes',
       desc:'Parafuso M8 encontrado na área de segurança da aeronave durante inspeção de rotina.',
       data:'2025-05-12',empresa:'GOL',status:'Aberta',prioridade:'Média',
       classificacao:'OC. AREA DE MOVIMENTO',tratativas:'',responsavel:'',
       resolvida:false,plano:[],
       createdAt:new Date().toISOString(),createdBy:'u1'}
    ];
    await sbUpsertOcc(DB.risks[0]);
    await sbUpsertOcc(DB.risks[1]);
    sDB();
  }
  updBadges();
})();