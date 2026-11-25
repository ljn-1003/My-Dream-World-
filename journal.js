const $ = selector => document.querySelector(selector);
const storageKey = 'little-growth.entries.v1';
const inkColors = new Set(['yellow', 'pink', 'mint', 'lavender']);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let entries = [], currentId = null, saveTimer, breathingTimer, toastTimer;
let storageAvailable = true, selectionRange = null, flipAnimation = null, flipTimer, flipToken = 0;
let annotationUndo = [], annotationRedo = [];
const localDay = time => { const d = new Date(time); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const today = () => localDay(Date.now());
const entryDay = e => /^\d{4}-\d{2}-\d{2}$/.test(e.day || '') ? e.day : localDay(e.created);
const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ordered = () => [...entries].sort((a,b) => entryDay(a).localeCompare(entryDay(b)) || a.created-b.created);
const editor = $('#entry-body');

// Only text, line breaks and our four marker colors enter stored rich text.
export function sanitizeHTML(source) {
 const template = document.createElement('template');
 template.innerHTML = String(source || '');
 const output = document.createElement('div');
 function visit(node, parent) {
  if (node.nodeType === Node.TEXT_NODE) { parent.append(document.createTextNode(node.textContent)); return; }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const tag = node.tagName;
  if (['SCRIPT','STYLE','IFRAME','OBJECT','SVG','MATH','IMG','VIDEO','AUDIO'].includes(tag)) return;
  if (tag === 'BR') { parent.append(document.createElement('br')); return; }
  if (tag === 'MARK' && inkColors.has(node.dataset.color)) {
   const mark = document.createElement('mark'); mark.dataset.color = node.dataset.color;
   node.childNodes.forEach(n => visit(n, mark)); if (mark.childNodes.length) parent.append(mark); return;
  }
  const block = ['DIV','P','LI','H1','H2','H3','BLOCKQUOTE'].includes(tag);
  if (block && parent.childNodes.length && parent.lastChild.nodeName !== 'BR') parent.append(document.createElement('br'));
  node.childNodes.forEach(n => visit(n,parent));
  if (block && node.nextSibling && parent.lastChild?.nodeName !== 'BR') parent.append(document.createElement('br'));
 }
 template.content.childNodes.forEach(node => visit(node,output));
 return output.innerHTML;
}
function plainHTML(text) { return escapeHtml(text || '').replace(/\n/g,'<br>'); }
function textOf(html) {
 const t = document.createElement('template'); t.innerHTML = html;
 const walk = node => node.nodeType === Node.TEXT_NODE ? node.textContent : node.nodeName === 'BR' ? '\n' : [...node.childNodes].map(walk).join('');
 return walk(t.content);
}
function entryHTML(entry) { return sanitizeHTML(typeof entry?.bodyHtml === 'string' ? entry.bodyHtml : plainHTML(entry?.body || '')); }
try {
 const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
 if (!Array.isArray(stored)) throw Error('Invalid records');
 entries = stored.filter(e => e && typeof e.id === 'string' && typeof e.title === 'string' && typeof e.body === 'string' && Number.isFinite(e.created));
} catch { storageAvailable = false; }

export function toast(message) {
 clearTimeout(toastTimer);
 const el = $('#toast');
 const dialog = document.querySelector('dialog[open]');
 (dialog || document.body).append(el);
 el.textContent = message; el.classList.add('show');
 toastTimer = setTimeout(() => el.classList.remove('show'),3500);
}
function currentEntry() { return entries.find(e => e.id === currentId); }
function render() {
 const list = ordered(); const idx = currentId ? list.findIndex(e => e.id === currentId) : list.length;
 $('#entry-list').innerHTML = list.length ? [...list].reverse().map(e => `<button class="entry-item ${e.id===currentId?'active':''}" data-id="${escapeHtml(e.id)}"><small>${entryDay(e).replaceAll('-',' / ')}</small><strong>${escapeHtml(e.title || e.body.slice(0,16) || '未命名的一页')}</strong></button>`).join('') : '<p class="list-empty">第一张书签，<br>留给此刻的自己。</p>';
 $('#page-position').textContent = currentId ? `${idx+1} / ${list.length} 页` : '新的一页';
 $('#previous-page').disabled = idx <= 0;
 $('#next-page').disabled = idx >= list.length;
 $('#new-page-bottom').disabled = false;
 $('#left-page-number').textContent = String(idx*2+1).padStart(2,'0');
 $('#right-page-number').textContent = String(idx*2+2).padStart(2,'0');
 const day = $('#entry-day').value || today();
 $('#large-day').textContent = day.slice(8,10);
 $('#large-month').textContent = `${day.slice(0,4)}\n${day.slice(5,7)} MONTH`;
}
function persist() {
 try { localStorage.setItem(storageKey,JSON.stringify(entries)); storageAvailable = true; return true; }
 catch { storageAvailable = false; return false; }
}
function announceEntry() {
 const entry = currentEntry();
 document.dispatchEvent(new CustomEvent('journal-entry',{detail:{title:$('#entry-title').value,body:textOf(sanitizeHTML(editor.innerHTML)),bodyHtml:sanitizeHTML(editor.innerHTML),day:$('#entry-day').value || today(),mood:entry?.mood || ''}}));
}
function save() {
 clearTimeout(saveTimer);
 const title = $('#entry-title').value.trim();
 const bodyHtml = sanitizeHTML(editor.innerHTML);
 const body = textOf(bodyHtml);
 const mood = document.querySelector('.moods button.selected')?.dataset.mood || '';
 let entry = currentEntry();
 if (!entry && !title && !body.trim() && !mood) { render(); return; }
 if (!entry) { entry = {id:crypto.randomUUID(),created:Date.now(),title:'',body:'',mood:''}; entries.push(entry); currentId=entry.id; }
 Object.assign(entry,{title,body,bodyHtml,mood,day:$('#entry-day').value || today(),updated:Date.now()});
 $('#save-status').textContent = persist() ? '已自动保存' : '保存失败，请导出备份';
 render(); announceEntry();
}
function count() { $('#word-count').textContent = `${textOf(sanitizeHTML(editor.innerHTML)).replace(/\s/g,'').length} 字`; }
function loadEntry(id) {
 clearTimeout(saveTimer); selectionRange = null; currentId = id || null;
 annotationUndo=[]; annotationRedo=[];
 const entry = currentEntry();
 $('#entry-title').value = entry?.title || '';
 editor.innerHTML = entryHTML(entry);
 editor.scrollTop = 0;
 $('#entry-day').value = entry ? entryDay(entry) : today();
 $('#save-status').textContent = entry ? '已自动保存' : '这一页，慢慢写';
 document.querySelectorAll('.moods button').forEach(b => b.classList.toggle('selected',b.dataset.mood===entry?.mood));
 document.querySelectorAll('[data-highlight]').forEach(b => b.setAttribute('aria-pressed','false'));
 count(); render(); announceEntry();
}
function snapshot(entry) {
 return `<small>${escapeHtml(entry ? entryDay(entry) : today())}</small><h3>${escapeHtml(entry?.title || '新的一页')}</h3><div class="flip-body">${entry ? entryHTML(entry) : '<span style="color:#b9b19a">让今天，从这里开始。</span>'}</div>`;
}
async function turnTo(id,direction='forward') {
 if (flipAnimation || id===currentId) return;
 const target = entries.find(e => e.id === id);
 const from = currentEntry();
 if (reducedMotion) { loadEntry(id); return; }
 const token=++flipToken;
 const layer=$('#flip-layer'),spread=$('.book-spread');
 const sheet=document.createElement('div'); sheet.className=`flip-sheet ${direction}`;
 const leftWidth=$('.left-paper').getBoundingClientRect().width;
 const spreadWidth=spread.getBoundingClientRect().width;
 sheet.style.width=`${direction==='forward'?spreadWidth-leftWidth:leftWidth}px`;
 sheet.style.left=direction==='forward'?`${leftWidth}px`:'0';
 sheet.innerHTML=`<div class="flip-face front">${snapshot(from)}</div><div class="flip-face back">${snapshot(target)}</div>`;
 layer.replaceChildren(sheet); spread.classList.add('is-turning');
 document.querySelectorAll('.book-navigation button').forEach(b=>b.disabled=true);
 document.dispatchEvent(new CustomEvent('journal-turn',{detail:{direction}}));
 flipAnimation=sheet.animate([{transform:'rotateY(0deg)'},{transform:`rotateY(${direction==='forward'?-180:180}deg)`}],{duration:850,easing:'cubic-bezier(.32,.02,.22,1)',fill:'forwards'});
 flipTimer=setTimeout(()=>{if(token===flipToken)loadEntry(id);},410);
 try { await flipAnimation.finished; } catch { return; }
 if(token!==flipToken)return;
 clearTimeout(flipTimer); loadEntry(id); layer.replaceChildren(); spread.classList.remove('is-turning'); flipAnimation=null; render();
}
function stopFlip() {
 ++flipToken;clearTimeout(flipTimer);flipAnimation?.cancel();flipAnimation=null;
 $('#flip-layer').replaceChildren();$('.book-spread').classList.remove('is-turning');
}
function navigate(step) {
 if(flipAnimation)return;
 save();const list=ordered();const idx=currentId?list.findIndex(e=>e.id===currentId):list.length;
 const next=idx+step;if(next<0||next>list.length)return;
 turnTo(next===list.length?null:list[next].id,step>0?'forward':'backward');
}
function newPage() {
 if(flipAnimation)return;
 save();
 if(!currentId){loadEntry(null);$('#entry-title').focus();return;}
 turnTo(null,'forward');
}
export function openJournal(id) {
 if($('#journal').open)return;
 endBreathing();
 if(id===undefined)id=[...ordered()].reverse().find(e=>entryDay(e)===today())?.id || null;
 loadEntry(id);$('#journal').showModal();
 setTimeout(()=>$('#entry-title').focus({preventScroll:true}),280);
 document.dispatchEvent(new CustomEvent('journal-open'));
 if(!storageAvailable)toast('本地保存暂不可用，请记得导出备份。');
}
export function journalIsOpen() { return $('#journal').open || $('#breathing').open || $('#music-panel').open; }
export function openHistory() { openJournal(ordered().at(-1)?.id || null); }
function closeJournal() {
 stopFlip();save();$('#journal').close();
 document.dispatchEvent(new CustomEvent('journal-close'));
}
$('#history-button').addEventListener('click',openHistory);
$('#fallback-journal').addEventListener('click',()=>openJournal());
$('#close-journal').addEventListener('click',closeJournal);
$('#journal').addEventListener('cancel',e=>{e.preventDefault();closeJournal();});
$('#new-entry').addEventListener('click',newPage);
$('#new-page-bottom').addEventListener('click',newPage);
$('#previous-page').addEventListener('click',()=>navigate(-1));
$('#next-page').addEventListener('click',()=>navigate(1));
$('#toggle-index').addEventListener('click',()=>{const collapsed=$('#journal').classList.toggle('index-collapsed');$('#toggle-index').setAttribute('aria-expanded',String(!collapsed));if(!collapsed)$('#entry-list').scrollIntoView({block:'nearest',behavior:reducedMotion?'instant':'smooth'});});
function changed() { count();$('#save-status').textContent='正在保存…';clearTimeout(saveTimer);saveTimer=setTimeout(save,400); }
$('#entry-title').addEventListener('input',changed);
editor.addEventListener('input',changed);
$('#entry-day').addEventListener('change',()=>{if(!$('#entry-day').value)$('#entry-day').value=today();save();render();});
editor.addEventListener('paste',event=>{event.preventDefault();const text=event.clipboardData.getData('text/plain');document.execCommand('insertHTML',false,plainHTML(text));changed();});
editor.addEventListener('keydown',event=>{if(event.isComposing)return;if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='z'){const redo=event.shiftKey;const stack=redo?annotationRedo:annotationUndo;const action=stack.at(-1);if(action&&action.id===currentId&&editor.innerHTML===(redo?action.before:action.after)){event.preventDefault();editor.innerHTML=redo?action.after:action.before;stack.pop();(redo?annotationUndo:annotationRedo).push(action);selectionRange=null;count();save();return;}}if(event.key==='Enter'&&!event.altKey&&!event.metaKey&&!event.ctrlKey){event.preventDefault();document.execCommand('insertLineBreak');changed();}});
document.querySelectorAll('.moods button').forEach(b=>b.addEventListener('click',()=>{const was=b.classList.contains('selected');document.querySelectorAll('.moods button').forEach(e=>e.classList.remove('selected'));if(!was)b.classList.add('selected');save();}));
$('#entry-list').addEventListener('click',event=>{const item=event.target.closest('[data-id]');if(!item||flipAnimation)return;save();const list=ordered();const idx=currentId?list.findIndex(e=>e.id===currentId):list.length;turnTo(item.dataset.id,list.findIndex(e=>e.id===item.dataset.id)>idx?'forward':'backward');});
function validRange(range) { return range && !range.collapsed && editor.contains(range.startContainer) && editor.contains(range.endContainer); }
document.addEventListener('selectionchange',()=>{if(!$('#journal').open)return;const selection=getSelection();if(selection.rangeCount&&validRange(selection.getRangeAt(0)))selectionRange=selection.getRangeAt(0).cloneRange();});
document.querySelectorAll('.pen-tray button').forEach(b=>b.addEventListener('pointerdown',event=>event.preventDefault()));
function unwrapMarks(root) { [...root.querySelectorAll('mark')].reverse().forEach(mark=>mark.replaceWith(...mark.childNodes)); }
document.querySelectorAll('[data-highlight]').forEach(button=>button.addEventListener('click',()=>{
 const selected=getSelection();const live=selected.rangeCount?selected.getRangeAt(0):null;
 const range=validRange(live)?live:validRange(selectionRange)?selectionRange:null;
 if(!range){toast('先选中正文里想留下的文字，再点击荧光笔。');return;}
 const before=editor.innerHTML;
 const fragment=range.extractContents();unwrapMarks(fragment);
 const mark=document.createElement('mark');mark.dataset.color=button.dataset.highlight;mark.append(fragment);range.insertNode(mark);
 range.selectNodeContents(mark);selected.removeAllRanges();selected.addRange(range);selectionRange=range.cloneRange();
 document.querySelectorAll('[data-highlight]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
 save();
 annotationUndo.push({id:currentId,before,after:editor.innerHTML});annotationUndo=annotationUndo.slice(-30);annotationRedo=[];
}));
$('#clear-highlights').addEventListener('click',()=>{const before=editor.innerHTML;unwrapMarks(editor);selectionRange=null;document.querySelectorAll('[data-highlight]').forEach(b=>b.setAttribute('aria-pressed','false'));save();if(before!==editor.innerHTML){annotationUndo.push({id:currentId,before,after:editor.innerHTML});annotationRedo=[];}toast('这一页的荧光标记已清除，文字还在。');});
$('#keep-entry').addEventListener('click',()=>{const hasContent=$('#entry-title').value.trim()||textOf(sanitizeHTML(editor.innerHTML)).trim();closeJournal();if(hasContent)toast(storageAvailable?'今天的这一页，已好好收下。':'保存失败，请重新打开手记并导出备份。');});
function download(content,type,filename) { const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500); }
$('#export').addEventListener('click',()=>{save();if(!entries.length){toast('写下第一条记录后，就可以导出啦。');return;}const text=ordered().map(e=>`# ${e.title||'未命名的一页'}\n\n${entryDay(e)}${e.mood?' · '+e.mood:''}\n\n${e.body}`).join('\n\n---\n\n');download(text,'text/markdown;charset=utf-8',`我的生长手记-${today()}.md`);toast('文字手记已导出。荧光标记可通过“含标注备份”保留。');});
$('#export-backup').addEventListener('click',()=>{save();if(!entries.length){toast('先给今天留下一页，再备份吧。');return;}const data={format:'little-growth',version:2,exportedAt:new Date().toISOString(),entries:ordered().map(e=>({...e,bodyHtml:entryHTML(e)}))};download(JSON.stringify(data,null,2),'application/json',`生长手记-含标注-${today()}.json`);toast('包含文字和荧光标记的完整备份已导出。');});
export function openBreathing() {if(journalIsOpen())return;$('#breath-label').textContent='慢慢吸气';$('#breathing').showModal();let inhale=true;clearInterval(breathingTimer);breathingTimer=setInterval(()=>{inhale=!inhale;$('#breath-label').textContent=inhale?'慢慢吸气':'轻轻呼气';},4000);}
function endBreathing(){clearInterval(breathingTimer);if($('#breathing').open)$('#breathing').close();}
$('#close-breathing').addEventListener('click',endBreathing);
$('#breathing').addEventListener('cancel',endBreathing);
$('#finish-breathing').addEventListener('click',endBreathing);
document.addEventListener('keydown',event=>{if((event.metaKey||event.ctrlKey)&&event.key==='Enter'){event.preventDefault();if($('#journal').open){save();toast(storageAvailable?'这一刻，已好好收下。':'保存失败，请导出备份。');}else openJournal();}if($('#journal').open&&event.altKey&&['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();navigate(event.key==='ArrowLeft'?-1:1);}});
window.addEventListener('pagehide',()=>{if($('#journal').open)save();});
$('#entry-day').value=today();render();
