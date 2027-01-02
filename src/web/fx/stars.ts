/** The starfield behind every screen; fx.css draws and moves it. */
import './fx.css';

export function showStars(): void {
  const el = document.createElement('div');
  el.className = 'stars';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<i class="nebula"></i><i class="layer far"></i><i class="layer mid"></i><i class="layer near"></i>';
  document.body.prepend(el);
}
