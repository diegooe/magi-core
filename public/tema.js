/* Modo claro / oscuro + pila de botones flotantes (se carga en TODAS las páginas) */
(function () {
  var K = 'magi_tema', R = document.documentElement, stack = null;
  function leer() { try { return localStorage.getItem(K); } catch (e) { return null; } }
  function guardar(v) { try { localStorage.setItem(K, v); } catch (e) {} }
  if (leer() === 'claro') R.setAttribute('data-tema', 'claro');   // antes de pintar: sin parpadeo

  function listo(f) { if (document.body) f(); else document.addEventListener('DOMContentLoaded', f); }
  function pila() {
    if (!stack) { stack = document.createElement('div'); stack.className = 'fab-stack'; document.body.appendChild(stack); }
    return stack;
  }
  window.FAB = { add: function (el) { listo(function () { pila().appendChild(el); }); } };

  listo(function () {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'fab'; b.id = 'fab-tema';
    function pintar() {
      var claro = R.getAttribute('data-tema') === 'claro';
      b.textContent = claro ? '🌙' : '☀️';
      b.title = claro ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro';
      b.setAttribute('aria-label', b.title);
    }
    b.onclick = function () {
      var claro = R.getAttribute('data-tema') === 'claro';
      R.classList.add('tema-anim');
      if (claro) R.removeAttribute('data-tema'); else R.setAttribute('data-tema', 'claro');
      guardar(claro ? 'oscuro' : 'claro');
      pintar();
      setTimeout(function () { R.classList.remove('tema-anim'); }, 600);
    };
    pintar();
    pila().appendChild(b);
  });
})();
