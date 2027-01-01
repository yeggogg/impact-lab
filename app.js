import * as T from './three.module.min.js'
const $=s=>document.getElementById(s), V=(...a)=>new T.Vector3(...a),pi=Math.PI,clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x)),mix=(x,y,t)=>x+(y-x)*t
const renderer=new T.WebGLRenderer({canvas:$('world'),antialias:!matchMedia('(pointer:coarse)').matches}),scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.0001,150)
let mobile
function resize(){mobile=innerWidth<750||innerHeight<510;renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.5:2));renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
resize();window.onresize=resize
const loader=new T.TextureLoader(),tex=name=>loader.load(name+'.jpg',()=>dirty=true)
let dirty=true
const normal=V(-.64,.32,.70).normalize(),side=V(-1,.18,0).projectOnPlane(normal).normalize(),up=normal.clone().cross(side)
const uni={day:{value:tex('earth')},cloud:{value:tex('cloud')},night:{value:tex('lights')},site:{value:normal},age:{value:-1},power:{value:1},flash:{value:0},body:{value:V()},radius:{value:0}}
const vert='varying vec3 n,p; varying vec2 v;void main(){v=uv;n=normalize(mat3(modelMatrix)*normal);p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}'
function sphere(r,mat,segments=96){let obj=new T.Mesh(new T.SphereGeometry(r,segments,segments/2),mat);scene.add(obj);return obj}
let earth=sphere(1,new T.ShaderMaterial({uniforms:uni,vertexShader:vert,fragmentShader:`
uniform sampler2D day,cloud,night;uniform float age,power,flash,radius;uniform vec3 site,body;varying vec3 n,p;varying vec2 v;
void main(){
vec3 N=normalize(n),S=normalize(vec3(-.88,.49,.19)),E=normalize(cameraPosition-p);
float l=dot(N,S),c=texture2D(cloud,v).r,d=acos(clamp(dot(N,site),-1.,1.));
vec3 b=body-p;
float shadow=smoothstep(radius*.76,radius+.012,length(b-S*max(0.,dot(b,S))));
vec3 albedo=mix(texture2D(day,v).rgb,vec3(1.),c*.89);
vec3 col=albedo*(.055+1.32*sqrt(max(0.,l))*shadow)+texture2D(night,v).rgb*(1.-smoothstep(-.1,.18,l))*.85;
col+=vec3(.14,.47,1.)*(.07+pow(1.-max(0.,dot(N,E)),3.)*.92)*smoothstep(-.44,.34,l);
if(age>=0.){
float a=age,front=power*(1.-exp(-a*.061))*1.68,heat=power*min(1.,a*.18)*(.84-.007*a);
float f=texture2D(cloud,v*3.).r;
col=mix(col,vec3(.21,.115,.083)*(.5+f),smoothstep(0.,32.,a)*.81);
float lava=1.-smoothstep(heat*.41,heat+.01,d+.087*f);
col*=1.-lava*.94;
col+=vec3(1.,.24,.032)*lava*(.47+f*1.62+.34*sin(94.*d+f*3.));
col+=vec3(1.,.51,.16)*exp(-abs(d-front)*53.)*min(a,1.);
col+=vec3(1.,.81,.52)*flash*exp(-d*3.)*4.;
}gl_FragColor=vec4(col,1.);}`}),144)
sphere(1.062,new T.ShaderMaterial({side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:vert,fragmentShader:`varying vec3 n,p;void main(){float d=abs(dot(normalize(n),normalize(cameraPosition-p)));gl_FragColor=vec4(.12,.44,1.,.72*pow(min(1.,d/.339),5.));}`}))
let seed=33;function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
function points(arr,mat){let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(arr,3));let o=new T.Points(geo,mat);scene.add(o);return o}
let stars=[];for(let i=0;i<6800;i++){let v=V(rand()-.5,rand()-.5,rand()-.5).normalize().multiplyScalar(65);stars.push(...v.toArray())}
points(stars,new T.PointsMaterial({color:0xb5cced,size:1.25,sizeAttenuation:false,transparent:true,opacity:.66}))
scene.add(new T.AmbientLight(0x94a8cd,.37));let sun=new T.DirectionalLight(0xffefdc,3.5);sun.position.set(-8,5,2);scene.add(sun)
const rock=sphere(1,new T.MeshStandardMaterial({color:0x9b8271,roughness:.92,displacementMap:tex('height'),displacementScale:.055,bumpMap:tex('height'),bumpScale:.11,emissive:0xff4108}),144)
let cv=document.createElement('canvas');cv.width=cv.height=256;let ctx=cv.getContext('2d'),grad=ctx.createRadialGradient(128,128,0,128,128,128)
;['#ffffff','#ffbc6bca','#ff5a1340','#ff4b0000'].forEach((c,i)=>grad.addColorStop([0,.14,.42,1][i],c));ctx.fillStyle=grad;ctx.fillRect(0,0,256,256)
const glow=new T.CanvasTexture(cv),flare=new T.Sprite(new T.SpriteMaterial({map:glow,blending:T.AdditiveBlending,depthWrite:false}));scene.add(flare)
let debris=Array.from({length:mobile?1250:3300},()=>[rand()*pi*2,rand(),rand()*5,rand()]),dust=points(new Float32Array(debris.length*3),new T.PointsMaterial({map:glow,size:.056,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));dust.frustumCulled=false
let t=0,playing=false,yaw=0,pitch=0,zoom=1,params=[2680,19,54,3300],locationUV=[.60,.39],draft,muted=false,clean=false
const audio=new Audio('sound.mp3'),cues=[0,12,23,33,41,54,69,86],labels=['远空接近','引力增强','潮汐扰动','进入大气','地表撞击','冲击扩散','余烬世界']
function render(){
let [diam,speed,angle,rho]=params,r=diam/12742,age=t-41,a=angle*pi/180,stage=clamp(cues.findLastIndex(v=>t>=v),0,6),q=(t-cues[stage])/(cues[stage+1]-cues[stage]),gap=mix([5850,3400,1150,100,0,0,0][stage],[3400,1150,100,0,0,0,0][stage],q)/6371
let power=clamp(Math.pow(diam/2680,.56)*Math.pow(speed/19,.4)*Math.pow(rho/3300,.18),.05,1.65),flash=age<0?0:Math.exp(-age*.55),entry=clamp((t-28)/13),pen=clamp(age/7)
earth.quaternion.setFromUnitVectors(V(-Math.cos(locationUV[0]*2*pi)*Math.sin(locationUV[1]*pi),Math.cos(locationUV[1]*pi),Math.sin(locationUV[0]*2*pi)*Math.sin(locationUV[1]*pi)),normal)
rock.position.copy(normal).multiplyScalar(1+r).addScaledVector(normal.clone().multiplyScalar(Math.sin(a)).addScaledVector(side,Math.cos(a)),(gap-pen*r*2.3)/Math.sin(a))
rock.scale.setScalar(r*(1-.85*pen));rock.rotation.set(.28,t*.032,.35);rock.visible=pen<1;rock.material.emissiveIntensity=entry**4*1.65
uni.age.value=age;uni.power.value=power;uni.flash.value=flash;uni.body.value.copy(rock.position);uni.radius.value=rock.visible?r:0
flare.visible=t>28;flare.position.copy(age<0?rock.position:normal).multiplyScalar(1.012);flare.scale.setScalar(age<0?r*5.6:power*(.72+flash*3.4));flare.material.opacity=age<0?entry*.55:.32+flash
dust.visible=age>=0&&age<34
if(dust.visible){let pos=dust.geometry.attributes.position
debris.forEach(([b,v,delay,h],i)=>{let s=Math.max(0,age-delay),dist=s*(.019+v*.059)*power,z=1+s*(.04+h*.155)*power-.009*s*s
let p=normal.clone().multiplyScalar(z).addScaledVector(side,Math.cos(b)*dist).addScaledVector(up,Math.sin(b)*dist)
if(z<.7)p.set(0,0,0);pos.setXYZ(i,p.x,p.y,p.z)})
pos.needsUpdate=true;dust.material.opacity=clamp((34-age)/20);dust.material.size=.048*power}
let m=$('cam').selectedIndex;if(m===4)m=t<12?0:t<23?1:t<32?3:t<53?2:0
let target=V(),dir=V(0,0,1),distance=3.65,aspect=Math.min(1,camera.aspect)
if(m===0){target.copy(rock.position).multiplyScalar(.39*(1-clamp(t/41)));distance=(3.7+target.length()*1.33)/aspect}
if(m===1){target.copy(rock.visible?rock.position:normal);dir.copy(normal).addScaledVector(side,1.6).normalize();distance=rock.visible?Math.max(.06,6*r)/aspect:1.2/aspect}
if(m===2){target.copy(normal).lerp(rock.position,.36*(1-pen));dir.copy(normal).addScaledVector(side,-1.36).normalize();distance=Math.max(.43,1.18*power+gap*2.3)/aspect}
dir.applyEuler(new T.Euler(pitch,yaw,0,'YXZ'));camera.position.copy(target).addScaledVector(dir,distance*zoom)
if(camera.position.length()<1.005)camera.position.setLength(1.005)
camera.up.set(0,1,0);camera.fov=42
if(m===3){camera.position.copy(normal).addScaledVector(side,-.28).normalize().multiplyScalar(1.009);camera.up.copy(camera.position).normalize();target.copy(camera.position).add(rock.position.clone().sub(camera.position).normalize().applyEuler(new T.Euler(pitch,yaw,0,'YXZ')));camera.fov=clamp(74*zoom,15,116)}
camera.lookAt(target);camera.updateProjectionMatrix();renderer.render(scene,camera)
$('phase').textContent=labels[stage];$('clock').textContent=(age<0?'T − ':'T + ')+Math.abs(age).toFixed(1)+' s  /  演示时间'
$('stats').textContent=diam+' km  ·  '+speed+' km/s  ·  '+angle+'°  ·  '+rho+' kg/m³'
$('time').textContent=t.toFixed(1)+' / 86 s';$('bar').value=t
Array.from($('steps').children).forEach((el,i)=>el.classList.toggle('active',i===stage))
}
function sync(){
 $('play').textContent=playing?'暂停':t>=86?'重播':'播放'
 audio.playbackRate=Math.min(4,parseFloat($('speed').value));audio.currentTime=t
 if(playing&&!muted&&parseFloat($('speed').value)<=4)audio.play().catch(()=>{});else audio.pause()
 dirty=true
}
function home(){yaw=pitch=0;zoom=1;dirty=true}
$('cam').onchange=home;$('speed').onchange=sync
$('play').onclick=()=>{if(t>=86)t=0;playing=!playing;sync()}
$('reset').onclick=()=>{playing=false;t=0;home();sync()}
$('bar').oninput=e=>{t=+e.target.value;sync()}
$('mute').onclick=()=>{muted=!muted;$('mute').textContent=muted?'开启声音':'静音';sync()}
labels.forEach((s,i)=>{let b=document.createElement('button');b.textContent=s;b.onclick=()=>{t=cues[i];sync()};$('steps').append(b)})
function toggle(){clean=!clean;document.querySelectorAll('header,footer,#info,#hint').forEach(el=>el.style.visibility=clean?'hidden':'')}
$('hide').onclick=toggle
let pointers=new Map(),lastDist=0,moved=false,c=$('world')
c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);lastDist=0;moved=pointers.size>1}
c.onpointermove=e=>{let p=pointers.get(e.pointerId);if(!p)return
let dx=e.clientX-p[0],dy=e.clientY-p[1];pointers.set(e.pointerId,[e.clientX,e.clientY]);if(dx||dy)moved=true
if(pointers.size===2){let [a,b]=[...pointers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(lastDist&&d)zoom=clamp(zoom*lastDist/d,.12,4);lastDist=d}
else{yaw-=dx*.006;pitch=clamp(pitch-dy*.006,-1.48,1.48)}dirty=true}
c.onpointerup=e=>{pointers.delete(e.pointerId);if(clean&&!moved)toggle()};c.onpointercancel=e=>pointers.delete(e.pointerId)
c.onwheel=e=>{zoom=clamp(zoom*Math.exp(e.deltaY*.001),.12,4);dirty=true};c.ondblclick=home
window.addEventListener('resize',()=>dirty=true)
window.onkeydown=e=>{if($('dlg').open)return;if(e.code==='Space'){e.preventDefault();$('play').click()}if(e.code==='KeyH'||clean&&e.key==='Escape')toggle();if(e.code==='KeyR')$('reset').click();if(e.code==='KeyF')home()}
function pin(){let [x,y]=draft;$('pin').style.left=x*100+'%';$('pin').style.top=y*100+'%';$('loc').textContent='经度 '+Math.round(x*360-180)+'° 纬度 '+Math.round(90-y*180)+'°'}
$('map').onclick=e=>{let r=e.target.getBoundingClientRect();draft=[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];pin()}
let resume=false
$('config').onclick=()=>{
 resume=playing;playing=false;sync();draft=locationUV.slice();pin()
 $('fields').innerHTML=[['直径',10,6000,10,'km'],['速度',12,50,1,'km/s'],['角度',20,90,1,'°'],['密度',1000,7800,100,'kg/m³']].map(([name,l,h,s,u],i)=>'<label>'+name+'<input type="range" min="'+l+'" max="'+h+'" step="'+s+'" value="'+params[i]+'"><output>'+params[i]+' '+u+'</output></label>').join('')
 $('fields').oninput=e=>{let out=e.target.nextSibling;out.textContent=e.target.value+' '+out.textContent.split(' ')[1]}
 $('dlg').showModal()}
$('dlg').onclose=()=>{playing=resume;sync()};$('close').onclick=()=>$('dlg').close()
$('apply').onclick=()=>{params=Array.from(document.querySelectorAll('#fields input'),el=>+el.value);locationUV=draft;t=0;resume=true;home();$('dlg').close()}
document.onvisibilitychange=()=>{if(document.hidden){playing=false;sync()}}
let last=performance.now()
function frame(now){if(playing){t=Math.min(86,t+Math.min(.2,(now-last)/1000)*parseFloat($('speed').value));if(t>=86){playing=false;sync()}else if(!audio.paused&&Math.abs(audio.currentTime-t)>.5)audio.currentTime=t}
last=now;if(playing||dirty){render();dirty=false}requestAnimationFrame(frame)}
render();$('err').textContent='';requestAnimationFrame(frame)
