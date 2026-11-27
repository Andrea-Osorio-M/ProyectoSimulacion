/* verificar.js — Suite de verificación integral (Pruebas 1 a 20 de la rúbrica) */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const CH = require('./cargar.js');

const RAIZ = path.join(__dirname, '..');
const existe = (f) => fs.existsSync(path.join(RAIZ, f));

// 1. Entregables independientes y configuración externa
for (const f of [
  'index.html', 'Ejecutar_Batalla_Naval.bat', 'config.json',
  'LEEME.md', 'LEEME.pdf', 'Documento_Referencia_Batalla_Naval.pdf',
  'SUSTENTACION.md', 'SUSTENTACION.pdf',
  'js/vendor/three.bundle.js', 'js/rng.js', 'js/config.js', 'js/fisica.js',
  'js/motor.js', 'js/montecarlo.js', 'js/escena3d.js', 'js/render.js',
  'js/graficos.js', 'js/interfaz.js',
]) {
  assert(existe(f), `Falta archivo requerido: ${f}`);
}
const cfg = JSON.parse(fs.readFileSync(path.join(RAIZ, 'config.json'), 'utf8'));
assert.strictEqual(Object.keys(cfg).length, CH.config.PARAMETROS.length, 'config.json debe contener todos los parámetros');

// 2-5. Simulación completa, N_a variable, modo det vs est, reproducibilidad por semilla
const s1 = new CH.Simulacion({ modo: 'estocastico', semilla: 20261120, N_a: 10 }, { registrar: true });
const r1 = s1.correr();
const s2 = new CH.Simulacion({ modo: 'estocastico', semilla: 20261120, N_a: 10 }, { registrar: true });
const r2 = s2.correr();
assert.deepStrictEqual(r1, r2, 'La misma semilla debe producir resultados idénticos');

const sNa5 = new CH.Simulacion({ modo: 'estocastico', semilla: 20261120, N_a: 5 }).correr();
assert.strictEqual(sNa5.N_a, 5);

const d10 = new CH.Simulacion({ modo: 'deterministico', N_a: 10 }, { registrar: true }).correr();
assert.strictEqual(d10.falsasAlarmas, 0);
assert.strictEqual(d10.sobrevive, true);

// 6-7. Máquina de estados explícita, fallo y re-enganche (ENG -> FAL -> ENG)
assert(Array.isArray(CH.TRANSICIONES) && CH.TRANSICIONES.length >= 18, 'Tabla CH.TRANSICIONES debe estar definida');
const trans = new Set();
for (const a of s1.amenazas) for (const h of a.historial) trans.add(`${h.de}->${h.a}[${h.evento}]`);
assert(trans.has('ESP->ND[LANZAMIENTO]'));
assert(trans.has('ND->RAS[DETECCION_INICIAL]'));
assert(trans.has('RAS->EVA[CONFIRMACION_TRACK]'));
assert(trans.has('EVA->ENG[ASIGNACION_INTERCEPTOR]'));
assert(trans.has('ENG->FAL[FALLO_INTERCEPTOR]'), 'Debe observarse transición ENG -> FAL en la corrida demo');
assert(trans.has('FAL->ENG[REENGANCHE]'), 'Debe observarse transición FAL -> ENG (re-enganche) en la corrida demo');
assert(trans.has('ENG->NEU[INTERCEPCION_EXITOSA]'));

// 8-10. Trayectorias balísticas y rasantes con gravedad y arrastre
const bal = s1.amenazas.find((a) => a.tipo === 'balistica');
const ras = s1.amenazas.find((a) => a.tipo === 'rasante');
assert(bal && ras);
assert(Math.max(...bal.rastro.map((p) => p[2])) > 2000, 'La trayectoria balística debe describir arco vertical');
const zRasProm = ras.rastro.reduce((acc, p) => acc + p[2], 0) / ras.rastro.length;
assert(Math.abs(zRasProm - cfg.h_ras) < 0.5, 'La trayectoria rasante debe estabilizarse alrededor de h_ras');

// 11-16. Resultados reales en resultados/ (MC N>=100, N_a=5,10,20, IC, sensibilidad, validación)
const mc = JSON.parse(fs.readFileSync(path.join(RAIZ, 'resultados', 'montecarlo_resumen.json'), 'utf8'));
assert.deepStrictEqual(mc.map((m) => m.N_a), [5, 10, 20]);
for (const m of mc) {
  assert(m.n >= 100, 'Monte Carlo debe tener N >= 100');
  assert(m.ic_lo >= 0 && m.ic_hi <= 1 && m.ic_lo < m.ic_hi, 'IC de Wilson válido');
}
const valRes = JSON.parse(fs.readFileSync(path.join(RAIZ, 'resultados', 'validacion_resumen.json'), 'utf8'));
assert(valRes.arrastre.orden_rk4 > 3.9 && valRes.arrastre.orden_euler < 1.1);

// 17-19. Coherencia DOM index.html <-> interfaz.js
const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
const iz = fs.readFileSync(path.join(RAIZ, 'js', 'interfaz.js'), 'utf8');
const ids = [...new Set([...iz.matchAll(/\$\('#([a-zA-Z0-9_-]+)'\)/g)].map((m) => m[1]))];
const faltantes = ids.filter((id) => !html.includes(`id="${id}"`));
assert.strictEqual(faltantes.length, 0, `IDs faltantes en index.html: ${faltantes.join(', ')}`);

console.log('VERIFICACION INTEGRAL OK');
console.log(' - Parametros en config.json:', Object.keys(cfg).length);
console.log(' - Corrida demo 20261120: neu=' + r1.neutralizadas + ', fallos=' + r1.capturasFallidas + ', reenganches=' + r1.reenganches + ', sobrevive=' + r1.sobrevive);
console.log(' - Transiciones FSM observadas:', [...trans].join(', '));
console.log(' - Monte Carlo N=' + mc[0].n + ':', mc.map((m) => `N_a=${m.N_a}:${(m.supervivencia * 100).toFixed(1)}%`).join(' | '));
console.log(' - Validacion orden RK4=' + valRes.arrastre.orden_rk4.toFixed(3) + ', Euler=' + valRes.arrastre.orden_euler.toFixed(3));
console.log(' - IDs de interfaz verificados:', ids.length, '(0 faltantes)');
