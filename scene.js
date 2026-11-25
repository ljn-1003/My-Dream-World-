import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { openJournal, openHistory, openBreathing, journalIsOpen, toast } from './journal.js';
import { openMusic } from './music.js';

const $=s=>document.querySelector(s);
const canvas=$('#space');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch(error){console.error(error);$('#loading').classList.add('finished');$('#fallback').hidden=false;}
if(renderer) buildRoom();

function buildRoom(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
 renderer.setSize(innerWidth,innerHeight);
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=.94;
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 const scene=new THREE.Scene();
 scene.background=new THREE.Color('#dfdfd2');
 scene.fog=new THREE.Fog('#dfdfd2',32,90);
 const pmrem=new THREE.PMREMGenerator(renderer);
 const environment=new RoomEnvironment();
 const env=pmrem.fromScene(environment,.04);
 scene.environment=env.texture;
 scene.environmentIntensity=.24;
 environment.dispose();pmrem.dispose();
 const camera=new THREE.PerspectiveCamera(38,innerWidth/innerHeight,.08,80);
 const controls=new OrbitControls(camera,canvas);
 controls.enableDamping=true;controls.dampingFactor=.065;controls.enablePan=false;
 controls.minPolarAngle=.32;controls.maxPolarAngle=1.46;
 controls.minAzimuthAngle=-.65;controls.maxAzimuthAngle=1.6;
 controls.minDistance=1.6;controls.maxDistance=25;
 controls.zoomSpeed=.65;controls.rotateSpeed=.55;
 controls.mouseButtons={LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.ROTATE};
 controls.touches={ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_ROTATE};
 let tween=null,view='home',evening=false,lampOn=true,hovered=null,toyBounce=0;
 let bookOpenTarget=0,leafTurn=null,cdPlaying=false;
 const interactive=[],floorTargets=[];
 const anim=[];
 const mat=(color,roughness=.65,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
 const M={cream:mat('#f1efdf'),wall:mat('#e7e6d8',.96),edge:mat('#d0d3bc'),sage:mat('#b9c8a3',.55),green:mat('#657f52'),orange:mat('#e69a50',.34),clay:mat('#cf7746'),blue:mat('#526fb8',.6),darkBlue:mat('#344f90'),paper:mat('#faf4dc',.95),metal:mat('#b9c1b6',.25,.86),dark:mat('#404b3c'),yellow:mat('#eadb98'),pink:mat('#d5b1b1'),lilac:mat('#bcb1d0'),soil:mat('#564c39'),wood:mat('#b8a181'),leaf:mat('#7a985c',.7),leafLight:mat('#9cac70'),glass:new THREE.MeshPhysicalMaterial({color:'#bddbc8',roughness:.16,transmission:.25,thickness:.22,transparent:true,opacity:.83,ior:1.45}),white:mat('#f9f8ed')};
 const v=(x,y,z)=>new THREE.Vector3(x,y,z);
 function mesh(geometry,material,x=0,y=0,z=0,parent=scene){const o=new THREE.Mesh(geometry,material);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function box(w,h,d,material,x,y,z,r=.025,parent=scene){return mesh(new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2.1,h/2.1,d/2.1)),material,x,y,z,parent);}
 function ball(rx,ry,rz,material,x,y,z,parent=scene){const o=mesh(new THREE.SphereGeometry(1,28,20),material,x,y,z,parent);o.scale.set(rx,ry,rz);return o;}
 function cylinder(rt,rb,h,material,x,y,z,parent=scene){return mesh(new THREE.CylinderGeometry(rt,rb,h,40),material,x,y,z,parent);}
 function tube(points,r,material,parent=scene){return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>v(...p))),40,r,8,false),material,0,0,0,parent);}
 function group(x,y,z,parent=scene){const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g;}
 function texture(width,height,paint){const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d');paint(ctx,width,height);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t;}
 function picture(w,h,tex,x,y,z,parent=scene){const material=new THREE.MeshStandardMaterial({map:tex,roughness:.85});const p=mesh(new THREE.PlaneGeometry(w,h),material,x,y,z,parent);p.castShadow=false;return p;}
 function register(object,name,label,action){object.userData={...object.userData,name,label,action};interactive.push(object);return object;}
 const shadowTex=texture(128,128,(c,w,h)=>{const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);g.addColorStop(0,'rgba(40,46,29,.32)');g.addColorStop(.45,'rgba(40,46,29,.13)');g.addColorStop(1,'rgba(40,46,29,0)');c.fillStyle=g;c.fillRect(0,0,w,h);});
 function contact(x,z,sx,sz,y=.018,opacity=.7){const m=new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,opacity,depthWrite:false});const o=mesh(new THREE.PlaneGeometry(sx,sz),m,x,y,z);o.rotation.x=-Math.PI/2;o.castShadow=false;o.receiveShadow=false;o.raycast=()=>{};return o;}

 // Architecture: two open walls, a recessed window and a thick floating foundation.
 const woodTex=texture(1024,1024,(c,w,h)=>{c.fillStyle='#b5a084';c.fillRect(0,0,w,h);let seed=13;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};for(let row=0;row<8;row++){const y=row*128;c.fillStyle=['#b9a58a','#beac91','#af9a7f','#c3ae91'][row%4];c.fillRect(0,y,w,127);for(let i=0;i<250;i++){c.strokeStyle=`rgba(${rand()>.5?'73,57,35':'242,230,201'},${rand()*.13})`;c.lineWidth=.5+rand()*1.2;c.beginPath();let yy=y+rand()*125;c.moveTo(0,yy);for(let x=0;x<=w;x+=80)c.lineTo(x,yy+Math.sin(x/150+row+i)*1.7);c.stroke();}c.fillStyle='#685d4833';c.fillRect(0,y,w,1);const join=(row%3)*280+80;c.fillRect(join,y,1,128);}});woodTex.wrapS=woodTex.wrapT=THREE.RepeatWrapping;woodTex.repeat.set(2,2);
 const floorMat=new THREE.MeshStandardMaterial({map:woodTex,roughness:.76});
 const floor=box(9,.22,7.4,floorMat,0,-.13,0,.055);floor.userData.floor=true;floorTargets.push(floor);
 box(9.05,.3,7.45,mat('#b1a38a'),0,-.36,0,.055);
 const ground=mesh(new THREE.PlaneGeometry(200,200),mat('#d6d7c9',.95),0,-.54,0);ground.rotation.x=-Math.PI/2;ground.castShadow=false;
 box(9,.18,.12,M.cream,0,.09,-3.6,.015);
 box(9,4.6,.15,M.wall,0,2.3,-3.68,.015);
 // Left wall opening: sill 1.1, lintel 4.0, opening from z=-2.55 to +.75.
 box(.15,1.1,7.4,M.wall,-4.58,.55,0,.015);
 box(.15,.6,7.4,M.wall,-4.58,4.3,0,.015);
 box(.15,2.9,1.15,M.wall,-4.58,2.55,-3.125,.015);
 box(.15,2.9,2.95,M.wall,-4.58,2.55,2.225,.015);
 box(.16,.18,7.35,M.cream,-4.46,.09,0,.015);
 // Window trim and glass with soft outdoor vegetation.
 const windowGroup=group(-4.47,0,-.9);
 for(const z of [-1.65,1.65])box(.15,2.98,.12,M.white,0,2.55,z,.018,windowGroup);
 for(const y of [1.08,4.02])box(.17,.12,3.42,M.white,0,y,0,.02,windowGroup);
 box(.1,2.88,.055,M.white,0,2.55,0,.01,windowGroup);
 box(.1,.055,3.25,M.white,0,2.52,0,.01,windowGroup);
 box(.45,.12,3.65,M.cream,.1,1.1,0,.025,windowGroup);
 const skyTex=texture(512,512,(c,w,h)=>{const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#c2d9d2');sky.addColorStop(.6,'#ecf0d9');sky.addColorStop(1,'#b9c49b');c.fillStyle=sky;c.fillRect(0,0,w,h);c.filter='blur(18px)';for(let i=0;i<17;i++){c.fillStyle=i%2?'#a3b59180':'#c3d1a780';c.beginPath();c.ellipse((i*91)%w,280+(i*47)%250,30+i*4,70,0,0,Math.PI*2);c.fill();}});
 const sky=mesh(new THREE.PlaneGeometry(3.25,2.84),new THREE.MeshBasicMaterial({map:skyTex,side:THREE.DoubleSide}),-.15,2.55,0,windowGroup);sky.rotation.y=Math.PI/2;sky.castShadow=false;
 const curtainMat=new THREE.MeshStandardMaterial({color:'#efefdd',roughness:1,transparent:true,opacity:.68,side:THREE.DoubleSide});
 for(const side of [-1,1]){for(let i=0;i<7;i++){const z=side*1.52+(i-3)*.047;const g=new THREE.PlaneGeometry(.055,2.98,1,24);const p=g.attributes.position;for(let j=0;j<p.count;j++)p.setZ(j,Math.sin(p.getY(j)*1.8+i*.6)*.035);g.computeVertexNormals();const curtain=mesh(g,curtainMat,.14,2.48,z,windowGroup);curtain.rotation.y=Math.PI/2;curtain.castShadow=false;} }
 register(windowGroup,'window','窗边 · 透透气',()=>moveTo('window'));

 // The wall print is an actual textured object in the room.
 const posterTex=texture(768,1024,(c,w,h)=>{c.fillStyle='#efeace';c.fillRect(0,0,w,h);c.fillStyle='#3d5d4d';c.font='500 94px sans-serif';c.fillText('GROW',63,145);c.fillText('SLOW.',63,242);c.fillStyle='#e39850';c.beginPath();c.arc(398,589,230,0,Math.PI*2);c.fill();c.fillStyle='#6f885b';c.save();c.translate(500,337);c.rotate(-.5);c.beginPath();c.ellipse(0,0,110,42,0,0,Math.PI*2);c.fill();c.restore();c.strokeStyle='#edcba1';c.lineWidth=3;c.beginPath();c.arc(398,589,175,.3,2.5);c.stroke();c.fillStyle='#66765a';c.font='17px sans-serif';c.fillText('NOTHING BLOOMS ALL YEAR.',64,938);c.fillText('TAKE YOUR TIME.',64,966);});
 box(1.53,2.02,.07,M.wood,-.15,3.12,-3.54,.018);
 picture(1.42,1.91,posterTex,-.15,3.12,-3.495);
 const smallArt=texture(512,512,(c,w,h)=>{c.fillStyle='#b9c9df';c.fillRect(0,0,w,h);c.fillStyle='#edecd6';c.beginPath();c.arc(255,380,210,Math.PI,Math.PI*2);c.fill();c.fillRect(45,380,420,160);c.fillStyle='#c78648';c.beginPath();c.arc(253,270,72,0,Math.PI*2);c.fill();});
 box(.88,.9,.05,M.cream,-2.3,3.3,-3.55,.015);picture(.78,.8,smallArt,-2.3,3.3,-3.515);
 // Pinboard with folded postcards.
 box(1.22,.7,.06,mat('#a6987c'),-2.3,2.27,-3.52,.025);
 for(let i=0;i<3;i++){const card=box(.25,.36,.012,[M.paper,M.sage,M.lilac][i],-2.65+i*.35,2.27+(i%2)*.08,-3.47,.008);card.rotation.z=(i-1)*.12;ball(.025,.025,.02,M.orange,card.position.x,card.position.y+.14,-3.45);}

 // Main desk: a chunky sage top, tactile aprons and sculptural orange legs.
 const desk=group(-1.03,0,-2.05);
 box(4.55,.16,1.65,M.sage,0,1.58,0,.075,desk);
 box(4.3,.12,1.44,mat('#a7b990'),0,1.46,0,.035,desk);
 for(const x of [-1.92,1.92])for(const z of [-.55,.55]){cylinder(.10,.12,1.42,M.orange,x,.73,z,desk);cylinder(.12,.12,.065,M.metal,x,.05,z,desk);}
 box(.92,.3,1.15,M.sage,1.43,1.31,.02,.045,desk);box(.24,.023,.025,M.green,1.43,1.31,.613,.009,desk);
 contact(-1.03,-2.05,5.2,2.3);
 // A mat, monitor and lovingly oversized mechanical keys.
 box(2.16,.025,.73,mat('#e4dfc9'),-.27,1.678,.29,.07,desk);
 const monitor=group(-.45,1.67,-.36,desk);
 box(.63,.034,.38,M.metal,0,.02,.03,.055,monitor);
 box(.13,.36,.10,M.metal,0,.20,-.03,.025,monitor);
 box(1.8,1.07,.075,M.dark,0,.85,0,.055,monitor);
 box(1.81,1.08,.045,M.metal,0,.85,-.045,.055,monitor);
 const screenTex=texture(1024,600,(c,w,h)=>{const gr=c.createLinearGradient(0,0,w,h);gr.addColorStop(0,'#a4b88b');gr.addColorStop(.55,'#d3dabe');gr.addColorStop(1,'#d9d6b5');c.fillStyle=gr;c.fillRect(0,0,w,h);c.fillStyle='#f4f2d7';c.beginPath();c.arc(800,95,240,0,Math.PI*2);c.fill();c.fillStyle='#647f5c';c.beginPath();c.ellipse(640,520,350,190,-.25,0,Math.PI*2);c.fill();c.fillStyle='#90a477';c.beginPath();c.ellipse(300,610,400,205,.2,0,Math.PI*2);c.fill();c.fillStyle='#f9f5e2';c.font='500 80px sans-serif';c.fillText('a little,',60,160);c.fillText('every day.',60,250);c.font='18px sans-serif';c.fillText('YOUR OWN LITTLE UNIVERSE',65,540);c.fillStyle='#e5a164';c.beginPath();c.arc(816,365,61,0,Math.PI*2);c.fill();});
 const screen=picture(1.7,.96,screenTex,0,.86,.043,monitor);screen.material.emissive=new THREE.Color('#a3b797');screen.material.emissiveIntensity=.12;
 register(monitor,'monitor','屏幕 · 翻翻手记',()=>{moveTo('desk',()=>openHistory());});
 const keyboard=group(-.49,1.707,.35,desk);
 box(1.5,.055,.49,M.cream,0,0,0,.04,keyboard);
 const keyGeom=new RoundedBoxGeometry(.087,.044,.085,1,.008);
 for(let row=0;row<4;row++)for(let col=0;col<14;col++){const k=mesh(keyGeom,(col===0||col===13)?M.orange:(row===0?M.sage:M.paper),-.67+col*.102,.046,-.167+row*.105,keyboard);k.castShadow=false;}
 box(.47,.047,.085,M.sage,-.15,.047,.15,.008,keyboard);
 ball(.1,.045,.15,M.cream,.20,1.72,.36,desk);
 // Heavy foil hardcover: silver paint, pink dots, layered paper and a real hinged lid.
 const notebook=group(1.55,1.695,.30,desk);notebook.rotation.y=-.12;
 const foilMap=texture(768,1024,(c,w,h)=>{c.fillStyle='#d6dbe1';c.fillRect(0,0,w,h);c.fillStyle='#8d929c';c.font='16px Georgia';c.textAlign='center';c.fillText('LITTLE THINGS, GENTLY KEPT.',w/2,900);});
 const foil=new THREE.MeshPhysicalMaterial({color:'#ffffff',map:foilMap,metalness:.94,roughness:.22,clearcoat:1,clearcoatRoughness:.13,envMapIntensity:2.3});
 const silverEdge=new THREE.MeshPhysicalMaterial({color:'#c6cdd6',metalness:.9,roughness:.2,clearcoat:.6,envMapIntensity:1.8});
 const silverStudio=texture(1024,512,(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#ecf0f5');g.addColorStop(.4,'#d2dbe4');g.addColorStop(.62,'#a8b5c0');g.addColorStop(1,'#8898a5');c.fillStyle=g;c.fillRect(0,0,w,h);c.filter='blur(8px)';c.fillStyle='#ffffff';c.fillRect(90,24,145,230);c.fillRect(275,24,145,230);c.fillRect(710,40,180,190);c.fillStyle='#7e8f9d';c.fillRect(510,160,65,310);c.filter='none';});silverStudio.mapping=THREE.EquirectangularReflectionMapping;
 foil.envMap=silverStudio;foil.envMapIntensity=1.2;foil.roughness=.25;
 silverEdge.envMap=silverStudio;silverEdge.envMapIntensity=1.15;
 box(.74,.025,.90,silverEdge,0,.014,0,.012,notebook);
 box(.68,.084,.84,M.paper,.015,.070,0,.008,notebook);
 const pageEdgeMaterial=mat('#ded9c7',.95);
 for(let i=0;i<11;i++){box(.67,.0015,.004,pageEdgeMaterial,.02,.032+i*.007,.423,.0005,notebook);box(.004,.0015,.83,pageEdgeMaterial,.352,.032+i*.007,0,.0005,notebook);}
 box(.05,.12,.90,silverEdge,-.35,.071,0,.02,notebook);
 const bookLid=group(-.35,.129,0,notebook);
 box(.73,.028,.90,foil,.365,0,0,.012,bookLid);
 const dotPositions=[];
 for(let row=0;row<11;row++)for(let col=0;col<9;col++){const x=.045+col*.079+(row%2)*.027,z=-.40+row*.08;if(x>.70||(x>.14&&x<.59&&z>-.085&&z<.125))continue;dotPositions.push([x,z]);}
 const paintedDots=new THREE.InstancedMesh(new THREE.CircleGeometry(.0115,20),new THREE.MeshPhysicalMaterial({color:'#df85aa',roughness:.43,metalness:.02,clearcoat:.6,clearcoatRoughness:.3}),dotPositions.length);
 const dotTransform=new THREE.Object3D();dotPositions.forEach(([x,z],i)=>{dotTransform.position.set(x,.0149,z);dotTransform.rotation.set(-Math.PI/2,0,0);dotTransform.updateMatrix();paintedDots.setMatrixAt(i,dotTransform.matrix);});paintedDots.receiveShadow=true;bookLid.add(paintedDots);
 const coverLabelTex=texture(512,256,(c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='#e7e8ea';c.fillRect(0,0,w,h);c.strokeStyle='#b9bec6';c.lineWidth=3;c.strokeRect(9,9,w-18,h-18);c.fillStyle='#89919b';c.textAlign='center';c.font='italic 45px Georgia';c.fillText('little growth',w/2,124);c.font='13px sans-serif';c.fillText('MY PERSONAL JOURNAL',w/2,183);});
 const label=picture(.42,.19,coverLabelTex,.365,.015,.02,bookLid);label.rotation.x=-Math.PI/2;label.material=new THREE.MeshPhysicalMaterial({map:coverLabelTex,envMap:silverStudio,metalness:.75,roughness:.28,clearcoat:.7,envMapIntensity:1.15});
 const leftPaperTex=texture(768,1024,(c,w,h)=>{c.fillStyle='#f3eedc';c.fillRect(0,0,w,h);const g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,'#7e766000');g.addColorStop(.84,'#7e766000');g.addColorStop(1,'#7e766022');c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#9aa08b';c.font='italic 68px Georgia';c.fillText('dear me,',75,182);c.font='23px serif';c.fillText('ONE SMALL THING, EVERY DAY.',75,255);c.strokeStyle='#b0b59b44';for(let y=340;y<930;y+=54){c.beginPath();c.moveTo(75,y);c.lineTo(690,y);c.stroke();}});
 const lining=picture(.68,.84,leftPaperTex,.365,-.015,0,bookLid);lining.rotation.x=Math.PI/2;
 const rightPaperTex=texture(768,1024,(c,w,h)=>{c.fillStyle='#faf5e4';c.fillRect(0,0,w,h);});
 const rightPaper=picture(.67,.835,rightPaperTex,.015,.114,0,notebook);rightPaper.rotation.x=-Math.PI/2;
 function paintNotebook(detail={}){const c=rightPaperTex.image.getContext('2d');c.fillStyle='#faf5e4';c.fillRect(0,0,768,1024);const g=c.createLinearGradient(0,0,120,0);g.addColorStop(0,'#776b5226');g.addColorStop(1,'#776b5200');c.fillStyle=g;c.fillRect(0,0,768,1024);c.strokeStyle='#a9b29144';c.lineWidth=1.5;for(let y=270;y<960;y+=43){c.beginPath();c.moveTo(60,y);c.lineTo(714,y);c.stroke();}c.fillStyle='#a1a38d';c.font='18px sans-serif';c.fillText(detail.day||'LITTLE GROWTH',64,86);c.fillStyle='#7f8a72';c.font='32px serif';c.fillText((detail.title||'今天，慢慢写。').slice(0,20),64,168);c.font='25px serif';let x=64,y=260;const colors={yellow:'#eee89a',pink:'#f0c2d1',mint:'#c4dfb6',lavender:'#d9ccec'};const source=document.createElement('template');source.innerHTML=detail.bodyHtml||'';const segments=[];function collect(n,color){if(n.nodeType===3)segments.push({text:n.textContent,color});else if(n.nodeName==='BR')segments.push({text:'\n',color});else n.childNodes.forEach(child=>collect(child,n.nodeName==='MARK'?colors[n.dataset.color]:color));}if(source.content.childNodes.length)collect(source.content,null);else segments.push({text:detail.body||'每一个微小的开始，\n都值得被好好收下。',color:null});for(const segment of segments){for(const ch of segment.text){if(y>946)break;if(ch==='\n'){x=64;y+=43;continue;}const width=c.measureText(ch).width;if(x+width>708){x=64;y+=43;}if(segment.color){c.fillStyle=segment.color;c.fillRect(x,y-24,width+1,29);}c.fillStyle='#8c927d';c.fillText(ch,x,y);x+=width;}if(y>946)break;}rightPaperTex.needsUpdate=true;}
 paintNotebook();
 const pagePivot=group(-.32,.12,0,notebook);pagePivot.visible=false;
 const turningPage=picture(.66,.825,rightPaperTex,.33,0,0,pagePivot);turningPage.rotation.x=-Math.PI/2;turningPage.material.side=THREE.DoubleSide;turningPage.castShadow=true;
 turningPage.geometry.dispose();turningPage.geometry=new THREE.PlaneGeometry(.66,.825,22,8);
 const bookmarkMat=mat('#dca9bf',.5);box(.025,.006,.20,bookmarkMat,.12,.026,.48,.002,notebook);
 cylinder(.018,.018,.84,silverEdge,-.345,.13,0,notebook).rotation.x=Math.PI/2;
 const pen=cylinder(.014,.014,.55,M.metal,1.95,1.72,.30,desk);pen.rotation.x=Math.PI/2;pen.rotation.z=-.10;
 function approachNotebook(){bookOpenTarget=1;moveTo('write',()=>openJournal());}
 register(notebook,'notebook','银色波点手记 · 轻轻打开',approachNotebook);
 document.addEventListener('journal-entry',event=>paintNotebook(event.detail));
 document.addEventListener('journal-turn',event=>{leafTurn={start:performance.now(),direction:event.detail.direction};pagePivot.visible=true;});

 // A compact silver CD deck, visible iridescent disc and pink transport buttons.
 const cdPlayer=group(1.48,1.70,-.49,desk);cdPlayer.rotation.y=-.04;
 box(.94,.14,.61,silverEdge,0,.075,0,.055,cdPlayer);
 box(.92,.015,.59,mat('#d6ddd9',.35,.5),0,.152,0,.045,cdPlayer);
 cylinder(.256,.256,.012,M.dark,-.12,.165,-.025,cdPlayer);
 const cdRotor=group(-.12,.176,-.025,cdPlayer);
 const discTex=texture(512,512,(c,w,h)=>{c.fillStyle='#dce2e9';c.fillRect(0,0,w,h);const g=c.createConicGradient(0,w/2,h/2);[['#d2dce9',0],['#c5ded1',.16],['#e4dcc0',.32],['#cfbcd9',.5],['#d9e4ea',.68],['#c3d7dc',.84],['#d2dce9',1]].forEach(([color,stop])=>g.addColorStop(stop,color));c.fillStyle=g;c.fillRect(0,0,w,h);c.strokeStyle='#78849b22';c.lineWidth=.7;for(let r=60;r<253;r+=3){c.beginPath();c.arc(w/2,h/2,r,0,Math.PI*2);c.stroke();}c.fillStyle='#7e8795';c.font='18px sans-serif';c.textAlign='center';c.fillText('LITTLE GROWTH',w/2,111);});
 const discMat=new THREE.MeshPhysicalMaterial({map:discTex,metalness:.85,roughness:.19,iridescence:.9,iridescenceIOR:1.35,iridescenceThicknessRange:[100,360],clearcoat:1,envMapIntensity:1.9,side:THREE.DoubleSide});
 discMat.envMap=silverStudio;discMat.envMapIntensity=.85;
 const disc=mesh(new THREE.RingGeometry(.034,.239,80),discMat,0,0,0,cdRotor);disc.rotation.x=-Math.PI/2;
 cylinder(.034,.034,.013,M.metal,0,.005,0,cdRotor);cylinder(.012,.012,.019,M.dark,0,.013,0,cdRotor);
 const lidMat=new THREE.MeshPhysicalMaterial({color:'#d7e3e5',metalness:.08,roughness:.1,transparent:true,opacity:.12,transmission:.1,clearcoat:1,depthWrite:false});
 const cdLid=box(.57,.035,.54,lidMat,-.12,.205,-.025,.045,cdPlayer);cdLid.castShadow=false;
 const lcdTex=texture(256,128,(c,w,h)=>{c.fillStyle='#bac7ac';c.fillRect(0,0,w,h);c.fillStyle='#627755';c.font='25px monospace';c.fillText('LOCAL / 00',14,47);c.font='18px monospace';c.fillText('READY',14,96);});
 const lcd=picture(.21,.11,lcdTex,.313,.169,-.12,cdPlayer);lcd.rotation.x=-Math.PI/2;
 for(let i=0;i<3;i++)cylinder(.022,.024,.012,i===1?M.pink:M.cream,.245+i*.061,.169,.16,cdPlayer);
 const cdLedMat=new THREE.MeshStandardMaterial({color:'#aec88f',emissive:'#85ac55',emissiveIntensity:.15});
 ball(.012,.005,.012,cdLedMat,.325,.167,.06,cdPlayer);
 for(const x of [-.32,.32])cylinder(.035,.04,.03,M.dark,x,-.006,.19,cdPlayer);
 register(cdPlayer,'cd-player','CD 机 · 挑一张歌单',()=>moveTo('music',openMusic));
 document.addEventListener('music-state',event=>{cdPlaying=event.detail.playing;const c=lcdTex.image.getContext('2d');c.fillStyle='#bac7ac';c.fillRect(0,0,256,128);c.fillStyle='#627755';c.font='24px monospace';c.fillText(cdPlaying?'PLAY / CD':'LOCAL / CD',12,44);c.font='18px sans-serif';c.fillText((event.detail.title||'等待放入音乐').slice(0,12),12,91);lcdTex.needsUpdate=true;});
 // Desk lamp: orange spun-metal cap and warm interior.
 const lamp=group(-1.77,1.68,-.32,desk);
 cylinder(.23,.25,.06,M.orange,0,.035,0,lamp);cylinder(.028,.036,.64,M.orange,0,.36,0,lamp);
 const cap=mesh(new THREE.SphereGeometry(.38,48,24,0,Math.PI*2,0,Math.PI/2),M.orange,0,.69,0,lamp);cap.scale.y=.72;
 const lampInner=mat('#ffdf9d');lampInner.emissive=new THREE.Color('#ffcb6b');lampInner.emissiveIntensity=.65;
 cylinder(.37,.37,.025,lampInner,0,.69,0,lamp);
 const lampLight=new THREE.PointLight('#ffcb82',1.0,3,1.6);lampLight.position.set(0,.66,.04);lamp.add(lampLight);
 register(lamp,'lamp','蘑菇灯 · 开 / 关',()=>{lampOn=!lampOn;toast(lampOn?'给自己，留一盏灯。':'让日光多待一会儿。');});
 // Tea and a citrus on the desk.
 const cup=group(-1.34,1.69,.43,desk);
 cylinder(.16,.18,.025,M.cream,0,0,0,cup);
 cylinder(.12,.095,.19,M.cream,0,.105,0,cup);
 cylinder(.105,.105,.005,mat('#a58549'),0,.202,0,cup);
 const handle=mesh(new THREE.TorusGeometry(.07,.018,10,24),M.cream,.13,.12,0,cup);handle.rotation.y=Math.PI/2;
 register(cup,'tea','一杯茶 · 呼吸一下',()=>moveTo('desk',openBreathing));
 const steamMaterial=new THREE.MeshBasicMaterial({color:'#fff9e5',transparent:true,opacity:.13,depthWrite:false});
 for(let i=0;i<3;i++){const s=tube([[0,0,0],[.035,.12,.015],[-.035,.23,0],[.015,.36,.02]],.009,steamMaterial,cup);s.position.set((i-1)*.035,.22,0);s.castShadow=false;s.receiveShadow=false;anim.push({kind:'steam',o:s,offset:i*1.4});}
 // Headphones dangling at the desk edge.
 const phones=group(2.22,1.26,.22,desk);
 const headband=mesh(new THREE.TorusGeometry(.19,.026,10,32,Math.PI),M.cream,0,0,0,phones);headband.rotation.z=.04;
 for(const x of [-.19,.19]){box(.10,.20,.14,M.cream,x,-.055,0,.045,phones);box(.07,.15,.12,M.dark,x+(x>0?-.02:.02),-.055,0,.03,phones);}

 // Cobalt sculptural task chair, with softened cushions and a chrome base.
 const chair=group(-.95,0,-.12);chair.rotation.y=.14;
 cylinder(.055,.055,.58,M.metal,0,.38,0,chair);
 for(let i=0;i<5;i++){const a=i*Math.PI*2/5;tube([[0,.13,0],[Math.cos(a)*.35,.12,Math.sin(a)*.35],[Math.cos(a)*.43,.09,Math.sin(a)*.43]],.026,M.metal,chair);ball(.055,.055,.055,M.dark,Math.cos(a)*.43,.07,Math.sin(a)*.43,chair);}
 box(.86,.17,.79,M.blue,0,.78,0,.08,chair);
 const back=box(.90,.84,.19,M.blue,0,1.18,-.32,.09,chair);back.rotation.x=-.09;
 for(const x of [-.48,.48]){tube([[x,.89,.25],[x,1.08,.23],[x,1.10,-.2]],.065,M.blue,chair);}
 contact(-.95,-.12,1.65,1.65);

 // Tactile rug: a rounded, irregular green island with a cream border.
 const rugTex=texture(1024,1024,(c,w,h)=>{c.fillStyle='#d8ddc1';c.fillRect(0,0,w,h);c.strokeStyle='#6f8260';c.lineWidth=18;for(let i=0;i<8;i++){c.beginPath();for(let x=-100;x<w+100;x+=8){const y=85+i*130+Math.sin(x/125+i*.8)*32;if(x===-100)c.moveTo(x,y);else c.lineTo(x,y);}c.stroke();}for(let i=0;i<17000;i++){const x=(i*71)%w,y=(i*47)%h;c.fillStyle=i%2?'#ffffef10':'#596c4b0c';c.fillRect(x,y,1,3);}});
 const rugMat=new THREE.MeshStandardMaterial({map:rugTex,roughness:1});
 const rug=mesh(new THREE.CylinderGeometry(1,1,.025,96),rugMat,.45,.015,1.25);rug.scale.set(2.2,1,1.47);rug.castShadow=false;rug.userData.floor=true;floorTargets.push(rug);
 // Low lounge: sage chubby cushions, lacquered orange feet.
 const sofa=group(2.72,0,.58);sofa.rotation.y=-.34;
 for(const x of [-.86,.86])for(const z of [-.30,.30])ball(.12,.17,.12,M.orange,x,.2,z,sofa);
 box(2.25,.27,.95,M.sage,0,.51,0,.13,sofa);
 box(1.76,.22,.83,mat('#c1cdaa'),0,.73,.05,.105,sofa);
 box(2.06,.78,.28,M.sage,0,.98,-.39,.13,sofa);
 for(const x of [-1.03,1.03])box(.31,.57,.97,M.sage,x,.79,0,.14,sofa);
 const pillow=box(.55,.48,.20,M.lilac,-.60,1.02,-.17,.10,sofa);pillow.rotation.z=.17;pillow.rotation.x=-.14;
 contact(2.72,.58,3.2,1.8);
 register(sofa,'sofa','休息角落 · 发会儿呆',()=>moveTo('rest'));
 // Glass coffee table, thick rounded edge and sculptural turned foot.
 const coffeeTable=group(.5,0,1.67);
 const glassMat=new THREE.MeshPhysicalMaterial({color:'#c6d7ae',metalness:.06,roughness:.16,transmission:.18,thickness:.15,transparent:true,opacity:.88});
 cylinder(.66,.66,.085,glassMat,0,.65,0,coffeeTable);
 ball(.24,.22,.24,M.orange,0,.24,0,coffeeTable);cylinder(.12,.22,.35,M.orange,0,.44,0,coffeeTable);
 cylinder(.32,.35,.06,M.orange,0,.055,0,coffeeTable);contact(.5,1.67,1.6,1.6);
 box(.42,.035,.30,M.blue,-.15,.71,.03,.015,coffeeTable);box(.40,.025,.28,M.paper,-.15,.739,.03,.008,coffeeTable);
 ball(.09,.085,.09,M.orange,.25,.78,-.04,coffeeTable);const orangeLeaf=ball(.07,.01,.025,M.green,.27,.87,-.04,coffeeTable);orangeLeaf.rotation.z=.3;

 // Modular powder-blue display shelf, varied book spines and collectibles.
 const shelf=group(3.06,0,-2.9);
 const shelfM=mat('#8fa9b4',.4);
 for(const x of [-.96,.96])box(.065,3.36,.66,shelfM,x,1.70,0,.02,shelf);
 for(let i=0;i<5;i++)box(2,.065,.71,shelfM,0,.18+i*.80,0,.02,shelf);
 for(let level=0;level<4;level++){
  const y=.22+level*.80;
  if(level!==2)for(let i=0;i<(level===1?4:6);i++){const height=.29+((i*37+level*11)%4)*.065;const b=box(.10,height,.31,[M.paper,M.sage,M.orange,M.lilac,M.cream,M.darkBlue][(i+level)%6],-.73+i*.14,y+height/2,-.08,.009,shelf);if(level===1)b.rotation.z=.04;box(.07,.012,.004,M.paper,b.position.x,y+height*.72,.078,.002,shelf);}
 }
 // Small cubby pottery.
 cylinder(.13,.10,.25,M.clay,.61,1.145,.05,shelf);ball(.15,.12,.15,M.clay,.61,1.30,.05,shelf);
 cylinder(.10,.12,.25,M.sage,.40,1.96,.05,shelf);cylinder(.06,.09,.15,M.sage,.40,2.15,.05,shelf);
 ball(.22,.22,.22,M.cream,-.5,3.64,0,shelf);const ring=mesh(new THREE.TorusGeometry(.27,.07,12,40),M.orange,.5,3.67,0,shelf);ring.rotation.y=.3;
 // A toy with an oversized citrus head, bean body, soft rabbit ears and tiny eyes.
 function makeToy(x,y,z,scale=1,parent=scene){const toy=group(x,y,z,parent);toy.scale.setScalar(scale);ball(.22,.27,.18,M.orange,0,.31,0,toy);ball(.28,.25,.24,M.orange,0,.68,0,toy);const e1=ball(.075,.19,.075,M.orange,-.15,.94,0,toy);e1.rotation.z=-.27;const e2=ball(.075,.19,.075,M.orange,.15,.94,0,toy);e2.rotation.z=.27;for(const x of [-.095,.095])ball(.025,.034,.013,M.dark,x,.71,.228,toy);ball(.027,.017,.012,M.paper,0,.63,.234,toy);for(const x of [-.115,.115]){ball(.105,.065,.13,M.orange,x,.07,.05,toy);ball(.06,.15,.07,M.orange,x*2.4,.35,.02,toy);}const leaf=ball(.08,.018,.035,M.green,.04,.91,.08,toy);leaf.rotation.z=.3;return toy;}
 const toy=makeToy(.28,1.83,.04,.75,shelf);register(toy,'toy','橘子精灵 · 打个招呼',()=>{toyBounce=1;toast('今天也有在好好生长。');});
 const sofaToy=makeToy(.4,.84,.07,.54,sofa);sofaToy.rotation.y=-.1;register(sofaToy,'little-toy','小小陪伴 · 打个招呼',()=>{toyBounce=1;toast('不必赶路，你已经在这里了。');});
 const toyBaseY=toy.position.y,littleToyBaseY=sofaToy.position.y;
 // A sculptural warm floor lamp beside the lounge.
 const floorLamp=group(1.67,0,-1.45);
 cylinder(.28,.30,.055,M.metal,0,.04,0,floorLamp);
 tube([[0,.07,0],[0,1.7,0],[.03,2.35,0],[.3,2.63,0],[.57,2.55,0]],.028,M.metal,floorLamp);
 const floorShade=ball(.25,.25,.25,M.white,.57,2.4,0,floorLamp);
 floorShade.material=new THREE.MeshStandardMaterial({color:'#fff3cf',emissive:'#f5d18e',emissiveIntensity:.4,roughness:.38});
 const floorGlow=new THREE.PointLight('#ffcf87',.4,4,2);floorGlow.position.set(.57,2.35,0);floorLamp.add(floorGlow);
 register(floorLamp,'floor-lamp','角落的光 · 切换日夜',()=>toggleLight());

 // Plants built from curved stems and expressive sculptural leaves.
 function plant(x,y,z,size=1,potMaterial=M.cream,parent=scene){const p=group(x,y,z,parent);p.scale.setScalar(size);cylinder(.21,.16,.31,potMaterial,0,.155,0,p);cylinder(.18,.18,.018,M.soil,0,.313,0,p);for(let i=0;i<7;i++){const a=i*2.399;const ht=.64+(i%3)*.23;const tx=Math.cos(a)*(.2+(i%2)*.12),tz=Math.sin(a)*(.2+(i%2)*.12);tube([[0,.3,0],[tx*.3,ht*.65,tz*.3],[tx,ht,tz]],.009,M.green,p);const leaf=ball(.135,.035,.27,i%2?M.leaf:M.leafLight,tx,ht,tz,p);leaf.rotation.set(.2+Math.cos(a)*.6,a,Math.sin(a)*.45);}return p;}
 const bigPlant=plant(-3.45,0,.65,1.67,M.cream);register(bigPlant,'plant','一小片绿 · 靠近看看',()=>moveTo('plant'));contact(-3.45,.65,1.5,1.5);
 plant(-4.13,1.17,-1.6,.54,M.clay);plant(-4.13,1.17,-.3,.38,M.cream);
 plant(.63,2.65,.02,.54,M.clay,shelf);
 // A small stool near the window and a tactile floor cushion.
 const stool=group(-3.35,0,2.36);
 cylinder(.40,.40,.09,M.orange,0,.58,0,stool);
 for(let i=0;i<3;i++){const a=i*Math.PI*2/3;cylinder(.035,.045,.52,M.metal,Math.cos(a)*.25,.29,Math.sin(a)*.25,stool);}
 const greenGlass=cylinder(.10,.08,.25,M.glass,0,.76,0,stool);register(greenGlass,'glass','慢一点 · 呼吸一下',openBreathing);
 box(.70,.17,.66,M.yellow,-2.18,.13,2.2,.08).rotation.y=.25;
 // Small room details: outlet, magazines, wall clock and a hanging tote.
 box(.26,.15,.035,M.white,-1.1,.35,-3.575,.01);for(const x of [-1.16,-1.04]){ball(.012,.018,.012,M.dark,x,.35,-3.55);}
 const wallClock=group(1.5,3.5,-3.48);
 const clockFace=cylinder(.30,.30,.045,M.cream,0,0,0,wallClock);clockFace.rotation.x=Math.PI/2;
 const hour=box(.022,.15,.01,M.green,0,.06,.028,.004,wallClock);hour.rotation.z=-.6;
 const minute=box(.012,.22,.01,M.green,.06,.07,.031,.004,wallClock);minute.rotation.z=-.95;
 ball(.025,.025,.014,M.orange,0,0,.04,wallClock);
 const bag=box(.45,.6,.18,M.cream,-3.31,1.03,-2.18,.05);bag.rotation.z=-.07;
 const bagHandle=mesh(new THREE.TorusGeometry(.14,.017,8,25,Math.PI),M.orange,-3.31,1.35,-2.18);bagHandle.rotation.z=.05;
 tube([[-2.5,.08,-2.4],[-2.7,.09,-3.3],[-1.1,.10,-3.5],[-1.1,.35,-3.54]],.009,M.dark);

 // Light design: large cool window fill, warm sun and quiet practical lamps.
 const hemi=new THREE.HemisphereLight('#edf4ed','#ae987a',1.0);scene.add(hemi);
 const ambient=new THREE.AmbientLight('#fff4dd',.22);scene.add(ambient);
 const sunlight=new THREE.DirectionalLight('#fff0cf',2.6);sunlight.position.set(-4,8,4);sunlight.target.position.set(0,0,-1);scene.add(sunlight,sunlight.target);
 sunlight.castShadow=true;sunlight.shadow.mapSize.set(2048,2048);sunlight.shadow.camera.left=-8;sunlight.shadow.camera.right=8;sunlight.shadow.camera.top=8;sunlight.shadow.camera.bottom=-8;sunlight.shadow.camera.near=.5;sunlight.shadow.camera.far=25;sunlight.shadow.bias=-.0002;sunlight.shadow.normalBias=.035;sunlight.shadow.radius=3;
 const windowFill=new THREE.DirectionalLight('#deedf3',1.0);windowFill.position.set(-5,4,-1);scene.add(windowFill);
 const frontFill=new THREE.DirectionalLight('#fff2de',.45);frontFill.position.set(4,4,7);scene.add(frontFill);
 const warmBack=new THREE.PointLight('#ffc98b',.5,6,2);warmBack.position.set(2,3,-2.4);scene.add(warmBack);
 // A soft pool of sunlight on the floor, with the window mullion silhouette.
 const sunPatchTex=texture(512,512,(c,w,h)=>{const g=c.createRadialGradient(255,255,80,255,255,255);g.addColorStop(0,'rgba(255,251,210,.29)');g.addColorStop(1,'rgba(255,251,210,0)');c.fillStyle=g;c.fillRect(0,0,w,h);});
 const sunPatch=mesh(new THREE.PlaneGeometry(5.5,4.5),new THREE.MeshBasicMaterial({map:sunPatchTex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}),-1.6,.04,.95);sunPatch.rotation.x=-Math.PI/2;sunPatch.rotation.z=-.65;sunPatch.castShadow=false;sunPatch.raycast=()=>{};

 // Viewpoints move the actual perspective camera, while keeping the room explorable.
 function homePose(){const aspect=innerWidth/innerHeight;const d=aspect<1?27:aspect<1.45?15.7:13.1;return{pos:v(d*.64,d*.56,d*.83),target:v(-.15,1.45,-.15),fov:38};}
 const poses={desk:{pos:v(2.5,3.25,3.0),target:v(-.65,1.8,-1.95),fov:43},write:{pos:v(1.38,3.05,.02),target:v(.18,1.83,-1.75),fov:37},music:{pos:v(2.1,3.0,.12),target:v(.45,1.87,-2.5),fov:38},rest:{pos:v(4.7,2.65,4.65),target:v(1.83,.88,.10),fov:47},window:{pos:v(.2,2.5,2.4),target:v(-3.0,2.35,-1.5),fov:50},plant:{pos:v(.1,2.4,4.3),target:v(-3.22,.9,.67),fov:44}};
 function moveCamera(pos,target,fov=43,callback){tween={from:camera.position.clone(),to:pos,fromTarget:controls.target.clone(),toTarget:target,fromFov:camera.fov,toFov:fov,start:performance.now(),duration:reducedMotion?0:1550,callback};controls.enabled=false;$('#hover-label').classList.remove('visible');$('#navigation-hint').classList.add('dismissed');}
 function moveTo(name,callback){view=name;document.querySelectorAll('.room-dock button').forEach(b=>b.classList.remove('active'));const button=$({home:'#home-view',desk:'#desk-view',write:'#open-book',rest:'#rest-view'}[name]||'#home-view');button?.classList.add('active');const pose=name==='home'?homePose():poses[name];moveCamera(pose.pos,pose.target,pose.fov,callback);}
 const home=homePose();camera.position.copy(home.pos);controls.target.copy(home.target);camera.lookAt(home.target);controls.update();$('#home-view').classList.add('active');
 function toggleLight(){evening=!evening;$('#light-toggle').setAttribute('aria-pressed',String(evening));$('#light-toggle').setAttribute('aria-label',evening?'切换午后日光':'切换傍晚灯光');$('#light-name').textContent=evening?'傍晚':'午后';toast(evening?'天色慢下来，房间亮起来。':'让窗外的日光照进来。');}
 $('#home-view').addEventListener('click',()=>moveTo('home'));
 $('#desk-view').addEventListener('click',()=>moveTo('desk'));
 $('#rest-view').addEventListener('click',()=>moveTo('rest'));
 $('#open-book').addEventListener('click',approachNotebook);
 $('#light-toggle').addEventListener('click',toggleLight);
 $('#fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{toast('当前预览不支持全屏，可在独立浏览器中打开。');}});
 $('#help-toggle').addEventListener('click',()=>{const panel=$('#help-panel');panel.hidden=!panel.hidden;$('#help-toggle').setAttribute('aria-expanded',String(!panel.hidden));});
 $('#close-help').addEventListener('click',()=>{$('#help-panel').hidden=true;$('#help-toggle').setAttribute('aria-expanded','false');});
 document.addEventListener('journal-open',()=>{bookOpenTarget=1;controls.enabled=false;$('#hover-label').classList.remove('visible');});
 document.addEventListener('journal-close',()=>{bookOpenTarget=0;controls.enabled=true;canvas.focus({preventScroll:true});});
 document.addEventListener('music-open',()=>{controls.enabled=false;$('#hover-label').classList.remove('visible');});
 document.addEventListener('music-close',()=>{controls.enabled=true;canvas.focus({preventScroll:true});});
 // Click and hover use ray intersections with the actual meshes, never a flat hotspot map.
 const raycaster=new THREE.Raycaster(),mouse=new THREE.Vector2();
 let down=null;
 function pick(event){const rect=canvas.getBoundingClientRect();mouse.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(mouse,camera);return raycaster.intersectObjects(scene.children,true);}
 function objectFor(hit){let o=hit?.object;while(o&&!o.userData.action&&!o.userData.floor)o=o.parent;return o;}
 canvas.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,time:performance.now()};});
 canvas.addEventListener('pointermove',e=>{if(tween||journalIsOpen())return;const moved=down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>6;if(moved){$('#hover-label').classList.remove('visible');return;}const hit=pick(e)[0],obj=objectFor(hit);hovered=obj?.userData.action?obj:null;canvas.style.cursor=hovered?'pointer':obj?.userData.floor?'crosshair':'grab';const label=$('#hover-label');if(hovered){label.textContent=hovered.userData.label;label.style.left=`${Math.min(innerWidth-230,e.clientX+18)}px`;label.style.top=`${Math.max(12,e.clientY-43)}px`;label.classList.add('visible');}else label.classList.remove('visible');});
 canvas.addEventListener('pointerleave',()=>{$('#hover-label').classList.remove('visible');down=null;});
 canvas.addEventListener('pointerup',e=>{if(!down)return;const distance=Math.hypot(e.clientX-down.x,e.clientY-down.y);down=null;if(distance>7||journalIsOpen())return;const hit=pick(e)[0],obj=objectFor(hit);if(obj?.userData.action){obj.userData.action();return;}if(obj?.userData.floor){const p=hit.point;const x=THREE.MathUtils.clamp(p.x,-3.5,3.5),z=THREE.MathUtils.clamp(p.z,.4,3.0);view='walk';document.querySelectorAll('.room-dock button').forEach(b=>b.classList.remove('active'));const obstacles=[[-1.6,-.3,-.7,.65],[1.45,4.1,-.3,1.6],[-.3,1.3,.85,2.5],[-4,-2.6,-.1,1.5],[-3.9,-2.8,1.8,2.9],[-2.65,-1.7,1.8,2.6]];let px=x,pz=z;if(obstacles.some(([a,b,c,d])=>px>a&&px<b&&pz>c&&pz<d)){const safe=[[-2.2,1.1],[-1.2,2.9],[.4,2.95],[2.3,2.8],[1.2,.1]];safe.sort((a,b)=>Math.hypot(a[0]-x,a[1]-z)-Math.hypot(b[0]-x,b[1]-z));[px,pz]=safe[0];}const dest=v(px,2.05,pz+.15);const target=v(THREE.MathUtils.clamp(px*.35,-1.7,1.4),1.75,-2.1);moveCamera(dest,target,58);const marker=$('#move-marker');marker.style.left=`${e.clientX-17}px`;marker.style.top=`${e.clientY-7}px`;marker.classList.remove('flash');void marker.offsetWidth;marker.classList.add('flash');}});
 canvas.addEventListener('pointercancel',()=>{down=null;});
 controls.addEventListener('start',()=>{if(tween){tween=null;controls.enabled=true;}$('#navigation-hint').classList.add('dismissed');});
 canvas.addEventListener('wheel',()=>$('#navigation-hint').classList.add('dismissed'),{passive:true});
 document.addEventListener('keydown',e=>{if(journalIsOpen()||['INPUT','TEXTAREA'].includes(document.activeElement?.tagName))return;if(e.key==='Escape'){$('#help-panel').hidden=true;$('#help-toggle').setAttribute('aria-expanded','false');moveTo('home');return;}if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','w','a','s','d'].includes(e.key)){e.preventDefault();const offset=camera.position.clone().sub(controls.target);const spherical=new THREE.Spherical().setFromVector3(offset);if(e.key==='ArrowLeft'||e.key==='a')spherical.theta-=.13;if(e.key==='ArrowRight'||e.key==='d')spherical.theta+=.13;if(e.key==='ArrowUp'||e.key==='w')spherical.radius*=.91;if(e.key==='ArrowDown'||e.key==='s')spherical.radius*=1.09;spherical.theta=THREE.MathUtils.clamp(spherical.theta,controls.minAzimuthAngle,controls.maxAzimuthAngle);spherical.radius=THREE.MathUtils.clamp(spherical.radius,controls.minDistance,controls.maxDistance);const pos=new THREE.Vector3().setFromSpherical(spherical).add(controls.target);moveCamera(pos,controls.target.clone(),camera.fov);}});
 function updateClock(){$('#room-time').textContent=new Intl.DateTimeFormat('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date());}updateClock();setInterval(updateClock,30000);
 let raf,last=performance.now();
 const dayBackground=new THREE.Color('#dfdfd2'),nightBackground=new THREE.Color('#8b8d92');
 const sunlightDay=new THREE.Color('#fff0cf'),sunlightEvening=new THREE.Color('#ffbd7d');
 const smooth=(a,b,t)=>THREE.MathUtils.lerp(a,b,t);
 function frame(now){raf=requestAnimationFrame(frame);const dt=Math.min((now-last)/1000,.05);last=now;
  bookLid.rotation.z=reducedMotion?Math.PI*bookOpenTarget:THREE.MathUtils.lerp(bookLid.rotation.z,Math.PI*bookOpenTarget,1-Math.exp(-dt*5));
  if(leafTurn){const t=Math.min((now-leafTurn.start)/850,1);const eased=t*t*(3-2*t);pagePivot.rotation.z=Math.PI*(leafTurn.direction==='forward'?eased:1-eased);const vertices=turningPage.geometry.attributes.position;for(let i=0;i<vertices.count;i++){const u=(vertices.getX(i)+.33)/.66;vertices.setZ(i,Math.sin(u*Math.PI)*Math.sin(t*Math.PI)*.08);}vertices.needsUpdate=true;turningPage.geometry.computeVertexNormals();if(t===1){pagePivot.visible=false;leafTurn=null;}}
  if(cdPlaying&&!reducedMotion)cdRotor.rotation.y-=dt*1.5;
  cdLedMat.emissiveIntensity=cdPlaying?1.2:.15;
  foil.envMapIntensity=THREE.MathUtils.lerp(foil.envMapIntensity,evening?.46:1.2,1-Math.exp(-dt*2));
  if(tween){const t=tween.duration===0?1:Math.min((now-tween.start)/tween.duration,1);const e=t*t*(3-2*t);camera.position.lerpVectors(tween.from,tween.to,e);controls.target.lerpVectors(tween.fromTarget,tween.toTarget,e);camera.fov=smooth(tween.fromFov,tween.toFov,e);camera.updateProjectionMatrix();camera.lookAt(controls.target);if(t===1){const cb=tween.callback;tween=null;controls.enabled=!journalIsOpen();controls.update();cb?.();}}
  else if(!journalIsOpen())controls.update();
  const k=1-Math.exp(-dt*2);sunlight.intensity=smooth(sunlight.intensity,evening?.10:2.6,k);hemi.intensity=smooth(hemi.intensity,evening?.22:1.0,k);windowFill.intensity=smooth(windowFill.intensity,evening?.13:1,k);frontFill.intensity=smooth(frontFill.intensity,evening?.12:.45,k);warmBack.intensity=smooth(warmBack.intensity,evening?2.2:.5,k);floorGlow.intensity=smooth(floorGlow.intensity,evening?2.5:.4,k);floorShade.material.emissiveIntensity=smooth(floorShade.material.emissiveIntensity,evening?1.5:.4,k);lampLight.intensity=smooth(lampLight.intensity,lampOn?(evening?2.6:1):0,k);lampInner.emissiveIntensity=smooth(lampInner.emissiveIntensity,lampOn?(evening?1.8:.65):.05,k);scene.background.lerp(evening?nightBackground:dayBackground,k);scene.fog.color.copy(scene.background);ambient.intensity=smooth(ambient.intensity,evening?.065:.22,k);scene.environmentIntensity=smooth(scene.environmentIntensity,evening?.09:.24,k);sky.material.color.lerp(new THREE.Color(evening?'#758593':'#ffffff'),k);sunlight.color.lerp(evening?sunlightEvening:sunlightDay,k);sunPatch.material.opacity=smooth(sunPatch.material.opacity,evening?0:.35,k);
  if(!reducedMotion){anim.forEach(a=>{if(a.kind==='steam'){a.o.position.y=.22+(Math.sin(now*.0008+a.offset)+1)*.035;a.o.material.opacity=.075+Math.sin(now*.001+a.offset)*.025;}});if(toyBounce>0){toyBounce=Math.max(0,toyBounce-dt*.8);const b=Math.abs(Math.sin((1-toyBounce)*Math.PI*3))*.14*toyBounce;toy.position.y=toyBaseY+b;sofaToy.position.y=littleToyBaseY+b*.7;toy.rotation.z=Math.sin((1-toyBounce)*Math.PI*4)*.09*toyBounce;}else{toy.position.y=toyBaseY;sofaToy.position.y=littleToyBaseY;}}
  renderer.render(scene,camera);
 }
 renderer.render(scene,camera);raf=requestAnimationFrame(frame);
 requestAnimationFrame(()=>{$('#loading').classList.add('finished');setTimeout(()=>$('#loading').hidden=true,1400);});
 setTimeout(()=>$('#navigation-hint').classList.add('dismissed'),16000);
 window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);if(view==='home')moveTo('home');});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);}else{last=performance.now();raf=requestAnimationFrame(frame);}});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(raf);$('#fallback').hidden=false;});
}
