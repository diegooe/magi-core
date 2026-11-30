require('dotenv').config();
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT) : require('./serviceAccountKey.json');
initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore();

const app = express();
app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev_secret',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 2 }
}));
app.get('/', (req, res) => res.redirect('/login.html'));
app.use(express.static('public', { extensions: ['html'] }));

app.post('/api/register', async (req, res) => {
  try {
    const { nombre, email, password } = req.body;
    if (!nombre || !email || !password || password.length < 6) {
      return res.status(400).json({ error: 'Llena todo (contraseña mínimo 6)' });
    }
    const correo = email.toLowerCase().trim();
    const existe = await db.collection('usuarios').where('email', '==', correo).get();
    if (!existe.empty) return res.status(409).json({ error: 'Ese correo ya está registrado' });
    const hash = await bcrypt.hash(password, 10);
    await db.collection('usuarios').add({
      nombre: nombre.trim(),
      email: correo,
      password: hash,
      creado: FieldValue.serverTimestamp()
    });
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error en el servidor' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const correo = (email || '').toLowerCase().trim();
    const snap = await db.collection('usuarios').where('email', '==', correo).get();
    if (snap.empty) return res.status(401).json({ error: 'Correo o contraseña incorrectos' });
    const doc = snap.docs[0];
    const user = doc.data();
    const ok = await bcrypt.compare(password || '', user.password);
    if (!ok) return res.status(401).json({ error: 'Correo o contraseña incorrectos' });
    req.session.user = { id: doc.id, nombre: user.nombre, email: user.email };
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error en el servidor' });
  }
});

app.get('/api/me', (req, res) => {
  if (!req.session.user) return res.status(401).json({ error: 'No hay sesión' });
  res.json(req.session.user);
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Servidor en http://localhost:' + PORT));

app.get('/api/clima', async (req, res) => {
  if (!req.session.user) return res.status(401).json({ error: 'No hay sesión' });
  const { lat, lon } = req.query;
  if (!lat || !lon) return res.status(400).json({ error: 'Faltan coordenadas' });
  try {
    const base = 'https://api.openweathermap.org/data/2.5';
    const q = `lat=${lat}&lon=${lon}&units=metric&lang=es&appid=${process.env.OPENWEATHER_KEY}`;
    const [a, b] = await Promise.all([fetch(`${base}/weather?${q}`), fetch(`${base}/forecast?${q}`)]);
    if (!a.ok) return res.status(502).json({ error: 'OpenWeather respondió ' + a.status + ' (revisa la key, a veces tarda en activarse)' });
    const actual = await a.json();
    const pron = await b.json();
    res.json({ actual, pronostico: pron.list.filter((_, i) => i % 8 === 0).slice(0, 5) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al consultar el clima' });
  }
});

app.get('/api/lugares', async (req, res) => {
  if (!req.session.user) return res.status(401).json({ error: 'No hay sesión' });
  const { lat, lon, categoria } = req.query;
  if (!lat || !lon || !categoria) return res.status(400).json({ error: 'Faltan datos' });
  try {
    const url = 'https://api.geoapify.com/v2/places?categories=' + encodeURIComponent(categoria) +
      '&filter=circle:' + lon + ',' + lat + ',3000&bias=proximity:' + lon + ',' + lat +
      '&limit=15&apiKey=' + process.env.GEOAPIFY_KEY;
    const r = await fetch(url);
    if (!r.ok) return res.status(502).json({ error: 'Geoapify respondió ' + r.status + ' (revisa la key)' });
    const d = await r.json();
    res.json({ lugares: d.features.map(f => f.properties) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al buscar lugares' });
  }
});
