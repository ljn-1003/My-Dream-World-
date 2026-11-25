const $ = selector => document.querySelector(selector);
const audio = $('#room-audio');
const playlistNames = {sunlight:'窗边日光',citrus:'柑橘汽水',evening:'夜间慢写'};
let selectedPlaylist='sunlight',tracks=[],activeId=null,objectUrl=null,loading=false,ready=false;
try{const saved=localStorage.getItem('little-growth.playlist');if(playlistNames[saved])selectedPlaylist=saved;const volume=Number(localStorage.getItem('little-growth.volume')??.4);audio.volume=Number.isFinite(volume)?Math.max(0,Math.min(1,volume)):.4;}catch{audio.volume=.4;}
$('#music-volume').value=audio.volume;
function status(message){$('#music-status').textContent=message;}
const dbPromise = new Promise(resolve=>{
 if(!window.indexedDB){resolve(null);return;}
 let request;
 try{request=indexedDB.open('little-growth.music',1);}catch{resolve(null);return;}
 request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains('tracks'))db.createObjectStore('tracks',{keyPath:'id'});};
 request.onsuccess=()=>resolve(request.result);
 request.onerror=()=>resolve(null);
 request.onblocked=()=>{status('请关闭其他旧页面后重试，本次仍可临时放入音乐。');resolve(null);};
});
async function database(action,track){
 const db=await dbPromise;if(!db)throw Error('Storage unavailable');
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('tracks',action==='list'?'readonly':'readwrite');
  const store=tx.objectStore('tracks');const request=action==='list'?store.getAll():store.put(track);let result;
  request.onsuccess=()=>{result=request.result;};
  tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Storage failed'));
 });
}
const currentTrack=()=>tracks.find(t=>t.id===activeId);
const playlistTracks=(id=selectedPlaylist)=>tracks.filter(t=>t.playlist===id).sort((a,b)=>a.added-b.added);
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function duration(time){if(!Number.isFinite(time)||time<0)return'0:00';return`${Math.floor(time/60)}:${String(Math.floor(time%60)).padStart(2,'0')}`;}
function publish(){const track=currentTrack();document.dispatchEvent(new CustomEvent('music-state',{detail:{playing:!audio.paused&&!audio.ended,title:track?.name||'',playlist:playlistNames[track?.playlist||selectedPlaylist]}}));}
function render(){
 const list=playlistTracks(),track=currentTrack();
 document.querySelectorAll('[data-playlist]').forEach(b=>{const active=b.dataset.playlist===selectedPlaylist;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));});
 $('#track-list').innerHTML=list.length?list.map((t,i)=>`<button class="track-row ${t.id===activeId?'active':''}" data-track="${escapeHtml(t.id)}" aria-label="播放 ${escapeHtml(t.name)}"><span>${t.id===activeId&&!audio.paused?'♫':String(i+1).padStart(2,'0')}</span><span>${escapeHtml(t.name)}</span><small>${t.cached===false?'本次':''}</small></button>`).join(''):`<div class="playlist-empty"><span>${selectedPlaylist==='evening'?'☾':selectedPlaylist==='citrus'?'◔':'☼'}</span><p>给「${playlistNames[selectedPlaylist]}」<br>放入几首喜欢的歌吧。</p><small>选择本机 MP3、M4A、WAV 等音频，<br>这里就是你的私人歌单。</small></div>`;
 $('#now-playing').textContent=track?.name||'等待放入第一首歌';
 $('#now-playlist').textContent=playlistNames[track?.playlist||selectedPlaylist];
 $('#play-pause').disabled=!ready||(!track&&!list.length)||loading;
 $('#previous-track').disabled=!list.length;
 $('#next-track').disabled=!list.length;
 $('#play-pause').textContent=audio.paused?'▷':'Ⅱ';
 $('#play-pause').setAttribute('aria-label',audio.paused?'播放音乐':'暂停音乐');
 $('#cd-art').classList.toggle('playing',!audio.paused);
 $('#music-button').classList.toggle('active',!audio.paused);
}
function resetSource(){audio.pause();audio.removeAttribute('src');audio.load();if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}activeId=null;updateProgress();}
async function playTrack(track){
 if(!track)return;
 if(activeId===track.id&&audio.src){try{await audio.play();}catch{status('这首音频暂时无法播放，请换一个支持的文件。');}return;}
 loading=true;render();resetSource();activeId=track.id;
 objectUrl=URL.createObjectURL(track.blob);audio.src=objectUrl;
 try{await audio.play();status('');}catch(error){if(error.name!=='AbortError')status('无法播放这首音频，请换一个支持的 MP3、M4A 或 WAV 文件。');}
 loading=false;render();publish();
}
function changeTrack(step){const track=currentTrack();const list=playlistTracks(track?.playlist||selectedPlaylist);if(!list.length)return;let index=list.findIndex(t=>t.id===activeId);if(index<0)index=step>0?-1:0;const next=(index+step+list.length)%list.length;playTrack(list[next]);}
export function openMusic(){
 if($('#journal').open||$('#breathing').open)return;
 if(!$('#music-panel').open)$('#music-panel').showModal();render();
 document.dispatchEvent(new CustomEvent('music-open'));
}
function closeMusic(){$('#music-panel').close();document.dispatchEvent(new CustomEvent('music-close'));}
$('#music-button').addEventListener('click',openMusic);
$('#close-music').addEventListener('click',closeMusic);
$('#music-panel').addEventListener('cancel',event=>{event.preventDefault();closeMusic();});
document.querySelectorAll('[data-playlist]').forEach(b=>b.addEventListener('click',()=>{
 if(b.dataset.playlist===selectedPlaylist)return;
 resetSource();selectedPlaylist=b.dataset.playlist;
 try{localStorage.setItem('little-growth.playlist',selectedPlaylist);}catch{}
 render();publish();status('');
}));
$('#track-list').addEventListener('click',event=>{const row=event.target.closest('[data-track]');if(row)playTrack(tracks.find(t=>t.id===row.dataset.track));});
$('#play-pause').addEventListener('click',async()=>{if(audio.paused){if(currentTrack()){try{await audio.play();status('');}catch{status('这首音频暂时无法播放，请试试其他音频文件。');}}else await playTrack(playlistTracks()[0]);}else audio.pause();});
$('#previous-track').addEventListener('click',()=>changeTrack(-1));
$('#next-track').addEventListener('click',()=>changeTrack(1));
$('#music-volume').addEventListener('input',()=>{audio.volume=Number($('#music-volume').value);try{localStorage.setItem('little-growth.volume',String(audio.volume));}catch{}});
function updateProgress(){const value=Number.isFinite(audio.duration)&&audio.duration>0?audio.currentTime/audio.duration*100:0;$('#music-seek').value=String(value);$('#music-seek').disabled=!Number.isFinite(audio.duration)||audio.duration<=0;$('#elapsed-time').textContent=duration(audio.currentTime);$('#total-time').textContent=duration(audio.duration);}
$('#music-seek').addEventListener('input',()=>{if(Number.isFinite(audio.duration)&&audio.duration>0)audio.currentTime=Number($('#music-seek').value)/100*audio.duration;});
audio.addEventListener('timeupdate',updateProgress);
audio.addEventListener('loadedmetadata',updateProgress);
audio.addEventListener('durationchange',updateProgress);
audio.addEventListener('play',()=>{render();publish();});
audio.addEventListener('pause',()=>{render();publish();});
audio.addEventListener('ended',()=>{publish();changeTrack(1);});
audio.addEventListener('error',()=>{if(activeId)status('音频格式无法解码，请试试 MP3、M4A 或 WAV。');loading=false;render();publish();});
$('#music-files').addEventListener('change',async event=>{
 const files=[...event.target.files];const playlist=selectedPlaylist;
 event.target.value='';if(!files.length)return;
 await libraryReady;
 status('正在放入歌单…');let added=0,temporary=0,duplicates=0;
 for(const file of files){
  if(!file.type.startsWith('audio/')&&!/\.(mp3|m4a|wav|ogg|flac|aac|aiff|aif|opus|webm)$/i.test(file.name))continue;
  if(tracks.some(t=>t.playlist===playlist&&t.filename===file.name&&t.size===file.size&&t.modified===file.lastModified)){duplicates++;continue;}
  const track={id:crypto.randomUUID(),playlist,name:file.name.replace(/\.[^.]+$/,''),filename:file.name,size:file.size,modified:file.lastModified,blob:file,added:Date.now()+added,cached:true};
  try{await database('put',track);}catch{track.cached=false;temporary++;}
  tracks.push(track);added++;
 }
 render();
 if(temporary)status(`已放入 ${added} 首；其中 ${temporary} 首仅在本次打开期间可用，本地存储空间可能不足。`);
 else if(added)status(`已给「${playlistNames[playlist]}」放入 ${added} 首音乐，下次打开仍在。`);
 else status(duplicates?'选中的音乐已经在这张歌单里了。':'没有找到可播放的音频文件。');
});
const libraryReady=(async()=>{try{const saved=await database('list');tracks=saved.filter(t=>t&&playlistNames[t.playlist]&&t.blob instanceof Blob&&typeof t.id==='string'&&typeof t.name==='string');}catch{status('本地音乐存储暂不可用，可在本次打开期间临时播放。');}ready=true;render();publish();})();
render();
