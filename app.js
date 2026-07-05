/* ===== Skycast — vanilla JS weather app using Open-Meteo ===== */
const $ = id => document.getElementById(id);
 
const STATE = {
  unit:    localStorage.getItem('sc_unit')   || 'celsius',
  theme:   localStorage.getItem('sc_theme')  || 'dark',
  recent:  JSON.parse(localStorage.getItem('sc_recent') || '[]'),
  favorites: JSON.parse(localStorage.getItem('sc_favorites') || '[]'),
  forecastDays: localStorage.getItem('sc_forecast_days') || '7',
  dismissedAlerts: JSON.parse(sessionStorage.getItem('sc_dismissed_alerts') || '[]'),
  current: null,
};
 
/* WMO code map */
const WMO = {
  0:  {l:'Clear sky',        i:'fa-sun',                 g:'clear'},
  1:  {l:'Mainly clear',     i:'fa-cloud-sun',           g:'clear'},
  2:  {l:'Partly cloudy',    i:'fa-cloud-sun',           g:'cloudy'},
  3:  {l:'Overcast',         i:'fa-cloud',               g:'cloudy'},
  45: {l:'Fog',              i:'fa-smog',                g:'fog'},
  48: {l:'Rime fog',         i:'fa-smog',                g:'fog'},
  51: {l:'Light drizzle',    i:'fa-cloud-rain',          g:'rain'},
  53: {l:'Drizzle',          i:'fa-cloud-rain',          g:'rain'},
  55: {l:'Heavy drizzle',    i:'fa-cloud-showers-heavy', g:'rain'},
  56: {l:'Freezing drizzle', i:'fa-cloud-showers-heavy', g:'rain'},
  57: {l:'Freezing drizzle', i:'fa-cloud-showers-heavy', g:'rain'},
  61: {l:'Light rain',       i:'fa-cloud-rain',          g:'rain'},
  63: {l:'Rain',             i:'fa-cloud-showers-heavy', g:'rain'},
  65: {l:'Heavy rain',       i:'fa-cloud-showers-heavy', g:'rain'},
  66: {l:'Freezing rain',    i:'fa-cloud-showers-heavy', g:'rain'},
  67: {l:'Freezing rain',    i:'fa-cloud-showers-heavy', g:'rain'},
  71: {l:'Light snow',       i:'fa-snowflake',           g:'snow'},
  73: {l:'Snow',             i:'fa-snowflake',           g:'snow'},
  75: {l:'Heavy snow',       i:'fa-snowflake',           g:'snow'},
  77: {l:'Snow grains',      i:'fa-snowflake',           g:'snow'},
  80: {l:'Rain showers',     i:'fa-cloud-showers-heavy', g:'rain'},
  81: {l:'Rain showers',     i:'fa-cloud-showers-heavy', g:'rain'},
  82: {l:'Heavy showers',    i:'fa-cloud-showers-heavy', g:'rain'},
  85: {l:'Snow showers',     i:'fa-snowflake',           g:'snow'},
  86: {l:'Snow showers',     i:'fa-snowflake',           g:'snow'},
  95: {l:'Thunderstorm',     i:'fa-cloud-bolt',          g:'thunder'},
  96: {l:'Thunder + hail',   i:'fa-cloud-bolt',          g:'thunder'},
  99: {l:'Thunder + hail',   i:'fa-cloud-bolt',          g:'thunder'},
};
const wmo = (code, isDay=true) => {
  const w = WMO[code] || {l:'Unknown', i:'fa-cloud', g:'cloudy'};
  if (code===0 && !isDay) return {...w, i:'fa-moon'};
  if ((code===1||code===2) && !isDay) return {...w, i:'fa-cloud-moon'};
  return w;
};
 
const toF = c => Math.round(c * 9/5 + 32);
const fmtTemp = c => STATE.unit==='celsius' ? `${Math.round(c)}°` : `${toF(c)}°`;
const fmtTempFull = c => STATE.unit==='celsius' ? `${Math.round(c)}°C` : `${toF(c)}°F`;
 
const aqiLevel = v => {
  if (v==null) return ['—','#888'];
  if (v<=50)  return [`${v} · Good`,           '#7be37b'];
  if (v<=100) return [`${v} · Moderate`,       '#ffe066'];
  if (v<=150) return [`${v} · Unhealthy (SG)`, '#ffa657'];
  if (v<=200) return [`${v} · Unhealthy`,      '#ff6b6b'];
  if (v<=300) return [`${v} · Very Unhealthy`, '#c084fc'];
  return [`${v} · Hazardous`, '#a83232'];
};
 
/* ===== INIT ===== */
window.addEventListener('DOMContentLoaded', () => {
  applyTheme();
  applyUnitUI();
  applyForecastLenUI();
  renderRecent();
  renderFavorites();
  bindEvents();
  initVoiceSearch();
  const last = STATE.recent[0];
  if (last) fetchWeatherByCoords(last);
  else      geocodeAndLoad('Delhi');
});
 
/* ===== EVENTS ===== */
function bindEvents(){
  const input = $('searchInput');
  const sug   = $('suggestBox');
  let t;
 
  input.addEventListener('input', e => {
    clearTimeout(t);
    const q = e.target.value.trim();
    if (!q){ sug.classList.remove('show'); sug.innerHTML=''; return; }
    t = setTimeout(() => suggest(q), 280);
  });
 
  input.addEventListener('keydown', e => {
    if (e.key==='Enter' && input.value.trim()){
      sug.classList.remove('show');
      geocodeAndLoad(input.value.trim());
    }
  });
 
  document.addEventListener('click', e => {
    if (!e.target.closest('.search-wrap')) sug.classList.remove('show');
  });
 
  $('geoBtn').addEventListener('click',  useGeolocation);
  $('unitBtn').addEventListener('click', toggleUnit);
  $('themeBtn').addEventListener('click',toggleTheme);
  $('micBtn').addEventListener('click',  toggleVoiceSearch);
  $('shareBtn').addEventListener('click',shareCard);
  $('favBtn').addEventListener('click',  toggleFavorite);
  $('compareBtn').addEventListener('click', openCompare);
  $('compareCloseBtn').addEventListener('click', closeCompare);
  $('compareModal').addEventListener('click', e => { if (e.target.id === 'compareModal') closeCompare(); });
  $('forecastLenBtn').addEventListener('click', toggleForecastLength);
  $('radarPlayBtn').addEventListener('click', toggleRadarPlay);
}
 
/* ===== SUGGESTIONS ===== */
async function suggest(q){
  try{
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`);
    const data = await r.json();
    const box = $('suggestBox');
    if (!data.results?.length){ box.classList.remove('show'); box.innerHTML=''; return; }
    box.innerHTML = data.results.map(c =>
      `<div class="row" data-lat="${c.latitude}" data-lon="${c.longitude}" data-name="${c.name}" data-country="${c.country||''}" data-admin="${c.admin1||''}">
        <span><i class="fa-solid fa-location-dot" style="opacity:.55;margin-right:6px"></i>${c.name}${c.admin1?`, ${c.admin1}`:''}</span>
        <span class="sub">${c.country||''}</span>
      </div>`
    ).join('');
    box.classList.add('show');
    box.querySelectorAll('.row').forEach(row => row.addEventListener('click', () => {
      const d = row.dataset;
      fetchWeatherByCoords({lat:+d.lat, lon:+d.lon, name:d.name, country:d.country, admin:d.admin});
      $('searchInput').value = '';
      box.classList.remove('show');
    }));
  }catch(e){ /* silent */ }
}
 
/* ===== VOICE SEARCH ===== */
const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognizer = null;
let isListening = false;
 
function initVoiceSearch(){
  if (!SpeechRecognitionAPI){
    $('micBtn').style.display = 'none';
    return;
  }
  recognizer = new SpeechRecognitionAPI();
  recognizer.lang = 'en-US';
  recognizer.interimResults = true;
  recognizer.maxAlternatives = 1;
 
  recognizer.onstart = () => {
    isListening = true;
    $('micBtn').classList.add('listening');
    showVoiceToast('Listening… try "weather in Tokyo"');
  };
 
  recognizer.onresult = e => {
    const transcript = Array.from(e.results).map(r => r[0].transcript).join('');
    showVoiceToast(`"${transcript}"`);
    if (e.results[e.results.length - 1].isFinal){
      const city = parseCityFromSpeech(transcript);
      if (city){
        showVoiceToast(`Getting weather for "${city}"…`);
        $('searchInput').value = city;
        geocodeAndLoad(city);
      } else {
        showVoiceToast("Didn't catch a city — try again");
      }
    }
  };
 
  recognizer.onerror = e => {
    console.error('Speech recognition error:', e.error);
    const messages = {
      'not-allowed': 'Mic permission denied — check your browser\'s site settings',
      'audio-capture': 'No microphone found — check your device',
      'no-speech': 'No speech detected — try again',
      'network': 'Voice search needs an internet connection to Google\'s speech service',
      'aborted': 'Voice search stopped',
      'service-not-allowed': 'Speech service blocked — check browser flags/extensions',
    };
    showVoiceToast(messages[e.error] || `Voice search error: ${e.error}`);
  };
 
  recognizer.onend = () => {
    isListening = false;
    $('micBtn').classList.remove('listening');
    setTimeout(hideVoiceToast, 1800);
  };
}
 
function toggleVoiceSearch(){
  if (!recognizer) return;
  if (isListening){ recognizer.stop(); return; }
  hideError();
  try{ recognizer.start(); }catch(e){ /* already running */ }
}
 
/* Strip filler phrases so "what's the weather like in San Francisco" -> "San Francisco" */
function parseCityFromSpeech(text){
  let t = text.trim().toLowerCase();
  t = t.replace(/^(hey|ok|okay)\s+skycast[,]?\s*/i, '');
  t = t.replace(/^(what'?s|show me|tell me|get|find|check|search( for)?|give me)\s+/i, '');
  t = t.replace(/^(the\s+)?(weather|temperature|forecast|conditions?)\s*(like\s+)?(in|for|at)\s+/i, '');
  t = t.replace(/^(in|for|at)\s+/i, '');
  t = t.replace(/[.?!]+$/, '').trim();
  if (!t) return null;
  return t.replace(/\b\w/g, c => c.toUpperCase());
}
 
function showVoiceToast(msg){
  const el = $('voiceToast');
  $('voiceToastText').textContent = msg;
  el.classList.add('show');
}
function hideVoiceToast(){
  if (!isListening) $('voiceToast').classList.remove('show');
}
 
/* ===== GEOCODE BY NAME ===== */
async function geocodeAndLoad(name){
  showLoader(true); hideError();
  try{
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=en&format=json`);
    const data = await r.json();
    if (!data.results?.length) throw new Error(`City "${name}" not found`);
    const c = data.results[0];
    fetchWeatherByCoords({lat:c.latitude, lon:c.longitude, name:c.name, country:c.country, admin:c.admin1});
  }catch(e){ showError(e.message); showLoader(false); }
}
 
/* ===== GEOLOCATION ===== */
function useGeolocation(){
  if (!navigator.geolocation) return showError('Geolocation not supported by your browser.');
  showLoader(true); hideError();
  navigator.geolocation.getCurrentPosition(async pos => {
    try{
      const {latitude:lat, longitude:lon} = pos.coords;
      const r = await fetch(`https://geocoding-api.open-meteo.com/v1/reverse?latitude=${lat}&longitude=${lon}&language=en&format=json`);
      const data = await r.json();
      const c = data.results?.[0];
      fetchWeatherByCoords({lat, lon, name:c?.name||'My Location', country:c?.country||'', admin:c?.admin1||''});
    }catch(e){
      fetchWeatherByCoords({lat:pos.coords.latitude, lon:pos.coords.longitude, name:'My Location'});
    }
  }, () => { showError('Location permission denied.'); showLoader(false); });
}
 
/* ===== MAIN FETCH ===== */
async function fetchWeatherByCoords({lat,lon,name,country,admin}){
  showLoader(true); hideError();
  try{
    const fc = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}`
      + `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,pressure_msl,uv_index`
      + `&hourly=temperature_2m,precipitation_probability,weather_code,is_day,wind_speed_10m`
      + `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max`
      + `&timezone=auto&forecast_days=16&temperature_unit=celsius&wind_speed_unit=kmh`;
    const aq = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi&timezone=auto`;
 
    const fetchJson = async (url) => {
      const r = await fetch(url);
      const data = await r.json();
      if (!r.ok || data.error) throw new Error(data.reason || `API request failed (${r.status})`);
      return data;
    };
 
    const [w, a] = await Promise.all([
      fetchJson(fc),
      fetchJson(aq).catch(() => null)
    ]);
 
    STATE.current = {lat, lon, name, country, admin, w, a};
    render();
    pushRecent({lat, lon, name, country, admin});
    showLoader(false);
  }catch(e){
    console.error('Skycast fetch error:', e);
    const reason = e.message === 'Failed to fetch'
      ? 'Could not reach the weather server. Check your internet connection, or a firewall/ad-blocker/browser security setting may be blocking requests to open-meteo.com — this can happen when opening the file directly instead of via a local server.'
      : `Failed to load weather data (${e.message}).`;
    showError(reason, () => fetchWeatherByCoords({lat,lon,name,country,admin}));
    showLoader(false);
  }
}
 
/* ===== RENDER ===== */
function render(){
  const {w, a, name, country, admin, lat, lon} = STATE.current;
  const cur   = w.current;
  const today = w.daily;
  const meta  = wmo(cur.weather_code, !!cur.is_day);
 
  $('mainContent').classList.remove('hidden');
 
  /* Hero */
  $('cityName').textContent  = [name, admin, country].filter(Boolean).join(', ');
  $('nowTime').textContent   = new Date(cur.time).toLocaleString(undefined,{weekday:'long',hour:'2-digit',minute:'2-digit'});
  $('tempNow').textContent   = STATE.unit==='celsius' ? Math.round(cur.temperature_2m) : toF(cur.temperature_2m);
  $('tempUnit').textContent  = STATE.unit==='celsius' ? '°C' : '°F';
  $('condText').textContent  = meta.l;
  $('feelsLike').textContent = fmtTempFull(cur.apparent_temperature);
  $('bigIcon').innerHTML     = `<i class="fa-solid ${meta.i}"></i>`;
  updateFavButton();
 
  /* Tiles */
  $('humidity').textContent = `${cur.relative_humidity_2m}%`;
  $('wind').textContent     = `${Math.round(cur.wind_speed_10m)} km/h`;
  $('pressure').textContent = `${Math.round(cur.pressure_msl)} hPa`;
  $('uv').textContent       = (cur.uv_index ?? 0).toFixed(1);
 
  const aqiVal = a?.current?.us_aqi;
  if (aqiVal != null){
    const [text, color] = aqiLevel(aqiVal);
    $('aqi').textContent = text;
    $('aqi').style.color = color;
  } else { $('aqi').textContent = '—'; }
 
  const fmt = d => d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  $('sunrise').innerHTML = `↑ ${fmt(new Date(today.sunrise[0]))}`;
  $('sunset').innerHTML  = `↓ ${fmt(new Date(today.sunset[0]))}`;
 
  /* Moon */
  renderMoonTile();
 
  /* Hourly */
  const now = new Date(cur.time);
  let idx = w.hourly.time.findIndex(t => new Date(t) >= new Date(now.getTime() - 30*60*1000));
  if (idx < 0) idx = 0;
  const slice = arr => arr.slice(idx, idx+24);
  const times = slice(w.hourly.time);
  const temps = slice(w.hourly.temperature_2m);
  const codes = slice(w.hourly.weather_code);
  const pops  = slice(w.hourly.precipitation_probability);
  const days  = slice(w.hourly.is_day);
  const winds = slice(w.hourly.wind_speed_10m);
 
  const hrLabel = h => h===0?'12 AM':h<12?`${h} AM`:h===12?'12 PM':`${h-12} PM`;
 
  $('hourly').innerHTML = times.map((time, i) => {
    const m = wmo(codes[i], !!days[i]);
    const hr = new Date(time).getHours();
    return `<div class="hour">
      <div class="t">${i===0?'Now':hrLabel(hr)}</div>
      <i class="fa-solid ${m.i}"></i>
      <div class="deg">${fmtTemp(temps[i])}</div>
      <div class="pop">${pops[i]||0}% <i class="fa-solid fa-droplet" style="font-size:9px"></i></div>
    </div>`;
  }).join('');
 
  /* Daily (7 or 16 days) */
  renderDaily(today);
 
  /* Chart */
  drawTempChart(temps, times);
 
  /* Background */
  applyCondition(meta.g, !!cur.is_day);
 
  /* Smart weather alerts */
  renderAlerts({ cur, today, hourlyTimes: times, hourlyCodes: codes, hourlyWinds: winds, hourlyPops: pops, aqiVal });
 
  /* Radar map */
  initRadarMap(lat, lon);
}
 
/* ===== DAILY FORECAST (7 / 16 day toggle) ===== */
function renderDaily(today){
  const days = STATE.forecastDays === '16' ? 16 : 7;
  $('dailyTitle').textContent = `${days}-Day Forecast`;
  $('daily').innerHTML = today.time.slice(0, days).map((d,i) => {
    const date = new Date(d);
    const m = wmo(today.weather_code[i], true);
    const dayName = i===0 ? 'Today' : date.toLocaleDateString(undefined,{weekday:'short'});
    return `<div class="day">
      <div class="d-name">${dayName}<div style="font-size:11px;opacity:.55">${date.toLocaleDateString(undefined,{month:'short',day:'numeric'})}</div></div>
      <i class="fa-solid ${m.i}" title="${m.l}"></i>
      <div class="bar"></div>
      <div class="lo">${fmtTemp(today.temperature_2m_min[i])}</div>
      <div class="hi">${fmtTemp(today.temperature_2m_max[i])}</div>
    </div>`;
  }).join('');
}
function toggleForecastLength(){
  STATE.forecastDays = STATE.forecastDays === '16' ? '7' : '16';
  localStorage.setItem('sc_forecast_days', STATE.forecastDays);
  applyForecastLenUI();
  if (STATE.current) renderDaily(STATE.current.w.daily);
}
function applyForecastLenUI(){
  const btn = $('forecastLenBtn');
  [...btn.querySelectorAll('span')].forEach(s=>s.classList.remove('active'));
  btn.children[STATE.forecastDays==='7'?0:2].classList.add('active');
}
 
/* ===== MOON PHASE (computed locally — no API dependency) ===== */
const MOON_PHASES = [
  { max: 0.02, emoji: '🌑', label: 'New Moon' },
  { max: 0.24, emoji: '🌒', label: 'Waxing Crescent' },
  { max: 0.26, emoji: '🌓', label: 'First Quarter' },
  { max: 0.49, emoji: '🌔', label: 'Waxing Gibbous' },
  { max: 0.51, emoji: '🌕', label: 'Full Moon' },
  { max: 0.74, emoji: '🌖', label: 'Waning Gibbous' },
  { max: 0.76, emoji: '🌗', label: 'Last Quarter' },
  { max: 0.98, emoji: '🌘', label: 'Waning Crescent' },
  { max: 1.01, emoji: '🌑', label: 'New Moon' },
];
const SYNODIC_MONTH_DAYS = 29.53058867;
/* Known new moon reference: 6 Jan 2000, 18:14 UTC */
const KNOWN_NEW_MOON_UTC = Date.UTC(2000, 0, 6, 18, 14, 0);
 
function getMoonPhaseFraction(date){
  const diffDays = (date.getTime() - KNOWN_NEW_MOON_UTC) / 86400000;
  let phase = (diffDays % SYNODIC_MONTH_DAYS) / SYNODIC_MONTH_DAYS;
  if (phase < 0) phase += 1;
  return phase; // 0/1 = new moon, 0.25 = first quarter, 0.5 = full, 0.75 = last quarter
}
function moonPhaseInfo(phase){
  return MOON_PHASES.find(p => phase <= p.max) || MOON_PHASES[MOON_PHASES.length - 1];
}
function renderMoonTile(){
  const refDate = STATE.current ? new Date(STATE.current.w.current.time) : new Date();
  const phase = getMoonPhaseFraction(refDate);
  const info = moonPhaseInfo(phase);
  const ageDays = Math.round(phase * SYNODIC_MONTH_DAYS);
  $('moonIcon').textContent = info.emoji;
  $('moonPhaseLabel').textContent = info.label;
  $('moonAge').textContent = `Day ${ageDays} of ${Math.round(SYNODIC_MONTH_DAYS)}`;
}
 
/* ===== CHART ===== */
function drawTempChart(temps, times){
  const canvas = $('tempChart');
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth || 400;
  const H = 260;
  canvas.width  = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, W, H);
 
  const data = temps.map(v => STATE.unit==='celsius' ? v : toF(v));
  const min = Math.min(...data), max = Math.max(...data), range = max-min || 1;
  const padL=40, padR=12, padT=20, padB=30;
  const CW=W-padL-padR, CH=H-padT-padB;
 
  /* gridlines */
  ctx.strokeStyle='rgba(255,255,255,.1)'; ctx.lineWidth=1;
  ctx.font='11px Outfit'; ctx.fillStyle='rgba(255,255,255,.55)';
  for (let i=0;i<=4;i++){
    const y = padT+(CH/4)*i;
    ctx.beginPath(); ctx.moveTo(padL,y); ctx.lineTo(W-padR,y); ctx.stroke();
    ctx.fillText(`${Math.round(max-(range/4)*i)}°`, 4, y+4);
  }
 
  /* points */
  const pts = data.map((v,i)=>[padL+(CW*(i/(data.length-1))), padT+CH-((v-min)/range)*CH]);
 
  /* gradient fill */
  const grad = ctx.createLinearGradient(0,padT,0,padT+CH);
  grad.addColorStop(0,'rgba(255,210,125,.5)');
  grad.addColorStop(1,'rgba(255,210,125,0)');
  ctx.beginPath();
  ctx.moveTo(pts[0][0], padT+CH);
  pts.forEach(p => ctx.lineTo(p[0],p[1]));
  ctx.lineTo(pts[pts.length-1][0], padT+CH);
  ctx.closePath();
  ctx.fillStyle=grad; ctx.fill();
 
  /* line */
  ctx.beginPath(); ctx.strokeStyle='#ffd27d'; ctx.lineWidth=2.5;
  pts.forEach((p,i)=>i===0?ctx.moveTo(p[0],p[1]):ctx.lineTo(p[0],p[1]));
  ctx.stroke();
 
  /* dots + labels every 4 */
  pts.forEach((p,i)=>{
    if (i%4!==0 && i!==pts.length-1) return;
    ctx.beginPath(); ctx.fillStyle='#fff'; ctx.arc(p[0],p[1],3,0,Math.PI*2); ctx.fill();
    const hr = new Date(times[i]).getHours();
    const lbl = hr===0?'12a':hr<12?`${hr}a`:hr===12?'12p':`${hr-12}p`;
    ctx.fillStyle='rgba(255,255,255,.65)'; ctx.fillText(lbl, p[0]-8, H-8);
  });
}
 
/* ===== BACKGROUND ===== */
function applyCondition(group, isDay){
  const cond = group==='clear' ? (isDay?'clear-day':'clear-night') : group;
  document.body.setAttribute('data-condition', cond);
  $('bgStars').classList.toggle('on', cond==='clear-night');
  $('bgRain').classList.toggle('on',  group==='rain'||group==='thunder');
  $('bgSnow').classList.toggle('on',  group==='snow');
}
 
/* ===== FAVORITES ===== */
function favKey(loc){ return `${loc.name}|${loc.country||''}|${loc.admin||''}`; }
function isFavorite(loc){ return STATE.favorites.some(f => favKey(f) === favKey(loc)); }
 
function toggleFavorite(){
  if (!STATE.current) return;
  const { name, country, admin, lat, lon } = STATE.current;
  const loc = { name, country, admin, lat, lon };
  if (isFavorite(loc)){
    STATE.favorites = STATE.favorites.filter(f => favKey(f) !== favKey(loc));
  } else {
    STATE.favorites.push(loc);
  }
  localStorage.setItem('sc_favorites', JSON.stringify(STATE.favorites));
  updateFavButton();
  renderFavorites();
}
 
function updateFavButton(){
  if (!STATE.current) return;
  const { name, country, admin } = STATE.current;
  const btn = $('favBtn');
  const active = isFavorite({ name, country, admin });
  btn.classList.toggle('active', active);
  btn.innerHTML = `<i class="fa-${active ? 'solid' : 'regular'} fa-star"></i>`;
}
 
function renderFavorites(){
  const bar = $('favoritesBar');
  if (!STATE.favorites.length){ bar.innerHTML = ''; return; }
  bar.innerHTML = STATE.favorites.map((f,i) =>
    `<div class="fav-chip" data-i="${i}">
      <i class="fa-solid fa-star" style="color:#ffd27d;font-size:11px"></i>
      <span class="fav-label">${f.name}${f.country?`, ${f.country}`:''}</span>
      <span class="fav-remove" data-remove="${i}"><i class="fa-solid fa-xmark"></i></span>
    </div>`
  ).join('');
  bar.querySelectorAll('.fav-chip').forEach(chip => {
    chip.addEventListener('click', e => {
      if (e.target.closest('.fav-remove')) return;
      fetchWeatherByCoords(STATE.favorites[+chip.dataset.i]);
    });
  });
  bar.querySelectorAll('.fav-remove').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      STATE.favorites.splice(+btn.dataset.remove, 1);
      localStorage.setItem('sc_favorites', JSON.stringify(STATE.favorites));
      renderFavorites();
      updateFavButton();
    });
  });
}
 
/* ===== COMPARE FAVORITES ===== */
function openCompare(){
  $('compareModal').classList.remove('hidden');
  loadCompareData();
}
function closeCompare(){
  $('compareModal').classList.add('hidden');
}
async function loadCompareData(){
  const grid = $('compareGrid');
  const empty = $('compareEmpty');
  if (!STATE.favorites.length){
    grid.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');
  grid.innerHTML = STATE.favorites.map(() =>
    `<div class="compare-card"><div class="loader" style="padding:30px 0"><div class="spinner"></div></div></div>`
  ).join('');
 
  const results = await Promise.all(STATE.favorites.map(async (loc) => {
    try{
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}`
        + `&current=temperature_2m,relative_humidity_2m,weather_code,is_day,wind_speed_10m`
        + `&timezone=auto&temperature_unit=celsius&wind_speed_unit=kmh`;
      const r = await fetch(url);
      const d = await r.json();
      return { loc, cur: d.current };
    }catch(e){ return { loc, cur: null }; }
  }));
 
  grid.innerHTML = results.map(({loc, cur}, i) => {
    if (!cur){
      return `<div class="compare-card">
        <button class="cc-remove" data-i="${i}"><i class="fa-solid fa-xmark"></i></button>
        <div class="cc-name">${loc.name}</div>
        <div class="cc-sub">Unavailable</div>
      </div>`;
    }
    const m = wmo(cur.weather_code, !!cur.is_day);
    const temp = STATE.unit==='celsius' ? Math.round(cur.temperature_2m) : toF(cur.temperature_2m);
    return `<div class="compare-card">
      <button class="cc-remove" data-i="${i}"><i class="fa-solid fa-xmark"></i></button>
      <div class="cc-name">${loc.name}</div>
      <div class="cc-sub">${[loc.admin, loc.country].filter(Boolean).join(', ')}</div>
      <i class="fa-solid ${m.i} cc-icon"></i>
      <div class="cc-temp">${temp}°</div>
      <div class="cc-cond">${m.l}</div>
      <div class="cc-stats">
        <span><i class="fa-solid fa-droplet"></i> ${cur.relative_humidity_2m}%</span>
        <span><i class="fa-solid fa-wind"></i> ${Math.round(cur.wind_speed_10m)} km/h</span>
      </div>
    </div>`;
  }).join('');
 
  grid.querySelectorAll('.cc-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      STATE.favorites.splice(+btn.dataset.i, 1);
      localStorage.setItem('sc_favorites', JSON.stringify(STATE.favorites));
      renderFavorites();
      updateFavButton();
      loadCompareData();
    });
  });
  grid.querySelectorAll('.compare-card').forEach((card, i) => {
    card.addEventListener('click', e => {
      if (e.target.closest('.cc-remove')) return;
      fetchWeatherByCoords(results[i].loc);
      closeCompare();
    });
  });
}
 
/* ===== SMART WEATHER ALERTS =====
   Open-Meteo (free, keyless) doesn't provide official government alert
   feeds, so these are threshold-based alerts computed from the live
   forecast data itself — clearly labeled as such in the UI. */
function computeAlerts({ cur, today, hourlyCodes, hourlyWinds, hourlyPops, aqiVal }){
  const alerts = [];
  const push = (id, level, icon, title, text) => alerts.push({ id, level, icon, title, text });
 
  // Thunderstorm (current or next 6 hours)
  const nextCodes = hourlyCodes.slice(0, 6);
  if ([95,96,99].includes(cur.weather_code) || nextCodes.some(c => [95,96,99].includes(c))){
    push('thunder', 'warning', 'fa-cloud-bolt', 'Thunderstorm Warning', 'Thunderstorms expected in the next few hours. Avoid open areas and unplug sensitive electronics.');
  }
 
  // Heat
  const maxTemp = today.temperature_2m_max?.[0] ?? cur.temperature_2m;
  if (maxTemp >= 42) push('heat-w','warning','fa-temperature-high','Extreme Heat Warning','Dangerously high temperatures expected. Stay hydrated and avoid prolonged sun exposure.');
  else if (maxTemp >= 37) push('heat-a','advisory','fa-temperature-high','Heat Advisory','Very hot conditions today — take breaks in shade and drink plenty of water.');
 
  // Cold
  const minTemp = today.temperature_2m_min?.[0] ?? cur.temperature_2m;
  if (minTemp <= -15) push('cold-w','warning','fa-temperature-low','Extreme Cold Warning','Dangerously low temperatures expected. Limit time outdoors and dress in layers.');
  else if (minTemp <= 0 && cur.wind_speed_10m >= 20) push('cold-a','advisory','fa-wind','Wind Chill Advisory','Cold combined with wind will make it feel much colder than the air temperature.');
 
  // Wind
  const maxWind = Math.max(cur.wind_speed_10m || 0, ...(hourlyWinds || []));
  if (maxWind >= 60) push('wind-w','warning','fa-wind','High Wind Warning','Damaging winds possible — secure loose outdoor objects.');
  else if (maxWind >= 40) push('wind-a','watch','fa-wind','Wind Advisory','Gusty winds expected — take care with high-sided vehicles and outdoor furniture.');
 
  // Heavy precipitation
  const heavyRainCodes = [65,82,67];
  const heavySnowCodes = [75,86];
  const maxPop = Math.max(...(hourlyPops || [0]));
  if (heavySnowCodes.includes(cur.weather_code) || (maxPop >= 80 && hourlyCodes.some(c=>heavySnowCodes.includes(c)))){
    push('snow-w','warning','fa-snowflake','Winter Storm Warning','Heavy snow expected — travel may be difficult. Allow extra time and stock up on essentials.');
  } else if (heavyRainCodes.includes(cur.weather_code) || (maxPop >= 80 && hourlyCodes.some(c=>heavyRainCodes.includes(c)))){
    push('rain-w','watch','fa-cloud-showers-heavy','Heavy Rain Alert','Heavy rainfall expected — watch for localized flooding on roads.');
  }
 
  // Air quality
  if (aqiVal != null){
    if (aqiVal > 200) push('aqi-w','warning','fa-smog','Hazardous Air Quality Alert','Air quality is hazardous. Avoid outdoor activity, especially for sensitive groups.');
    else if (aqiVal > 150) push('aqi-a','advisory','fa-smog','Unhealthy Air Quality Alert','Air quality is unhealthy — sensitive groups should limit outdoor exertion.');
  }
 
  // UV
  if ((cur.uv_index ?? 0) >= 8) push('uv-a','advisory','fa-sun','High UV Advisory','UV levels are high — wear sunscreen and sun protection if heading outdoors.');
 
  return alerts;
}
 
function renderAlerts(data){
  const alerts = computeAlerts(data).filter(a => !STATE.dismissedAlerts.includes(a.id));
  const bar = $('alertsBar');
  if (!alerts.length){ bar.innerHTML = ''; return; }
  bar.innerHTML = alerts.map(a => `
    <div class="alert-card ${a.level}" data-id="${a.id}">
      <i class="fa-solid ${a.icon} alert-ic"></i>
      <div class="alert-body">
        <div class="alert-title">${a.title} <span class="alert-badge">${a.level}</span></div>
        <div class="alert-text">${a.text}</div>
      </div>
      <button class="alert-dismiss" data-dismiss="${a.id}"><i class="fa-solid fa-xmark"></i></button>
    </div>
  `).join('') + `<div class="alert-note">Smart alerts generated from live forecast data · not an official government warning</div>`;
 
  bar.querySelectorAll('[data-dismiss]').forEach(btn => {
    btn.addEventListener('click', () => {
      STATE.dismissedAlerts.push(btn.dataset.dismiss);
      sessionStorage.setItem('sc_dismissed_alerts', JSON.stringify(STATE.dismissedAlerts));
      btn.closest('.alert-card').remove();
      if (!$('alertsBar').querySelector('.alert-card')) $('alertsBar').innerHTML = '';
    });
  });
}
 
/* ===== RADAR MAP (RainViewer, free & keyless) ===== */
let radarMap = null, radarLayer = null, radarMarker = null;
let radarFrames = [], radarIndex = 0, radarTimer = null, radarHost = '';
 
async function initRadarMap(lat, lon){
  if (typeof L === 'undefined') return; // Leaflet failed to load (offline, blocked CDN, etc.)
 
  if (!radarMap){
    radarMap = L.map('radarMap', { zoomControl: true, attributionControl: false }).setView([lat, lon], 6);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 12, subdomains: 'abcd'
    }).addTo(radarMap);
    radarMarker = L.marker([lat, lon]).addTo(radarMap);
  } else {
    radarMap.setView([lat, lon], radarMap.getZoom());
    radarMarker.setLatLng([lat, lon]);
  }
 
  if (radarTimer){ clearInterval(radarTimer); radarTimer = null; $('radarPlayBtn').innerHTML = '<i class="fa-solid fa-play"></i>'; }
 
  try{
    const res = await fetch('https://api.rainviewer.com/public/weather-maps.json');
    const data = await res.json();
    radarHost = data.host;
    radarFrames = [...(data.radar.past || []), ...(data.radar.nowcast || [])];
    radarIndex = radarFrames.length - 1;
    showRadarFrame(radarIndex);
  }catch(e){
    $('radarTime').textContent = 'Radar unavailable';
  }
}
 
function showRadarFrame(i){
  if (!radarFrames.length || !radarMap) return;
  const frame = radarFrames[i];
  const url = `${radarHost}${frame.path}/256/{z}/{x}/{y}/4/1_1.png`;
  if (radarLayer) radarMap.removeLayer(radarLayer);
  radarLayer = L.tileLayer(url, { opacity: 0.65, maxZoom: 12 });
  radarLayer.addTo(radarMap);
  $('radarTime').textContent = new Date(frame.time * 1000).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
}
 
function toggleRadarPlay(){
  if (!radarFrames.length) return;
  const btn = $('radarPlayBtn');
  if (radarTimer){
    clearInterval(radarTimer); radarTimer = null;
    btn.innerHTML = '<i class="fa-solid fa-play"></i>';
  } else {
    btn.innerHTML = '<i class="fa-solid fa-pause"></i>';
    radarTimer = setInterval(() => {
      radarIndex = (radarIndex + 1) % radarFrames.length;
      showRadarFrame(radarIndex);
    }, 700);
  }
}
 
/* ===== SHARE AS IMAGE CARD ===== */
const GROUP_EMOJI = { clear:'☀️', cloudy:'⛅', rain:'🌧️', snow:'❄️', thunder:'⛈️', fog:'🌫️' };
const GROUP_GRADIENT = {
  'clear-day':   ['#1f6fd9', '#0a3a8c', '#061a45'],
  'clear-night': ['#0a1442', '#070b1f', '#04081a'],
  cloudy:        ['#4a5a78', '#2a334c', '#11172a'],
  rain:          ['#28415f', '#122236', '#060b18'],
  snow:          ['#4a6da0', '#2c4166', '#1a2742'],
  thunder:       ['#1a1830', '#0f0f22', '#050510'],
  fog:           ['#7a8696', '#424c5e', '#1c2030'],
};
 
function showShareToast(msg){
  const el = $('shareToast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2600);
}
 
async function shareCard(){
  if (!STATE.current){ showShareToast('Load a city first'); return; }
  const btn = $('shareBtn');
  btn.classList.add('busy');
  try{
    const blob = await renderShareCard();
    const file = new File([blob], `skycast-${STATE.current.name.replace(/\s+/g,'-').toLowerCase()}.png`, { type:'image/png' });
 
    if (navigator.canShare && navigator.canShare({ files:[file] })){
      await navigator.share({ files:[file], title:'Skycast Weather', text:`Weather in ${STATE.current.name} right now ☀️` });
      showShareToast('Shared!');
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = file.name; a.click();
      URL.revokeObjectURL(url);
      showShareToast('Image card downloaded ✓');
    }
  }catch(e){
    if (e.name !== 'AbortError') showShareToast('Could not create card');
  }finally{
    btn.classList.remove('busy');
  }
}
 
function renderShareCard(){
  return new Promise(resolve => {
    const { w, cur, meta, name, country, admin } = (() => {
      const { w, name, country, admin } = STATE.current;
      const cur = w.current;
      const meta = wmo(cur.weather_code, !!cur.is_day);
      return { w, cur, meta, name, country, admin };
    })();
    const today = w.daily;
    const cond = meta.g === 'clear' ? (cur.is_day ? 'clear-day' : 'clear-night') : meta.g;
    const [c1, c2, c3] = GROUP_GRADIENT[cond] || GROUP_GRADIENT.cloudy;
 
    const W = 1080, H = 1350;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
 
    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, W * 0.3, H);
    grad.addColorStop(0, c1); grad.addColorStop(0.55, c2); grad.addColorStop(1, c3);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
 
    // Soft glow
    const glow = ctx.createRadialGradient(W*0.8, H*0.08, 0, W*0.8, H*0.08, W*0.6);
    glow.addColorStop(0, 'rgba(255,210,125,.35)'); glow.addColorStop(1, 'rgba(255,210,125,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
 
    // Branding
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.font = '600 34px Outfit, sans-serif';
    ctx.fillText('☁️  Skycast', 64, 96);
 
    // City
    ctx.font = '700 52px Outfit, sans-serif';
    ctx.fillText([name, admin, country].filter(Boolean).join(', '), 64, 210);
    ctx.font = '400 26px Outfit, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.7)';
    ctx.fillText(new Date(cur.time).toLocaleString(undefined,{weekday:'long', hour:'2-digit', minute:'2-digit'}), 64, 250);
 
    // Big emoji
    ctx.font = '220px serif';
    ctx.fillText(GROUP_EMOJI[meta.g] || '🌤️', 64, 520);
 
    // Temp
    ctx.fillStyle = '#fff';
    ctx.font = '800 200px Outfit, sans-serif';
    const tempStr = STATE.unit === 'celsius' ? `${Math.round(cur.temperature_2m)}°` : `${toF(cur.temperature_2m)}°`;
    ctx.fillText(tempStr, 460, 500);
 
    ctx.font = '600 40px Outfit, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.fillText(meta.l, 464, 560);
    ctx.font = '400 28px Outfit, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.65)';
    ctx.fillText(`Feels like ${fmtTempFull(cur.apparent_temperature)}`, 464, 600);
 
    // Stat row
    const stats = [
      ['Humidity', `${cur.relative_humidity_2m}%`],
      ['Wind', `${Math.round(cur.wind_speed_10m)} km/h`],
      ['UV Index', (cur.uv_index ?? 0).toFixed(1)],
    ];
    const boxW = (W - 128 - 40) / 3;
    stats.forEach(([label, val], i) => {
      const x = 64 + i * (boxW + 20);
      const y = 660;
      roundRect(ctx, x, y, boxW, 130, 20);
      ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = '500 22px Outfit, sans-serif';
      ctx.fillText(label.toUpperCase(), x + 24, y + 44);
      ctx.fillStyle = '#fff'; ctx.font = '700 40px Outfit, sans-serif';
      ctx.fillText(val, x + 24, y + 92);
    });
 
    // 3-day mini forecast
    const dayW = (W - 128 - 32) / 4;
    for (let i = 0; i < 4; i++){
      const x = 64 + i * (dayW + 10.6);
      const y = 830;
      roundRect(ctx, x, y, dayW, 220, 20);
      ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fill();
      const date = new Date(today.time[i]);
      const dName = i === 0 ? 'Today' : date.toLocaleDateString(undefined,{weekday:'short'});
      const dMeta = wmo(today.weather_code[i], true);
      ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '600 26px Outfit, sans-serif';
      ctx.fillText(dName, x + 20, y + 44);
      ctx.font = '64px serif';
      ctx.fillText(GROUP_EMOJI[dMeta.g] || '🌤️', x + 16, y + 128);
      const hi = STATE.unit === 'celsius' ? Math.round(today.temperature_2m_max[i]) : toF(today.temperature_2m_max[i]);
      const lo = STATE.unit === 'celsius' ? Math.round(today.temperature_2m_min[i]) : toF(today.temperature_2m_min[i]);
      ctx.font = '700 30px Outfit, sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(`${hi}°`, x + 20, y + 172);
      ctx.font = '400 24px Outfit, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillText(`${lo}°`, x + 20, y + 202);
    }
 
    // Footer
    ctx.font = '400 22px Outfit, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.fillText('Live data via Open-Meteo · skycast', 64, H - 48);
 
    canvas.toBlob(blob => resolve(blob), 'image/png');
  });
}
 
function roundRect(ctx, x, y, w, h, r){
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
 
/* ===== UNIT / THEME ===== */
function applyUnitUI(){
  const btn = $('unitBtn');
  [...btn.querySelectorAll('span')].forEach(s=>s.classList.remove('active'));
  btn.children[STATE.unit==='celsius'?0:2].classList.add('active');
}
function toggleUnit(){
  STATE.unit = STATE.unit==='celsius'?'fahrenheit':'celsius';
  localStorage.setItem('sc_unit', STATE.unit);
  applyUnitUI();
  if (STATE.current) render();
}
function applyTheme(){
  document.body.setAttribute('data-theme', STATE.theme);
  const ic = $('themeBtn')?.querySelector('i');
  if (ic) ic.className = STATE.theme==='dark' ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
}
function toggleTheme(){
  STATE.theme = STATE.theme==='dark'?'light':'dark';
  localStorage.setItem('sc_theme', STATE.theme);
  applyTheme();
}
 
/* ===== RECENT SEARCHES ===== */
function pushRecent(loc){
  const key = `${loc.name}|${loc.country||''}`;
  STATE.recent = STATE.recent.filter(r=>`${r.name}|${r.country||''}`!==key);
  STATE.recent.unshift(loc);
  STATE.recent = STATE.recent.slice(0,6);
  localStorage.setItem('sc_recent', JSON.stringify(STATE.recent));
  renderRecent();
}
function renderRecent(){
  const bar = $('recentBar');
  if (!STATE.recent.length){ bar.innerHTML=''; return; }
  bar.innerHTML = STATE.recent.map((r,i)=>
    `<div class="chip" data-i="${i}"><i class="fa-solid fa-clock-rotate-left" style="opacity:.55;margin-right:6px"></i>${r.name}${r.country?`, ${r.country}`:''}</div>`
  ).join('');
  bar.querySelectorAll('.chip').forEach(ch=>ch.addEventListener('click',()=>fetchWeatherByCoords(STATE.recent[+ch.dataset.i])));
}
 
/* ===== UI HELPERS ===== */
function showLoader(b){
  $('loader').classList.toggle('hidden',!b);
  if (b) $('mainContent').classList.add('hidden');
}
function showError(msg, onRetry){
  const e = $('errorBox');
  e.innerHTML = onRetry
    ? `<div>${msg}</div><button class="retry-btn" id="retryBtn">Retry</button>`
    : msg;
  e.classList.remove('hidden');
  if (onRetry) $('retryBtn').addEventListener('click', onRetry);
}
function hideError(){ $('errorBox').classList.add('hidden'); }
 










