(() => {
  const sky = document.querySelector('.sky');
  const canvas = sky.querySelector('canvas');
  const anchor = sky.querySelector('.anchor');
  const controls = document.querySelector('.controls');
  const motion = controls.querySelector('.motion');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let renderer;
  if (!window.THREE) return;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'low-power' });
  } catch { return; }
  renderer.setClearColor(0x030710,1);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 40);
  camera.position.z = 10;
  const small = innerWidth < 740;
  const uniforms = {
    t: {value: 0}, scale: {value: 1}, pointer: {value: new THREE.Vector2()},
    weights: {value: new THREE.Vector3(1, 0, 0)}
  };
  const common = `
    uniform float t, scale;
    uniform vec2 pointer;
    uniform vec3 weights;
    mat2 spin(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
    vec3 tint(float heat) {
      vec3 cold = vec3(.09,.46,1.)*weights.x + vec3(1.,.25,.055)*weights.y + vec3(.52,.29,1.)*weights.z;
      vec3 hot = vec3(.65,.98,1.)*weights.x + vec3(1.,.83,.53)*weights.y + vec3(1.,.71,.99)*weights.z;
      return mix(cold,hot,clamp(heat,0.,1.));
    }`;
  const additive = {transparent:true, blending:THREE.AdditiveBlending, depthWrite:false, depthTest:false, uniforms};
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(11, 8), new THREE.ShaderMaterial({
    ...additive,
    vertexShader:`varying vec2 p;
      void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:common+`
      varying vec2 p;
      float hash(vec2 v) {
        vec3 q = fract(v.xyx * vec3(.1031,.1030,.0973));
        q += dot(q,q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float noise(vec2 v){
        vec2 i=floor(v),f=fract(v); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float r=length(p), d=abs(r-1.);
        vec2 q=spin(-.44-.024*cos(.18*t))*p;
        float cloud=noise(p*3.)*.55+noise(p*8.)*.27+noise(p*21.)*.14+noise(p*55.)*.07;
        float halo=exp(-d*4.5)*.15+exp(-d*20.)*.14+exp(-d*80.)*.15;
        float light=.54+.45*cos(atan(p.y,p.x)-2.25);
        float gas=pow(cloud,3.)*exp(-abs(q.y)*1.7)*exp(-r*.56);
        float glow=(halo*(light+.16)+.032*exp(-r*r))*weights.x;
        glow+=weights.y*(1.4*exp(-r*10.)+.18*exp(-r*2.5)) + weights.z*.16*exp(-r*r);
        vec3 col=tint(.08)*(glow+gas*1.1);
        col+=tint(.8)*exp(-abs(q.y)*17.-r*.68)*.095;
        float tilt=.28+.033*sin(.21*t)+.06*sin(pointer.y);
        float orbit=length(vec2(q.x,q.y/sin(tilt)));
        float front=q.y<0.?1.:smoothstep(.98,1.02,r);
        float streak=abs(orbit-1.4);
        float rim=exp(-streak*13.)*.27+exp(-streak*89.)*.65;
        float beam=exp(-abs(orbit-1.52)*140.)*.32+exp(-abs(orbit-1.84)*165.)*.23;
        float phase=t*.17+pointer.x*.5+1.83;
        vec2 delta=q-vec2(cos(phase),-sin(phase)*sin(tilt))*1.4;
        float star=.65*exp(-length(delta)*14.)+2.3*exp(-length(delta*vec2(22.,280.)));
        col+=weights.x*front*(tint(.25)*(rim+beam)*(.75+.26*sin(5.*orbit+t+q.x*3.))+tint(.8)*star);
        gl_FragColor=vec4(col,1.);
      }`
  }));
  scene.add(mist);

  // Keep the three forms on the GPU. Only time, orientation and the blend change per frame.
  const particles = small ? 88000 : 182000;
  const rings = small ? 24000 : 56000;
  const count = particles + rings + (small ? 2300 : 4900);
  const positions = new Float32Array(count*3), data = new Float32Array(count*4);
  const tau = Math.PI*2;
  let seed = 419;
  const random = () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296;
  const gaussian = () => (random()+random()+random()+random()-2);
  const field = Float32Array.from({length:32768},random);
  function noise(x,y,z) {
    const i=Math.floor(x), j=Math.floor(y), k=Math.floor(z);
    const a=x-i, b=y-j, c=z-k;
    const u=a*a*(3-2*a), v=b*b*(3-2*b), w=c*c*(3-2*c);
    const f=(x,y,z)=>field[(x&31)+((y&31)<<5)+((z&31)<<10)];
    const line=(y,z)=>f(i,y,z)*(1-u)+f(i+1,y,z)*u;
    const plane=z=>line(j,z)*(1-v)+line(j+1,z)*v;
    return plane(k)*(1-w)+plane(k+1)*w;
  }
  for(let i=0;i<count;i++){
    const a=random()*tau, b=random(), c=random(), e=random();
    let type=0, energy=1;
    if(i<particles){
      const y=b*2-1, h=Math.sqrt(1-y*y), x=h*Math.cos(a), z=h*Math.sin(a);
      const warp=noise(x*3,y*3,z*3)+.33*noise(x*7,y*7,z*7)+.1*noise(x*16,y*16,z*16);
      const height=warp+y*.65+.06*noise(x*30,y*30,z*30);
      const ridge=Math.pow(.5+.5*Math.cos(height*36),6);
      energy=(.08+.44*ridge+Math.pow(noise(x*4+18,y*4+warp,z*4),4)*4.5)*(.48+1.25*e);
      const r=1+.022*(warp-.6)+.004*gaussian()+(e>.93?Math.pow(c,5)*.21:0);
      positions.set([x*r,y*r,z*r],i*3);
    }else if(i<particles+rings){
      type=1;
      const strand=i%11;
      const spread=strand<5?.005:strand<8?.046:.30;
      const r=[1.36,1.4,1.415,1.52,1.84,1.39,1.49,1.62,1.48,1.7,2.1][strand]+gaussian()*spread;
      positions.set([a,r,gaussian()*spread*.6+(strand%3-1)*.014],i*3);
      energy=(strand<5?.25:.68)*(.12+e*e*2);
    }else{
      type=2;
      positions.set([(random()-.64)*9,(random()-.5)*6,random()*2-1],i*3);
      energy=.07+Math.pow(e,6)*1.2;
    }
    data.set([type,energy,c,random()],i*4);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('info',new THREE.BufferAttribute(data,4));
  const material=new THREE.ShaderMaterial({
    ...additive,
    vertexShader:common+`
      attribute vec4 info;
      varying vec3 color;
      varying float flare;
      void main(){
        vec3 p=position;
        float a=info.z, b=info.w, bright=info.y, heat=a*.6;
        float size=.68+1.44*pow(b,3.);
        flare=0.;
        if(info.x>1.5){
          p.xy+=pointer*.045*(p.z+.7)+.014*vec2(sin(t*.28+b*40.),cos(t*.2+a*20.));
          bright*=.8+.2*sin(t*1.4+a*70.);
          bright*=mix(.1,1.,smoothstep(.85,1.09,length(p.xy)))*weights.x + 1.-weights.x;
          size=1.1+2.*b;
          heat=.4+a;
          if(b>.955){size=8.+b*12.;flare=1.;bright*=1.7;}
        }else{
          vec3 globe=p;
          if(info.x<.5){
            globe.xz=spin(t*.055+pointer.x)*globe.xz;
            globe.yz=spin(.23+pointer.y)*globe.yz;
            globe.xy=spin(.4)*globe.xy;
            float limb=pow(1.-abs(globe.z),3.);
            float sun=.5+.5*dot(normalize(globe),vec3(-.66,.73,.18));
            bright*=mix(1.,(.28+2.4*limb+.78*sun*sun)*(globe.z<0.?.20:1.),weights.x);
            heat+=sun*.28+limb*.36;
            globe*=1.+.003*sin(t*.8+9.*globe.y);
          }else{
            float r=p.y;
            float phase=p.x+t*.33/pow(r,1.5)+pointer.x*.5;
            globe=vec3(cos(phase)*r,p.z,-sin(phase)*r);
            globe.yz=spin(.28+.033*sin(.21*t)+.06*sin(pointer.y))*globe.yz;
            globe.xy=spin(.44+.024*cos(.18*t))*globe.xy;
            float mask=globe.z<0.?smoothstep(.965,1.04,length(globe.xy)):1.;
            bright*=mix(1.,mask*(1.6+1.25*pow(abs(cos(phase)),4.)),weights.x);
            heat+=.45;
            size*=1.08;
          }
          float orbit=6.2831853*a;
          float radius=.036+1.9*b*b;
          float angle=orbit+3.6*sqrt(radius)+t*.32/(.3+radius)+pointer.x;
          float arm=sin(orbit*4.)*.4;
          vec3 spiral=vec3(cos(angle+arm)*radius,sin(angle+arm)*radius,(fract(a*341.)-.5)*(.04+radius*.14));
          spiral.yz=spin(.92+pointer.y)*spiral.yz;
          spiral.xy=spin(.48)*spiral.xy;
          float u=orbit+t*.13+pointer.x;
          float width=.145*(.75+fract(b*49.)*.5);
          vec3 knot=vec3(sin(u)+2.*sin(2.*u),cos(u)-2.*cos(2.*u),-sin(3.*u))*.366;
          knot+=vec3(cos(b*31.),sin(b*31.),sin(u+b*31.))*(width+.017*sin(17.*u));
          knot.yz=spin(.42+pointer.y)*knot.yz;
          knot.xy=spin(.4+t*.06)*knot.xy;
          p=globe*weights.x+spiral*weights.y+knot*weights.z;
          bright*=weights.x+weights.y*(.28+.54*exp(-radius)) + weights.z*(.66+.55*(knot.z+.4));
          bright*=.84+.16*sin(a*800.+t*(.5+2.*b));
          if(fract(a*375.4+b*213.1)>.998){flare=1.;size=11.+b*19.;bright*=2.6;}
        }
        color=tint(heat)*bright;
        gl_PointSize=max(1.,size*scale);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 color;
      varying float flare;
      void main(){
        vec2 uv=abs(gl_PointCoord*2.-1.);
        float r=dot(uv,uv);
        float power=exp(-r*3.);
        if(flare>.5) power=exp(-r*150.)+.15*exp(-r*6.)+.43*exp(-min(uv.x,uv.y)*55.-r*4.);
        gl_FragColor=vec4(color*power,1.);
      }`
  });
  const cloud=new THREE.Points(geometry,material);
  cloud.frustumCulled=false;
  scene.add(cloud);
  let paused=media.matches, visible=true, frame=0, last=0, index=0, changedAt=-Infinity;
  let drag=null, yaw=0, pitch=0, hoverX=0, hoverY=0;
  const previous=new THREE.Vector3(), goal=new THREE.Vector3(1,0,0);
  const film=document.getElementById('film');
  function render(now){
    frame=0;
    const dt=Math.min((now-last)*.001,.05);
    last=now;
    if(!paused) uniforms.t.value+=dt;
    const cursor=uniforms.pointer.value;
    const follow=paused?1:1-Math.exp(-7*dt);
    cursor.x+=(yaw+hoverX-cursor.x)*follow;
    cursor.y+=(pitch+hoverY-cursor.y)*follow;
    if(changedAt!==-Infinity){
      const blend=paused?1:Math.min(1,Math.max(0,now-changedAt)/1250);
      uniforms.weights.value.lerpVectors(previous,goal,blend*blend*(3-2*blend));
      if(blend===1) changedAt=-Infinity;
    }
    renderer.render(scene,camera);
    if(!paused && visible && !document.hidden && !film.open) schedule();
  }
  function schedule(){ if(!frame) frame=requestAnimationFrame(render); }
  function resize(){
    const box=sky.getBoundingClientRect(), planet=anchor.getBoundingClientRect();
    const x=planet.x-box.x+planet.width/2, y=planet.y-box.y+planet.height/2, r=planet.width/2;
    const pixelRatio=Math.min(devicePixelRatio,small?2:1.65,Math.sqrt(3500000/(box.width*box.height)));
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(box.width,box.height,false);
    uniforms.scale.value=pixelRatio*Math.max(.68,Math.min(1.8,r/253));
    Object.assign(camera,{left:-x/r,right:(box.width-x)/r,top:y/r,bottom:(y-box.height)/r});
    camera.updateProjectionMatrix();
    schedule();
  }
  function updateMotion(){
    motion.setAttribute('aria-label',paused?'播放动画':'暂停动画');
    motion.querySelector('path').setAttribute('d',paused?'M7 5 18 12 7 19Z':'M8 5v14M16 5v14');
    sky.parentElement.classList.toggle('paused',paused);
    schedule();
  }
  function change(n){
    index=(index+n+3)%3;
    previous.copy(uniforms.weights.value);
    goal.set(0,0,0).setComponent(index,1);
    changedAt=performance.now();
    controls.querySelector('b').textContent='0'+(index+1);
    controls.style.setProperty('--progress',index*100+'%');
    schedule();
  }
  controls.querySelector('.prev').onclick=()=>change(-1);
  controls.querySelector('.next').onclick=()=>change(1);
  motion.onclick=()=>{paused=!paused;updateMotion();};
  media.addEventListener('change',()=>{paused=media.matches;updateMotion();});
  sky.addEventListener('pointerdown',e=>{
    drag=[e.clientX,e.clientY,yaw,pitch];
    sky.setPointerCapture(e.pointerId);
  });
  sky.addEventListener('pointermove',e=>{
    if(drag){
      yaw=drag[2]+(e.clientX-drag[0])*.008;
      pitch=drag[3]-(e.clientY-drag[1])*.006;
      schedule();
    }else if(!paused){
      hoverX=.23*(e.clientX/innerWidth-.5);
      hoverY=.17*(e.clientY/innerHeight-.5);
    }
  });
  sky.addEventListener('lostpointercapture',()=>{drag=null;});
  new ResizeObserver(resize).observe(sky);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)schedule();}).observe(sky);
  document.addEventListener('visibilitychange',schedule);
  film.addEventListener('close',schedule);
  canvas.addEventListener('webglcontextlost',()=>{sky.classList.remove('live');controls.hidden=true;});
  canvas.addEventListener('webglcontextrestored',()=>{sky.classList.add('live');controls.hidden=false;resize();});
  resize();
  updateMotion();
  controls.hidden=false;
  sky.classList.add('live');
})();
