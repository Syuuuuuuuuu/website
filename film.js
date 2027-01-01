(() => {
  const open = document.getElementById('play-film');
  const film = document.getElementById('film');
  if (!open || !film?.showModal) return;

  const frames = [
    ['cosmos', '怎么教一台机器\n学会轻拿轻放？'],
    ['workshop', '先写几行代码，\n控制夹爪的力度。'],
    ['robot', '让它拿起一只纸杯。\n杯壁皱了，就调小力度再试。'],
    ['city', '轮到你了。\n想从哪个问题开始？'],
    ['cosmos', '宸宇顶点\n让想法先活一遍']
  ];
  const duration = 22;
  const interval = duration / frames.length;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  film.innerHTML = `
    <style>
      html:has(#film[open]) {overflow:hidden}
      #film {--ice:#86ecff;position:fixed;inset:0;margin:0;padding:0;border:0;max-width:none;max-height:none;
        width:100%;height:100%;height:100dvh;overflow:hidden;background:#030710;color:white}
      #film::backdrop {background:#030710}
      #film .shot,#film .shade {position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
      #film .shot:first-of-type {object-position:65% center}
      #film .shade {background:linear-gradient(0deg,#020611f7,transparent 65%,#03071088),linear-gradient(60deg,#030710bb,transparent 70%)}
      #film .line {position:absolute;left:8%;bottom:24%;font-size:clamp(20px,5.8vmin,72px);line-height:1.48;
        font-weight:500;white-space:pre-line;text-shadow:0 2px 22px #030710}
      #film .line.end {inset:0;display:grid;place-content:center;text-align:center;background:#030710d9;
        font-size:clamp(16px,2.6vmin,32px);letter-spacing:.18em;line-height:2}
      #film .end::before {content:'';width:clamp(78px,16vmin,170px);aspect-ratio:404/256;
        margin:0 auto 4vmin;background:center/contain no-repeat url(assets/logo.png)}
      #film .end strong {color:var(--ice);font-size:1.45em;letter-spacing:.22em}
      #film .bar {position:absolute;left:max(4vw,env(safe-area-inset-left));right:max(4vw,env(safe-area-inset-right));
        display:flex;align-items:center;gap:clamp(8px,2vw,32px);font:13px/1.4 ui-monospace,Consolas,monospace}
      #film .top {top:max(3vh,env(safe-area-inset-top));justify-content:space-between;letter-spacing:.15em}
      #film .bottom {bottom:max(3vh,env(safe-area-inset-bottom))}
      #film button {display:grid;place-items:center;background:#03071055;color:white;border:1px solid #ffffff66;
        border-radius:50%;width:46px;height:46px;flex:none;cursor:pointer}
      #film button:hover,#film button:active {background:#163448;border-color:var(--ice);color:var(--ice)}
      #film :focus-visible {outline:2px solid var(--ice);outline-offset:3px}
      #film svg {width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}
      #film input {appearance:none;flex:1;min-width:0;margin:0;height:46px;cursor:pointer;accent-color:var(--ice);
        background:linear-gradient(90deg,var(--ice) var(--played),#ffffff66 0) center/100% 3px no-repeat}
      #film input::-webkit-slider-thumb {appearance:none;border-radius:50%;width:12px;height:12px;background:var(--ice)}
      #film time {white-space:nowrap}
      @media(max-aspect-ratio:3/4) {#film .line {left:6%;font-size:6.4vw}}
    </style>
    ${frames.map(([image]) => `<img class="shot" alt="" src="assets/${image}.webp" fetchpriority="low">`).join('')}
    <div class="shade"></div>
    <div class="line" aria-live="polite" aria-atomic="true"><strong></strong><span></span></div>
    <div class="bar top">APEX COSMOS
      <button aria-label="关闭概念片"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
    </div>
    <div class="bar bottom">
      <button autofocus><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg></button>
      <input type="range" min="0" max="${duration}" step="0.01" aria-label="播放进度">
      <time aria-hidden="true"></time>
    </div>`;

  const images = film.querySelectorAll('.shot');
  const line = film.querySelector('.line');
  const [close, toggle] = film.querySelectorAll('button');
  const slider = film.querySelector('input');
  const clock = film.querySelector('time');
  let frame, start, resume, position = 0, previous = -1;

  function render(t) {
    position = Math.max(0, Math.min(duration, t));
    const index = Math.min(Math.floor(position / interval), frames.length - 1);
    const local = position - index * interval;
    const last = index === frames.length - 1;
    if (index !== previous) {
      images.forEach((image, i) => { image.hidden = i !== index; });
      line.classList.toggle('end', last);
      const [first, second] = frames[index][1].split('\n');
      line.firstElementChild.textContent = first;
      line.lastElementChild.textContent = (last ? '' : '\n') + second;
      previous = index;
    }
    const fade = reduced.matches || frame == null ? 1 : Math.min(1, index ? local / .65 : 1, last ? 1 : (interval - local) / .65);
    images[index].style.opacity = fade;
    images[index].style.transform = reduced.matches ? 'none' : `scale(${1 + .08 * local / interval})`;
    line.style.opacity = fade;
    slider.value = position;
    slider.style.setProperty('--played', position / duration * 100 + '%');
    const seconds = Math.floor(position);
    const time = `00:${String(seconds).padStart(2, '0')} / 00:${duration}`;
    if (clock.textContent !== time) {
      slider.setAttribute('aria-valuetext', `${seconds} 秒，共 ${duration} 秒`);
      clock.textContent = time;
    }
  }

  function tick() {
    render((performance.now() - start) / 1000);
    if (position === duration) play(false);
    else frame = requestAnimationFrame(tick);
  }

  function play(playing) {
    cancelAnimationFrame(frame);
    if (playing && position === duration) render(0);
    const ended = position === duration;
    const label = playing ? '暂停' : ended ? '重播' : '播放';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    toggle.querySelector('path').setAttribute('d', playing ? 'M8 5v14M16 5v14'
      : ended ? 'M4 10a8 8 0 1 1 1 7M4 4v6h6' : 'M7 4l13 8-13 8Z');
    start = performance.now() - position * 1000;
    frame = playing ? requestAnimationFrame(tick) : null;
    if (!playing) render(position);
  }

  open.onclick = () => { film.showModal(); render(0); play(true); };
  close.onclick = () => film.close();
  film.onclose = () => { play(false); open.focus({preventScroll:true}); };
  toggle.onclick = () => play(frame == null);
  slider.onpointerdown = event => {
    resume = frame != null;
    play(false);
    slider.setPointerCapture(event.pointerId);
  };
  slider.onlostpointercapture = () => {
    if (resume && position < duration && film.open && !document.hidden) play(true);
    resume = false;
  };
  slider.oninput = () => { render(slider.valueAsNumber); play(frame != null && position < duration); };
  slider.onkeydown = event => {
    if (event.key === ' ') toggle.click();
    else if (['ArrowRight','ArrowLeft'].includes(event.key)) {
      slider.value = position + (event.key === 'ArrowRight' ? 1 : -1);
      slider.oninput();
    } else return;
    event.preventDefault();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden && film.open) play(false); });
  open.hidden = false;
})();
