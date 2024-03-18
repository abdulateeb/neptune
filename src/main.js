import './style.css'

function fitCanvas(canvas) {
  const parent = canvas.parentElement
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = parent.clientWidth
  const h = parent.clientHeight
  canvas.width = Math.floor(w * dpr)
  canvas.height = Math.floor(h * dpr)
  canvas.style.width = w + 'px'
  canvas.style.height = h + 'px'
  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  return { ctx, w, h, dpr }
}


function mountShell() {
  const app = document.getElementById('app')
  app.innerHTML = `
    <header class="bar">
      <h1>Neptune</h1>
      <div class="meta"><div>Air: <strong id="stat-air">0</strong></div><div>Depth: <strong id="stat-depth">0</strong></div><div>Loot: <strong id="stat-loot">0</strong></div></div>
    </header>
    <div class="stage-wrap">
      <canvas id="stage"></canvas>
      <div class="overlay show" id="overlay">
        <div class="card">
          <h2>Neptune</h2>
          <p>Dive through thermocline layers. Each band changes buoyancy and drag. Loot wreck beacons before air runs out, then surface with control.</p>
          <div class="row">
            <button class="btn" id="btn-start" type="button">Start</button>
          </div>
        </div>
      </div>
    </div>
    <footer class="bar">
      <span id="status">Ready</span>
      <button class="btn" id="btn-reset" type="button">Reset</button>
    </footer>
  `
  return {
    canvas: document.getElementById('stage'),
    overlay: document.getElementById('overlay'),
    status: document.getElementById('status'),
    btnStart: document.getElementById('btn-start'),
    btnReset: document.getElementById('btn-reset'),
    setStat(id, value) {
      const el = document.getElementById(id)
      if (el) el.textContent = String(value)
    }
  }
}

const state = { running: false, x: 120, y: 80, vy: 0, air: 100, loot: 0, wrecks: [], thrust: 0 }
let ui, ctx, W, H
function layerAt(y) {
  const t = y / Math.max(1, H)
  if (t < 0.25) return { buoy: 0.045, drag: 0.02 }
  if (t < 0.55) return { buoy: 0.01, drag: 0.035 }
  return { buoy: -0.02, drag: 0.05 }
}
function reset() {
  state.x = 120; state.y = 70; state.vy = 0; state.air = 100; state.loot = 0; state.thrust = 0
  state.wrecks = []
  for (let i = 0; i < 5; i++) state.wrecks.push({ x: 180 + i * 110 + Math.random() * 40, y: 180 + Math.random() * 220, r: 14, taken: false })
  sync()
}
function sync() {
  ui.setStat('stat-air', Math.max(0, Math.floor(state.air)))
  ui.setStat('stat-depth', Math.floor(state.y))
  ui.setStat('stat-loot', state.loot)
}
function update(dt) {
  if (!state.running) return
  const layer = layerAt(state.y)
  state.vy += layer.buoy * 60 * dt
  state.vy += state.thrust * 90 * dt
  state.vy *= (1 - layer.drag)
  state.y += state.vy * dt * 60
  state.x += 28 * dt
  state.air -= (0.9 + Math.max(0, state.y / H) * 1.4) * dt
  if (state.y < 20) state.y = 20
  if (state.y > H - 20) { state.y = H - 20; state.vy *= -0.3 }
  for (const w of state.wrecks) {
    if (!w.taken && Math.hypot(state.x - w.x, state.y - w.y) < w.r + 10) {
      w.taken = true; state.loot += 1; state.air = Math.min(100, state.air + 8)
    }
  }
  sync()
  if (state.loot >= 4 && state.y < 90) {
    state.running = false
    ui.status.textContent = 'Surfaced with salvage.'
    ui.overlay.classList.add('show')
  } else if (state.air <= 0 || state.x > W + 40) {
    state.running = false
    ui.status.textContent = state.air <= 0 ? 'Air empty.' : 'Drifted past the corridor.'
    ui.overlay.classList.add('show')
  }
}
function draw() {
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, '#3d6f8f'); g.addColorStop(0.25, '#2a5570'); g.addColorStop(0.55, '#1a3a50'); g.addColorStop(1, '#0f2433')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = 'rgba(255,255,255,0.05)'
  ctx.fillRect(0, H * 0.25, W, 2)
  ctx.fillRect(0, H * 0.55, W, 2)
  for (const w of state.wrecks) {
    if (w.taken) continue
    ctx.fillStyle = '#8aa0b0'
    ctx.fillRect(w.x - 12, w.y - 8, 24, 16)
  }
  ctx.fillStyle = '#cfe0ec'
  ctx.beginPath()
  ctx.arc(state.x, state.y, 9, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#7f9aab'
  ctx.fillRect(state.x - 14, state.y - 3, 12, 6)
}
function loop(prev) {
  const now = performance.now()
  update(Math.min(0.05, (now - prev) / 1000))
  draw()
  requestAnimationFrame(() => loop(now))
}
ui = mountShell()
;(() => { const r = fitCanvas(ui.canvas); ctx = r.ctx; W = r.w; H = r.h })()
reset()
window.addEventListener('resize', () => { const r = fitCanvas(ui.canvas); ctx = r.ctx; W = r.w; H = r.h })
window.addEventListener('keydown', (e) => {
  if (e.code === 'ArrowDown' || e.code === 'KeyS') state.thrust = 1
  if (e.code === 'ArrowUp' || e.code === 'KeyW') state.thrust = -1
})
window.addEventListener('keyup', (e) => {
  if (['ArrowDown', 'ArrowUp', 'KeyS', 'KeyW'].includes(e.code)) state.thrust = 0
})
ui.btnStart.addEventListener('click', () => { reset(); state.running = true; ui.overlay.classList.remove('show'); ui.status.textContent = 'W/S or arrows for vertical thrust' })
ui.btnReset.addEventListener('click', () => { reset(); state.running = false; ui.overlay.classList.add('show') })
requestAnimationFrame((t) => loop(t))
void 10;
