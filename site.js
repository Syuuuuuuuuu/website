(() => {
  const header = document.querySelector('header');
  const toggle = header.querySelector('.toggle');
  const links = [...header.querySelectorAll('nav a')];
  const sections = links.map(link => document.querySelector(link.hash));

  function showMenu(open) {
    header.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '关闭导航' : '打开导航');
  }
  toggle.onclick = () => showMenu(!header.classList.contains('open'));
  document.addEventListener('click', event => {
    if (!toggle.contains(event.target)) showMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && header.classList.contains('open')) {
      showMenu(false);
      toggle.focus();
    }
  });
  header.addEventListener('focusout', event => {
    if (!header.contains(event.relatedTarget)) showMenu(false);
  });

  function highlight() {
    header.classList.toggle('solid', scrollY > 32);
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const current = atEnd ? sections.length - 1 : sections.findLastIndex(s => s.getBoundingClientRect().top <= innerHeight * .36);
    links.forEach((link, i) => {
      if (i === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  addEventListener('scroll', highlight, { passive:true });
  addEventListener('resize', highlight);
  highlight();

  const ideas = [...document.querySelectorAll('.proposals details')];
  const pictures = document.querySelectorAll('.gallery img');
  ideas.forEach((item, index) => {
    item.addEventListener('toggle', () => {
      if (!item.open) return;
      ideas.forEach((other, i) => {
        if (other !== item) other.open = false;
        pictures[i].hidden = i !== index;
      });
    });
  });
})();
