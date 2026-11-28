/* Interior en metros, con el ojo en el origen y la proa hacia -Z. */
(function (CH, T) {
  'use strict';
  const formato = (n, d = 1) => n.toFixed(d).replace('.', ',');
  const grados = (a) => String(((Math.round(a) % 360) + 360) % 360).padStart(3, '0') + '°';

  function texto(g, x, y, contenido, tam, color = '#d7f3e8', negrita = false) {
    g.font = (negrita ? '600 ' : '') + tam + 'px Arial';
    g.fillStyle = color;
    g.fillText(contenido, x, y);
  }
  function linea(g, x, y, dx, dy, color) {
    g.strokeStyle = color;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + dx, y + dy);
    g.stroke();
  }
  function circulo(g, x, y, r, color) {
    g.strokeStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    g.stroke();
  }

  function dibujar(g, tipo, sim) {
    const { width: w, height: h } = g.canvas;
    const verde = '#8ce3b9',
      azul = '#83c9dd',
      oro = '#f4ce87';
    if (tipo >= 4) {
      const viento = tipo === 4;
      const valor = viento ? Math.atan2(sim.viento[0], sim.viento[1]) : (sim.P.rumbo_buque * Math.PI) / 180;
      g.fillStyle = '#354344';
      g.fillRect(0, 0, w, h);
      const x = 94,
        y = 88,
        r = 70;
      g.fillStyle = '#0d1d22';
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      circulo(g, x, y, r + 3, '#9caaa3');
      for (let i = 0; i < 72; i++) {
        const a = (i * Math.PI) / 36,
          l = i % 6 === 0 ? 10 : 4;
        linea(
          g,
          x + (r - 4) * Math.sin(a),
          y - (r - 4) * Math.cos(a),
          -l * Math.sin(a),
          l * Math.cos(a),
          '#c8cfc1',
        );
      }
      linea(g, x, y, Math.sin(valor) * 50, -Math.cos(valor) * 50, oro);
      texto(g, 185, 62, viento ? 'ANEMÓMETRO' : 'GIROCOMPÁS', 22, '#d4dacc', true);
      g.fillStyle = '#122328';
      g.fillRect(185, 77, 138, 45);
      texto(g, 195, 109, grados((valor * 180) / Math.PI), 32, verde);
      for (const xx of [8, w - 8])
        for (const yy of [8, h - 8]) {
          circulo(g, xx, yy, 3, '#9da59e');
          linea(g, xx - 2, yy + 1, 4, -2, '#102024');
        }
      return;
    }
    if (tipo === 3) {
      const rumbo = sim.P.rumbo_buque;
      g.fillStyle = '#0c181d';
      g.fillRect(0, 0, w, h);
      for (let i = Math.floor(rumbo - 29); i <= rumbo + 29; i++) {
        const x = w / 2 + ((i - rumbo) * w) / 58;
        linea(g, x, h - 6, 0, i % 5 === 0 ? -18 : -7, '#b1bab4');
        if (i % 10 === 0) {
          g.textAlign = 'center';
          texto(g, x, h - 28, grados(i), 22, '#d2dfd7');
        }
      }
      g.textAlign = 'left';
      linea(g, w / 2, 4, 0, h - 9, oro);
      return;
    }
    g.fillStyle = '#071a21';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#19353c';
    g.fillRect(0, 0, w, 53);
    texto(g, 19, 37, ['METEOROLOGÍA', 'CARTA POLAR', 'NAVEGACIÓN'][tipo], 28, '#dbede8', true);
    g.lineWidth = 2;
    if (tipo === 1) {
      const x = 186,
        y = 199,
        r = 121;
      for (let i = 1; i <= 4; i++) circulo(g, x, y, (r * i) / 4, '#31565b');
      for (let i = 0; i < 72; i++) {
        const a = (i * Math.PI) / 36,
          sen = Math.sin(a),
          cos = -Math.cos(a);
        const l = i % 9 === 0 ? r : i % 3 === 0 ? 12 : 5;
        linea(g, x + (r - l) * sen, y + (r - l) * cos, l * sen, l * cos, '#527877');
      }
      texto(g, x - 7, y - r - 4, 'N', 19, verde, true);
      const [este, norte] = sim.posBuque(sim.t);
      g.fillStyle = verde;
      for (const a of sim.amenazas) {
        if (!a.vuelo) continue;
        const dx = (a.s[0] - este) / 40000,
          dy = (norte - a.s[1]) / 40000;
        if (Math.hypot(dx, dy) <= 1) g.fillRect(x + dx * r - 3, y + dy * r - 3, 6, 6);
      }
      g.save();
      g.translate(x, y);
      g.rotate((sim.P.rumbo_buque * Math.PI) / 180);
      g.fillStyle = '#fbdeb1';
      g.beginPath();
      g.moveTo(0, -9);
      g.lineTo(5, 6);
      g.lineTo(-5, 6);
      g.fill();
      g.restore();
      texto(g, 341, 119, 'RADIO', 22, azul);
      texto(g, 341, 158, '40 km', 38);
      texto(g, 341, 222, 'DISPONIBLES', 21, azul);
      texto(g, 341, 263, sim.inventario, 43, oro);
      texto(g, 341, 291, 'interceptores', 20);
    } else {
      const velocidad = (Math.hypot(...sim.velBuque) * 3600) / 1852;
      const v = sim.viento;
      const filas =
        tipo === 0
          ? [
              ['Viento inst.', formato(Math.hypot(...v)) + ' m/s'],
              ['Hacia', grados((Math.atan2(v[0], v[1]) * 180) / Math.PI)],
              ['Ola Hs', formato(sim.Hs, 2) + ' m'],
              ['Periodo', formato(sim.P.T_ola) + ' s'],
            ]
          : [
              ['Rumbo', grados(sim.P.rumbo_buque)],
              ['Velocidad', formato(velocidad) + ' kn'],
              ['Tiempo', formato(sim.t) + ' s'],
            ];
      filas.forEach(([k, val], i) => {
        const y = 94 + i * (tipo === 0 ? 55 : 65);
        texto(g, 22, y, k, 29, azul);
        texto(g, 235, y + 3, val, 43, i === 0 ? oro : '#d9f7ee', true);
        linea(g, 22, y + 17, w - 44, 0, '#25444a');
      });
    }
  }

  CH.crearPuente = function () {
    const grupo = new T.Group();
    grupo.scale.setScalar(0.001);
    grupo.visible = false;
    const color = (c, rug = 0.65, metal = 0.26) =>
      new T.MeshStandardMaterial({ color: c, roughness: rug, metalness: metal });
    const consola = color(0x29353a),
      goma = color(0x11191d, 0.83, 0.04),
      borde = color(0x617074, 0.38, 0.53);
    const techo = color(0x485457),
      laton = color(0x9d825e, 0.42, 0.5);
    const lampara = new T.MeshBasicMaterial({ color: 0xf7dbb1 });
    const pantallas = [];
    const lotes = new Map();
    function pieza(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
      geo.rotateX(rx);
      geo.rotateY(ry);
      geo.rotateZ(rz);
      geo.translate(x, y, z);
      const plana = geo.index ? geo.toNonIndexed() : geo;
      if (!lotes.has(mat)) lotes.set(mat, { pos: [], nor: [] });
      const lote = lotes.get(mat);
      lote.pos.push(...plana.attributes.position.array);
      lote.nor.push(...plana.attributes.normal.array);
      if (geo !== plana) plana.dispose();
      geo.dispose();
    }
    const caja = (m, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) =>
      pieza(new T.BoxGeometry(w, h, d), m, x, y, z, rx, ry, rz);
    // Ventanales inclinados, juntas y montantes orientados hacia el exterior.
    caja(techo, 0, 0.97, -1.0, 16, 0.17, 4);
    caja(goma, 0, 0.82, -2.56, 15, 0.16, 0.18);
    caja(consola, 0, -1.06, -2.56, 15, 0.45, 0.3);
    for (const x of [-6, -3.5, -1.28, 1.28, 3.5, 6]) {
      caja(borde, x, -0.01, -2.64, 0.095, 1.88, 0.13, -0.13);
      caja(goma, x, -0.01, -2.56, 0.048, 1.88, 0.045, -0.13);
    }
    for (const x of [-2.1, 0, 2.1]) {
      caja(goma, x, 0.85, -1.95, 0.68, 0.08, 0.34);
      caja(lampara, x, 0.801, -1.95, 0.49, 0.016, 0.19);
      for (let i = 0; i < 9; i++) caja(goma, x + 0.54 + i * 0.031, 0.878, -1.94, 0.014, 0.008, 0.27);
    }
    // Consolas de frente inclinado, bastidores metálicos y monitores con visera.
    caja(consola, 0, -1.25, -1.84, 10, 0.8, 1.06, -0.16);
    caja(borde, 0, -0.858, -1.88, 10, 0.065, 1.04, -0.16);
    caja(goma, 0, -0.82, -1.78, 9.8, 0.047, 0.76, -0.16);
    caja(laton, 0, -0.905, -1.32, 9.8, 0.011, 0.025);
    function pantalla(x, y, z, w, h, rx, ry, ancho, alto) {
      const cv = document.createElement('canvas');
      cv.width = ancho;
      cv.height = alto;
      const mapa = new T.CanvasTexture(cv);
      mapa.colorSpace = T.SRGBColorSpace;
      mapa.anisotropy = 4;
      const malla = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({ map: mapa, toneMapped: false }),
      );
      malla.rotation.set(rx, ry, 0, 'YXZ');
      malla.position.set(x, y, z);
      grupo.add(malla);
      pantallas.push({ g: cv.getContext('2d'), mapa });
    }
    for (let i = 0; i < 3; i++) {
      const x = [-1.53, -0.48, 1.05][i],
        y = -0.53,
        z = -2.22 + Math.abs(x) * 0.105;
      const ang = -x * 0.16;
      caja(consola, x, -0.76, z - 0.08, 0.18, 0.26, 0.12);
      caja(goma, x, y, z, 1.02, 0.63, 0.095, -0.14, ang);
      caja(borde, x, y + 0.318, z - 0.012, 1.045, 0.025, 0.14, -0.14, ang);
      pantalla(
        x + 0.055 * Math.sin(ang),
        y + 0.008,
        z + 0.055 * Math.cos(ang),
        0.963,
        0.566,
        -0.14,
        ang,
        560,
        340,
      );
      for (let j = 0; j < 6; j++) {
        caja(goma, x - 0.38 + j * 0.09, -0.795, -1.61, 0.075, 0.04, 0.11, -0.16);
        caja(j % 3 === 0 ? laton : borde, x - 0.38 + j * 0.09, -0.771, -1.61, 0.056, 0.012, 0.079, -0.16);
      }
    }
    caja(goma, 0, 0.695, -2.46, 1.72, 0.19, 0.13);
    pantalla(0, 0.692, -2.389, 1.64, 0.142, 0, 0, 760, 67);
    for (const [x, ang] of [
      [-0.91, 0.13],
      [1.2, -0.17],
    ]) {
      caja(consola, x, -0.713, -1.52, 0.61, 0.24, 0.075, -0.67, ang);
      pantalla(x + 0.033 * Math.sin(ang), -0.684, -1.476, 0.57, 0.21, -0.67, ang, 360, 166);
    }
    // Aro de gobierno, radios y cubo, delante de la mesa central.
    const radio = 0.185,
      ejeY = -0.67,
      ejeZ = -1.25;
    caja(consola, 0, -0.8, -1.39, 0.28, 0.26, 0.31, -0.36);
    pieza(new T.TorusGeometry(radio, 0.022, 10, 48), goma, 0, ejeY, ejeZ, -0.34);
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * Math.PI) / 3;
      caja(borde, 0.098 * Math.sin(a), ejeY + 0.098 * Math.cos(a), ejeZ, 0.028, 0.208, 0.026, 0, 0, -a);
    }
    pieza(new T.SphereGeometry(0.054, 12, 8), consola, 0, ejeY, ejeZ);
    for (const x of [0.43, 0.52]) {
      caja(goma, x, -0.788, -1.56, 0.065, 0.055, 0.29);
      caja(borde, x, -0.685, -1.56, 0.025, 0.19, 0.028, -0.27);
      pieza(new T.SphereGeometry(0.04, 12, 8), laton, x, -0.588, -1.585);
    }
    for (const [mat, l] of lotes) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(l.pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(l.nor, 3));
      grupo.add(new T.Mesh(g, mat));
    }
    let ultimaSim, ultimoT;
    return {
      grupo,
      actualizar(sim) {
        if (sim === ultimaSim && sim.t === ultimoT) return;
        pantallas.forEach(({ g, mapa }, i) => {
          dibujar(g, i, sim);
          mapa.needsUpdate = true;
        });
        ultimaSim = sim;
        ultimoT = sim.t;
      },
    };
  };
})(window.CH, window.THREE);
