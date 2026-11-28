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
      r.toneMapping = T.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.03;
      cont.appendChild(r.domElement);
      const lr = (this.capa = new T.CSS2DRenderer());
      lr.domElement.className = 'capa-etiquetas';
      cont.appendChild(lr.domElement);

      this.scene = new T.Scene();
      this.scene.background = new T.Color(0xb6cbd2);
      this.scene.fog = new T.FogExp2(0xb6cbd2, .005);
      this.camera = new T.PerspectiveCamera(39, 1, 0.00012, 3000);
      const c = (this.controles = new T.OrbitControls(this.camera, lr.domElement));
      c.addEventListener('change', () => { this.necesitaDibujo = true; });
      c.enableDamping = true;
      c.dampingFactor = 0.08;
      c.maxPolarAngle = Math.PI * 0.497;
      c.minDistance = 0.006;
      c.maxDistance = 260;
      c.screenSpacePanning = false;

      this.ambiente = CH.crearAmbiente(this.scene, () => { this.necesitaDibujo = true; });
      const cieloDifuso = new T.HemisphereLight(0xd4e3fb, 0x71746e, 1.15);
      cieloDifuso.layers.enable(1);
      this.scene.add(cieloDifuso);
      this.sol = new T.DirectionalLight(0xffdaac, 2.35);
      this.sol.layers.enable(1);
      this.sol.castShadow = true;
      this.sol.shadow.mapSize.set(1024, 1024);
      Object.assign(this.sol.shadow.camera, {left:-.1,right:.1,top:.1,bottom:-.1,near:.03,far:.55});
      this.sol.shadow.camera.updateProjectionMatrix();
      this.sol.shadow.bias = -.00035;
      this.sol.shadow.normalBias = .00005;
      this.scene.add(this.sol, this.sol.target);
      r.shadowMap.type = T.PCFSoftShadowMap;
      r.shadowMap.autoUpdate = false;
      this.reducirMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');
      c.addEventListener('start', () => { this.transicion = null; });

      // Grupo que acompaña al buque: tablero, anillos y haz del radar
      this.grupoBuque = new T.Group();
      this.scene.add(this.grupoBuque);
      this._tablero();
      this._rosa();
      this._haz();
      this._buque();

      this.objetos = new Map();
      this.objInterceptores = new Map();
      this.efectos = CH.crearEfectosMarinos(this.scene);
      this.seleccion = null;
      this.modo = 'orbital';
      this.tableroActivo = true;
      this.fichasActivas = true;
      this.objetivoPrevio = new T.Vector3();
      this.tmp = new T.Vector3();
      this.reloj = performance.now();
      this.puente = CH.crearPuente();
      this.scene.add(this.puente.grupo);
      this.ojoPuente = new T.Vector3(0, .01804, -.02665);
      this.giro = this.inclinacion = 0;
      this.enPantalla = true;
      this._eventos();
      this.calidad('medio');
      this.camara('orbital', true);
      this.ajustar();
      if (window.ResizeObserver) new ResizeObserver(() => this.ajustar()).observe(cont);
    }

    // ---------------------------------------------------------------- construcción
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

    _rosa() {
      this.rosa = new T.Group();
      this.rosa.visible = false;
      this.scene.add(this.rosa);
      const material = new T.LineBasicMaterial({
        color: 0xc4ede4,
        transparent: true,
        opacity: 0.66,
        depthWrite: false,
      });
      for (const r of [5, 10, 15, 20]) {
        this.rosa.add(new T.Line(circulo(r, 180), material));
        const texto = etiqueta(r + ' km', 'et-rosa');
        texto.position.set(-r * 0.5, 0.025, r * 0.866);
        this.rosa.add(texto);
      }
      const trazos = [];
      for (let g = 0; g < 360; g += 5) {
        const x = Math.sin(g * D2R),
          z = -Math.cos(g * D2R);
        const radio = g % 30 === 0 ? 19.2 : 19.7;
        trazos.push(x * radio, 0, z * radio, x * 20, 0, z * 20);
        if (g % 30 === 0) {
          const texto = etiqueta({ 0: 'N', 90: 'E', 180: 'S', 270: 'O' }[g] || g + '°', 'et-rosa');
          texto.position.set(x * 21.2, 0.025, z * 21.2);
          this.rosa.add(texto);
        }
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(trazos, 3));
      this.rosa.add(new T.LineSegments(geo, material));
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

    _buque() {
      const {grupo, antena, ventanas} = CH.crearBuque();
      this.ventanas = ventanas;
      this.buque = grupo;
      grupo.traverse((o) => {
        if (o.isMesh) o.layers.enable(1);
      });
      this.antena = antena;
      this.scene.add(grupo);
      this.etBuque = etiqueta('Buque · escala visual', 'et-buque');
      this.etBuque.position.set(0, .053, 0);
      grupo.add(this.etBuque);
    }

    calidad(nivel) {
      const topes = {bajo: .75, medio: 1, alto: 1.5, ultra: 2};
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, topes[nivel]));
      this.renderer.shadowMap.enabled = nivel !== 'bajo';
      this.renderer.shadowMap.needsUpdate = true;
      const lado = {bajo: 512, medio: 1024, alto: 1536, ultra: 2048}[nivel];
      if (this.sol.shadow.mapSize.x !== lado) {
        this.sol.shadow.map?.dispose();
        this.sol.shadow.map = null;
        this.sol.shadow.mapSize.set(lado, lado);
      }
      this.ambiente.calidad(nivel);
      this.efectos.calidad(nivel);
      const usarFiltro = nivel === 'alto' || nivel === 'ultra';
      if (usarFiltro && !this.filtro) this.filtro = CH.crearFiltroMarino(this.renderer);
      if (!usarFiltro && this.filtro) {
        this.filtro.dispose();
        this.filtro = null;
      }
      this.ajustar();
    }

    _objetoAmenaza(a) {
      const clave = a.estado === 'EVA' && a.clasif === 'letal' ? 'EVAl' : a.estado;
      const color = COLOR_ESTADO[clave] || 0x10304a;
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
      et.element.dataset.e = clave;
      et.element.style.setProperty('--c', '#' + mat.color.getHexString());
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
      const columna = new T.Mesh(
        new T.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, 0.5, 0),
        new T.MeshBasicMaterial({ color: 0xa6ddd5, transparent: true, opacity: 0.085, depthWrite: false }),
      );
      tallo.add(columna);
      tallo.frustumCulled = false;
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
        estado: 'ESP', clasif: a.clasif, mDet: null, nFallos: 0, marcadores: [],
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

    // ---------------------------------------------------------------- API
    /** Limpia la escena para una simulación nueva. */
    reiniciar(sim) {
      for (const o of this.objetos.values()) {
        for (const x of [o.grupo, o.lineaRastro, o.tallo, o.pred, o.marca]) this._quitar(x);
        // El marcador de detección también pertenece a o.marcadores.
        for (const m of o.marcadores) this._quitar(m);
      }
      for (const o of this.objInterceptores.values()) {
        this._quitar(o.malla);
        this._quitar(o.linea);
        this._quitar(o.guia);
        this._quitar(o.pipMesh);
      }
      this.efectos.limpiar();
      this.objetos.clear();
      this.objInterceptores.clear();

      this.seleccion = null;
      this._anillos(sim);
      this.ultimoTiempoSombra = NaN;
      this.sim = sim;
      this.sincronizar(sim, null, true);
      if (this.modo !== 'seguir') this.camara(this.modo, true);
    }

    mostrarTablero(activo) {
      this.tableroActivo = activo;
      const cercana = ['orbital','cubierta','libre','puente'].includes(this.modo);
      this.grupoBuque.visible = activo && !cercana;
      this.cont.classList.toggle('sin-tablero', !this.grupoBuque.visible);
      this.cont.classList.toggle('vista-cercana', cercana);
      this.rosa.visible = !!this.rosaActiva && !cercana;
      this.cont.classList.toggle('sin-rosa', !this.rosa.visible);
      this.necesitaDibujo = true;
    }

    /** Las vistas cercanas usan la referencia del buque. Libre mantiene coordenadas del mundo. */
    camara(modo, inmediata = false) {
      const anterior = this.camera.position.clone();
      const miraAnterior = this.controles.target.clone();
      const desdePuente = this.modo === 'puente';
      const fundir = modo === 'puente' || desdePuente;
      if (fundir && !inmediata && !this.reducirMovimiento.matches && this.sim && !this._oculta()) {
        this._fundirVista();
      }
      this.modo = modo;
      this.controles.enabled = modo !== 'puente';
      this.cont.classList.toggle('en-puente', modo === 'puente');
      this.giro = this.inclinacion = 0;
      if (modo === 'puente') {
        // El controlador común actualiza su catálogo de nombres después de camara().
        queueMicrotask(() => {
          if (this.modo !== 'puente') return;
          const visor = this.cont.closest('.visor');
          visor.querySelector('[data-vista]').textContent = 'Puente de mando';
          visor.querySelector('[data-escala]').hidden = true;
        });
      }
      const t = this.controles.target;
      const c = ((this.sim ? this.sim.P.sector_centro : 90) * D2R);
      const base = this.grupoBuque.position;
      const dir = new T.Vector3(Math.sin(c), 0, -Math.cos(c));
      const lado = new T.Vector3(Math.cos(c), 0, Math.sin(c)); // perpendicular, a la derecha del ataque
      const rumbo = -(this.sim ? this.sim.P.rumbo_buque : 0) * D2R;
      const vertical = new T.Vector3(0, 1, 0);
      if (modo === 'puente') {
        this._situarPuente();
      } else if (modo === 'orbital' || modo === 'cubierta' || modo === 'libre') {
        const cubierta = modo === 'cubierta';
        t.copy(base).add(
          new T.Vector3(0, cubierta ? 0.012 : 0.016, cubierta ? -0.063 : 0.006).applyAxisAngle(
            vertical,
            rumbo,
          ),
        );
        const escala = Math.max(1, 1.45 / Math.max(0.65, this.camera.aspect));
        const offset = cubierta
          ? new T.Vector3(0.004, 0.022, -0.016)
          : new T.Vector3(-0.099, 0.038, 0.114).multiplyScalar(escala);
        this.camera.position.copy(base).add(offset.applyAxisAngle(vertical, rumbo));
      } else if (modo === 'seguir' && this.seleccion && this.seleccion.vuelo) {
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
      this.mostrarTablero(this.tableroActivo);
      this.etBuque.visible = !['orbital','cubierta','libre','puente'].includes(modo);
      this.transicion = null;
      if (!fundir && !inmediata && !this.reducirMovimiento.matches) {
        const inicio = new T.Spherical().setFromVector3(anterior.clone().sub(miraAnterior));
        const fin = new T.Spherical().setFromVector3(this.camera.position.clone().sub(t));
        const giro = fin.theta - inicio.theta;
        fin.theta = inicio.theta + Math.atan2(Math.sin(giro), Math.cos(giro));
        this.transicion = {pos:this.camera.position.clone(), mira:t.clone(), origen:miraAnterior, inicio, fin, t0:performance.now()};
        this.camera.position.copy(anterior);
        t.copy(miraAnterior);
      }
      this.puente.grupo.visible = modo === 'puente';
      for (const m of this.ventanas) m.visible = modo !== 'puente';
      this.camera.fov = modo === 'puente' ? 59 : 39;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(t);
      if (this.controles.enabled) this.controles.update();
      this.necesitaDibujo = true;
    }

    _fundirVista() {
      // Copiar el último cuadro en el mismo ciclo de dibujo permite fundir las
      // dos cámaras sin conservar el búfer WebGL ni atravesar la superestructura.
      this.fundido?.remove();
      const anterior = document.createElement('canvas');
      const lienzo = this.renderer.domElement;
      anterior.width = lienzo.width;
      anterior.height = lienzo.height;
      anterior.className = 'fundido-puente';
      this.necesitaDibujo = true;
      this.render();
      anterior.getContext('2d').drawImage(lienzo, 0, 0);
      this.cont.appendChild(anterior);
      this.fundido = anterior;
      const animacion = anterior.animate([{opacity:1}, {opacity:0}], {duration:420, easing:'ease-in-out'});
      animacion.onfinish = () => {
        anterior.remove();
        if (this.fundido === anterior) this.fundido = null;
      };
    }

    _situarPuente() {
      const cabina = this.puente.grupo;
      cabina.rotation.y = this.buque.rotation.y;
      cabina.position.copy(this.ojoPuente).applyQuaternion(this.buque.quaternion).add(this.buque.position);
      this.camera.position.copy(cabina.position);
      const vista = this.tmp.set(Math.sin(this.giro)*Math.cos(this.inclinacion-.105),
        Math.sin(this.inclinacion-.105),-Math.cos(this.giro)*Math.cos(this.inclinacion-.105));
      this.controles.target.copy(vista.applyQuaternion(cabina.quaternion)).multiplyScalar(.03).add(cabina.position);
      this.camera.lookAt(this.controles.target);
    }

    /** Actualiza los objetos 3D con el estado actual del motor. */
    sincronizar(sim, seleccion, forzar) {
      this.sim = sim;
      this.seleccion = seleccion;
      this.efectos.registrarViento(sim);
      if (!forzar && (this._oculta() || !this.cont.clientWidth || !this.cont.clientHeight)) {
        this.sincronizacionPendiente = true;
        return;
      }
      this.sincronizacionPendiente = false;
      const pb = sim.posBuque(sim.t);
      const pbE = aEscena(pb[0], pb[1], 0);
      // El buque y su grupo; la cámara acompaña al buque salvo en modo seguir
      const delta = this.tmp.copy(pbE).sub(this.grupoBuque.position);
      this.grupoBuque.position.copy(pbE);
      this.rosa.position.copy(pbE);
      this.rosa.position.y = 0.012;
      this.buque.position.copy(pbE);
      this.buque.position.y = sim.arfada(sim.t) * KM;
      this.buque.rotation.y = -sim.P.rumbo_buque * D2R;
      this.antena.rotation.y = -(sim.anguloHaz - sim.P.rumbo_buque) * D2R;
      this.haz.rotation.y = -sim.anguloHaz * D2R;
      if (this.modo !== 'seguir' && this.modo !== 'libre' && delta.lengthSq() > 0 && !forzar) {
        if (this.transicion) {
          this.transicion.pos.add(delta);
          this.transicion.mira.add(delta);
          this.transicion.origen.add(delta);
        }
        this.controles.target.add(delta);
        this.camera.position.add(delta);
      }

      const p = new T.Vector3();
      for (const a of sim.amenazas) {
        if (!a.lanzada) continue;
        const o = this.objetos.get(a) || this._objetoAmenaza(a);
        // Cambios de estado: color, marcadores persistentes y efectos
        if (o.estado !== a.estado || o.clasif !== a.clasif) {
          if (o.estado !== a.estado) {
            if (a.estado === 'NEU') {
              const pNeu = aEscena(...a.pInterceptacion);
              this.efectos.agregar('aire', pNeu, a.tFin, a.id);
              o.marcadores.push(this._marcador(pNeu, 0x1e7f4f, 'neu'));
            }
            if (a.estado === 'IMP' && a.impacto) {
              const pImp = aEscena(...a.impacto);
              this.efectos.agregar(a.impactoLetal ? 'casco' : 'mar', pImp, a.tFin, a.id);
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
          o.et.element.style.setProperty('--c', '#' + o.mat.color.getHexString());
        }
        if (a.pDeteccion && !o.mDet) {
          o.mDet = this._marcador(aEscena(a.pDeteccion[0], a.pDeteccion[1], a.pDeteccion[2]), 0x2a78d6, 'det');
          o.marcadores.push(o.mDet);
        }
        while (o.nFallos < a.fallosPuntos.length) {
          const fp = a.fallosPuntos[o.nFallos++];
          const pFal = aEscena(fp.p[0], fp.p[1], fp.p[2]);
          const marcaFallo = this._marcador(pFal, 0xe65100, 'fallo');
          marcaFallo.userData.tFallo = fp.t;
          o.marcadores.push(marcaFallo);
        }
        const vivo = a.vuelo;
        o.grupo.visible = vivo;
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
          const columna = o.tallo.children[0];
          columna.position.set(p.x, 0, p.z);
          columna.scale.set(0.08, Math.max(0, p.y), 0.08);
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
        let detalleEtiqueta = '';
        if (a === seleccion && vivo) {
          const tti = a.pred ? Math.max(0, a.pred.tImp - sim.t) : null;
          detalleEtiqueta = `<small>${Math.round(a.s[2])} m${tti !== null ? ` · TTI ${tti.toFixed(1).replace('.', ',')} s` : ''}</small>`;
        }
        const tipo = a.tipo === 'balistica' ? 'Balística' : 'Rasante';
        const ficha = `<b><span>${tipo} · </span>${a.id}${tagReen}</b><small>${CH.NOMBRE_ESTADO[a.estado]}</small>${detalleEtiqueta}`;
        if (o.ultimaFicha !== ficha) {
          el.innerHTML = ficha;
          o.ultimaFicha = ficha;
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
        const mira = this.transicion ? this.transicion.mira : this.controles.target;
        const posicion = this.transicion ? this.transicion.pos : this.camera.position;
        const d = objetivo.clone().sub(mira);
        mira.copy(objetivo);
        posicion.add(d);
      }
    }

    /** Dibuja un cuadro. Escala los objetos según la distancia a la cámara. */
    render() {
      if (!this.sim || this._oculta() || !this.cont.clientWidth || !this.cont.clientHeight) return;
      if (this.sincronizacionPendiente) this.sincronizar(this.sim,this.seleccion);
      const ahora = performance.now();
      if (this.transicion) {
        const tr = this.transicion, u = Math.min(1,(ahora-tr.t0)/830);
        const f = u*u*(3-2*u), a = tr.inicio, b = tr.fin;
        this.controles.target.lerpVectors(tr.origen,tr.mira,f);
        this.camera.position.setFromSphericalCoords(Math.exp(Math.log(a.radius)*(1-f)+Math.log(b.radius)*f),
          a.phi+(b.phi-a.phi)*f,a.theta+(b.theta-a.theta)*f).add(this.controles.target);
        this.necesitaDibujo = true;
        if (u===1) this.transicion=null;
      }
      if (this.controles.enabled) this.controles.update();
      if (!this.necesitaDibujo && !this.transicion) {
        this._contarFPS(ahora,false);
        return;
      }
      this.necesitaDibujo = false;
      if (this.modo === 'puente') {
        this._situarPuente();
        this.puente.actualizar(this.sim);
      }
      this.camera.updateMatrixWorld();
      const cam = this.camera.position;
      const esc = (obj, k) => obj.scale.setScalar(Math.max(1e-4, cam.distanceTo(obj.position) * k));
      const escala = Math.max(1, cam.distanceTo(this.buque.position) * .20);
      this.buque.scale.setScalar(escala);
      this.efectos.dibujar(this.sim,this.camera);
      this.ambiente.actualizar(this.sim, this.camera, escala, this.efectos.luz);
      this.sol.target.position.copy(this.buque.position);
      this.sol.position.copy(this.buque.position).addScaledVector(this.ambiente.direccion, .3);
      if (this.ultimoTiempoSombra !== this.sim.t || this.ultimaEscala !== escala) {
        this.renderer.shadowMap.needsUpdate = true;
        this.ultimoTiempoSombra = this.sim.t;
        this.ultimaEscala = escala;
      }
      this.sol.castShadow = escala === 1;
      for (const o of this.objetos.values()) {
        o.et.visible = o.tallo.visible = o.grupo.visible && this.fichasActivas;
        if (o.grupo.visible) esc(o.grupo, o.a === this.seleccion ? 0.024 : 0.018);
        if (o.marca.visible) esc(o.marca, 0.012);
        for (const m of o.marcadores) {
          const edad = this.sim.t - m.userData.tFallo;
          const pulso = edad >= 0 && edad < 1.2 ? Math.sin(Math.PI * edad / 1.2) : 0;
          esc(m, 0.01 + .045 * pulso);
        }
      }
      for (const o of this.objInterceptores.values()) {
        esc(o.malla, 0.016);
        esc(o.pipMesh, 0.01);
      }
      this.ambiente.reflejar(this.renderer, this.camera, this.buque);
      if (this.filtro) this.filtro.dibujar(this.scene, this.camera);
      else this.renderer.render(this.scene, this.camera);
      this.capa.render(this.scene, this.camera);
      this._distribuirFichas();
      this._contarFPS(ahora,true);
    }

    _oculta() {
      return document.hidden || !this.enPantalla;
    }

    _contarFPS(ahora, dibujo) {
      if (!this.verFPS) return;
      if (!this.inicioFPS) { this.inicioFPS = ahora; this.cuadrosFPS = 0; }
      if (dibujo) this.cuadrosFPS++;
      const intervalo = ahora - this.inicioFPS;
      if (intervalo < 1000) return;
      this.lecturaFPS.textContent = Math.round(this.cuadrosFPS * 1000 / intervalo) + ' FPS';
      this.inicioFPS = ahora;
      this.cuadrosFPS = 0;
    }

    // Distribución en píxeles. Cada ficha conserva su anclaje al objeto 3D.
    _distribuirFichas() {
      if (!this.grupoBuque.visible && !this.rosa.visible && !this.etBuque.visible &&
          (!this.fichasActivas || !this.objetos.size)) return;
      const ancho = this.cont.clientWidth, alto = this.cont.clientHeight;
      const origen = this.cont.getBoundingClientRect();
      const bandas = [];
      for (const control of this.obstaculos) {
        const r = control.getBoundingClientRect();
        if (r.width && r.height) bandas.push({izquierda:r.left-origen.left, derecha:r.right-origen.left,
          arriba:r.top-origen.top, abajo:r.bottom-origen.top});
      }
      const cambios = [];
      const orden = Array.from(this.objetos.values()).sort((a,b) => Number(b.a===this.seleccion)-Number(a.a===this.seleccion));
      const etiquetas = orden.map(o => o.et);
      for (const grupo of [this.rosa, this.grupoBuque]) {
        grupo.traverseVisible(o => { if (o.isCSS2DObject) etiquetas.push(o); });
      }
      if (this.etBuque.visible) etiquetas.push(this.etBuque);
      for (const et of etiquetas) {
        if (!et.visible) continue;
        const p = et.getWorldPosition(this.tmp).project(this.camera);
        const el = et.element;
        if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || Math.abs(p.z) > 1) {
          cambios.push([el, null, null]);
          continue;
        }
        const w = el.offsetWidth, h = el.offsetHeight;
        const x = (p.x + 1) * ancho / 2 - w / 2, y = (1 - p.y) * alto / 2 - h / 2;
        const izquierda = T.MathUtils.clamp(x, 2, ancho - w - 2);
        const ocupadas = bandas.filter(b => izquierda < b.derecha + 3 && izquierda + w > b.izquierda - 3);
        const opciones = [T.MathUtils.clamp(y, 2, alto - h - 2)];
        for (const b of ocupadas) opciones.push(b.arriba - h - 3, b.abajo + 3);
        opciones.sort((a,b) => Math.abs(a-y) - Math.abs(b-y));
        const desplazamiento = el.classList.contains('et-amenaza') ? Math.max(65,alto*.22) : 12;
        const arriba = opciones.find(t => t >= 2 && t+h <= alto-2 &&
          ocupadas.every(b => t+h <= b.arriba-3 || t >= b.abajo+3) && Math.abs(t-y)<desplazamiento);
        if (arriba === undefined) { cambios.push([el,null,null]); continue; }
        bandas.push({ izquierda, derecha: izquierda+w, arriba, abajo: arriba+h });
        cambios.push([el, Math.round(izquierda-x), Math.round(arriba-y)]);
      }
      for (const [el, dx, dy] of cambios) {
        el.style.visibility = dx === null ? 'hidden' : '';
        if (dx === null) continue;
        el.style.translate = dx+'px '+dy+'px';
        el.style.setProperty('--guia-ficha', Math.max(0,Math.abs(dy)-3)+'px');
        el.classList.toggle('debajo', dy > 0);
      }
    }

    ajustar() {
      this.necesitaDibujo = true;
      if (!this.cont.clientWidth || !this.cont.clientHeight) return;
      const w = this.cont.clientWidth;
      const h = Math.max(10, this.cont.clientHeight);
      this.renderer.setSize(w, h, false);
      if (this.filtro) this.filtro.ajustar();
      this.renderer.domElement.style.width = w + 'px';
      this.renderer.domElement.style.height = h + 'px';
      this.capa.setSize(w, h);
      const aspecto = w / h;
      if (this.modo === 'orbital' && this.aspectoAnterior) {
        const apertura = a => Math.max(1, 1.45 / Math.max(.65, a));
        const factor = apertura(aspecto) / apertura(this.aspectoAnterior);
        const t = this.controles.target;
        this.camera.position.sub(t).multiplyScalar(factor).add(t);
        if (this.transicion) {
          const {pos, mira} = this.transicion;
          pos.sub(mira).multiplyScalar(factor).add(mira);
          this.transicion.fin.radius = pos.distanceTo(mira);
        }
      }
      this.aspectoAnterior = aspecto;
      this.camera.aspect = aspecto;
      this.camera.updateProjectionMatrix();
    }

    _eventos() {
      const el = this.capa.domElement;
      this.cont.addEventListener('keydown', (e) => {
        if (this.modo !== 'libre' || !['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) return;
        e.preventDefault();
        this.transicion = null;
        const paso = Math.max(.003, this.controles.target.distanceTo(this.camera.position) * .09);
        const avance = this.camera.getWorldDirection(new T.Vector3());
        avance.y = 0;
        avance.normalize();
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') avance.cross(this.camera.up);
        avance.multiplyScalar((e.key === 'ArrowDown' || e.key === 'ArrowLeft') ? -paso : paso);
        this.camera.position.add(avance);
        this.controles.target.add(avance);
        this.necesitaDibujo = true;
      });
      const visor = this.cont.closest('.visor');
      this.obstaculos = visor.querySelectorAll('.placa-vista,.clave,.rumbo,.rotulo-buque,.fps-visor,.salir-visor,.reproduccion-visor');
      this.lecturaFPS = visor.querySelector('[data-lectura-fps]');
      visor.querySelector('[data-fps]').addEventListener('change', e => {
        this.verFPS=e.target.checked;
        this.lecturaFPS.hidden=!this.verFPS;
        this.lecturaFPS.textContent='… FPS';
        this.inicioFPS=0;
      });
      const despertar = () => {
        this.necesitaDibujo=true;
        this.inicioFPS=0;
      };
      document.addEventListener('visibilitychange',despertar);
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entrada])=>{
          this.enPantalla=entrada.isIntersecting;
          despertar();
        }).observe(this.cont);
      }
      let x0 = 0, y0 = 0;
      el.addEventListener('pointermove', e => {
        if (this.modo!=='puente' || !(e.buttons & 1)) return;
        this.giro=T.MathUtils.clamp(this.giro-e.movementX*.002,-.55,.55);
        this.inclinacion=T.MathUtils.clamp(this.inclinacion+e.movementY*.002,-.23,.22);
        this.necesitaDibujo=true;
      });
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

  document.querySelector('[data-salir-visor]')?.addEventListener('click', () => document.exitFullscreen());
  CH.Escena3D = Escena3D;
})(typeof globalThis !== 'undefined' ? globalThis : this);
