/* Seguimiento de pedido: cuenta regresiva, línea de tiempo, mapa con repartidor y clima del día de entrega */
(function () {
  const PASOS = [
    { i: '✅', t: 'Pedido confirmado', d: 'Recibimos tu pago' },
    { i: '📦', t: 'Preparando', d: 'Empacando tu producto' },
    { i: '🚚', t: 'En camino', d: 'El repartidor va hacia ti' },
    { i: '🏠', t: 'Entregado', d: '¡Disfruta tu compra!' }
  ];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fecha = ms => new Date(ms).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  const icono = id => 'https://openweathermap.org/img/wn/' + String(id).replace('n', 'd') + '@2x.png';
  const idx = p => p >= 1 ? 3 : Math.floor(p * 3);
  let actual = null, n = 0;

  function consejo(desc, temp) {
    const d = (desc || '').toLowerCase();
    if (/lluv|torment|llovizn|tormenta/.test(d)) return '☔ Se espera lluvia, protegeremos tu paquete.';
    if (/nieve|nev/.test(d)) return '❄️ Podría haber retrasos por nieve.';
    if (temp >= 33) return '🥵 Mucho calor, hidrátate mientras esperas.';
    if (temp <= 8) return '🧥 Hará frío, abrígate al recibir tu pedido.';
    return '😎 Buen clima para recibir tu pedido.';
  }

  function render(host, p) {
    if (actual) actual.destroy();
    const id = ++n;
    const total = p.entrega - p.creado;
    const lat = p.lat != null ? p.lat : 31.7389, lon = p.lon != null ? p.lon : -106.487;
    const bodega = [lat + 0.045, lon - 0.06];
    let sim = null, mapa = null, courier = null, ultimoPaso = -1, timer = null;

    host.innerHTML =
      '<div class="seg-card"><div class="seg">' +
      '<div class="seg-head"><div class="seg-emoji">' + esc(p.emoji) + '</div><div><h3>' + esc(p.producto) + '</h3>' +
      '<p>Pedido #' + esc(String(p.id).slice(0, 8).toUpperCase()) + ' · $' + Number(p.monto).toFixed(2) + ' MXN</p></div>' +
      '<span class="seg-badge" id="sb' + id + '"></span></div>' +
      '<div class="seg-eta"><div><small>Tu pedido llega el</small><strong>' + esc(fecha(p.entrega)) + '</strong></div>' +
      '<div class="count" id="cd' + id + '"></div></div>' +
      '<div class="seg-track"><div class="seg-line"><i id="sf' + id + '"></i></div><span class="seg-truck" id="st' + id + '">🚚</span>' +
      '<ol class="seg-steps">' + PASOS.map((s, k) => '<li id="sp' + id + k + '"><span>' + s.i + '</span><b>' + s.t + '</b><small>' + s.d + '</small></li>').join('') + '</ol></div>' +
      '<div class="seg-sim"><label for="rg' + id + '">⏩ Simular avance del pedido</label>' +
      '<input type="range" id="rg' + id + '" min="0" max="100" value="0"><button type="button" class="ghost" id="rt' + id + '" hidden>Volver a tiempo real</button></div>' +
      '<div class="seg-grid"><div class="seg-map" id="mp' + id + '"></div>' +
      '<div class="seg-clima" id="cl' + id + '"><small>Clima el día de tu entrega</small><p class="muted">Consultando pronóstico…</p></div></div>' +
      '</div></div>';

    const $ = s => host.querySelector('#' + s + id);
    const progreso = () => sim !== null ? sim : Math.min(1, Math.max(0, (Date.now() - p.creado) / total));

    let maxN = idx(Math.min(1, Math.max(0, (Date.now() - p.creado) / total)));

    function actualizar() {
      const pr = progreso(), k = idx(pr);
      // al simular el avance, también salen los avisos (campana + mensaje emergente)
      if (sim !== null && window.Notif && k > maxN) {
        for (let j = maxN + 1; j <= k; j++) Notif.push(Notif.mensaje(p.producto, j), Notif.iconos[j][0]);
        maxN = k;
      }
      $('sf').style.width = (pr * 100) + '%';
      $('st').style.left = (12.5 + pr * 75) + '%';
      $('st').classList.toggle('llego', pr >= 1);
      PASOS.forEach((s, j) => { const li = host.querySelector('#sp' + id + j); li.classList.toggle('hecho', j <= k); li.classList.toggle('ahora', j === k && pr < 1); });
      $('sb').textContent = PASOS[k].i + ' ' + PASOS[k].t;
      $('sb').className = 'seg-badge b' + k;
      const resta = Math.max(0, (1 - pr) * total);
      if (resta <= 0) $('cd').innerHTML = '<span class="llego-txt">¡Ya llegó! 🎉</span>';
      else {
        const d = Math.floor(resta / 864e5), h = Math.floor(resta % 864e5 / 36e5), m = Math.floor(resta % 36e5 / 6e4), s = Math.floor(resta % 6e4 / 1e3);
        $('cd').innerHTML = [[d, 'días'], [h, 'hrs'], [m, 'min'], [s, 'seg']].map(x => '<span><b>' + String(x[0]).padStart(2, '0') + '</b>' + x[1] + '</span>').join('');
      }
      if (courier) courier.setLatLng([bodega[0] + (lat - bodega[0]) * pr, bodega[1] + (lon - bodega[1]) * pr]);
      if (k === 3 && ultimoPaso !== 3 && ultimoPaso !== -1 && window.confetti) window.confetti();
      ultimoPaso = k;
    }
    host.querySelector('#rg' + id).addEventListener('input', e => { sim = e.target.value / 100; $('rt').hidden = false; actualizar(); });
    $('rt').addEventListener('click', e => { sim = null; $('rg').value = 0; e.target.hidden = true; actualizar(); });

    // Mapa
    const mp = $('mp');
    if (window.L) {
      mapa = L.map(mp, { zoomControl: true, scrollWheelZoom: false }).setView([lat, lon], 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(mapa);
      const pin = (e, c) => L.divIcon({ className: 'emo-pin ' + (c || ''), html: '<span>' + e + '</span>', iconSize: [42, 42], iconAnchor: [21, 21] });
      L.marker([lat, lon], { icon: pin('🏠') }).addTo(mapa).bindPopup('<b>Tu ubicación de entrega</b>');
      L.marker(bodega, { icon: pin('📦') }).addTo(mapa).bindPopup('<b>Bodega Magi Core</b>');
      L.polyline([bodega, [lat, lon]], { color: '#22d3ee', weight: 4, dashArray: '8 10', opacity: .9 }).addTo(mapa);
      courier = L.marker(bodega, { icon: pin('🚚', 'moto') }).addTo(mapa).bindPopup('<b>Tu repartidor</b>');
      mapa.fitBounds([bodega, [lat, lon]], { padding: [50, 50], animate: false });
      setTimeout(() => mapa && mapa.invalidateSize(), 400);
    } else mp.innerHTML = '<p class="muted" style="padding:20px">El mapa no está disponible sin conexión.</p>';

    // Clima del día de entrega
    fetch('/api/clima?lat=' + lat + '&lon=' + lon).then(r => r.ok ? r.json() : Promise.reject()).then(d => {
      const f = d.pronostico.reduce((a, b) => Math.abs(b.dt * 1000 - p.entrega) < Math.abs(a.dt * 1000 - p.entrega) ? b : a);
      const w = f.weather[0], t = Math.round(f.main.temp);
      $('cl').innerHTML = '<small>Clima el día de tu entrega</small><div class="cl-main"><img src="' + icono(w.icon) + '" alt="">' +
        '<div><strong>' + t + '°C</strong><span>' + esc(w.description) + '</span></div></div>' +
        '<p class="cl-dia">' + esc(fecha(f.dt * 1000)) + '</p><p class="cl-tip">' + consejo(w.description, t) + '</p>';
    }).catch(() => { $('cl').innerHTML = '<small>Clima el día de tu entrega</small><p class="muted">No se pudo consultar el pronóstico.</p>'; });

    actualizar();
    timer = setInterval(actualizar, 1000);
    actual = { destroy() { clearInterval(timer); if (mapa) { mapa.remove(); mapa = null; } } };
    return actual;
  }
  window.Seguimiento = { render, fecha };
})();
