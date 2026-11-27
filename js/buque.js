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
      casco: [0x829198, 0.56, 0.23],
      acero: [0xa9b3b5, 0.51, 0.26],
      claro: [0xc6cdcb, 0.48, 0.22],
      sombra: [0x5a6972, 0.72, 0.17],
      cubierta: [0x536063, 0.87, 0.08],
      oscuro: [0x26343b, 0.64, 0.17],
      negro: [0x17242a, 0.76, 0.09],
      cristal: [0x214858, 0.2, 0.45],
      marca: [0xdee0d6, 0.86, 0.03],
      oxido: [0x7a4037, 0.84, 0.14],
      rescate: [0xd9793a, 0.65, 0.1],
      luz: [0xffcd91, 0.42, 0.1],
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
    const secciones = [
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
    parche(seccion(secciones.at(-1)).reverse(), 'casco');
    // Hangar, crujía, puente con alerones y banda continua de cristales.
    bloque(8.4, 7.9, 6.1, 11.5, -32, 42, 1, 'acero');
    bloque(7.5, 6, 11.5, 15, -30, 8, 1.7, 'acero');
    bloque(7.6, 8.1, 15, 17.1, -29, -12, -0.45, 'sombra');
    bloque(8.1, 7.9, 17.1, 19, -29.5, -11.5, 0.35, 'cristal');
    bloque(8.15, 7.95, 19, 19.55, -29.6, -11.4, 0.15, 'claro');
    for (let x = -6; x <= 6; x += 1.5) caja(x, 18.02, -29.28, 0.19, 1.9, 0.6, 'acero');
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
      bloque(3.3, 2.5, 12, 21, z - 3, z + 3, 0.65, 'sombra');
      bloque(2.6, 2.48, 21, 21.9, z - 2.5, z + 2.5, 0.1, 'negro', 'negro');
      for (const s of [-1, 1])
        for (let y = 16.6; y < 20.1; y += 0.63)
          caja(s * (3.3 - (y - 12) * 0.085), y, z, 0.22, 0.24, 3.8, 'oscuro');
    }
    // Puerta enrollable del hangar y plataforma de vuelo.
    caja(0, 8.8, 41.55, 10.8, 4.7, 0.45, 'oscuro');
    for (let y = 6.6; y < 11; y += 0.42) caja(0, y, 41.83, 10.2, 0.24, 0.13, 'sombra');
    const pista = new T.RingGeometry(5.05, 5.23, 64).rotateX(-Math.PI / 2);
    agregar(pista, 'marca', 0, 5.96, 58.5);
    for (const x of [-1.24, 1.24]) caja(x, 5.98, 58.5, 0.45, 0.07, 4, 'marca');
    caja(0, 5.98, 58.5, 2.65, 0.07, 0.43, 'marca');
    for (const x of [-6.7, 6.7]) caja(x, 6.01, 57.7, 0.16, 0.07, 21.8, 'marca');
    for (const z of [47, 68]) caja(0, 6.04, z, 13.5, 0.07, 0.15, 'marca');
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
      const bote = new T.SphereGeometry(1, 20, 10).scale(1.2, 0.78, 3.9);
      agregar(bote, 'rescate', s * 7.75, 12.3, 17.7);
      caja(s * 7.75, 12.94, 17.8, 1.05, 0.48, 2.5, 'oscuro');
      for (const z of [14.8, 20.7]) barra([s * 6, 12, z], [s * 8.2, 15.2, z], 0.14, 'claro');
    }
    // Contramaestre, escalas, cornisas y segundo mástil de comunicaciones.
    bloque(4.7, 3.9, 11.5, 14.8, 26, 38, 0.55, 'acero');
    agregar(new T.SphereGeometry(1.95, 24, 16), 'claro', 0, 16, 30.4);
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
      mat.envMapIntensity = nombre === 'cristal' ? 0.85 : 0.32;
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
             diffuseColor.rgb*= (.98+.048*variacion)*(1.-.31*humedad);
             float veta=sin(pieza.z*3.87+sin(pieza.z*.75))*sin(pieza.z*1.14);
             diffuseColor.rgb*=1.-.055*max(0.,veta)*exp(-abs(pieza.y-4.8)*.4);`,
            );
        };
      }
      if (nombre === 'luz') mat.emissive.setHex(0x9b591f);
      const m = new T.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      modelo.add(m);
    }
    return { grupo, antena };
  };
})(window.CH, window.THREE);
