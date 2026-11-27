/* ==========================================================================
 * escena3d.js — Vista 3D del juego (three.js, empaquetado en js/vendor)
 * --------------------------------------------------------------------------
 * Convención: 1 unidad de la escena = 1 km.
 *   Simulación (x este, y norte, z arriba)  →  escena (X = x, Y = z, Z = −y)
 * La escena solo DIBUJA el estado del motor; no modifica la simulación.
 * Para que los objetos se vean a cualquier distancia, su tamaño se escala
 * con la distancia a la cámara (tamaño aparente casi constante).
 * ========================================================================== */
(function (G) {
  'use strict';
  const CH = (G.CH = G.CH || {});
  const T = G.THREE;
  const KM = 0.001;
  const D2R = Math.PI / 180;

  const COLOR_ESTADO = {
    ESP: 0xc4cfd5,
    ND: 0x9aa8b1,
    RAS: 0x2a78d6,
    EVA: 0x6250d6,
    EVAl: 0xd63384,
    ENG: 0xe8a600,
    FAL: 0xe65100,
    NEU: 0x1e7f4f,
    IMP: 0xc8102e,
  };
  const MAX_RASTRO = 6000;

  function aEscena(x, y, z, v) {
    return (v || new T.Vector3()).set(x * KM, z * KM, -y * KM);
  }

  function etiqueta(html, clase) {
    const d = document.createElement('div');
    d.className = clase;
    d.innerHTML = html;
    return new T.CSS2DObject(d);
  }

  function circulo(radio, segmentos) {
    const pts = [];
    for (let i = 0; i <= segmentos; i++) {
      const a = (i / segmentos) * Math.PI * 2;
      pts.push(new T.Vector3(Math.cos(a) * radio, 0, Math.sin(a) * radio));
    }
    return new T.BufferGeometry().setFromPoints(pts);
  }

  class Escena3D {
    /**
     * @param {HTMLElement} cont  contenedor del lienzo
     * @param {{alSeleccionar: function}} opciones
     */
    constructor(cont, opciones) {
      this.cont = cont;
      this.alSeleccionar = (opciones && opciones.alSeleccionar) || (() => {});
      // Búfer de profundidad logarítmico: la escena mide decenas de km y las líneas
      // del tablero están a pocos metros del agua; sin él, el mar las tapa.
      const r = (this.renderer = new T.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true }));
      r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      r.outputColorSpace = T.SRGBColorSpace;
      cont.appendChild(r.domElement);
      const lr = (this.capa = new T.CSS2DRenderer());
      lr.domElement.className = 'capa-etiquetas';
      cont.appendChild(lr.domElement);

      this.scene = new T.Scene();
      this.scene.background = this._cielo();
      this.scene.fog = new T.Fog(0x102b40, 150, 430);
      this.camera = new T.PerspectiveCamera(40, 1, 0.005, 3000);
      const c = (this.controles = new T.OrbitControls(this.camera, lr.domElement));
      c.enableDamping = true;
      c.dampingFactor = 0.08;
      c.maxPolarAngle = Math.PI * 0.497;
      c.minDistance = 0.4;
      c.maxDistance = 260;
      c.screenSpacePanning = false;

      this.scene.add(new T.HemisphereLight(0xb8d8e8, 0x071b2b, 1.05));
      const sol = new T.DirectionalLight(0xd9efff, 2.0);
      sol.position.set(-45, 75, 30);
      this.scene.add(sol);
      const relleno = new T.DirectionalLight(0x4b9bc0, 0.75);
      relleno.position.set(55, 22, -65);
      this.scene.add(relleno);

      // Océano profundo con textura procedural de bandas de oleaje.
      this.texturaMar = this._texturaAgua();
      this.texturaMar.wrapS = this.texturaMar.wrapT = T.RepeatWrapping;
      this.texturaMar.repeat.set(18, 18);
      const mar = new T.Mesh(
        new T.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2),
        new T.MeshStandardMaterial({ map: this.texturaMar, color: 0x8bb6c8, roughness: 0.34, metalness: 0.22 })
      );
      mar.position.y = -0.003;
      this.mar = mar;
      this.scene.add(mar);
      this._horizonte();

      // Grupo que acompaña al buque: tablero, anillos y haz del radar
      this.grupoBuque = new T.Group();
      this.scene.add(this.grupoBuque);
      this._tablero();
      this._haz();
      this._buque();

      this.objetos = new Map();
      this.objInterceptores = new Map();
      this.efectos = [];
      this.seleccion = null;
      this.modo = 'perspectiva';
      this.objetivoPrevio = new T.Vector3();
      this.tmp = new T.Vector3();
      this.reloj = performance.now();
      this._eventos();
      this.camara('perspectiva');
      this.ajustar();
      if (window.ResizeObserver) new ResizeObserver(() => this.ajustar()).observe(cont);
    }

    // ---------------------------------------------------------------- construcción
    _cielo() {
      const cv = document.createElement('canvas');
      cv.width = 4;
      cv.height = 256;
      const g = cv.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#071a2c');
      gr.addColorStop(0.42, '#17405a');
      gr.addColorStop(0.78, '#6b8998');
      gr.addColorStop(1, '#b8cbd1');
      g.fillStyle = gr;
      g.fillRect(0, 0, 4, 256);
      const tx = new T.CanvasTexture(cv);
      tx.colorSpace = T.SRGBColorSpace;
      return tx;
    }

    /** Textura marina generada localmente: no requiere imágenes ni conexión. */
    _texturaAgua() {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 512;
      const g = cv.getContext('2d');
      const base = g.createLinearGradient(0, 0, 512, 512);
      base.addColorStop(0, '#123b55');
      base.addColorStop(0.5, '#1b526d');
      base.addColorStop(1, '#0b2b43');
      g.fillStyle = base;
      g.fillRect(0, 0, 512, 512);
      // Bandas quebradas que sugieren crestas de ola vistas en perspectiva.
      for (let i = 0; i < 210; i++) {
        const y = (i * 37) % 512;
        const x = (i * 83) % 512;
        const w = 18 + ((i * 19) % 115);
        g.strokeStyle = i % 4 === 0 ? 'rgba(177,222,235,.20)' : 'rgba(5,24,40,.16)';
        g.lineWidth = i % 5 === 0 ? 2 : 1;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + w * .45, y - 4 + (i % 9), x + w, y + 1);
        g.stroke();
      }
      const tx = new T.CanvasTexture(cv);
      tx.colorSpace = T.SRGBColorSpace;
      tx.anisotropy = 4;
      return tx;
    }

    /** Bruma y línea de horizonte para dar profundidad al teatro marítimo. */
    _horizonte() {
      const geo = new T.BufferGeometry();
      const pts = [];
      for (let i = 0; i <= 240; i++) {
        const a = i / 240 * Math.PI * 2;
        pts.push(Math.cos(a) * 520, 0.12, Math.sin(a) * 520);
      }
      geo.setFromPoints(pts);
      const linea = new T.Line(geo, new T.LineBasicMaterial({ color: 0x9ac5d5, transparent: true, opacity: 0.16 }));
      this.scene.add(linea);
    }

    /** Cuadrícula de Batalla Naval A–J × 1–10 (cuadros de 8 km) sobre el agua. */
    _tablero() {
      const lado = 80;
      const n = 10;
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const p = -lado / 2 + (i * lado) / n;
        pts.push(p, 0, -lado / 2, p, 0, lado / 2, -lado / 2, 0, p, lado / 2, 0, p);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      const lineas = new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0x9cc0d2, transparent: true, opacity: 0.45 }));
      lineas.position.y = 0.003;
      this.grupoBuque.add(lineas);
      const letras = 'ABCDEFGHIJ';
      for (let i = 0; i < n; i++) {
        const c = -lado / 2 + ((i + 0.5) * lado) / n;
        const l = etiqueta(letras[i], 'et-tablero');
        l.position.set(c, 0, -lado / 2 - 2.2);
        this.grupoBuque.add(l);
        const k = etiqueta(String(i + 1), 'et-tablero');
        k.position.set(-lado / 2 - 2.2, 0, c);
        this.grupoBuque.add(k);
      }
      this.anillos = new T.Group();
      this.grupoBuque.add(this.anillos);
    }

    /** Anillos de alcance: intercepción, horizonte para rasantes, cobertura balística, zona defendida. */
    _anillos(sim) {
      const P = sim.P;
      while (this.anillos.children.length) {
        const o = this.anillos.children.pop();
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
        if (o.element && o.element.parentNode) o.element.parentNode.removeChild(o.element);
      }
      const hor = CH.fisica.horizonte(P.h_mastil, P.h_ras, P);
      const rBal = Math.min(P.R_inst, P.R_ref * Math.pow(P.rcs_bal, 0.25));
      const defs = [
        { r: P.R_pip_max, color: 0xe8a600, txt: `Intercepción ${(P.R_pip_max / 1000).toFixed(0)} km`, guion: false, op: 0.95 },
        { r: hor, color: 0xe3ecf0, txt: `Horizonte rasantes ${(hor / 1000).toFixed(1).replace('.', ',')} km`, guion: true, op: 0.8 },
        { r: rBal, color: 0x7fd4ff, txt: `Radar balísticas ${(rBal / 1000).toFixed(1).replace('.', ',')} km`, guion: true, op: 0.55 },
        { r: P.R_eval, color: 0xc8102e, txt: null, guion: true, op: 0.9 },
      ];
      for (const d of defs) {
        const geo = circulo(d.r * KM, 192);
        const mat = d.guion
          ? new T.LineDashedMaterial({ color: d.color, dashSize: Math.max(0.05, d.r * KM * 0.04), gapSize: Math.max(0.04, d.r * KM * 0.03), transparent: true, opacity: d.op })
          : new T.LineBasicMaterial({ color: d.color, transparent: true, opacity: d.op });
        const linea = new T.Line(geo, mat);
        if (d.guion) linea.computeLineDistances();
        linea.position.y = 0.006;
        this.anillos.add(linea);
        if (d.txt) {
          const e = etiqueta(d.txt, 'et-anillo');
          e.position.set(d.r * KM * 0.7071, 0, d.r * KM * 0.7071);
          this.anillos.add(e);
        }
      }
      const rHaz = Math.max(45, (Math.max(hor, rBal) * KM));
      if (this.haz) this.haz.scale.set(rHaz / 45, 1, rHaz / 45);
    }

    /** Haz del radar: abanico translúcido de 20° que gira con la antena. */
    _haz() {
      const R = 45;
      this.haz = new T.Group();
      const sector = new T.Mesh(
        new T.CircleGeometry(R, 48, Math.PI / 2, 20 * D2R).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color: 0xe6f1f5, transparent: true, opacity: 0.09, depthWrite: false, side: T.DoubleSide })
      );
      sector.position.y = 0.01;
      const borde = new T.Line(
        new T.BufferGeometry().setFromPoints([new T.Vector3(0, 0.012, 0), new T.Vector3(0, 0.012, -R)]),
        new T.LineBasicMaterial({ color: 0xf2f7f9, transparent: true, opacity: 0.8 })
      );
      this.haz.add(sector, borde);
      this.grupoBuque.add(this.haz);
    }

    /** Fragata estilizada: casco, cubierta, puente, sensores, VLS y helipuerto. */
    _buque() {
      const g = (this.buque = new T.Group());
      const metal = new T.MeshStandardMaterial({ color: 0x9aaeb8, roughness: 0.48, metalness: 0.42 });
      const metalClaro = new T.MeshStandardMaterial({ color: 0xc5d2d8, roughness: 0.42, metalness: 0.35 });
      const cubierta = new T.MeshStandardMaterial({ color: 0x536d79, roughness: 0.78, metalness: 0.18 });
      const oscuro = new T.MeshStandardMaterial({ color: 0x152c3b, roughness: 0.35, metalness: 0.25 });
      const cristal = new T.MeshStandardMaterial({ color: 0x163c53, emissive: 0x0b2638, emissiveIntensity: 0.35, metalness: 0.55, roughness: 0.2 });
      const amarillo = new T.MeshStandardMaterial({ color: 0xe8a600, emissive: 0x9a6200, emissiveIntensity: 0.12 });
      const addBox = (w, h, d, x, y, z, mat) => {
        const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z); g.add(m); return m;
      };
      // Casco estilizado con proa afinada hacia -Z.
      const forma = new T.Shape();
      forma.moveTo(-0.105, -0.53); forma.lineTo(0.105, -0.53);
      forma.lineTo(0.135, 0.20); forma.lineTo(0.085, 0.43);
      forma.lineTo(0, 0.56); forma.lineTo(-0.085, 0.43);
      forma.lineTo(-0.135, 0.20); forma.closePath();
      const casco = new T.Mesh(new T.ExtrudeGeometry(forma, { depth: 0.085, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.012, bevelThickness: 0.012 }).rotateX(-Math.PI / 2), metal);
      casco.position.y = -0.025;
      g.add(casco);
      // Línea de flotación y cubierta superior.
      addBox(0.235, 0.018, 0.82, 0, 0.025, 0.0, oscuro);
      addBox(0.205, 0.018, 0.74, 0, 0.043, 0.015, cubierta);
      // Puente escalonado y ventanas frontales.
      addBox(0.145, 0.075, 0.205, 0, 0.105, 0.13, metalClaro);
      addBox(0.125, 0.055, 0.12, 0, 0.17, 0.10, metal);
      addBox(0.132, 0.025, 0.012, 0, 0.135, 0.021, cristal);
      addBox(0.12, 0.018, 0.012, 0, 0.195, 0.035, cristal);
      // Mástil integrado y antenas.
      const mastil = new T.Mesh(new T.CylinderGeometry(0.009, 0.016, 0.19, 8), metalClaro);
      mastil.position.set(0, 0.285, 0.10); g.add(mastil);
      const radarSoporte = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.035, 8), oscuro);
      radarSoporte.position.set(0, 0.38, 0.10); g.add(radarSoporte);
      this.antena = new T.Group();
      const radar = new T.Mesh(new T.BoxGeometry(0.19, 0.018, 0.035), metalClaro);
      const radarBorde = new T.Mesh(new T.BoxGeometry(0.13, 0.025, 0.012), oscuro);
      radarBorde.position.y = -0.005;
      this.antena.add(radar, radarBorde);
      this.antena.position.set(0, 0.405, 0.10); g.add(this.antena);
      // Dos antenas laterales y domo de comunicaciones.
      for (const x of [-0.055, 0.055]) {
        const a = new T.Mesh(new T.CylinderGeometry(0.003, 0.004, 0.12, 6), metalClaro);
        a.position.set(x, 0.31, 0.13); g.add(a);
      }
      const domo = new T.Mesh(new T.SphereGeometry(0.035, 12, 8), metalClaro);
      domo.scale.set(1, 0.72, 1); domo.position.set(0, 0.29, -0.015); g.add(domo);
      // Celdas VLS en proa (representación visual, no altera la capacidad simulada).
      const vls = addBox(0.105, 0.025, 0.14, 0, 0.065, -0.29, oscuro);
      for (let ix = -1; ix <= 1; ix++) for (let iz = 0; iz < 3; iz++) {
        const celda = new T.Mesh(new T.CircleGeometry(0.012, 8), amarillo);
        celda.rotation.x = -Math.PI / 2;
        celda.position.set(ix * 0.031, 0.079, -0.34 + iz * 0.045); g.add(celda);
      }
      // Cañón naval compacto en la proa.
      const torreta = new T.Mesh(new T.CylinderGeometry(0.035, 0.045, 0.045, 12), metalClaro);
      torreta.position.set(0, 0.075, -0.435); g.add(torreta);
      const canon = new T.Mesh(new T.CylinderGeometry(0.009, 0.012, 0.12, 8), oscuro);
      canon.rotation.x = Math.PI / 2; canon.position.set(0, 0.095, -0.49); g.add(canon);
      // Cubierta de vuelo a popa y marcas de helipuerto.
      const helipad = new T.Mesh(new T.CircleGeometry(0.105, 32), new T.MeshStandardMaterial({ color: 0x667d87, roughness: 0.9 }));
      helipad.rotation.x = -Math.PI / 2; helipad.scale.set(1, 1.32, 1); helipad.position.set(0, 0.052, 0.36); g.add(helipad);
      const marcaH = new T.Mesh(new T.RingGeometry(0.066, 0.071, 32), metalClaro);
      marcaH.rotation.x = -Math.PI / 2; marcaH.position.set(0, 0.055, 0.36); g.add(marcaH);
      addBox(0.012, 0.003, 0.12, 0, 0.057, 0.36, metalClaro);
      // Barandillas sugeridas en los costados.
      for (const side of [-1, 1]) {
        const rail = new T.Mesh(new T.BoxGeometry(0.006, 0.018, 0.48), metalClaro);
        rail.position.set(side * 0.112, 0.065, 0.02); g.add(rail);
      }
      this.scene.add(g);
      this.etBuque = etiqueta('FFG · BUQUE DEFENDIDO', 'et-buque');
      this.etBuque.position.set(0, 0.58, 0.02);
      g.add(this.etBuque);
    }

    _objetoAmenaza(a) {
      const color = COLOR_ESTADO[a.estado] || 0x10304a;
      const mat = new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, roughness: 0.45, metalness: 0.1 });
      let cuerpo;
      if (a.tipo === 'balistica') {
        cuerpo = new T.Mesh(new T.ConeGeometry(0.32, 1.3, 14), mat);
      } else {
        cuerpo = new T.Group();
        const tubo = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 1.1, 12), mat);
        const nariz = new T.Mesh(new T.ConeGeometry(0.16, 0.35, 12), mat);
        nariz.position.y = 0.72;
        const aletas = new T.Mesh(new T.BoxGeometry(0.75, 0.22, 0.04), mat);
        aletas.position.y = -0.38;
        cuerpo.add(tubo, nariz, aletas);
      }
      cuerpo.traverse((o) => (o.userData.amenaza = a));
      const grupo = new T.Group();
      grupo.add(cuerpo);
      const et = etiqueta(`<b>${a.id}</b>`, 'et-amenaza');
      et.position.set(0, 1.25, 0);
      grupo.add(et);
      this.scene.add(grupo);

      // Estela
      const rastro = new T.BufferGeometry();
      rastro.setAttribute('position', new T.BufferAttribute(new Float32Array(MAX_RASTRO * 3), 3));
      rastro.setDrawRange(0, 0);
      const lineaRastro = new T.Line(rastro, new T.LineBasicMaterial({ color: 0x10304a, transparent: true, opacity: 0.4 }));
      this.scene.add(lineaRastro);
      // Línea de altura (de la amenaza al agua)
      const tallo = new T.Line(
        new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
        new T.LineDashedMaterial({ color: 0xffffff, dashSize: 0.15, gapSize: 0.12, transparent: true, opacity: 0.55 })
      );
      this.scene.add(tallo);
      // Trayectoria predicha y punto de impacto predicho
      const pred = new T.Line(new T.BufferGeometry(), new T.LineDashedMaterial({ color: 0xc8102e, dashSize: 0.4, gapSize: 0.3, transparent: true, opacity: 0.85 }));
      pred.visible = false;
      this.scene.add(pred);
      const marca = new T.Mesh(
        new T.RingGeometry(0.55, 0.85, 28).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color: 0xc8102e, transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide })
      );
      marca.visible = false;
      this.scene.add(marca);
      const o = {
        a, grupo, cuerpo, mat, et, rastro, lineaRastro, nRastro: 0, tallo, pred, predRef: null, marca,
        estado: a.estado, clasif: a.clasif, mDet: null, nFallos: 0, marcadores: [],
      };
      this.objetos.set(a, o);
      return o;
    }

    _objetoInterceptor(it) {
      const malla = new T.Group();
      const matCuerpo = new T.MeshStandardMaterial({ color: 0xffc21a, emissive: 0xe8a600, emissiveIntensity: 0.35, roughness: 0.35 });
      const tubo = new T.Mesh(new T.CylinderGeometry(0.11, 0.13, 0.85, 10), matCuerpo);
      const nariz = new T.Mesh(new T.ConeGeometry(0.11, 0.32, 10), matCuerpo);
      nariz.position.y = 0.58;
      const aletas = new T.Mesh(new T.BoxGeometry(0.5, 0.18, 0.04), matCuerpo);
      aletas.position.y = -0.32;
      malla.add(tubo, nariz, aletas);
      this.scene.add(malla);

      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(new Float32Array(MAX_RASTRO * 3), 3));
      geo.setDrawRange(0, 0);
      const linea = new T.Line(geo, new T.LineBasicMaterial({ color: 0xffb400, transparent: true, opacity: 0.95 }));
      this.scene.add(linea);

      // Línea de guiado hacia el punto de intercepción / objetivo y marcador PIP
      const guiaGeo = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]);
      const guia = new T.Line(guiaGeo, new T.LineDashedMaterial({ color: 0xffe082, dashSize: 0.25, gapSize: 0.2, transparent: true, opacity: 0.7 }));
      this.scene.add(guia);
      const pipMesh = new T.Mesh(
        new T.OctahedronGeometry(0.16, 0),
        new T.MeshBasicMaterial({ color: 0xffc21a, wireframe: true, transparent: true, opacity: 0.9 })
      );
      this.scene.add(pipMesh);

      const o = { malla, geo, linea, guia, pipMesh, n: 0 };
      this.objInterceptores.set(it, o);
      return o;
    }

    _marcador(pos, color, tipo) {
      let m;
      if (tipo === 'det') {
        m = new T.Mesh(new T.OctahedronGeometry(0.18, 0), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }));
      } else if (tipo === 'fallo') {
        m = new T.Mesh(new T.OctahedronGeometry(0.22, 0), new T.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.95 }));
      } else if (tipo === 'neu') {
        m = new T.Mesh(new T.OctahedronGeometry(0.22, 0), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }));
      } else {
        m = new T.Mesh(new T.RingGeometry(0.35, 0.55, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: T.DoubleSide }));
      }
      m.position.copy(pos);
      if (tipo === 'imp') m.position.y = 0.015;
      this.scene.add(m);
      return m;
    }

    _quitar(obj) {
      this.scene.remove(obj);
      obj.traverse((x) => {
        if (x.geometry) x.geometry.dispose();
        if (x.material) x.material.dispose();
        if (x.element && x.element.parentNode) x.element.parentNode.removeChild(x.element);
      });
    }

    /** Efecto visual: destello (neutralizada), fallo (re-enganche) o salpicadura (impacto). */
    _efecto(tipo, pos, letal) {
      if (tipo === 'neutralizada') {
        const m = new T.Mesh(new T.SphereGeometry(1, 20, 14), new T.MeshBasicMaterial({ color: 0x2fbf73, transparent: true, opacity: 0.75, depthWrite: false }));
        m.position.copy(pos);
        this.scene.add(m);
        this.efectos.push({ m, t0: performance.now(), dur: 1400, tipo });
      } else if (tipo === 'fallo') {
        const m = new T.Mesh(new T.SphereGeometry(1, 14, 10), new T.MeshBasicMaterial({ color: 0xe65100, wireframe: true, transparent: true, opacity: 0.9, depthWrite: false }));
        m.position.copy(pos);
        this.scene.add(m);
        this.efectos.push({ m, t0: performance.now(), dur: 1200, tipo: 'neutralizada' });
      } else {
        const color = letal ? 0xc8102e : 0xdfe9ee;
        const anillo = new T.Mesh(new T.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide }));
        anillo.position.set(pos.x, 0.01, pos.z);
        const columna = new T.Mesh(new T.CylinderGeometry(0.25, 0.45, 1, 12, 1, true), new T.MeshBasicMaterial({ color: letal ? 0xff6a5a : 0xffffff, transparent: true, opacity: 0.75, depthWrite: false }));
        columna.position.set(pos.x, 0.5, pos.z);
        this.scene.add(anillo, columna);
        this.efectos.push({ m: anillo, t0: performance.now(), dur: 2200, tipo: 'anillo' });
        this.efectos.push({ m: columna, t0: performance.now(), dur: 1300, tipo: 'columna' });
      }
    }

    // ---------------------------------------------------------------- API
    /** Limpia la escena para una simulación nueva. */
    reiniciar(sim) {
      for (const o of this.objetos.values()) {
        for (const x of [o.grupo, o.lineaRastro, o.tallo, o.pred, o.marca]) this._quitar(x);
        if (o.mDet) this._quitar(o.mDet);
        for (const m of o.marcadores) this._quitar(m);
      }
      for (const o of this.objInterceptores.values()) {
        this._quitar(o.malla);
        this._quitar(o.linea);
        this._quitar(o.guia);
        this._quitar(o.pipMesh);
      }
      for (const e of this.efectos) this._quitar(e.m);
      this.objetos.clear();
      this.objInterceptores.clear();
      this.efectos = [];
      this.seleccion = null;
      this._anillos(sim);
      this.sim = sim;
      this.sincronizar(sim, null, true);
      if (this.modo !== 'seguir') this.camara(this.modo);
    }

    /**
     * Vistas predefinidas. El punto de mira se desplaza 12 km hacia el centro
     * del sector de ataque, donde ocurre la acción.
     */
    camara(modo) {
      this.modo = modo;
      const t = this.controles.target;
      const c = ((this.sim ? this.sim.P.sector_centro : 90) * D2R);
      const base = this.grupoBuque.position;
      const dir = new T.Vector3(Math.sin(c), 0, -Math.cos(c));
      const lado = new T.Vector3(Math.cos(c), 0, Math.sin(c)); // perpendicular, a la derecha del ataque
      if (modo === 'seguir' && this.seleccion && this.seleccion.vuelo) {
        const s = this.seleccion.s;
        aEscena(s[0], s[1], s[2], t);
        this.camera.position.copy(t).addScaledVector(dir, 7).addScaledVector(lado, 5).add(new T.Vector3(0, 3.5, 0));
      } else if (modo === 'cenital') {
        t.copy(base).addScaledVector(dir, 10);
        this.camera.position.copy(t).add(new T.Vector3(0, 72, 0.01));
      } else if (modo === 'lateral') {
        t.copy(base).addScaledVector(dir, 13).add(new T.Vector3(0, 3.5, 0));
        this.camera.position.copy(t).addScaledVector(lado, 44).add(new T.Vector3(0, 4, 0));
      } else {
        t.copy(base).addScaledVector(dir, 11);
        this.camera.position.copy(t).addScaledVector(dir, -24).addScaledVector(lado, 22).add(new T.Vector3(0, 19, 0));
      }
      this.camera.lookAt(t);
      this.controles.update();
    }

    /** Actualiza los objetos 3D con el estado actual del motor. */
    sincronizar(sim, seleccion, forzar) {
      this.sim = sim;
      this.seleccion = seleccion;
      const pb = sim.posBuque(sim.t);
      const pbE = aEscena(pb[0], pb[1], 0);
      // El buque y su grupo; la cámara acompaña al buque salvo en modo seguir
      const delta = this.tmp.copy(pbE).sub(this.grupoBuque.position);
      this.grupoBuque.position.copy(pbE);
      this.buque.position.copy(pbE);
      this.buque.position.y = sim.arfada(sim.t) * KM * 8;
      this.buque.rotation.y = -sim.P.rumbo_buque * D2R;
      this.antena.rotation.y = -(sim.anguloHaz - sim.P.rumbo_buque) * D2R;
      this.haz.rotation.y = -sim.anguloHaz * D2R;
      if (this.modo !== 'seguir' && delta.lengthSq() > 0 && !forzar) {
        this.controles.target.add(delta);
        this.camera.position.add(delta);
      }

      const p = new T.Vector3();
      for (const a of sim.amenazas) {
        if (!a.lanzada) continue;
        let o = this.objetos.get(a) || this._objetoAmenaza(a);
        // Cambios de estado: color, marcadores persistentes y efectos
        if (o.estado !== a.estado || o.clasif !== a.clasif) {
          if (o.estado !== a.estado) {
            if (a.estado === 'NEU') {
              const pNeu = aEscena(a.s[0], a.s[1], a.s[2]);
              this._efecto('neutralizada', pNeu);
              o.marcadores.push(this._marcador(pNeu, 0x1e7f4f, 'neu'));
            }
            if (a.estado === 'IMP' && a.impacto) {
              const pImp = aEscena(a.impacto[0], a.impacto[1], 0);
              this._efecto('impacto', pImp, a.impactoLetal);
              o.marcadores.push(this._marcador(pImp, a.impactoLetal ? 0xc8102e : 0x9aa8b1, 'imp'));
            }
          }
          o.estado = a.estado;
          o.clasif = a.clasif;
          const claveCol = a.estado === 'EVA' && a.clasif === 'letal' ? 'EVAl' : a.estado;
          const c = COLOR_ESTADO[claveCol] || 0x10304a;
          o.mat.color.setHex(c);
          o.mat.emissive.setHex(c);
          o.et.element.dataset.e = claveCol;
        }
        if (a.pDeteccion && !o.mDet) {
          o.mDet = this._marcador(aEscena(a.pDeteccion[0], a.pDeteccion[1], a.pDeteccion[2]), 0x2a78d6, 'det');
          o.marcadores.push(o.mDet);
        }
        while (o.nFallos < a.fallosPuntos.length) {
          const fp = a.fallosPuntos[o.nFallos++];
          const pFal = aEscena(fp.p[0], fp.p[1], fp.p[2]);
          this._efecto('fallo', pFal);
          o.marcadores.push(this._marcador(pFal, 0xe65100, 'fallo'));
        }
        const vivo = a.vuelo;
        o.grupo.visible = vivo;
        o.et.visible = vivo; // CSS2D no hereda la visibilidad del grupo
        o.tallo.visible = vivo;
        if (vivo) {
          aEscena(a.s[0], a.s[1], a.s[2], p);
          o.grupo.position.copy(p);
          // Orientación según la velocidad
          const v = aEscena(a.s[3], a.s[4], a.s[5]).normalize();
          if (v.lengthSq() > 0) o.cuerpo.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v);
          const pos = o.tallo.geometry.attributes.position;
          pos.setXYZ(0, p.x, p.y, p.z);
          pos.setXYZ(1, p.x, 0, p.z);
          pos.needsUpdate = true;
          o.tallo.computeLineDistances();
        }
        // Estela (los puntos se agregan en el motor cada 0,2 s)
        const ra = a.rastro;
        if (ra.length > o.nRastro) {
          const arr = o.rastro.attributes.position;
          for (let i = o.nRastro; i < ra.length && i < MAX_RASTRO; i++) {
            arr.setXYZ(i, ra[i][0] * KM, ra[i][2] * KM, -ra[i][1] * KM);
          }
          o.nRastro = Math.min(ra.length, MAX_RASTRO);
          arr.needsUpdate = true;
          o.rastro.setDrawRange(0, o.nRastro);
          o.rastro.computeBoundingSphere();
        }
        o.lineaRastro.material.opacity = vivo ? (a === seleccion ? 0.9 : 0.42) : 0.12;
        // Trayectoria predicha
        const verPred = vivo && a.pred && (a.estado === 'EVA' || a.estado === 'ENG' || a.estado === 'FAL');
        o.pred.visible = !!verPred;
        o.marca.visible = !!verPred;
        if (verPred) {
          if (o.predRef !== a.pred) {
            o.predRef = a.pred;
            const pts = a.pred.pts.map((q) => new T.Vector3(q[1] * KM, q[3] * KM, -q[2] * KM));
            o.pred.geometry.dispose();
            o.pred.geometry = new T.BufferGeometry().setFromPoints(pts);
            o.pred.computeLineDistances();
          }
          const letal = a.clasif === 'letal';
          o.pred.material.color.setHex(letal ? 0xc8102e : 0xe3ecf0);
          o.pred.material.opacity = letal ? 0.85 : 0.5;
          o.marca.material.color.setHex(letal ? 0xc8102e : 0xe3ecf0);
          aEscena(a.pred.pImp[0], a.pred.pImp[1], 0, o.marca.position);
          o.marca.position.y = 0.012;
        }
        // Etiqueta
        const el = o.et.element;
        el.classList.toggle('sel', a === seleccion);
        el.classList.toggle('letal', a.clasif === 'letal');
        const tagReen = a.fallos > 0 ? ` ↺${a.fallos}` : '';
        if (a === seleccion && vivo) {
          const tti = a.pred ? Math.max(0, a.pred.tImp - sim.t) : null;
          el.innerHTML = `<b>${a.id}${tagReen}</b><small>${Math.round(a.s[2])} m${tti !== null ? ` · TTI ${tti.toFixed(1).replace('.', ',')} s` : ''}</small>`;
        } else {
          el.innerHTML = `<b>${a.id}${tagReen}</b>`;
        }
        el.dataset.sel = String(a === seleccion);
      }

      // Interceptores
      const vivos = new Set(sim.interceptores);
      for (const [it, o] of this.objInterceptores) {
        if (!vivos.has(it)) {
          this._quitar(o.malla);
          this._quitar(o.linea);
          this._quitar(o.guia);
          this._quitar(o.pipMesh);
          this.objInterceptores.delete(it);
        }
      }
      for (const it of sim.interceptores) {
        const o = this.objInterceptores.get(it) || this._objetoInterceptor(it);
        aEscena(it.p[0], it.p[1], it.p[2], o.malla.position);
        const vi = aEscena(it.v[0], it.v[1], it.v[2]).normalize();
        if (vi.lengthSq() > 0) o.malla.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), vi);
        const pip = it.pip || [it.a.s[0], it.a.s[1], it.a.s[2]];
        aEscena(pip[0], pip[1], pip[2], o.pipMesh.position);
        const gp = o.guia.geometry.attributes.position;
        gp.setXYZ(0, o.malla.position.x, o.malla.position.y, o.malla.position.z);
        gp.setXYZ(1, o.pipMesh.position.x, o.pipMesh.position.y, o.pipMesh.position.z);
        gp.needsUpdate = true;
        o.guia.computeLineDistances();

        const ra = it.rastro;
        const arr = o.geo.attributes.position;
        for (let i = o.n; i < ra.length && i < MAX_RASTRO - 1; i++) arr.setXYZ(i, ra[i][0] * KM, ra[i][2] * KM, -ra[i][1] * KM);
        o.n = Math.min(ra.length, MAX_RASTRO - 1);
        arr.setXYZ(o.n, o.malla.position.x, o.malla.position.y, o.malla.position.z);
        arr.needsUpdate = true;
        o.geo.setDrawRange(0, o.n + 1);
        o.geo.computeBoundingSphere();
      }

      // Modo seguir: la cámara acompaña a la amenaza seleccionada
      if (this.modo === 'seguir' && seleccion && seleccion.vuelo) {
        const objetivo = aEscena(seleccion.s[0], seleccion.s[1], seleccion.s[2]);
        const d = objetivo.clone().sub(this.controles.target);
        this.controles.target.add(d);
        this.camera.position.add(d);
      }
    }

    /** Dibuja un cuadro. Escala los objetos según la distancia a la cámara. */
    render() {
      const ahora = performance.now();
      this.controles.update();
      // Desplazamiento lento de la textura: oleaje visual, independiente de la física.
      if (this.texturaMar) this.texturaMar.offset.x = (ahora * 0.0000018) % 1;
      const cam = this.camera.position;
      const esc = (obj, k) => obj.scale.setScalar(Math.max(1e-4, cam.distanceTo(obj.position) * k));
      esc(this.buque, 0.045);
      for (const o of this.objetos.values()) {
        if (o.grupo.visible) esc(o.grupo, o.a === this.seleccion ? 0.024 : 0.018);
        if (o.marca.visible) esc(o.marca, 0.012);
        for (const m of o.marcadores) esc(m, 0.01);
      }
      for (const o of this.objInterceptores.values()) {
        esc(o.malla, 0.016);
        esc(o.pipMesh, 0.01);
      }
      // Efectos
      for (let i = this.efectos.length - 1; i >= 0; i--) {
        const e = this.efectos[i];
        const f = (ahora - e.t0) / e.dur;
        if (f >= 1) {
          this._quitar(e.m);
          this.efectos.splice(i, 1);
          continue;
        }
        const d = cam.distanceTo(e.m.position);
        if (e.tipo === 'neutralizada') {
          e.m.scale.setScalar(d * (0.01 + 0.05 * f));
          e.m.material.opacity = 0.7 * (1 - f);
        } else if (e.tipo === 'anillo') {
          e.m.scale.setScalar(d * (0.01 + 0.06 * f));
          e.m.material.opacity = 0.9 * (1 - f);
        } else {
          const s = d * 0.02;
          e.m.scale.set(s, s * 4 * Math.sin(Math.PI * Math.min(1, f * 1.2)), s);
          e.m.position.y = e.m.scale.y / 2;
          e.m.material.opacity = 0.75 * (1 - f);
        }
      }
      this.renderer.render(this.scene, this.camera);
      this.capa.render(this.scene, this.camera);
      this.reloj = ahora;
    }

    ajustar() {
      const w = Math.max(10, this.cont.clientWidth);
      const h = Math.max(10, this.cont.clientHeight);
      this.renderer.setSize(w, h, false);
      this.renderer.domElement.style.width = w + 'px';
      this.renderer.domElement.style.height = h + 'px';
      this.capa.setSize(w, h);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }

    _eventos() {
      const el = this.capa.domElement;
      let x0 = 0, y0 = 0;
      el.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; });
      el.addEventListener('pointerup', (e) => {
        if (Math.hypot(e.clientX - x0, e.clientY - y0) > 5) return;
        const r = el.getBoundingClientRect();
        const ndc = new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        const ray = new T.Raycaster();
        ray.setFromCamera(ndc, this.camera);
        const cuerpos = [];
        for (const o of this.objetos.values()) if (o.grupo.visible) cuerpos.push(o.cuerpo);
        const hit = ray.intersectObjects(cuerpos, true)[0];
        let a = hit ? hit.object.userData.amenaza : null;
        if (!a) {
          // Tolerancia: la amenaza más cercana al clic en pantalla (≤ 24 px)
          let mejor = 28;
          for (const o of this.objetos.values()) {
            if (!o.grupo.visible) continue;
            const v = o.grupo.position.clone().project(this.camera);
            const px = ((v.x + 1) / 2) * r.width;
            const py = ((1 - v.y) / 2) * r.height;
            const d = Math.hypot(px - (e.clientX - r.left), py - (e.clientY - r.top));
            if (d < mejor && v.z < 1) { mejor = d; a = o.a; }
          }
        }
        this.alSeleccionar(a || null);
      });
    }
  }

  Escena3D.disponible = function () {
    try {
      const c = document.createElement('canvas');
      return !!(T && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) {
      return false;
    }
  };

  CH.Escena3D = Escena3D;
})(typeof globalThis !== 'undefined' ? globalThis : this);
