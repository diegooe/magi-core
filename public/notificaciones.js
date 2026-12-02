/* Avisos: campana con historial, mensajes emergentes y avisos del navegador cuando un pedido cambia de estado */
(function () {
  var K = 'magi_notifs', E = 'magi_estados';
  var MSG = [
    ['✅', 'Pedido confirmado'],
    ['📦', 'ya se está preparando'],
    ['🚚', '¡va en camino!'],
    ['🏠', '¡fue entregado!']
  ];
  function leer(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var lista = leer(K, []), estados = leer(E, {});
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  var bell = document.createElement('button');
  bell.type = 'button'; bell.className = 'fab'; bell.title = 'Avisos'; bell.setAttribute('aria-label', 'Avisos');
  bell.innerHTML = '🔔<span class="badge" hidden>0</span>';
  var toasts = document.createElement('div'); toasts.className = 'toasts'; toasts.setAttribute('aria-live', 'polite');
  var panel = document.createElement('div'); panel.className = 'notif-panel'; panel.hidden = true;
  function montar() { document.body.appendChild(toasts); document.body.appendChild(panel); }
  if (document.body) montar(); else document.addEventListener('DOMContentLoaded', montar);
  if (window.FAB) FAB.add(bell);

  function hace(ts) {
    var s = Math.round((Date.now() - ts) / 1000);
    if (s < 60) return 'hace un momento';
    if (s < 3600) return 'hace ' + Math.round(s / 60) + ' min';
    if (s < 86400) return 'hace ' + Math.round(s / 3600) + ' h';
    return 'hace ' + Math.round(s / 86400) + ' d';
  }
  function badge() {
    var n = lista.filter(function (x) { return !x.l; }).length, b = bell.querySelector('.badge');
    b.textContent = n > 9 ? '9+' : n; b.hidden = !n;
  }
  function pintarPanel() {
    var permiso = 'Notification' in window && Notification.permission === 'default';
    panel.innerHTML =
      '<div class="np-head"><b>Avisos</b><span>' +
      '<button type="button" class="mini txt" data-a="leer">Marcar leídos</button>' +
      '<button type="button" class="mini txt" data-a="borrar">Borrar</button></span></div>' +
      (lista.length ? '<ul>' + lista.map(function (x) {
        return '<li class="' + (x.l ? '' : 'nuevo') + '"><span class="ni">' + x.i + '</span><span><b>' + esc(x.m) + '</b><small>' + hace(x.ts) + '</small></span></li>';
      }).join('') + '</ul>' : '<p class="np-vacio">Aquí verás cuando tu pedido cambie de estado.</p>') +
      (permiso ? '<button type="button" class="mini txt full" data-a="permiso">🔔 Activar avisos del navegador</button>' : '');
  }
  panel.addEventListener('click', function (e) {
    var a = e.target.closest('[data-a]'); if (!a) return;
    if (a.dataset.a === 'leer') lista.forEach(function (x) { x.l = true; });
    if (a.dataset.a === 'borrar') lista = [];
    if (a.dataset.a === 'permiso') Notification.requestPermission().then(pintarPanel);
    guardar(K, lista); badge(); pintarPanel();
  });
  bell.addEventListener('click', function (e) {
    e.stopPropagation();
    panel.hidden = !panel.hidden;
    if (!panel.hidden) { pintarPanel(); lista.forEach(function (x) { x.l = true; }); guardar(K, lista); setTimeout(badge, 1500); }
  });
  document.addEventListener('click', function (e) { if (!panel.hidden && !panel.contains(e.target)) panel.hidden = true; });

  function push(msg, icono) {
    lista.unshift({ m: msg, i: icono || '🔔', ts: Date.now(), l: false });
    lista = lista.slice(0, 30); guardar(K, lista); badge();
    var t = document.createElement('div'); t.className = 'toast';
    t.innerHTML = '<span class="ni">' + (icono || '🔔') + '</span><span>' + esc(msg) + '</span>';
    toasts.appendChild(t);
    bell.classList.add('suena'); setTimeout(function () { bell.classList.remove('suena'); }, 900);
    setTimeout(function () { t.classList.add('sale'); setTimeout(function () { t.remove(); }, 400); }, 5200);
    t.onclick = function () { t.remove(); };
    try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification('Magi Core', { body: msg }); } catch (e) {}
  }

  function idx(p) { return p >= 1 ? 3 : Math.floor(p * 3); }
  function mensaje(nombre, k) { return k === 0 ? '¡Pedido confirmado! «' + nombre + '» llega en 2 días' : '«' + nombre + '» ' + MSG[k][1]; }

  // Revisa los pedidos y avisa si alguno avanzó de estado desde la última vez
  function revisar() {
    fetch('/api/pedidos').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.pedidos) return;
      d.pedidos.forEach(function (p) {
        var k = idx(Math.min(1, Math.max(0, (Date.now() - p.creado) / (p.entrega - p.creado))));
        var antes = estados[p.id];
        if (antes === undefined) { estados[p.id] = k; return; }
        for (var s = antes + 1; s <= k; s++) push(mensaje(p.producto, s), MSG[s][0]);
        estados[p.id] = Math.max(antes, k);
      });
      guardar(E, estados);
    }).catch(function () {});
  }
  badge();
  setTimeout(revisar, 1200);
  setInterval(revisar, 20000);

  window.Notif = {
    push: push, revisar: revisar, mensaje: mensaje, iconos: MSG,
    registrar: function (id, k) { estados[id] = k; guardar(E, estados); }
  };
})();
