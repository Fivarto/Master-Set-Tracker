/* Base de cartas offline: copia dos dados da Pokémon TCG API no aparelho (IndexedDB) */
const DBN='master-sets-offline',PGSZ=250,BASE_FORMAT='master-sets-offline-base';
let dbP=null,localCache=null,dbMeta=null,dbState=null,dlRun=false,dlCancel=false,ioRun=false;
function idb(){
  return dbP||(dbP=new Promise((ok,no)=>{
    if(!window.indexedDB)return no(new Error('armazenamento indisponível neste navegador'));
    const r=indexedDB.open(DBN,1);
    r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('cards',{keyPath:'k'});d.createObjectStore('meta',{keyPath:'k'})};
    r.onsuccess=()=>ok(r.result);r.onerror=()=>{dbP=null;no(r.error)};
  }));
}
const reqP=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const txP=t=>new Promise((ok,no)=>{t.oncomplete=ok;t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)});
async function dbGet(k){const d=await idb(),r=await reqP(d.transaction('meta').objectStore('meta').get(k));return r?r.v:undefined}
async function dbSet(k,v){const d=await idb(),t=d.transaction('meta','readwrite');t.objectStore('meta').put({k,v});return txP(t)}
async function dbPut(cards){const d=await idb(),t=d.transaction('cards','readwrite'),s=t.objectStore('cards');cards.forEach(c=>s.put(c));return txP(t)}
async function dbAll(){const d=await idb();return reqP(d.transaction('cards').objectStore('cards').getAll())}
async function dbPurge(keepV){
  const d=await idb(),t=d.transaction('cards','readwrite'),cur=t.objectStore('cards').openCursor();
  cur.onsuccess=()=>{const c=cur.result;if(c){if(c.value.v!==keepV)c.delete();c.continue()}};
  return txP(t);
}
async function dbDeleteVersion(version){
  const d=await idb(),t=d.transaction('cards','readwrite'),cur=t.objectStore('cards').openCursor();
  cur.onsuccess=()=>{const c=cur.result;if(c){if(c.value.v===version)c.delete();c.continue()}};
  return txP(t);
}
async function dbWipe(){
  if(dbP){try{(await dbP).close()}catch(e){}}
  dbP=null;localCache=null;dbMeta=null;
  return new Promise(ok=>{const r=indexedDB.deleteDatabase(DBN);r.onsuccess=r.onerror=r.onblocked=()=>ok()});
}

/* ---- consulta local (mesma sintaxe de busca que o app já envia para a API) ---- */
function prepCard(c){c.tn=norm(c.n).split(' ');c.ta=norm(c.a).split(' ');c.ts=norm(c.sn).split(' ');c.nl=String(c.no).toLowerCase();return c}
async function localReady(){
  if(localCache)return true;
  try{
    const st=await dbGet('state');if(!st||!st.active)return false;
    localCache=(await dbAll()).filter(c=>c.v===st.active).map(prepCard);dbMeta=st;
    return localCache.length>0;
  }catch(e){return false}
}
function parseQ(q){const out=[],re=/([\w.]+):(?:"([^"]*)"|(\S+))/g;let m;while((m=re.exec(q)))out.push({f:m[1],v:m[2]!==undefined?m[2]:m[3],quoted:m[2]!==undefined});return out}
function textMatch(tokens,k){
  if(k.quoted){
    const p=norm(k.v).split(' ');if(!p[0])return false;
    for(let i=0;i+p.length<=tokens.length;i++){let ok=true;for(let j=0;j<p.length;j++)if(tokens[i+j]!==p[j]){ok=false;break}if(ok)return true}
    return false;
  }
  const star=k.v.endsWith('*'),w=norm(k.v.replace(/\*+$/,''));if(!w)return false;
  return tokens.some(t=>star?t.startsWith(w):t===w);
}
function evalCond(c,k){
  const v=String(k.v).toLowerCase();
  switch(k.f){
    case 'name':return textMatch(c.tn,k);
    case 'artist':return textMatch(c.ta,k);
    case 'set.name':return textMatch(c.ts,k);
    case 'number':return c.nl===v;
    case 'set.id':return String(c.s).toLowerCase()===v;
    case 'set.ptcgoCode':return String(c.pc||'').toLowerCase()===v;
    case 'set.printedTotal':return String(c.pt)===String(k.v);
  }
  return false;
}
const toApi=c=>({id:c.id,name:c.n,number:c.no,artist:c.a,images:{small:c.im,large:c.il},set:{name:c.sn,releaseDate:c.d}});
async function localQuery(q,pg){
  await localReady();
  const cs=parseQ(q),hit=localCache.filter(c=>cs.every(k=>evalCond(c,k)));
  hit.sort((a,b)=>(a.d||'').localeCompare(b.d||'')||String(a.no).localeCompare(String(b.no),undefined,{numeric:true}));
  return {data:hit.slice((pg-1)*100,pg*100).map(toApi),totalCount:hit.length};
}
const fmtDate=t=>new Date(t).toLocaleDateString('pt-BR');
function setDbNote(on){$('dbNote').textContent=on&&dbMeta?`Usando a base offline (baixada em ${fmtDate(dbMeta.date)}).`:''}
new MutationObserver(()=>{if($('dlg').open)localReady().then(ok=>setDbNote(ok&&S.offline!==false))}).observe($('dlg'),{attributes:true,attributeFilter:['open']});

/* ---- download ---- */
const dlUrl=(pg,ord)=>`https://api.pokemontcg.io/v2/cards?pageSize=${PGSZ}&page=${pg}${ord?'&orderBy=id':''}&select=id,name,number,artist,images,set`;
function dbMsg(t){$('dbStatus').textContent=t}
function setShareUi(){
  const busy=dlRun||ioRun;
  $('dbExportBtn').disabled=busy||!dbState||!dbState.active;
  $('dbImportFile').disabled=busy;
  $('dbImportLabel').classList.toggle('disabled',busy);
  $('dbUrlBtn').disabled=busy;
  $('dbDelBtn').disabled=busy;
  $('dbGo').disabled=ioRun;
}
function dbProgress(st){
  const pct=st.total?Math.min(100,st.bcount/st.total*100):0;
  $('dbFill').style.width=pct+'%';
  dbMsg(`Baixando… ${st.bcount} de ${st.total||'?'} cartas (${Math.round(pct)}%). Mantenha o app aberto.`);
}
function setDlUi(run){$('dbGo').hidden=run;$('dbStop').hidden=!run;setShareUi()}
async function dbRefresh(){
  $('dbUse').checked=S.offline!==false;
  let st={};try{st=(await dbGet('state'))||{}}catch(e){dbState=null;setShareUi();dbMsg('Não foi possível usar o armazenamento do navegador ('+e.message+').');return}
  dbState=st;setShareUi();
  if(ioRun)return;
  const mb=b=>(b/1e6).toFixed(1).replace('.',',');
  if(st.building&&!dlRun){
    $('dbFill').style.width=(st.total?st.bcount/st.total*100:0)+'%';
    dbMsg(`Download interrompido: ${st.bcount} de ${st.total||'?'} cartas.`+(st.active?` A base anterior (${st.count} cartas) continua valendo.`:''));
    $('dbGo').textContent='Continuar download';
  }else if(st.active&&!dlRun){
    $('dbFill').style.width='100%';
    dbMsg(`Base disponível desde ${fmtDate(st.date)}: ${st.count} cartas, cerca de ${mb(st.bytes)} MB.`);
    $('dbGo').textContent='Atualizar base';
  }else if(!dlRun){
    $('dbFill').style.width='0';dbMsg('Nenhuma base baixada ainda.');$('dbGo').textContent='Baixar agora';
  }
}
function sharedBaseCards(data){
  if(!data||data.format!==BASE_FORMAT||data.version!==1||!Array.isArray(data.cards)||!data.cards.length)
    throw new Error('arquivo inválido ou incompatível');
  if(data.count!==undefined&&data.count!==data.cards.length)
    throw new Error('a quantidade de cartas do arquivo não confere');
  const ids=new Set();
  return data.cards.map((card,index)=>{
    if(!card||typeof card!=='object'||Array.isArray(card))throw new Error(`carta ${index+1} inválida`);
    const text=(value,label)=>{
      if(value===undefined||value===null)return '';
      if(typeof value==='string')return value;
      if(typeof value==='number'&&Number.isFinite(value))return String(value);
      throw new Error(`campo ${label} inválido na carta ${index+1}`);
    };
    const id=text(card.id,'id').trim(),name=text(card.name,'name').trim();
    if(!id||!name)throw new Error(`carta ${index+1} sem id ou nome`);
    if(ids.has(id))throw new Error(`id duplicado no arquivo: ${id}`);
    ids.add(id);
    const set=card.set&&typeof card.set==='object'&&!Array.isArray(card.set)?card.set:{};
    const images=card.images&&typeof card.images==='object'&&!Array.isArray(card.images)?card.images:{};
    const printedTotal=set.printedTotal;
    if(printedTotal!==undefined&&printedTotal!==null&&typeof printedTotal!=='number'&&typeof printedTotal!=='string')
      throw new Error(`campo set.printedTotal inválido na carta ${index+1}`);
    return {
      id,n:name,no:text(card.number,'number'),a:text(card.artist,'artist'),
      s:text(set.id,'set.id'),sn:text(set.name,'set.name'),d:text(set.releaseDate,'set.releaseDate'),
      pt:printedTotal,pc:text(set.ptcgoCode,'set.ptcgoCode'),
      im:text(images.small,'images.small'),il:text(images.large,'images.large')
    };
  });
}
async function writeSharedBase(cards){
  const previous=(await dbGet('state'))||{};
  let version=Date.now();
  while(version===previous.active||version===previous.building)version++;
  let activated=false;
  const bytes=new Blob([JSON.stringify(cards)]).size;
  try{
    for(let i=0;i<cards.length;i+=PGSZ){
      const batch=cards.slice(i,i+PGSZ).map(c=>({...c,k:version+':'+c.id,v:version}));
      await dbPut(batch);
      dbMsg(`Importando… ${Math.min(i+batch.length,cards.length)} de ${cards.length} cartas.`);
    }
    await dbSet('state',{active:version,count:cards.length,bytes,date:Date.now()});
    activated=true;localCache=null;dbMeta=null;
    let warning='';
    try{await dbPurge(version)}
    catch(error){warning=` A base foi ativada, mas não consegui limpar dados antigos (${error.message}).`;console.error('Não foi possível limpar versões antigas da base offline.',error)}
    return {count:cards.length,warning};
  }catch(error){
    if(!activated){
      try{await dbDeleteVersion(version)}
      catch(cleanupError){throw new Error(`${error.message}; falha ao limpar a importação incompleta: ${cleanupError.message}`)}
    }
    throw error;
  }
}
async function runBaseImport(loadData,loadingMessage){
  if(dlRun||ioRun)return;
  ioRun=true;setShareUi();dbMsg(loadingMessage);
  let message='';
  try{
    const cards=sharedBaseCards(await loadData());
    const result=await writeSharedBase(cards);
    message=`Base importada: ${result.count} carta${result.count===1?'':'s'} disponível${result.count===1?'':'is'} neste aparelho.${result.warning}`;
  }catch(error){
    message=`Falha ao importar a base (${error.message}).`;
  }finally{
    ioRun=false;setShareUi();await dbRefresh();dbMsg(message);
  }
}
async function dbExport(){
  if(dlRun||ioRun)return;
  ioRun=true;setShareUi();
  let message='';
  try{
    const st=(await dbGet('state'))||{};
    if(!st.active)throw new Error('não há uma base pronta para exportar');
    const cards=(await dbAll()).filter(c=>c.v===st.active);
    if(!cards.length||cards.length!==st.count)throw new Error('a base local está incompleta; atualize-a antes de exportar');
    const payload={
      format:BASE_FORMAT,version:1,generatedAt:new Date().toISOString(),count:cards.length,
      cards:cards.map(c=>({
        id:c.id,name:c.n,number:c.no,artist:c.a,
        images:{small:c.im,large:c.il},
        set:{id:c.s,name:c.sn,releaseDate:c.d,printedTotal:c.pt,ptcgoCode:c.pc}
      }))
    };
    const blob=new Blob([JSON.stringify(payload)],{type:'application/json'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=`master-sets-offline-base-${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    message=`Arquivo exportado com ${cards.length} carta${cards.length===1?'':'s'}. Compartilhe-o ou publique-o em uma URL HTTPS pública.`;
  }catch(error){message=`Falha ao exportar a base (${error.message}).`}
  finally{ioRun=false;setShareUi();await dbRefresh();dbMsg(message)}
}
async function dbImportUrl(){
  const value=$('dbUrl').value.trim();
  await runBaseImport(async()=>{
    let url;
    try{url=new URL(value)}catch(e){throw new Error('informe uma URL válida')}
    if(url.protocol!=='https:')throw new Error('use uma URL HTTPS pública');
    const response=await fetch(url.href,{credentials:'omit'});
    if(!response.ok)throw new Error(`o servidor respondeu HTTP ${response.status}`);
    return response.json();
  },'Baixando arquivo público…');
}
function readBaseFile(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>{
      try{resolve(JSON.parse(reader.result))}
      catch(error){reject(new Error(`JSON inválido (${error.message})`))}
    };
    reader.onerror=()=>reject(reader.error||new Error('não foi possível ler o arquivo'));
    reader.onabort=()=>reject(new Error('leitura do arquivo cancelada'));
    reader.readAsText(file);
  });
}
async function dbDownload(){
  if(dlRun||ioRun)return;
  dlRun=true;dlCancel=false;netTok++;setDlUi(true);
  try{
    let st=(await dbGet('state'))||{};
    if(!st.building){st.building=Date.now();st.nextPage=1;st.total=0;st.bcount=0;st.bbytes=0}
    await dbSet('state',st);
    let ord=true;
    for(;;){
      if(dlCancel)throw new Error('cancelado');
      const pg=st.nextPage;let j;
      try{j=await getJson(dlUrl(pg,ord),{msg:(n,err,wait)=>dbMsg(`A API não respondeu (${err}). Nova tentativa em ${Math.ceil(wait/1000)}s…`)})}
      catch(e){if(ord&&e.fatal){ord=false;continue}throw e}
      const cards=j.data.map(c=>({k:st.building+':'+c.id,v:st.building,id:c.id,n:c.name,no:c.number,a:c.artist||'',s:c.set.id,sn:c.set.name,d:c.set.releaseDate,pt:c.set.printedTotal,pc:c.set.ptcgoCode||'',im:(c.images&&c.images.small)||'',il:(c.images&&c.images.large)||''}));
      await dbPut(cards);
      st.total=j.totalCount;st.bcount+=cards.length;st.bbytes+=JSON.stringify(cards).length;st.nextPage=pg+1;
      await dbSet('state',st);dbProgress(st);
      if(!cards.length||st.bcount>=st.total||pg>=Math.ceil(st.total/PGSZ))break;
    }
    st.active=st.building;st.count=st.bcount;st.bytes=st.bbytes;st.date=Date.now();
    delete st.building;delete st.nextPage;delete st.bcount;delete st.bbytes;
    await dbSet('state',st);await dbPurge(st.active);localCache=null;dbMeta=null;
    dbMsg('Download concluído.');
  }catch(e){
    if(e.message==='cancelado')dbMsg('Download pausado. Toque em “Continuar download” para retomar de onde parou.');
    else dbMsg('Falha no download ('+e.message+'). Toque em “Continuar download” para retomar.');
  }finally{dlRun=false;setDlUi(false);dbRefresh()}
}
$('dbBtn').onclick=()=>{dbRefresh();$('dbDlg').showModal()};
$('dbClose').onclick=()=>$('dbDlg').close();
$('dbGo').onclick=dbDownload;
$('dbExportBtn').onclick=dbExport;
$('dbImportFile').onchange=e=>{
  const file=e.target.files[0];e.target.value='';
  if(file)runBaseImport(()=>readBaseFile(file),'Lendo arquivo selecionado…');
};
$('dbUrlBtn').onclick=dbImportUrl;
$('dbStop').onclick=()=>{dlCancel=true;netTok++};
$('dbUse').onchange=e=>{S.offline=e.target.checked;save()};
$('dbDelBtn').onclick=async()=>{
  if(!confirm('Apagar a base de cartas baixada neste aparelho? Seus sets e cartas não são afetados.'))return;
  await dbWipe();dbRefresh();
};
