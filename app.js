(function(){
'use strict';
var CFG=window.GM_CONFIG||{};
var STATUS=['Concluído','Em andamento','Cancelado'];
var S={rows:[],loaded:false,error:false,booting:true,fatal:'',session:null,isOwner:false,team:[],teamLoaded:false,demo:false,
  fotos:[],edit:null,dateTouched:false,saving:false,fails:0,lockUntil:0,f:{mes:null,mot:'',seg:'',semValor:false},fill:null,view:'',_demo:null};
var sb=null,poll=null,urlCache={};

function $(s){return document.querySelector(s)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function brl(n){return (n==null||n==='')?'—':Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}
function num(n){return Number(n||0).toLocaleString('pt-BR')}
function fmtData(d){return d?String(d).split('-').reverse().join('/'):'—'}
function pad(n){return String(n).padStart(2,'0')}
function today(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function nowHM(){var d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())}
function mins(a,b){if(!a||!b)return null;var x=a.split(':').map(Number),y=b.split(':').map(Number);var d=(y[0]*60+y[1])-(x[0]*60+x[1]);if(d<0)d+=1440;return d}
function fmtMin(m){return m==null?'—':(m>=60?Math.floor(m/60)+'h'+pad(Math.round(m%60)):Math.round(m)+' min')}
function durMin(r){return mins(r.inicio||r.chegada,r.fim)}
function parseNum(s){s=String(s||'').replace(/[R$\s]/g,'');if(!s)return null;if(s.indexOf(',')>-1)s=s.replace(/\./g,'').replace(',','.');var n=Number(s);return isFinite(n)?n:null}
var toastT=null;
function toast(t){var el=$('#toast');el.textContent=t;el.hidden=false;clearTimeout(toastT);toastT=setTimeout(function(){el.hidden=true},3200)}
function mesLabel(ym){var p=ym.split('-');var s=new Date(+p[0],+p[1]-1,1).toLocaleDateString('pt-BR',{month:'long',year:'numeric'});return s.charAt(0).toUpperCase()+s.slice(1)}
function pill(st){var c=st==='Concluído'?'ok':st==='Cancelado'?'no':'run';return '<span class="pill '+c+'">'+esc(st||'—')+'</span>'}
function card(t,p){return '<div class="card empty"><h3>'+t+'</h3><p>'+p+'</p></div>'}
function uuid(){return (window.crypto&&crypto.randomUUID)?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2)}

/* ---------- dados (Supabase) ---------- */
function hm(t){return t?String(t).slice(0,5):''}
function toRow(x,val){
  return {id:x.id,driverId:x.driver_id,motorista:x.motorista,data:x.data,seguradora:x.seguradora,protocolo:x.protocolo,segurado:x.segurado,telefone:x.telefone||'',
    modelo:x.modelo,placa:x.placa,cor:x.cor||'',origem:x.origem,destino:x.destino,km:x.km==null?null:Number(x.km),chegada:hm(x.chegada),inicio:hm(x.inicio),fim:hm(x.fim),
    status:x.status,obs:x.obs||'',fotos:x.fotos||[],valor:val==null?null:Number(val),criadoEm:x.criado_em};
}
async function fetchAll(table,cols,order){
  var out=[],from=0,step=1000;
  for(;;){
    var q=sb.from(table).select(cols);
    order.forEach(function(o){q=q.order(o[0],{ascending:o[1]})});
    var r=await q.range(from,from+step-1);
    if(r.error)throw r.error;
    out=out.concat(r.data);
    if(r.data.length<step)break;
    from+=step;
  }
  return out;
}
async function loadRows(){
  var rows=await fetchAll('servicos','*',[['data',false],['criado_em',false],['id',true]]);
  var vals={};
  if(S.isOwner){(await fetchAll('servico_valores','servico_id,valor',[['servico_id',true]])).forEach(function(v){vals[v.servico_id]=v.valor})}
  S.rows=rows.map(function(x){return toRow(x,vals[x.id])});S.loaded=true;S.error=false;
}
async function refresh(){try{await loadRows()}catch(e){S.error=true}onData()}
function onData(){
  if(!S.session)return;
  if(S.view==='novo')fillSeg();
  else if(S.fill)S.fill();
}
function startPolling(){
  stopPolling();
  poll=setInterval(function(){if(!document.hidden&&S.session)refresh()},60000);
}
function stopPolling(){if(poll){clearInterval(poll);poll=null}}
document.addEventListener('visibilitychange',function(){if(!document.hidden&&S.session)refresh()});

function sortRows(a){return a.slice().sort(function(x,y){return (y.data||'').localeCompare(x.data||'')||(y.criadoEm||'').localeCompare(x.criadoEm||'')})}
function demoRows(){
  if(S._demo)return S._demo;
  var out=[],d0=new Date(),y=d0.getFullYear(),m=d0.getMonth(),s=7;
  function rnd(){s=(s*9301+49297)%233280;return s/233280}
  var mot=['Motorista 1','Motorista 2','Motorista 3'],seg=['Seguradora A','Seguradora B'],mod=['Hatch 1.0','Sedan 2.0','SUV médio','Picape','Utilitário'],cor=['Branco','Prata','Preto','Vermelho','Cinza'];
  var dias=Math.max(1,Math.min(d0.getDate(),28)),L='ABCDEFGHJKLMNPRSTUVXZ';
  for(var i=0;i<26;i++){
    var dia=1+Math.floor(rnd()*dias),h=7+Math.floor(rnd()*11),dur=35+Math.floor(rnd()*70);
    var ini=pad(h)+':'+pad(Math.floor(rnd()*60)),fimM=(h*60+parseInt(ini.slice(3),10)+dur)%1440;
    var st=rnd()<.1?'Cancelado':'Concluído';
    out.push({id:'demo'+i,_demo:true,driverId:'demo',motorista:mot[Math.floor(rnd()*3)],data:y+'-'+pad(m+1)+'-'+pad(dia),
      seguradora:seg[Math.floor(rnd()*2)],protocolo:String(100000+Math.floor(rnd()*899999)),segurado:'Segurado de exemplo',telefone:'',
      modelo:mod[Math.floor(rnd()*5)],cor:cor[Math.floor(rnd()*5)],
      placa:L[Math.floor(rnd()*L.length)]+L[Math.floor(rnd()*L.length)]+L[Math.floor(rnd()*L.length)]+Math.floor(rnd()*10)+L[Math.floor(rnd()*L.length)]+Math.floor(rnd()*10)+Math.floor(rnd()*10),
      origem:'Endereço de coleta (exemplo)',destino:'Oficina ou depósito (exemplo)',km:8+Math.floor(rnd()*80),
      chegada:ini,inicio:ini,fim:pad(Math.floor(fimM/60))+':'+pad(fimM%60),status:st,obs:'',fotos:[],valor:st==='Cancelado'?null:150+Math.floor(rnd()*330),criadoEm:''});
  }
  S._demo=sortRows(out);return S._demo;
}
function rowsAll(){return S.demo?demoRows():S.rows}
function mine(r){return !!S.session&&r.driverId===S.session.id}
function filtered(){var f=S.f;return rowsAll().filter(function(r){
  return (!f.mes||(r.data||'').indexOf(f.mes)===0)&&(!f.mot||r.motorista===f.mot)&&(!f.seg||r.seguradora===f.seg)&&(!f.semValor||r.valor==null)})}
function uniq(a){var o={};a.forEach(function(x){if(x)o[x]=1});return Object.keys(o).sort(function(x,y){return x.localeCompare(y,'pt-BR')})}

/* ---------- fotos (Storage privado, links temporários) ---------- */
async function signAll(paths){
  var need=paths.filter(function(p){var c=urlCache[p];return !c||c.exp<Date.now()});
  if(!need.length)return;
  var r=await sb.storage.from('fotos').createSignedUrls(need,3600);
  (r.data||[]).forEach(function(x){if(x.signedUrl&&x.path)urlCache[x.path]={u:x.signedUrl,exp:Date.now()+3300000}});
}
function hydrate(root){
  var els=Array.prototype.slice.call(root.querySelectorAll('[data-p]'));
  if(!els.length)return;
  signAll(els.map(function(e){return e.dataset.p})).then(function(){
    els.forEach(function(e){var c=urlCache[e.dataset.p];if(!c)return;if(e.tagName==='IMG')e.src=c.u;else e.href=c.u});
  }).catch(function(){});
}

/* ---------- navegação ---------- */
function tabsFor(){if(!S.session)return [];return S.isOwner?[['painel','Painel'],['servicos','Serviços'],['novo','Novo serviço'],['equipe','Equipe']]:[['novo','Novo serviço'],['meus','Meus serviços']]}
function currentView(){
  var h=location.hash.slice(1),ok=tabsFor().map(function(t){return t[0]});
  return ok.indexOf(h)>-1?h:ok[0];
}
function go(v){if(location.hash==='#'+v)show();else location.hash=v}
function renderTabs(v){
  $('#tabs').innerHTML=tabsFor().map(function(t){return '<button type="button" class="tab" data-v="'+t[0]+'"'+(t[0]===v?' aria-current="page"':'')+'>'+t[1]+'</button>'}).join('');
}
function renderWho(){
  if(!S.session){$('#who').innerHTML='';return}
  $('#who').innerHTML='<b>'+esc(S.session.nome)+'</b>'+(S.isOwner?'Gestor':'Motorista')+' · <button type="button" class="lnk" data-act="pin">Trocar senha</button> · <button type="button" class="lnk" data-act="out">Sair</button>';
}
function show(){
  S.fill=null;
  var m=$('#main');renderWho();
  if(S.booting){renderTabs('');m.innerHTML=card('Carregando','Conectando…');return}
  if(S.fatal){renderTabs('');m.innerHTML=card('Não foi possível abrir o app',esc(S.fatal));return}
  if(!S.session){renderTabs('');if(location.hash==='#primeiro')renderSetup(m);else renderLogin(m);return}
  var v=currentView();S.view=v;renderTabs(v);
  if(v==='novo')renderForm(m,S.edit);
  else if(v==='meus')renderMeus(m);
  else if(v==='painel')renderPainel(m);
  else if(v==='equipe')renderEquipe(m);
  else renderServicos(m);
  window.scrollTo(0,0);
}

/* ---------- formulário ---------- */
function renderForm(m,rec){
  S.dateTouched=false;
  if(!rec)S.fotos=[];else S.fotos=(rec.fotos||[]).slice();
  var v=function(k){return esc(rec&&rec[k]!=null?rec[k]:'')};
  var nome=rec?rec.motorista:S.session.nome;
  var dataV=rec?rec.data:today();
  var tm=function(id,label){return '<div class="f"><label for="'+id+'">'+label+'</label><div class="tm"><input type="time" id="'+id+'" name="'+id+'" value="'+v(id)+'"><button type="button" class="btn sm" data-now="'+id+'">Agora</button></div></div>'};
  m.innerHTML='<div class="title-row"><h2>'+(rec?'Editar serviço':'Novo serviço')+'</h2>'+(rec?'<button type="button" class="btn sm" id="cancelEdit">Cancelar edição</button>':'')+'</div>'
  +'<form id="frm" class="card" autocomplete="off" novalidate>'
  +'<h3 class="sec">Serviço</h3><div class="grid">'
  +'<div class="f"><label for="data">Data</label><input type="date" id="data" name="data" required value="'+esc(dataV)+'"></div>'
  +'<div class="f"><label for="seguradora">Seguradora</label><input id="seguradora" name="seguradora" list="dlSeg" required value="'+v('seguradora')+'"><datalist id="dlSeg"></datalist></div>'
  +'<div class="f"><label for="protocolo">Nº do protocolo (enviado pela seguradora)</label><input id="protocolo" name="protocolo" inputmode="numeric" required value="'+v('protocolo')+'"></div>'
  +'<div class="f"><label for="status">Situação</label><select id="status" name="status">'+STATUS.map(function(s){return '<option'+((rec?rec.status:'Concluído')===s?' selected':'')+'>'+s+'</option>'}).join('')+'</select></div>'
  +'</div>'
  +'<h3 class="sec" style="margin-top:20px">Segurado</h3><div class="grid">'
  +'<div class="f"><label for="segurado">Nome do segurado</label><input id="segurado" name="segurado" required value="'+v('segurado')+'"></div>'
  +'<div class="f"><label for="telefone">Telefone</label><input type="tel" id="telefone" name="telefone" inputmode="tel" value="'+v('telefone')+'"></div>'
  +'</div>'
  +'<h3 class="sec" style="margin-top:20px">Veículo</h3><div class="grid">'
  +'<div class="f"><label for="modelo">Modelo</label><input id="modelo" name="modelo" required value="'+v('modelo')+'"></div>'
  +'<div class="f"><label for="placa">Placa</label><input id="placa" name="placa" required maxlength="8" style="text-transform:uppercase" value="'+v('placa')+'"></div>'
  +'<div class="f"><label for="cor">Cor</label><input id="cor" name="cor" value="'+v('cor')+'"></div>'
  +'</div>'
  +'<h3 class="sec" style="margin-top:20px">Trajeto</h3><div class="grid">'
  +'<div class="f wide"><label for="origem">Origem (local de coleta)</label><input id="origem" name="origem" required value="'+v('origem')+'"></div>'
  +'<div class="f wide"><label for="destino">Destino (local de entrega)</label><input id="destino" name="destino" required value="'+v('destino')+'"></div>'
  +'<div class="f"><label for="km">Km rodados</label><input id="km" name="km" inputmode="decimal" value="'+v('km')+'"></div>'
  +'</div>'
  +'<h3 class="sec" style="margin-top:20px">Horários</h3><div class="grid">'+tm('chegada','Chegada ao local')+tm('inicio','Início do serviço')+tm('fim','Fim do serviço')+'</div>'
  +'<h3 class="sec" style="margin-top:20px">Fotos e observações</h3><div class="grid">'
  +'<div class="f wide" id="fotoBox"></div>'
  +'<div class="f wide"><label for="obs">Observações</label><textarea id="obs" name="obs">'+v('obs')+'</textarea></div>'
  +'</div>'
  +'<h3 class="sec" style="margin-top:20px">Motorista</h3><div class="grid">'
  +'<div class="f"><label for="motorista">Motorista (do seu login)</label><input id="motorista" name="motorista" required readonly value="'+esc(nome)+'"></div>'
  +(S.isOwner?'<div class="f"><label for="valor">Valor do serviço (R$)</label><input id="valor" name="valor" inputmode="decimal" value="'+(rec&&rec.valor!=null?esc(String(rec.valor).replace('.',',')):'')+'"></div>':'')
  +'</div>'
  +'<div class="actions"><button type="submit" class="btn primary" id="saveBtn">'+(rec?'Salvar alterações':'Registrar serviço')+'</button></div>'
  +'</form>';
  renderFotoBox();fillSeg();
  var frm=$('#frm');
  frm.addEventListener('submit',submit);
  frm.addEventListener('input',function(e){if(e.target.id==='data')S.dateTouched=true});
  frm.addEventListener('click',function(e){var b=e.target.closest('[data-now]');if(b){$('#'+b.dataset.now).value=nowHM()}});
  var ce=$('#cancelEdit');if(ce)ce.addEventListener('click',function(){S.edit=null;S.fotos=[];go(S.isOwner?'servicos':'meus')});
}
function fillSeg(){var dlEl=$('#dlSeg');if(dlEl)dlEl.innerHTML=uniq(S.rows.map(function(r){return r.seguradora})).map(function(x){return '<option value="'+esc(x)+'">'}).join('')}
function renderFotoBox(){
  var b=$('#fotoBox');if(!b)return;
  b.innerHTML='<label for="fotoIn">Fotos do veículo e do local</label><input type="file" id="fotoIn" accept="image/*" multiple><div class="fotos">'
    +S.fotos.map(function(p,i){return '<figure><img data-p="'+esc(p)+'" alt="Foto '+(i+1)+'"><button type="button" data-rm="'+i+'" aria-label="Remover foto '+(i+1)+'">×</button></figure>'}).join('')+'</div>';
  $('#fotoIn').addEventListener('change',function(e){addPhotos(Array.prototype.slice.call(e.target.files));e.target.value=''});
  b.querySelectorAll('[data-rm]').forEach(function(x){x.addEventListener('click',function(){S.fotos.splice(+x.dataset.rm,1);renderFotoBox()})});
  hydrate(b);
}
function shrink(file){
  return new Promise(function(res,rej){
    var url=URL.createObjectURL(file),img=new Image();
    img.onload=function(){
      var k=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');
      c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      URL.revokeObjectURL(url);c.toBlob(function(b){b?res(b):rej(new Error('blob'))},'image/jpeg',0.82);
    };
    img.onerror=function(){URL.revokeObjectURL(url);rej(new Error('img'))};
    img.src=url;
  });
}
async function addPhotos(files){
  for(var i=0;i<files.length;i++){
    try{
      var b=await shrink(files[i]),path=S.session.id+'/'+uuid()+'.jpg';
      var r=await sb.storage.from('fotos').upload(path,b,{contentType:'image/jpeg'});
      if(r.error)throw r.error;
      S.fotos.push(path);
    }catch(e){toast('Não foi possível enviar uma das fotos.')}
    renderFotoBox();
  }
}
async function saveValor(id,v){
  var r=v==null?await sb.from('servico_valores').delete().eq('servico_id',id):await sb.from('servico_valores').upsert({servico_id:id,valor:v});
  if(r.error)throw r.error;
}
async function submit(e){
  e.preventDefault();
  if(S.saving)return;
  var f=e.target;
  if(!f.reportValidity())return;
  var g=function(n){return f.elements[n].value.trim()};
  var km=g('km');
  var pay={data:(S.dateTouched||S.edit)?g('data'):today(),seguradora:g('seguradora'),protocolo:g('protocolo'),segurado:g('segurado'),telefone:g('telefone'),
    modelo:g('modelo'),placa:g('placa').toUpperCase().replace(/[^A-Z0-9]/g,''),cor:g('cor'),origem:g('origem'),destino:g('destino'),
    km:km===''?null:parseNum(km),chegada:g('chegada')||null,inicio:g('inicio')||null,fim:g('fim')||null,status:g('status'),obs:g('obs'),motorista:g('motorista'),fotos:S.fotos.slice()};
  var valor=(S.isOwner&&f.elements.valor)?parseNum(f.elements.valor.value):undefined;
  S.saving=true;var btn=$('#saveBtn');btn.disabled=true;
  try{
    var id;
    if(S.edit){
      var u=await sb.from('servicos').update(pay).eq('id',S.edit.id);
      if(u.error)throw u.error;id=S.edit.id;
    }else{
      pay.driver_id=S.session.id;
      var i=await sb.from('servicos').insert(pay).select('id').single();
      if(i.error)throw i.error;id=i.data.id;
    }
    if(valor!==undefined)await saveValor(id,valor);
    toast(S.edit?'Alterações salvas.':'Serviço registrado.');
    S.edit=null;S.fotos=[];S.saving=false;
    await refresh();
    go(S.isOwner?'servicos':'meus');
  }catch(err){
    S.saving=false;btn.disabled=false;
    toast('Não foi possível salvar. Confira a conexão e tente de novo.');
  }
}

/* ---------- listas ---------- */
function itemHTML(r,showVal){
  return '<button type="button" class="it" data-id="'+esc(r.id)+'"><span class="it-top"><b>'+fmtData(r.data)+'</b> <span class="mut">· '+esc(r.seguradora)+' · Prot. '+esc(r.protocolo)+'</span></span>'
   +'<span class="it-mid"><span class="plate">'+esc(r.placa||'—')+'</span> '+esc(r.modelo)+(r.cor?' · '+esc(r.cor):'')+'</span>'
   +'<span class="it-route">'+esc(r.origem)+' → '+esc(r.destino)+'</span>'
   +'<span class="it-end">'+pill(r.status)+(showVal?'<span class="val">'+brl(r.valor)+'</span>':'')+'</span></button>';
}
function bindList(el){el.addEventListener('click',function(e){var b=e.target.closest('.it');if(b)openDetail(b.dataset.id)})}
function stateCard(){
  if(!S.loaded)return card(S.error?'Não foi possível carregar':'Carregando serviços',S.error?'Confira a internet. A lista tenta de novo sozinha a cada minuto.':'Buscando os registros…');
  return '';
}
function renderMeus(m){
  m.innerHTML='<div class="title-row"><h2>Meus serviços</h2><button type="button" class="btn primary" id="nv">Novo serviço</button></div><div id="res"></div>';
  $('#nv').addEventListener('click',function(){S.edit=null;S.fotos=[];go('novo')});
  S.fill=function(){
    var res=$('#res'),st=stateCard();
    if(st){res.innerHTML=st;return}
    var rows=sortRows(S.rows.filter(mine));
    if(!rows.length){res.innerHTML='<div class="card empty"><h3>Nenhum serviço ainda</h3><p>Os atendimentos que você registrar aparecem aqui.</p><button type="button" class="btn primary" id="nv2">Registrar o primeiro serviço</button></div>';$('#nv2').addEventListener('click',function(){go('novo')});return}
    var t=today(),hoje=rows.filter(function(r){return r.data===t}).length,mes=rows.filter(function(r){return (r.data||'').indexOf(t.slice(0,7))===0}).length;
    res.innerHTML='<p class="mut" style="margin:0 0 12px">'+hoje+' hoje · '+mes+' neste mês</p><div class="list">'+rows.map(function(r){return itemHTML(r,false)}).join('')+'</div>';
    bindList(res);
  };
  S.fill();
}
function filtersHTML(){
  return '<div class="filters"><div class="f"><label for="fMes">Período</label><select id="fMes"></select></div>'
   +'<div class="f"><label for="fMot">Motorista</label><select id="fMot"></select></div>'
   +'<div class="f"><label for="fSeg">Seguradora</label><select id="fSeg"></select></div>'
   +'<label class="chk"><input type="checkbox" id="fSv"> Só sem valor</label>'
   +'<button type="button" class="btn" id="exp">Exportar Excel</button></div>';
}
var optSig={};
function setOpts(id,opts,val){
  var el=$('#'+id);if(!el)return;
  var sig=JSON.stringify(opts);
  if(optSig[id]!==sig){optSig[id]=sig;el.innerHTML=opts.map(function(o){return '<option value="'+esc(o[0])+'">'+esc(o[1])+'</option>'}).join('')}
  el.value=val;
}
function fillFilters(){
  var all=rowsAll(),meses=uniq(all.map(function(r){return (r.data||'').slice(0,7)})).reverse(),cur=today().slice(0,7);
  if(S.f.mes===null&&(S.loaded||S.demo))S.f.mes=meses.indexOf(cur)>-1?cur:'';
  var mv=S.f.mes===null?'':S.f.mes;
  if(mv&&meses.indexOf(mv)<0)meses.unshift(mv);
  setOpts('fMes',[['','Todos os períodos']].concat(meses.map(function(x){return [x,mesLabel(x)]})),mv);
  setOpts('fMot',[['','Todos']].concat(uniq(all.map(function(r){return r.motorista})).map(function(x){return [x,x]})),S.f.mot);
  setOpts('fSeg',[['','Todas']].concat(uniq(all.map(function(r){return r.seguradora})).map(function(x){return [x,x]})),S.f.seg);
  $('#fSv').checked=S.f.semValor;
}
function bindFilters(){
  optSig={};
  $('#fMes').addEventListener('change',function(e){S.f.mes=e.target.value;S.fill()});
  $('#fMot').addEventListener('change',function(e){S.f.mot=e.target.value;S.fill()});
  $('#fSeg').addEventListener('change',function(e){S.f.seg=e.target.value;S.fill()});
  $('#fSv').addEventListener('change',function(e){S.f.semValor=e.target.checked;S.fill()});
  $('#exp').addEventListener('click',function(){var r=sortRows(filtered());if(!r.length){toast('Não há serviços neste filtro para exportar.');return}exportar(r,S.f.mes||'todos')});
}
function demoBanner(){return S.demo?'<div class="banner"><span>Dados de exemplo. Nada disto foi salvo.</span><button type="button" class="btn sm" id="demoOff">Sair do exemplo</button></div>':''}
function bindDemoOff(){var b=$('#demoOff');if(b)b.addEventListener('click',function(){S.demo=false;S.f.mes=null;show()})}
function renderServicos(m){
  m.innerHTML='<div class="title-row"><h2>Serviços</h2><button type="button" class="btn primary" id="nv">Novo serviço</button></div><div id="ban"></div>'+filtersHTML()+'<div id="res"></div>';
  $('#nv').addEventListener('click',function(){S.edit=null;S.fotos=[];go('novo')});
  bindFilters();
  S.fill=function(){
    $('#ban').innerHTML=demoBanner();bindDemoOff();fillFilters();
    var res=$('#res'),st=S.demo?'':stateCard();
    if(st){res.innerHTML=st;return}
    var rows=sortRows(filtered());
    if(!rowsAll().length){res.innerHTML=emptyOwner();bindEmpty();return}
    if(!rows.length){res.innerHTML=card('Nada neste filtro','Mude o período, o motorista ou a seguradora.');return}
    var tot=rows.reduce(function(a,r){return a+(r.valor||0)},0);
    res.innerHTML='<p class="mut" style="margin:0 0 12px">'+rows.length+' serviço'+(rows.length>1?'s':'')+' · '+brl(tot)+'</p><div class="list">'+rows.map(function(r){return itemHTML(r,true)}).join('')+'</div>';
    bindList(res);
  };
  S.fill();
}
function emptyOwner(){return '<div class="card empty"><h3>Nenhum serviço registrado</h3><p>Quando os motoristas preencherem o primeiro atendimento, os totais, gráficos e a lista aparecem aqui. Quer ver como fica?</p><button type="button" class="btn primary" id="demoOn">Ver com dados de exemplo</button></div>'}
function bindEmpty(){var b=$('#demoOn');if(b)b.addEventListener('click',function(){S.demo=true;S.f.mes=null;show()})}

/* ---------- painel ---------- */
function groupBy(rows,key){
  var o={};rows.forEach(function(r){var k=r[key]||'—';var g=o[k]||(o[k]={k:k,n:0,km:0,val:0});g.n++;g.km+=r.km||0;g.val+=r.valor||0});
  return Object.keys(o).map(function(k){return o[k]}).sort(function(a,b){return b.n-a.n});
}
function groupHTML(g,money){
  var mx=Math.max.apply(null,g.map(function(x){return x.n}).concat([1]));
  return g.map(function(x){return '<div class="gb"><span class="gb-l" title="'+esc(x.k)+'">'+esc(x.k)+'</span><span class="gb-t"><i style="width:'+(100*x.n/mx).toFixed(1)+'%"></i></span><span class="gb-n">'+x.n+'</span><span class="gb-s">'+num(x.km)+' km'+(money?' · '+brl(x.val):'')+'</span></div>'}).join('');
}
function barSVG(items,label){
  var W=480,H=200,L=28,R=6,T=10,B=26,pw=W-L-R,ph=H-T-B;
  var mx=Math.max.apply(null,items.map(function(i){return i.v}).concat([1])),step=Math.max(1,Math.ceil(mx/4)),top=step*Math.ceil(mx/step),g='',ticks=top/step;
  for(var i=0;i<=ticks;i++){var y=T+ph-ph*(i*step)/top;g+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y.toFixed(1)+'" y2="'+y.toFixed(1)+'" class="gl"/><text x="'+(L-5)+'" y="'+(y+4).toFixed(1)+'" text-anchor="end" class="tx">'+(i*step)+'</text>'}
  var bw=pw/items.length,k=Math.ceil(items.length/12);
  items.forEach(function(it,i){
    var h=ph*it.v/top,x=L+i*bw+bw*0.15,y=T+ph-h;
    g+='<rect x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+(bw*0.7).toFixed(1)+'" height="'+h.toFixed(1)+'" rx="2" class="bar"><title>'+esc(it.t)+': '+it.v+'</title></rect>';
    if(i%k===0)g+='<text x="'+(L+i*bw+bw/2).toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle" class="tx">'+esc(it.l)+'</text>';
  });
  return '<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(label)+'">'+g+'</svg>';
}
function renderPainel(m){
  m.innerHTML='<div class="title-row"><h2>Painel</h2><button type="button" class="btn primary" id="nv">Novo serviço</button></div><div id="ban"></div>'+filtersHTML()+'<div id="res"></div>';
  $('#nv').addEventListener('click',function(){S.edit=null;S.fotos=[];go('novo')});
  bindFilters();
  S.fill=function(){
    $('#ban').innerHTML=demoBanner();bindDemoOff();fillFilters();
    var res=$('#res'),st=S.demo?'':stateCard();
    if(st){res.innerHTML=st;return}
    if(!rowsAll().length){res.innerHTML=emptyOwner();bindEmpty();return}
    var rows=filtered();
    if(!rows.length){res.innerHTML=card('Nada neste filtro','Mude o período, o motorista ou a seguradora.');return}
    var valid=rows.filter(function(r){return r.status!=='Cancelado'});
    var km=valid.reduce(function(a,r){return a+(r.km||0)},0),fat=valid.reduce(function(a,r){return a+(r.valor||0)},0);
    var semV=valid.filter(function(r){return r.valor==null}).length;
    var ds=rows.map(durMin).filter(function(x){return x!=null}),dm=ds.length?ds.reduce(function(a,b){return a+b},0)/ds.length:null;
    var canc=rows.length-valid.length;
    var items,titulo;
    if(S.f.mes){
      var p=S.f.mes.split('-'),nd=new Date(+p[0],+p[1],0).getDate(),c={};
      rows.forEach(function(r){var d=+(r.data||'').slice(8,10);c[d]=(c[d]||0)+1});
      items=[];for(var d=1;d<=nd;d++)items.push({l:String(d),v:c[d]||0,t:pad(d)+'/'+p[1]});
      titulo='Serviços por dia';
    }else{
      var cm={};rows.forEach(function(r){var k=(r.data||'').slice(0,7);if(k)cm[k]=(cm[k]||0)+1});
      items=Object.keys(cm).sort().map(function(k){return {l:k.slice(5)+'/'+k.slice(2,4),v:cm[k],t:mesLabel(k)}});
      titulo='Serviços por mês';
    }
    res.innerHTML='<div class="stack">'
     +'<div class="kpis">'
     +'<div class="kpi"><div class="k">Serviços</div><div class="v">'+num(rows.length)+'</div><div class="s">'+(canc?canc+' cancelado'+(canc>1?'s':''):'nenhum cancelado')+'</div></div>'
     +'<div class="kpi"><div class="k">Faturamento</div><div class="v">'+brl(fat)+'</div><div class="s">'+(semV?'<a href="#servicos" id="lnkSv">'+semV+' sem valor</a>':'todos com valor')+'</div></div>'
     +'<div class="kpi"><div class="k">Km rodados</div><div class="v">'+num(km)+'</div><div class="s">'+(valid.length?num(Math.round(km/valid.length))+' km por serviço':'—')+'</div></div>'
     +'<div class="kpi"><div class="k">Duração média</div><div class="v">'+fmtMin(dm)+'</div><div class="s">início ao fim do serviço</div></div>'
     +'</div>'
     +'<div class="card chart"><h3 class="sec">'+titulo+'</h3>'+barSVG(items,titulo)+'</div>'
     +'<div class="two"><div class="card"><h3 class="sec">Por motorista</h3>'+groupHTML(groupBy(rows,'motorista'),true)+'</div>'
     +'<div class="card"><h3 class="sec">Por seguradora</h3>'+groupHTML(groupBy(rows,'seguradora'),true)+'</div></div>'
     +'<div><h3 class="sec">Últimos serviços</h3><div class="list" id="rec">'+sortRows(rows).slice(0,6).map(function(r){return itemHTML(r,true)}).join('')+'</div></div>'
     +'</div>';
    bindList($('#rec'));
    var l=$('#lnkSv');if(l)l.addEventListener('click',function(e){e.preventDefault();S.f.semValor=true;go('servicos')});
  };
  S.fill();
}

/* ---------- detalhe ---------- */
function openDetail(id){
  var r=rowsAll().find(function(x){return x.id===id});if(!r)return;
  var d=$('#dlg'),b=$('#dlgBody'),own=!S.demo&&(S.isOwner||mine(r)),du=durMin(r);
  var L=[['Data',fmtData(r.data)],['Motorista',r.motorista||'—'],['Seguradora',r.seguradora||'—'],['Protocolo',r.protocolo||'—'],['Segurado',r.segurado||'—'],['Telefone',r.telefone||'—'],
    ['Veículo',[r.modelo,r.cor].filter(Boolean).join(' · ')||'—'],['Placa',r.placa||'—'],['Origem',r.origem||'—'],['Destino',r.destino||'—'],['Km rodados',r.km!=null?num(r.km)+' km':'—'],
    ['Chegada',r.chegada||'—'],['Início',r.inicio||'—'],['Fim',r.fim||'—'],['Duração',fmtMin(du)]];
  if(S.isOwner)L.push(['Valor',brl(r.valor)]);
  L.push(['Observações',r.obs||'—']);
  var fo=(r.fotos||[]).map(function(x){return '<figure style="margin:0"><a data-p="'+esc(x)+'" target="_blank" rel="noopener"><img data-p="'+esc(x)+'" alt="Foto do serviço" loading="lazy"></a></figure>'}).join('');
  b.innerHTML='<div class="dh"><h2>Serviço '+esc(r.protocolo)+'</h2>'+pill(r.status)+'</div>'
   +'<dl class="dl">'+L.map(function(x){return '<dt>'+x[0]+'</dt><dd>'+esc(x[1])+'</dd>'}).join('')+'</dl>'
   +(fo?'<div class="fotos" style="margin-top:14px">'+fo+'</div>':'')
   +(S.isOwner&&!S.demo?'<div class="vrow"><div class="f"><label for="qv">Valor do serviço (R$)</label><input id="qv" inputmode="decimal" value="'+(r.valor!=null?esc(String(r.valor).replace('.',',')):'')+'"></div><button type="button" class="btn sm" id="qvs">Salvar valor</button></div>':'')
   +'<div class="actions"><button type="button" class="btn" id="dClose">Fechar</button>'
   +(own?'<button type="button" class="btn" id="dEdit">Editar</button>':'')
   +(S.isOwner&&!S.demo?'<button type="button" class="btn danger" id="dDel">Excluir</button>':'')+'</div>';
  hydrate(b);
  $('#dClose').addEventListener('click',function(){d.close()});
  var e=$('#dEdit');if(e)e.addEventListener('click',function(){d.close();S.edit=r;go('novo')});
  var q=$('#qvs');if(q)q.addEventListener('click',async function(){
    q.disabled=true;
    try{await saveValor(r.id,parseNum($('#qv').value));await refresh();toast('Valor salvo.')}catch(err){toast('Não foi possível salvar o valor.')}
    q.disabled=false;
  });
  var x=$('#dDel');if(x)x.addEventListener('click',async function(){
    if(x.dataset.sure!=='1'){x.dataset.sure='1';x.textContent='Confirmar exclusão';setTimeout(function(){if(x.isConnected){x.dataset.sure='';x.textContent='Excluir'}},4000);return}
    x.disabled=true;
    try{
      var del=await sb.from('servicos').delete().eq('id',r.id);
      if(del.error)throw del.error;
      if((r.fotos||[]).length)sb.storage.from('fotos').remove(r.fotos).catch(function(){});
      d.close();await refresh();toast('Serviço excluído.');
    }catch(err){x.disabled=false;toast('Não foi possível excluir.')}
  });
  if(!d.open)d.showModal();
}

/* ---------- exportação ---------- */
function saveFile(name,data,mime){
  var blob=new Blob([data],{type:mime}),a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},1500);
}
function exportar(rows,label){
  var head=['Data','Motorista','Seguradora','Protocolo','Segurado','Telefone','Modelo','Placa','Cor','Origem','Destino','Km','Chegada','Início','Fim','Duração (min)','Situação','Valor (R$)','Observações','Fotos'];
  var data=rows.map(function(r){var du=durMin(r);return [fmtData(r.data),r.motorista||'',r.seguradora||'',r.protocolo||'',r.segurado||'',r.telefone||'',r.modelo||'',r.placa||'',r.cor||'',r.origem||'',r.destino||'',r.km==null?'':r.km,r.chegada||'',r.inicio||'',r.fim||'',du==null?'':du,r.status||'',r.valor==null?'':r.valor,r.obs||'',(r.fotos||[]).length]});
  try{
    if(window.XLSX){
      var ws=XLSX.utils.aoa_to_sheet([head].concat(data));
      ws['!cols']=head.map(function(h,i){var w=h.length;data.forEach(function(r){w=Math.max(w,String(r[i]).length)});return {wch:Math.min(36,w+2)}});
      var wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Serviços');
      var out=XLSX.write(wb,{type:'array',bookType:'xlsx'});
      saveFile('guinho-mana-servicos-'+label+'.xlsx',new Uint8Array(out),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }else{
      var q=function(v){return '"'+String(v).replace(/"/g,'""')+'"'};
      saveFile('guinho-mana-servicos-'+label+'.csv','\ufeff'+[head].concat(data).map(function(r){return r.map(q).join(';')}).join('\r\n'),'text/csv;charset=utf-8');
    }
    toast('Arquivo pronto.');
  }catch(e){toast('Não foi possível gerar o arquivo.')}
}

/* ---------- login ---------- */
function normUser(s){return String(s||'').trim().toLowerCase()}
function userErr(u){return /^[a-z0-9._-]{3,20}$/.test(u)?'':'O usuário deve ter de 3 a 20 caracteres: letras minúsculas, números, ponto, hífen ou sublinhado.'}
function pinErr(p){
  if(!/^\d{6}$/.test(p))return 'A senha precisa ter exatamente 6 números.';
  if(/^(\d)\1{5}$/.test(p)||p==='123456'||p==='654321')return 'Escolha uma senha menos óbvia.';
  return '';
}
function emailOf(u){return u+'@'+(CFG.LOGIN_DOMAIN||'guinho-mana.invalid')}
async function openSession(user){
  var p=await sb.from('profiles').select('*').eq('id',user.id).maybeSingle();
  if(p.error||!p.data||p.data.ativo===false){await sb.auth.signOut();S.session=null;S.isOwner=false;return false}
  S.session={id:user.id,user:p.data.username,nome:p.data.nome,role:p.data.role};S.isOwner=p.data.role==='gestor';
  S.rows=[];S.loaded=false;S.f={mes:null,mot:'',seg:'',semValor:false};S.demo=false;S.edit=null;S.fotos=[];
  refresh();startPolling();
  return true;
}
async function logout(){
  stopPolling();
  try{await sb.auth.signOut()}catch(e){}
  S.session=null;S.isOwner=false;S.rows=[];S.loaded=false;S.edit=null;S.fotos=[];S.demo=false;S.team=[];S.teamLoaded=false;urlCache={};
  show();
}
function renderLogin(m){
  m.innerHTML='<div class="card auth"><h2>Entrar</h2><p class="mut" style="margin:0 0 14px">Use o usuário e a senha de 6 números que o gestor passou para você.</p>'
   +'<form id="lf" class="stack" autocomplete="on" novalidate>'
   +'<div class="f"><label for="lu">Usuário</label><input id="lu" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false"></div>'
   +'<div class="f"><label for="lp">Senha (6 números)</label><input id="lp" name="password" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password"></div>'
   +'<p class="err" id="le" role="alert"></p>'
   +'<button type="submit" class="btn primary" id="lb">Entrar</button></form></div>';
  $('#lf').addEventListener('submit',doLogin);
}
async function doLogin(e){
  e.preventDefault();
  var er=$('#le'),btn=$('#lb');
  if(Date.now()<S.lockUntil){er.textContent='Muitas tentativas. Aguarde '+Math.ceil((S.lockUntil-Date.now())/1000)+' segundos.';return}
  var u=normUser($('#lu').value),p=$('#lp').value.trim();
  if(!u||!p){er.textContent='Informe o usuário e a senha.';return}
  btn.disabled=true;er.textContent='';
  var r=await sb.auth.signInWithPassword({email:emailOf(u),password:p});
  if(r.error){
    btn.disabled=false;
    S.fails++;if(S.fails>=5){S.fails=0;S.lockUntil=Date.now()+30000}
    er.textContent=/network|fetch/i.test(r.error.message||'')?'Sem conexão. Confira a internet.':'Usuário ou senha incorretos.';
    $('#lp').value='';return;
  }
  S.fails=0;
  var ok=await openSession(r.data.user);
  if(!ok){btn.disabled=false;er.textContent='Acesso desativado. Fale com o gestor.';return}
  show();
}
function renderSetup(m){
  m.innerHTML='<div class="card auth"><h2>Primeiro acesso</h2><p class="mut" style="margin:0 0 14px">Crie o acesso do gestor. Você vai precisar do código de configuração que definiu no Supabase.</p>'
   +'<form id="sf" class="stack" autocomplete="off" novalidate>'
   +'<div class="f"><label for="sc">Código de configuração</label><input id="sc" type="password" autocomplete="off"></div>'
   +'<div class="f"><label for="sn">Seu nome</label><input id="sn"></div>'
   +'<div class="f"><label for="su">Usuário</label><input id="su" autocapitalize="none" autocorrect="off" spellcheck="false"></div>'
   +'<div class="f"><label for="sp">Senha (6 números)</label><input id="sp" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></div>'
   +'<div class="f"><label for="sp2">Repita a senha</label><input id="sp2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></div>'
   +'<p class="err" id="se" role="alert"></p><button type="submit" class="btn primary" id="sb">Criar acesso do gestor</button></form></div>';
  $('#sf').addEventListener('submit',doSetup);
}
async function doSetup(e){
  e.preventDefault();
  var er=$('#se'),btn=$('#sb'),cod=$('#sc').value.trim(),nome=$('#sn').value.trim(),u=normUser($('#su').value),p=$('#sp').value.trim(),p2=$('#sp2').value.trim();
  var msg=!cod?'Informe o código de configuração.':!nome?'Informe o seu nome.':(userErr(u)||pinErr(p)||(p!==p2?'As senhas não são iguais.':''));
  if(msg){er.textContent=msg;return}
  btn.disabled=true;er.textContent='';
  try{
    var res=await fetch(CFG.SUPABASE_URL+'/functions/v1/equipe',{method:'POST',headers:{'Content-Type':'application/json','apikey':CFG.SUPABASE_ANON_KEY},body:JSON.stringify({acao:'primeiro',codigo:cod,nome:nome,username:u,pin:p})});
    var j={};try{j=await res.json()}catch(x){}
    if(!res.ok)throw new Error(j.error||'Não foi possível criar o acesso.');
    var r=await sb.auth.signInWithPassword({email:emailOf(u),password:p});
    if(r.error)throw new Error('Acesso criado. Volte à tela de entrada e faça o login.');
    await openSession(r.data.user);
    history.replaceState(null,'',location.pathname);
    toast('Acesso do gestor criado.');show();
  }catch(err){er.textContent=err.message||'Não foi possível criar o acesso.';btn.disabled=false}
}
function pinDialog(o){
  var d=$('#dlg'),b=$('#dlgBody');
  b.innerHTML='<div class="dh"><h2>'+esc(o.title)+'</h2></div>'+(o.sub?'<p class="mut" style="margin:0 0 12px">'+esc(o.sub)+'</p>':'')
   +'<form id="pf" class="stack" autocomplete="off" novalidate>'
   +(o.askCurrent?'<div class="f"><label for="pc">Senha atual</label><input id="pc" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password"></div>':'')
   +'<div class="f"><label for="pn">Nova senha (6 números)</label><input id="pn" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></div>'
   +'<div class="f"><label for="pn2">Repita a nova senha</label><input id="pn2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></div>'
   +'<p class="err" id="pe" role="alert"></p><div class="actions" style="margin-top:0"><button type="submit" class="btn primary" id="pb">Salvar senha</button><button type="button" class="btn" id="pcl">Cancelar</button></div></form>';
  $('#pcl').addEventListener('click',function(){d.close()});
  $('#pf').addEventListener('submit',async function(e){
    e.preventDefault();
    var er=$('#pe'),p=$('#pn').value.trim(),p2=$('#pn2').value.trim(),cur=o.askCurrent?$('#pc').value.trim():'';
    var msg=pinErr(p)||(p!==p2?'As senhas novas não são iguais.':'');
    if(msg){er.textContent=msg;return}
    $('#pb').disabled=true;
    var res;try{res=await o.onSave(p,cur)}catch(x){res='Não foi possível salvar. Tente de novo.'}
    if(res){er.textContent=res;$('#pb').disabled=false;return}
    d.close();toast('Senha alterada.');
  });
  if(!d.open)d.showModal();
}
function changeOwnPin(){
  if(!S.session)return;
  pinDialog({title:'Trocar minha senha',sub:'Usuário: '+S.session.user,askCurrent:true,onSave:async function(p,cur){
    if(!/^\d{6}$/.test(cur))return 'A senha atual está incorreta.';
    var chk=await sb.auth.signInWithPassword({email:emailOf(S.session.user),password:cur});
    if(chk.error)return 'A senha atual está incorreta.';
    var r=await sb.auth.updateUser({password:p});
    if(r.error)return 'Não foi possível trocar a senha. Escolha outra.';
  }});
}

/* ---------- equipe (só gestor) ---------- */
async function callEquipe(body){
  var s=(await sb.auth.getSession()).data.session;
  if(!s)throw new Error('Faça login de novo.');
  var res=await fetch(CFG.SUPABASE_URL+'/functions/v1/equipe',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+s.access_token,'apikey':CFG.SUPABASE_ANON_KEY},body:JSON.stringify(body)});
  var j={};try{j=await res.json()}catch(e){}
  if(!res.ok)throw new Error(j.error||'Não foi possível concluir.');
  return j;
}
async function loadTeam(){
  var r=await sb.from('profiles').select('*').order('nome');
  if(!r.error){S.team=r.data||[];S.teamLoaded=true}
}
function renderEquipe(m){
  m.innerHTML='<div class="title-row"><h2>Equipe</h2></div>'
   +'<form id="nf" class="card" autocomplete="off" novalidate style="margin-bottom:16px"><h3 class="sec">Novo motorista</h3><div class="grid">'
   +'<div class="f"><label for="nn">Nome do motorista</label><input id="nn"></div>'
   +'<div class="f"><label for="nu">Usuário (para entrar)</label><input id="nu" autocapitalize="none" autocorrect="off" spellcheck="false"></div>'
   +'<div class="f"><label for="np">Senha (6 números)</label><input id="np" inputmode="numeric" maxlength="6"></div></div>'
   +'<p class="err" id="ne" role="alert" style="margin-top:10px"></p><div class="actions" style="margin-top:6px"><button type="submit" class="btn primary" id="nb">Cadastrar motorista</button></div></form><div id="res"></div>';
  $('#nf').addEventListener('submit',addDriver);
  $('#res').addEventListener('click',teamClick);
  S.fill=function(){
    if(!S.teamLoaded){$('#res').innerHTML=card('Carregando','Buscando a equipe…');return}
    var us=S.team.slice().sort(function(a,b){return (a.role==='gestor'?0:1)-(b.role==='gestor'?0:1)||String(a.nome).localeCompare(String(b.nome),'pt-BR')});
    $('#res').innerHTML='<h3 class="sec">Acessos ('+us.length+')</h3><div class="list">'+us.map(function(u){
      var self=S.session&&u.id===S.session.id;
      return '<div class="urow"><div><b>'+esc(u.nome)+'</b> <span class="mut">· '+esc(u.username)+'</span><br><span class="pill '+(u.role==='gestor'?'run':'nt')+'">'+(u.role==='gestor'?'Gestor':'Motorista')+'</span> '+(u.ativo===false?'<span class="pill no">Desativado</span>':'')+'</div>'
       +(self?'<div class="mut" style="font-size:13px">Você</div>':'<div class="acts"><button type="button" class="btn sm" data-a="pin" data-u="'+esc(u.username)+'">Nova senha</button><button type="button" class="btn sm" data-a="tog" data-u="'+esc(u.username)+'">'+(u.ativo===false?'Reativar':'Desativar')+'</button></div>')+'</div>';
    }).join('')+'</div>';
  };
  S.fill();
  loadTeam().then(function(){if(S.fill)S.fill()});
}
async function addDriver(e){
  e.preventDefault();
  var er=$('#ne'),btn=$('#nb'),nome=$('#nn').value.trim(),u=normUser($('#nu').value),p=$('#np').value.trim();
  var msg=!nome?'Informe o nome do motorista.':(userErr(u)||pinErr(p));
  if(msg){er.textContent=msg;return}
  btn.disabled=true;er.textContent='';
  try{
    await callEquipe({acao:'criar',nome:nome,username:u,pin:p});
    $('#nf').reset();toast('Motorista cadastrado. Passe o usuário e a senha para ele.');
    await loadTeam();if(S.fill)S.fill();
  }catch(err){er.textContent=err.message||'Não foi possível cadastrar. Tente de novo.'}
  btn.disabled=false;
}
function teamClick(e){
  var b=e.target.closest('[data-a]');if(!b)return;
  var u=S.team.find(function(x){return x.username===b.dataset.u});if(!u)return;
  if(b.dataset.a==='pin'){
    pinDialog({title:'Nova senha',sub:u.nome+' (usuário '+u.username+')',onSave:async function(p){
      try{await callEquipe({acao:'senha',username:u.username,pin:p})}catch(err){return err.message}
    }});
  }else if(b.dataset.a==='tog'){
    var was=u.ativo===false;b.disabled=true;
    callEquipe({acao:'ativo',username:u.username,ativo:was}).then(async function(){
      toast(was?'Acesso reativado.':'Acesso desativado.');await loadTeam();if(S.fill)S.fill();
    }).catch(function(err){b.disabled=false;toast(err.message||'Não foi possível alterar.')});
  }
}

/* ---------- início ---------- */
document.addEventListener('click',function(e){
  var a=e.target.closest('[data-act]');
  if(a){if(a.dataset.act==='out')logout();else if(a.dataset.act==='pin')changeOwnPin();return}
  var t=e.target.closest('.tab');if(t){var v=t.dataset.v;if(v==='novo'){S.edit=null;S.fotos=[]}go(v)}
});
window.addEventListener('hashchange',show);
$('#dlg').addEventListener('click',function(e){if(e.target===e.currentTarget)e.currentTarget.close()});

async function boot(){
  show();
  if(!CFG.SUPABASE_URL||!CFG.SUPABASE_ANON_KEY){S.fatal='Falta preencher o arquivo config.js com os dados do Supabase.'}
  else if(!window.supabase||!window.supabase.createClient){S.fatal='Não foi possível carregar o app. Confira a internet e recarregue a página.'}
  else{
    sb=window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
    sb.auth.onAuthStateChange(function(ev){if(ev==='SIGNED_OUT'&&S.session){S.session=null;S.isOwner=false;stopPolling();setTimeout(show,0)}});
    try{
      var r=await sb.auth.getSession();
      if(r.data&&r.data.session)await openSession(r.data.session.user);
    }catch(e){}
  }
  S.booting=false;show();
}
boot();
})();
