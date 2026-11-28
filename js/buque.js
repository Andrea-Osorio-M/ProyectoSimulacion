/* Buque conceptual. Las coordenadas locales de construcción están en metros.
 * La geometría fija se reúne por acabado para reducir llamadas de dibujo. */
(function (CH, T) {
  'use strict';
  CH.crearBuque = function () {
    const grupo = new T.Group();
    const modelo = new T.Group();
    modelo.scale.setScalar(0.001);
    grupo.add(modelo);
    const acabados = {
      casco: [0x788992, 0.45, 0.34],
      acero: [0xb2b9ba, 0.56, 0.24],
      claro: [0xc6cdcb, 0.48, 0.22],
      sombra: [0x5a6972, 0.72, 0.17],
      cubierta: [0x485454, 0.85, 0.09],
      pista: [0x343e43, 0.91, 0.055],
      baliza: [0xc5a35f, 0.85, 0.04],
      oscuro: [0x26343b, 0.64, 0.17],
      negro: [0x17242a, 0.76, 0.09],
      cristal: [0x214858, 0.2, 0.45],
      marca: [0xdee0d6, 0.86, 0.03],
      oxido: [0x7a4037, 0.84, 0.14],
      rescate: [0xd9793a, 0.65, 0.1],
      luz: [0xffcd91, 0.42, 0.1],
      babor: [0xc62c23, 0.24, 0.08],
      estribor: [0x17894f, 0.24, 0.08],
    };
    const lotes = new Map();
    function agregar(geo, material, x = 0, y = 0, z = 0) {
      geo.translate(x, y, z);
      const plana = geo.index ? geo.toNonIndexed() : geo;
      if (!lotes.has(material)) lotes.set(material, { pos: [], normal: [] });
      const lote = lotes.get(material);
      for (const v of plana.attributes.position.array) lote.pos.push(v);
      for (const v of plana.attributes.normal.array) lote.normal.push(v);
      if (plana !== geo) plana.dispose();
      geo.dispose();
    }
    function caja(x, y, z, ancho, alto, largo, mat) {
      agregar(new T.BoxGeometry(ancho, alto, largo), mat, x, y, z);
    }
    function barra(a, b, r, mat) {
      const inicio = new T.Vector3(...a),
        fin = new T.Vector3(...b);
      const eje = fin.clone().sub(inicio);
      const geo = new T.CylinderGeometry(r, r, eje.length(), 6);
      geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), eje.normalize()));
      const c = inicio.lerp(fin, 0.5);
      agregar(geo, mat, c.x, c.y, c.z);
    }
    function parche(puntos, mat) {
      const pos = [];
      for (let i = 1; i < puntos.length - 1; i++) pos.push(...puntos[0], ...puntos[i], ...puntos[i + 1]);
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geo.computeVertexNormals();
      agregar(geo, mat);
    }
    function contorno(w, y, proa, popa, chaflan) {
      const c = Math.min(chaflan, w * 0.8);
      return [
        [-w + c, y, proa],
        [-w, y, proa + c],
        [-w, y, popa - c],
        [-w + c, y, popa],
        [w - c, y, popa],
        [w, y, popa - c],
        [w, y, proa + c],
        [w - c, y, proa],
      ];
    }
    function costados(a, b, mat) {
      a.forEach((p, i) => {
        const j = (i + 1) % a.length;
        parche([p, a[j], b[j], b[i]], mat);
      });
    }
    function bloque(w1, w2, y1, y2, z1, z2, ret, mat, techo = 'cubierta') {
      const a = contorno(w1, y1, z1, z2, 1.6),
        b = contorno(w2, y2, z1 + ret, z2 - ret, 1.6);
      costados(a, b, mat);
      parche(b, techo);
    }
    // Cuadernas con arrufo en proa, pantoque y espejo de popa.
    const estaciones = [
      [-77, 0.14, 8.15],
      [-72, 1.7, 7.85],
      [-65, 3.75, 7.38],
      [-54, 5.9, 6.8],
      [-40, 7.65, 6.43],
      [-22, 8.85, 6.25],
      [0, 9.42, 6.15],
      [23, 9.34, 6.05],
      [46, 8.9, 5.87],
      [64, 8.42, 5.72],
      [72, 7.93, 5.65],
      [74, 7.5, 5.6],
    ];
    const curva = new T.CatmullRomCurve3(estaciones.map(([z, w, h]) => new T.Vector3(z, w, h)));
    const secciones = curva.getPoints((estaciones.length - 1) * 4).map((p) => p.toArray());
    function seccion([z, w, h]) {
      return [
        [-w, h, z],
        [-w * 0.94, 0.72, z * 0.982],
        [-w * 0.92, -0.45, z * 0.976],
        [-w * 0.74, -3.1, z * 0.956],
        [0, -4.6, z * 0.91],
        [w * 0.74, -3.1, z * 0.956],
        [w * 0.92, -0.45, z * 0.976],
        [w * 0.94, 0.72, z * 0.982],
        [w, h, z],
      ];
    }
    for (let i = 1; i < secciones.length; i++) {
      const a = seccion(secciones[i - 1]),
        b = seccion(secciones[i]);
      for (let j = 0; j < 8; j++)
        parche(
          [a[j], b[j], b[j + 1], a[j + 1]],
          ['casco', 'oscuro', 'oxido', 'oxido', 'oxido', 'oxido', 'oscuro', 'casco'][j],
        );
      parche([a[0], b[0], b[8], a[8]], 'cubierta');
      for (const k of [0, 8]) {
        const ini = a[k],
          fin = b[k];
        const n = Math.ceil((fin[2] - ini[2]) / 2.6);
        for (let j = 0; j < n; j++) {
          const f = j / n,
            x = ini[0] * (1 - f) + fin[0] * f,
            y = ini[1] * (1 - f) + fin[1] * f,
            z = ini[2] * (1 - f) + fin[2] * f;
          barra([x, y, z], [x, y + 0.95, z], 0.062, 'claro');
        }
        for (const dy of [0.48, 0.95])
          barra([ini[0], ini[1] + dy, ini[2]], [fin[0], fin[1] + dy, fin[2]], 0.055, 'claro');
      }
    }
    const espejo = seccion(secciones.at(-1));
    for (let i = 0; i < 4; i++) {
      parche(
        [espejo[i], espejo[8 - i], espejo[7 - i], espejo[i + 1]],
        ['casco', 'oscuro', 'oxido', 'oxido'][i],
      );
    }
    const bulbo = new T.SphereGeometry(1, 24, 12).scale(1.65, 1.35, 6.4);
    agregar(bulbo, 'oxido', 0, -2.9, -69.8);
    for (const s of [-1, 1]) {
      barra([s * 3.5, -3.2, 50], [s * 3.9, -4.1, 63], 0.32, 'sombra');
      for (let i = 0; i < 4; i++) {
        const pala = new T.SphereGeometry(1, 10, 6)
          .scale(0.38, 0.95, 0.16)
          .rotateY(0.52)
          .translate(0.17, 0.78, 0)
          .rotateZ((i * Math.PI) / 2);
        agregar(pala, 'sombra', s * 3.9, -4.1, 63);
      }
      caja(s * 4.3, -3.65, 66, 0.31, 3, 3.4, 'oxido');
    }
    // Hangar, crujía, puente con alerones y banda continua de cristales.
    bloque(8.4, 7.9, 6.1, 11.5, -32, 42, 1, 'acero');
    bloque(7.5, 6, 11.5, 15, -30, 8, 1.7, 'acero');
    bloque(7.6, 8.1, 15, 17.1, -29, -12, -0.45, 'sombra');
    const ventanas = [];
    acabados.vidrioPuente = acabados.cristal;
    acabados.marcoPuente = acabados.acero;
    bloque(8.1, 7.9, 17.1, 19, -29.5, -11.5, 0.35, 'vidrioPuente');
    bloque(8.15, 7.95, 19, 19.55, -29.6, -11.4, 0.15, 'claro');
    for (const s of [-1, 1]) {
      caja(s * 8.18, 16.42, -18, 2.4, 0.32, 7, 'sombra');
      barra([s * 9.3, 16.55, -21.4], [s * 9.3, 17.48, -21.4], 0.068, 'claro');
      barra([s * 9.3, 16.55, -14.6], [s * 9.3, 17.48, -14.6], 0.068, 'claro');
      barra([s * 9.3, 17.48, -21.4], [s * 9.3, 17.48, -14.6], 0.065, 'claro');
      caja(s * 9.25, 16.68, -21.12, 0.46, 0.43, 0.7, s < 0 ? 'babor' : 'estribor');
    }
    for (let x = -6; x <= 6; x += 1.5) {
      caja(x, 18.02, -29.28, 0.19, 1.9, 0.6, 'marcoPuente');
      caja(x, 18.02, -11.65, 0.19, 1.9, 0.6, 'acero');
    }
    for (const s of [-1, 1]) {
      for (let z = -27; z < -13; z += 1.85) caja(s * 8, 18, z, 0.4, 1.92, 0.17, 'acero');
      for (let z = -27; z < 37; z += 4.15) {
        caja(s * 8.18, 9.7, z, 0.28, 0.82, 1.28, 'oscuro');
        caja(s * 8.27, 10.15, z, 0.26, 0.1, 1.45, 'claro');
      }
      for (const z of [-24, -5, 23, 36]) {
        caja(s * 8.23, 8.2, z, 0.3, 2.4, 1.28, 'sombra');
        caja(s * 8.4, 8.95, z, 0.12, 0.4, 0.57, 'cristal');
        caja(s * 8.38, 10.66, z, 0.18, 0.17, 0.53, 'luz');
      }
      for (let z = 11; z <= 24; z += 1.1) caja(s * 7.97, 10.1, z, 0.34, 1.45, 0.39, 'oscuro');
    }
    // Mástil facetado, paneles pasivos, vergas, domos y antenas.
    bloque(4.3, 2, 19.5, 29, -23, -13, 1.8, 'acero');
    bloque(2.3, 2, 28.8, 31, -21.3, -15, 0.45, 'sombra');
    bloque(1.9, 0.75, 31, 36, -20.3, -16.6, 0.75, 'claro');
    for (const s of [-1, 1]) {
      parche(
        [
          [s * 3.48, 23.1, -19.9],
          [s * 3.48, 23.1, -16.2],
          [s * 2.75, 26.1, -16.2],
          [s * 2.75, 26.1, -19.9],
        ],
        'sombra',
      );
      barra([s * 1.3, 27, -18.6], [s * 6.2, 30, -18.6], 0.16, 'sombra');
      barra([0, 30, -18.6], [s * 6.4, 30, -18.6], 0.17, 'acero');
      barra([s * 6.15, 30, -18.6], [s * 6.15, 33, -18.6], 0.08, 'claro');
      barra([0, 36, -18.6], [s * 6, 20, -9], 0.034, 'oscuro');
      barra([s * 4, 14.9, 2], [s * 4, 17.1, 2], 0.52, 'sombra');
      agregar(new T.SphereGeometry(1.34, 20, 12), 'marca', s * 4, 17.8, 2);
    }
    barra([0, 34, -18.5], [0, 42.7, -18.5], 0.13, 'oscuro');
    // Dos conductos de escape inclinados y celosías.
    for (const z of [6, 14]) {
      bloque(3.3, 2.5, 11.5, 21, z - 3, z + 3, 0.65, 'acero');
      bloque(2.6, 2.48, 21, 21.9, z - 2.5, z + 2.5, 0.1, 'negro', 'negro');
      for (const s of [-1, 1]) {
        const placa = new T.BoxGeometry(0.16, 3.76, 3.38).rotateZ(s * 0.083);
        agregar(placa, 'negro', s * 2.81, 18.38, z);
        for (let y = 16.6; y < 20.1; y += 0.63)
          caja(s * (3.44 - (y - 11.5) * 0.085), y, z, 0.18, 0.16, 3.44, 'sombra');
      }
    }
    // Puerta enrollable del hangar y plataforma de vuelo.
    caja(0, 8.8, 41.55, 10.8, 4.7, 0.45, 'oscuro');
    for (let y = 6.6; y < 11; y += 0.42) caja(0, y, 41.83, 10.2, 0.24, 0.13, 'sombra');
    function pista(geo, x, z, material = 'marca', elevacion = 0.035) {
      geo.rotateX(-Math.PI / 2).translate(x, 0, z);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const zz = p.getZ(i),
          j = secciones.findIndex((e) => e[0] >= zz);
        const [a, , ha] = secciones[j - 1],
          [b, , hb] = secciones[j];
        p.setY(i, ha + ((hb - ha) * (zz - a)) / (b - a) + elevacion);
      }
      agregar(geo, material);
    }
    pista(new T.PlaneGeometry(14.2, 27.9, 1, 16), 0, 57.7, 'pista', 0.018);
    for (const x of [-4.3, 0, 4.3]) {
      for (const z of [49.4, 53.4, 60.2, 64.4, 68.4]) {
        pista(new T.RingGeometry(0.13, 0.22, 10), x, z, 'sombra');
      }
    }
    for (let x = -5; x <= 5; x += 0.65) {
      pista(new T.PlaneGeometry(0.25, 1.05).rotateZ(-0.55), x, 44.52, 'baliza');
    }
    pista(new T.RingGeometry(4.88, 5.15, 80), 0, 56.7);
    for (const x of [-1.2, 1.2]) pista(new T.PlaneGeometry(0.44, 3.8), x, 56.7);
    pista(new T.PlaneGeometry(2.65, 0.44), 0, 56.7);
    for (const x of [-6.65, 6.65]) pista(new T.PlaneGeometry(0.18, 24, 1, 10), x, 58.5);
    for (const z of [46.5, 70.5]) pista(new T.PlaneGeometry(13.5, 0.18), 0, z);
    for (const z of [45, 48.6, 64.1, 67, 69.8, 72.5]) pista(new T.PlaneGeometry(0.23, 1.7), 0, z);
    for (const s of [-1, 1]) {
      for (let z = 47; z <= 70; z += 3) {
        caja(s * 6.98, 5.94 - (z - 47) * 0.009, z, 0.17, 0.14, 0.33, 'luz');
      }
      // Paneles de ventilación sobre el hangar y guías de la puerta.
      for (const z of [25.8, 32.8]) {
        const placa = new T.BoxGeometry(0.17, 2.16, 4.1).rotateZ(s * 0.09);
        agregar(placa, 'sombra', s * 8.19, 9.34, z);
        for (let k = 0; k < 7; k++) {
          const y = 8.51 + k * 0.28;
          caja(s * (8.29 - (y - 9.34) * 0.09), y, z, 0.16, 0.095, 3.84, 'acero');
        }
      }
      caja(s * 5.52, 8.6, 41.73, 0.23, 4.45, 0.28, 'acero');
      caja(s * 5.53, 11.02, 41.85, 0.62, 0.25, 0.31, 'luz');
      for (const z of [46, 52, 58, 64, 69]) {
        // Redes abatibles con puntales triangulados en el borde de popa.
        const w = secciones.find((e) => e[0] >= z)[1];
        const y = 5.87 - (z - 46) * 0.009;
        barra([s * w, y, z], [s * (w + 0.75), y + 0.15, z + 1.65], 0.068, 'sombra');
        barra([s * (w + 0.75), y + 0.15, z + 1.65], [s * (w + 0.55), y + 0.15, z + 4.35], 0.059, 'acero');
        barra([s * (w + 0.55), y + 0.15, z + 4.35], [s * (w - 0.12), y, z + 4.6], 0.057, 'sombra');
      }
    }
    // Escotillas enrasadas y maniobra de proa.
    for (const z of [-40, -45]) {
      caja(0, 6.73, z, 7.3, 0.55, 4.45, 'oscuro');
      for (let x = -2.65; x < 3; x += 1.76)
        for (const dz of [-1, 1]) caja(x, 7.05, z + dz, 1.52, 0.19, 1.69, 'sombra');
    }
    bloque(2.5, 1.8, 7, 9.9, -59, -52, 0.8, 'claro');
    for (const s of [-1, 1]) {
      barra([s * 1.9, 7.3, -62], [s * 1.3, 7.96, -70], 0.16, 'negro');
      for (const z of [-62, -50, 51, 69])
        agregar(
          new T.CylinderGeometry(0.35, 0.45, 0.8, 10),
          'oscuro',
          s * (z < -55 ? 2.4 : 5.3),
          z < 0 ? 7.48 : 6.34,
          z,
        );
      // Balsas salvavidas con cinchas y pescantes.
      for (const z of [-5, -1, 3, 27, 31]) {
        const b = new T.CylinderGeometry(0.68, 0.68, 2.25, 12).rotateX(Math.PI / 2);
        agregar(b, 'marca', s * 7.25, 12.16, z);
        for (const d of [-0.65, 0.65])
          agregar(
            new T.CylinderGeometry(0.71, 0.71, 0.15, 12).rotateX(Math.PI / 2),
            'sombra',
            s * 7.25,
            12.16,
            z + d,
          );
      }
      const cx = s * 7.65;
      for (const costado of [-1, 1]) {
        const x = cx + costado * 0.81;
        barra([x, 12.63, 14.55], [x, 12.56, 20.95], 0.32, 'oscuro');
        barra([x, 12.63, 14.55], [cx, 12.94, 13.42], 0.33, 'oscuro');
      }
      agregar(new T.SphereGeometry(1, 24, 12).scale(0.99, 0.45, 3.9), 'rescate', cx, 12.21, 17.35);
      caja(cx, 12.78, 16.98, 0.95, 0.8, 0.95, 'claro');
      caja(cx, 13.29, 16.78, 0.88, 0.4, 0.19, 'cristal');
      caja(cx, 12.73, 21.12, 0.62, 0.91, 0.55, 'negro');
      for (const z of [14.8, 20.7]) barra([s * 6, 12, z], [s * 8.2, 15.2, z], 0.14, 'claro');
    }
    // Contramaestre, escalas, cornisas y segundo mástil de comunicaciones.
    bloque(5.3, 4.4, 11.5, 15.3, 24, 38, 0.8, 'acero');
    bloque(3.6, 2.45, 15.3, 21.9, 25.2, 33, 1.1, 'acero');
    bloque(2.5, 2.8, 21.9, 22.45, 26, 32.1, -0.23, 'sombra');
    agregar(new T.SphereGeometry(1.68, 24, 16), 'marca', 0, 23.4, 29);
    for (const s of [-1, 1]) {
      barra([s * 2.1, 14.8, 34.8], [s * 0.55, 24.2, 34], 0.17, 'claro');
      barra([s * 2.1, 14.8, 32.4], [s * 0.55, 24.2, 34], 0.17, 'acero');
      barra([s * 2.1, 16, 34.5], [-s * 1.1, 21, 34.2], 0.11, 'sombra');
      barra([s * 0.6, 23.3, 34], [s * 3.4, 24.7, 34], 0.1, 'sombra');
      barra([s * 3.4, 24.7, 34], [s * 3.4, 26.4, 34], 0.07, 'claro');
      for (const z of [-23, 35]) {
        for (const dz of [0, 0.78])
          barra([s * 8.36, 6.45, z + dz], [s * 8.02, 11.85, z + dz], 0.057, 'claro');
        for (let j = 0; j < 15; j++) {
          const x = s * (8.36 - (0.34 * j) / 14),
            y = 6.55 + j * 0.365;
          barra([x, y, z], [x, y, z + 0.78], 0.055, 'claro');
        }
      }
      for (const z of [-16, 30]) {
        const aro = new T.TorusGeometry(0.48, 0.12, 8, 22).rotateY(Math.PI / 2);
        agregar(aro, 'rescate', s * 8.45, 9.2, z);
      }
      for (let z = -30; z < 37; z += 3.25) caja(s * 7.85, 11.52, z, 0.36, 0.25, 2.96, 'claro');
    }
    barra([0, 24, 34], [0, 29, 34], 0.085, 'oscuro');
    caja(0, 24.4, 34, 6.7, 0.27, 0.45, 'acero');
    // Marcas pintadas que siguen el abanico de las cuadernas de proa.
    function puntoCostado(z, y, signo) {
      const i = secciones.findIndex((e) => e[0] >= z);
      const a = secciones[Math.max(0, i - 1)],
        b = secciones[Math.max(0, i)];
      const f = (z - a[0]) / (b[0] - a[0] || 1),
        w = a[1] + f * (b[1] - a[1]),
        h = a[2] + f * (b[2] - a[2]);
      const nivel = (y - 0.72) / (h - 0.72);
      return [signo * (w * (0.94 + 0.06 * nivel) + 0.065), y, z * (0.982 + 0.018 * nivel)];
    }
    const cv = document.createElement('canvas');
    cv.width = 384;
    cv.height = 160;
    const tinta = cv.getContext('2d');
    tinta.fillStyle = '#e9ece7';
    tinta.font = '600 112px Arial';
    tinta.textAlign = 'center';
    tinta.fillText('BN', 192, 122);
    const rotulo = new T.CanvasTexture(cv);
    rotulo.colorSpace = T.SRGBColorSpace;
    const pintura = new T.MeshBasicMaterial({
      map: rotulo,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      opacity: 0.85,
    });
    for (const s of [-1, 1]) {
      const iz = s > 0 ? -47 : -54,
        der = s > 0 ? -54 : -47;
      const pts = [
        puntoCostado(iz, 5.95, s),
        puntoCostado(der, 5.95, s),
        puntoCostado(der, 2.85, s),
        puntoCostado(iz, 2.85, s),
      ];
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pts.flat(), 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
      geo.setIndex([0, 1, 2, 0, 2, 3]);
      modelo.add(new T.Mesh(geo, pintura));
      for (let j = 0; j < 6; j++) {
        const h = 1.12 + j * 0.39,
          z = -60.8;
        parche(
          [
            puntoCostado(z, h, s),
            puntoCostado(z + 0.56, h, s),
            puntoCostado(z + 0.56, h + 0.09, s),
            puntoCostado(z, h + 0.09, s),
          ],
          'marca',
        );
      }
      const ancla = puntoCostado(-64.5, 4.8, s);
      agregar(new T.SphereGeometry(1, 12, 10).scale(0.32, 0.7, 0.93), 'oscuro', ...ancla);
      barra([ancla[0] + s * 0.25, 5.15, -63.95], [ancla[0] + s * 0.25, 3.8, -63.95], 0.115, 'sombra');
      for (const z of [-56, -36, 9, 39, 63, 69]) {
        const boca = puntoCostado(z, 4.68, s);
        agregar(new T.SphereGeometry(1, 12, 8).scale(0.09, 0.22, 0.59), 'negro', ...boca);
        barra(
          [boca[0], boca[1] + 0.23, boca[2] - 0.55],
          [boca[0], boca[1] + 0.23, boca[2] + 0.55],
          0.055,
          'acero',
        );
      }
    }
    const antena = new T.Group();
    antena.position.set(0, 36.1, -18.5);
    modelo.add(antena);
    const radar = new T.Mesh(
      new T.BoxGeometry(5.8, 0.88, 0.54),
      new T.MeshStandardMaterial({ color: 0x536068 }),
    );
    antena.add(radar);
    for (const [nombre, lote] of lotes) {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(lote.pos, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(lote.normal, 3));
      const [color, roughness, metalness] = acabados[nombre];
      const mat = new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide });
      mat.envMapIntensity = ['cristal','vidrioPuente'].includes(nombre) ? 1.15 : 0.36;
      if (nombre === 'casco' || nombre === 'acero' || nombre === 'cubierta') {
        mat.onBeforeCompile = (shader) => {
          shader.vertexShader =
            'varying vec3 pieza;\n' +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\n pieza=position;',
            );
          shader.fragmentShader =
            'varying vec3 pieza;\n' +
            shader.fragmentShader.replace(
              '#include <color_fragment>',
              `#include <color_fragment>
             float hilada=floor(pieza.y/1.42);
             vec2 chapa=vec2(hilada,floor((pieza.z+hilada*2.1)/6.2));
             float variacion=fract(sin(dot(chapa,vec2(18.13,47.51)))*1854.64);
             float humedad=1.-smoothstep(.9,2.05,pieza.y+.13*sin(pieza.z*.81));
             vec2 placa=vec2((pieza.z+hilada*2.1)/6.2,pieza.y/1.42);
             vec2 costura=abs(fract(placa+.5)-.5);
             vec2 trazo=1.-smoothstep(vec2(.003),vec2(.009)+fwidth(placa)*.6,costura);
             float junta=max(trazo.x,trazo.y)*(1.-smoothstep(.03,.19,max(fwidth(placa.x),fwidth(placa.y))));
             float pared=1.-smoothstep(.35,.86,abs(normalize(cross(dFdx(pieza),dFdy(pieza))).y));
             diffuseColor.rgb*= (.92+.12*variacion)*(1.-.25*junta*pared)*(1.-.38*humedad);
             float veta=sin(pieza.z*3.87+sin(pieza.z*.75))*sin(pieza.z*1.14);
             float drenaje=pow(max(0.,veta),2.)*exp(-abs(pieza.y-4.25)*.67);
             diffuseColor.rgb*=1.-vec3(.048,.11,.15)*drenaje*pared;
             float asiento=1.-smoothstep(6.1,7.05,pieza.y);
             diffuseColor.rgb*=1.-.18*asiento*step(6.,pieza.y)*pared;`,
            );
        };
      }
      if (nombre === 'babor' || nombre === 'estribor' || nombre === 'luz') {
        mat.emissive.setHex(nombre === 'luz' ? 0xffbe79 : color);
        mat.emissiveIntensity = 1.65;
      }
      const m = new T.Mesh(geo, mat);
      if (nombre === 'vidrioPuente' || nombre === 'marcoPuente') ventanas.push(m);
      m.castShadow = true;
      m.receiveShadow = true;
      modelo.add(m);
    }
    return { grupo, antena, ventanas };
  };
})(window.CH, window.THREE);
