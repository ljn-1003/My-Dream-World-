const $ = (selector) => document.querySelector(selector);
const storageKey = 'little-growth.entries.v1';
let entries = [];
let storageAvailable = true;
try {
  const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (!Array.isArray(stored)) throw new Error('Invalid records');
  entries = stored.filter(e => e && typeof e.id === 'string' && typeof e.title === 'string' && typeof e.body === 'string' && Number.isFinite(e.created));
} catch { storageAvailable = false; }
let currentId = null;
let saveTimer;
const date = new Date();
$('#today').textContent = new Intl.DateTimeFormat('zh-CN', {month:'long',day:'numeric',weekday:'long'}).format(date);
$('#year').textContent = date.getFullYear();
function formatDate(time) {return new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(time));}
function escapeHtml(value) {return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function toast(message) {$('#toast').textContent=message;$('#toast').classList.add('show');setTimeout(()=>$('#toast').classList.remove('show'),3000);}
function render() {
  const sorted = [...entries].sort((a,b)=>b.created-a.created);
  $('#recent').innerHTML = sorted.length ? sorted.slice(0,3).map(e=>`<button class="recent-card" data-id="${escapeHtml(e.id)}"><small>${formatDate(e.created)}${e.mood ? ' · '+escapeHtml(e.mood):''}</small><strong>${escapeHtml(e.title || e.body.slice(0,20) || '未命名的碎片')}</strong></button>`).join('') : '<p class="empty-note"><span>✧</span> 还没有记录，今天就从一件小事开始吧。</p>';
  $('#entry-list').innerHTML=sorted.length ? sorted.map(e=>`<button class="entry-item ${e.id===currentId?'active':''}" data-id="${escapeHtml(e.id)}"><small>${formatDate(e.created)}</small><strong>${escapeHtml(e.title || e.body.slice(0,16) || '未命名的碎片')}</strong></button>`).join('') : '<p class="list-empty">你的故事，<br>从这一页开始。</p>';
}
function persist() {
  try {localStorage.setItem(storageKey,JSON.stringify(entries));storageAvailable=true;return true;}
  catch {storageAvailable=false;return false;}
}
function save() {
  clearTimeout(saveTimer);
  const title=$('#entry-title').value.trim();
  const body=$('#entry-body').value;
  const mood=document.querySelector('.moods button.selected')?.dataset.mood || '';
  let entry=entries.find(e=>e.id===currentId);
  if(!entry && !title && !body.trim() && !mood) return;
  if(!entry){entry={id:crypto.randomUUID(),created:Date.now(),title:'',body:'',mood:''};entries.push(entry);currentId=entry.id;}
  Object.assign(entry,{title,body,mood,updated:Date.now()});
  $('#save-status').textContent=persist()?'已自动保存':'保存失败，请导出备份';
  render();
}
function loadEntry(id) {
  clearTimeout(saveTimer);
  currentId=id || null;
  const entry=entries.find(e=>e.id===id);
  $('#entry-title').value=entry?.title || '';
  $('#entry-body').value=entry?.body || '';
  $('#entry-date').textContent=formatDate(entry?.created || Date.now());
  $('#save-status').textContent=entry?'已自动保存':'准备好就开始吧';
  document.querySelectorAll('.moods button').forEach(b=>b.classList.toggle('selected',b.dataset.mood===entry?.mood));
  count();render();
}
function count() {$('#word-count').textContent=`${$('#entry-body').value.replace(/\s/g,'').length} 字 · 每一小步，都算数`;}
function openJournal(id) {loadEntry(id);if(!$('#journal').open)$('#journal').showModal();setTimeout(()=>$('#entry-title').focus(),80);if(!storageAvailable)toast('本地存储暂不可用，记得导出备份。');}
function closeJournal() {save();$('#journal').close();}
$('#open-book').addEventListener('click',()=>openJournal());
$('#history-button').addEventListener('click',()=>openJournal([...entries].sort((a,b)=>b.created-a.created)[0]?.id));
$('#close-journal').addEventListener('click',closeJournal);
$('#journal').addEventListener('cancel',()=>save());
$('#new-entry').addEventListener('click',()=>{save();loadEntry();$('#entry-title').focus();});
[$('#entry-title'),$('#entry-body')].forEach(input=>input.addEventListener('input',()=>{count();$('#save-status').textContent='正在保存…';clearTimeout(saveTimer);saveTimer=setTimeout(save,400);}));
document.querySelectorAll('.moods button').forEach(button=>button.addEventListener('click',()=>{const selected=button.classList.contains('selected');document.querySelectorAll('.moods button').forEach(b=>b.classList.remove('selected'));if(!selected)button.classList.add('selected');save();}));
$('#recent').addEventListener('click',e=>{const card=e.target.closest('[data-id]');if(card)openJournal(card.dataset.id);});
$('#entry-list').addEventListener('click',e=>{const item=e.target.closest('[data-id]');if(item){save();loadEntry(item.dataset.id);}});
$('#export').addEventListener('click',()=>{save();if(!entries.length){toast('写下第一条记录后，就可以导出啦。');return;}const text=[...entries].sort((a,b)=>b.created-a.created).map(e=>`# ${e.title || '未命名的碎片'}\n\n${formatDate(e.created)}${e.mood?' · '+e.mood:''}\n\n${e.body}`).join('\n\n---\n\n');const url=URL.createObjectURL(new Blob([text],{type:'text/markdown;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`我的生长记录-${new Date().toISOString().slice(0,10)}.md`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('记录已导出，给回忆留一份备份。');});
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();if($('#journal').open){save();toast(storageAvailable?'这一刻，已好好收下。':'保存失败，请导出备份。');}else openJournal();}});
window.addEventListener('pagehide',()=>{if($('#journal').open)save();});
render();

$('#keep-entry').addEventListener('click',()=>{
 const hasContent=$('#entry-title').value.trim() || $('#entry-body').value.trim();
 closeJournal();
 if(hasContent)toast(storageAvailable?'✧ 今天的这一页，已好好收下。':'暂时无法保存，请重新打开手记并导出备份。');
});
const coverColors=['citrus','sage','blue','cream'];
function chooseCover(color){
 if(!coverColors.includes(color))return;
 document.body.dataset.cover=color;
 document.querySelectorAll('.swatch').forEach(b=>{const selected=b.dataset.color===color;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});
 try{localStorage.setItem('little-growth.cover',color);}catch{}
}
try{const storedCover=localStorage.getItem('little-growth.cover');chooseCover(coverColors.includes(storedCover)?storedCover:'citrus');}catch{}
document.querySelectorAll('.swatch').forEach(b=>b.addEventListener('click',()=>chooseCover(b.dataset.color)));
let breathingTimer;
function endBreathing(){clearInterval(breathingTimer);$('#breathing').close();}
$('#breathe-button').addEventListener('click',()=>{
 $('#breath-label').textContent='慢慢吸气';
 $('#breathing').showModal();
 let inhale=true;
 clearInterval(breathingTimer);
 breathingTimer=setInterval(()=>{inhale=!inhale;$('#breath-label').textContent=inhale?'慢慢吸气':'轻轻呼气';},4000);
});
$('#close-breathing').addEventListener('click',endBreathing);
$('#breathing').addEventListener('cancel',()=>clearInterval(breathingTimer));
$('#finish-breathing').addEventListener('click',()=>{endBreathing();openJournal();});
