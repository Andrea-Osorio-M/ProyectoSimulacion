/* Partículas cosméticas agrupadas en dos llamadas de dibujo. Las fichas de evento
 * conservan coordenadas en km y segundos del motor. El atlas se calcula localmente. */
(function (CH, T) {
  'use strict';
  const tau = 2 * Math.PI;
  function azar(semilla) {
    return () => {
      semilla = (Math.imul(1664525, semilla) + 1013904223) >>> 0;
      return semilla / 4294967296;
    };
  }
  function atlas() {
    const n = 128,
      lado = n * 2,
      datos = new Uint8Array(lado * lado * 4);
    const rnd = azar(18721),
      tabla = Float32Array.from({ length: 4096 }, rnd);
    function ruido(x, y) {
      const i = Math.floor(x),
        j = Math.floor(y);
      let u = x - i,
        v = y - j;
      u *= u * (3 - 2 * u);
      v *= v * (3 - 2 * v);
      const fila = (k) => {
        const a = tabla[(k & 63) * 64 + (i & 63)],
          b = tabla[(k & 63) * 64 + ((i + 1) & 63)];
        return a + (b - a) * u;
      };
      return fila(j) * (1 - v) + fila(j + 1) * v;
    }
    function relieve(x, y, k) {
      return (
        0.51 * ruido(3.8 * x + k, 3.8 * y) +
        0.27 * ruido(8 * x, 8 * y + k) +
        0.14 * ruido(17 * x + k, 17 * y) +
        0.08 * ruido(34 * x, 34 * y)
      );
    }
    for (let k = 0; k < 4; k++)
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const x = (2 * (i + 0.5)) / n - 1,
            y = (2 * (j + 0.5)) / n - 1;
          const r = relieve(x, y, 9 * k),
            radio = Math.hypot(x, y);
          const d = T.MathUtils.clamp((0.75 - radio + (r - 0.5) * 0.62) * 5, 0, 1);
          const normal = relieve(x - 0.035, y + 0.05, 9 * k) - r;
          const offset = 4 * ((j + (k >> 1) * n) * lado + i + (k % 2) * n);
          datos[offset] = 255 * T.MathUtils.clamp(0.55 + 0.28 * y - 0.16 * x + normal * 2.4, 0, 1);
          datos[offset + 1] = 255 * r;
          datos[offset + 2] = 255 * T.MathUtils.clamp(1 - radio, 0, 1);
          // Desvanecimiento radial obligatorio: el alfa llega a cero antes del borde de la celda,
          // así el ruido nunca deja recortes cuadrados en el humo ni sangra entre celdas del atlas.
          const borde = T.MathUtils.clamp((0.96 - radio) / 0.24, 0, 1);
          datos[offset + 3] = 255 * d * d * (3 - 2 * d) * borde * borde * (3 - 2 * borde);
        }
    const tx = new T.DataTexture(datos, lado, lado);
    tx.magFilter = T.LinearFilter;
    tx.minFilter = T.LinearMipmapLinearFilter;
    tx.generateMipmaps = true;
    tx.needsUpdate = true;
    return tx;
  }

  // Los atributos se reservan una vez. Cada instancia puede ser una voluta, gota o ascua.
  function lote(scene, mapa, aditivo) {
    const max = 3072,
      g = new T.InstancedBufferGeometry(),
      plano = new T.PlaneGeometry(1, 1);
    g.index = plano.index;
    g.setAttribute('position', plano.attributes.position);
    g.setAttribute('uv', plano.attributes.uv);
    const atributos = [3, 4, 4].map((n) =>
      new T.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(T.DynamicDrawUsage),
    );
    ['centro', 'forma', 'aspecto'].forEach((s, i) => g.setAttribute(s, atributos[i]));
    const mat = new T.ShaderMaterial({
      uniforms: { atlas: { value: mapa } },
      transparent: true,
      depthWrite: false,
      blending: aditivo ? T.AdditiveBlending : T.NormalBlending,
      vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        attribute vec3 centro; attribute vec4 forma,aspecto;
        varying vec2 tex,local; varying vec4 tono;
        void main(){
          vec4 p=viewMatrix*vec4(centro,1.);
          float c=cos(forma.z),s=sin(forma.z);
          p.xy+=mat2(c,s,-s,c)*(position.xy*forma.xy);
          gl_Position=projectionMatrix*p;
          tex=(uv+vec2(mod(forma.w,2.),floor(forma.w*.5)))*.5;
          tono=aspecto; local=uv*2.-1.;
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `#include <common>
        #include <logdepthbuf_pars_fragment>
        uniform sampler2D atlas; varying vec2 tex,local; varying vec4 tono;
        void main(){
          #include <logdepthbuf_fragment>
          vec4 mapa=texture2D(atlas,tex);
          float a=mapa.a*tono.y; vec3 color;
          if(tono.x<.5){
            float lava=clamp(mapa.g*1.45+mapa.b*.67+tono.z-1.04,0.,1.);
            color=mix(vec3(.18,.023,.004),vec3(1.75,.19,.005),smoothstep(.05,.48,lava));
            color=mix(color,vec3(3.8,1.9,.26),smoothstep(.53,.90,lava));
          }else if(tono.x<1.5){
            color=mix(vec3(.025,.027,.031),vec3(.29,.275,.25),mapa.r)*tono.w;
            color+=vec3(.24,.068,.014)*tono.z*(1.-mapa.r);
          }else if(tono.x<2.5){
            color=mix(vec3(.17,.32,.38),vec3(.99,1.04,1.03),mapa.r)*tono.w;
          }else{
            float d=dot(local,local);
            a=exp(-d*(tono.x<3.5 ? 4.8 : 6.5))*(1.-smoothstep(.73,1.,length(local)))*tono.y;
            color=mix(vec3(2.,.37,.025),vec3(4.5,3.45,1.8),exp(-d*12.));
          }
          gl_FragColor=vec4(color,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new T.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = aditivo ? 5 : 4;
    scene.add(mesh);
    let cantidad = 0;
    return {
      abrir() {
        cantidad = 0;
      },
      poner(x, y, z, w, h, ang, tile, tipo, alpha, calor, valor) {
        if (cantidad === max || alpha < 0.002) return;
        atributos[0].setXYZ(cantidad, x, y, z);
        atributos[1].setXYZW(cantidad, w, h, ang, tile);
        atributos[2].setXYZW(cantidad, tipo, alpha, calor, valor);
        cantidad++;
      },
      cerrar() {
        g.instanceCount = cantidad;
        mesh.visible = cantidad > 0;
        if (cantidad) for (const a of atributos) a.needsUpdate = true;
      },
    };
  }
  CH.crearEfectosMarinos = function (scene) {
    const mapa = atlas(),
      velos = lote(scene, mapa, false),
      llamas = lote(scene, mapa, true);
    const eventos = [],
      bancos = new Map();
    const luz = new T.PointLight(0xffa154, 0, 0.38, 2);
    scene.add(luz);
    // Placas superficiales: cada evento acuático tiene su propio anillo texturado.
    const ondas = [],
      geometria = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    function onda(i, e, t, escala) {
      if (!ondas[i]) {
        const mat = new T.ShaderMaterial({
          uniforms: { edad: { value: 0 } },
          transparent: true,
          depthWrite: false,
          vertexShader: `#include <common>
          #include <logdepthbuf_pars_vertex>
          varying vec2 q; void main(){q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          #include <logdepthbuf_vertex>
          }`,
          fragmentShader: `#include <common>
          #include <logdepthbuf_pars_fragment>
          varying vec2 q; uniform float edad; void main(){
          #include <logdepthbuf_fragment>
          float a=atan(q.y,q.x),r=length(q)+.012*sin(15.*a)+.008*sin(21.*a+edad*.7);
          float banda=exp(-pow((r-.83)/.035,2.))+.42*exp(-pow((r-.71)/.055,2.));
          float grano=.55+.45*sin(q.x*82.+sin(q.y*51.))*sin(q.y*94.+sin(q.x*43.));
          float espuma=banda*(.38+.62*grano)+.34*grano*exp(-r*r*8.);
          gl_FragColor=vec4(.75,.86,.87,espuma*max(0.,1.-edad/8.));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          }`,
        });
        ondas[i] = new T.Mesh(geometria, mat);
        ondas[i].renderOrder = 3;
        scene.add(ondas[i]);
      }
      const m = ondas[i];
      m.visible = true;
      m.position.set(e.p.x, 0.0016, e.p.z);
      m.scale.setScalar((0.009 + 0.012 * Math.sqrt(t)) * escala);
      m.material.uniforms.edad.value = t;
    }
    let fraccion = 1;
    // Integral gráfica del viento observado, incluidas las ráfagas. Cada voluta
    // deriva desde su propio instante de emisión, incluso al regresar al visor.
    const muestras = [];
    const viento = new T.Vector2(),
      recorrido = new T.Vector2(),
      deriva = new T.Vector2();
    let tiempoViento = null;
    function registrarViento(sim) {
      const t = sim.t;
      if (tiempoViento === t) return;
      if (tiempoViento !== null) {
        const medioPaso = (t - tiempoViento) * 0.0005;
        recorrido.x += (viento.x + sim.viento[0]) * medioPaso;
        recorrido.y += (viento.y + sim.viento[1]) * medioPaso;
      }
      viento.fromArray(sim.viento);
      tiempoViento = t;
      if (!muestras.length || t - muestras.at(-1).t >= 0.1) muestras.push({ t, p: recorrido.clone() });
      while (muestras.length > 1 && muestras[1].t < t - 24) muestras.shift();
    }
    function derivaDesde(t) {
      let a = 0,
        b = muestras.length;
      while (a + 1 < b) {
        const m = (a + b) >> 1;
        if (muestras[m].t > t) b = m;
        else a = m;
      }
      const ini = muestras[a],
        fin = muestras[b];
      const dt = (fin ? fin.t : tiempoViento) - ini.t;
      const f = dt ? T.MathUtils.clamp((t - ini.t) / dt, 0, 1) : 0;
      deriva
        .lerpVectors(ini.p, fin ? fin.p : recorrido, f)
        .sub(recorrido)
        .negate();
    }
    function banco(id) {
      if (!bancos.has(id)) {
        const rnd = azar(id);
        bancos.set(
          id,
          Array.from({ length: 74 }, () => ({
            a: rnd() * tau,
            b: rnd(),
            c: rnd(),
            d: rnd(),
            e: rnd(),
            k: Math.floor(rnd() * 4),
          })),
        );
      }
      return bancos.get(id);
    }
    return {
      luz,
      registrarViento,
      calidad(n) {
        fraccion = { bajo: 0.34, medio: 0.58, alto: 0.82, ultra: 1 }[n];
      },
      limpiar() {
        eventos.length = 0;
        bancos.clear();
        muestras.length = 0;
        recorrido.set(0, 0);
        tiempoViento = null;
        luz.intensity = 0;
      },
      agregar(tipo, p, t, id) {
        let hash = 2166136261;
        for (const s of String(id) + ':' + t) hash = Math.imul(hash ^ s.charCodeAt(0), 16777619);
        eventos.push({ tipo, p, t, id: hash });
      },
      dibujar(sim, cam) {
        velos.abrir();
        llamas.abrir();
        let nOndas = 0;
        luz.intensity = 0;
        // Orden de las capas transparentes entre focos simultáneos.
        eventos.sort((a, b) => cam.position.distanceToSquared(b.p) - cam.position.distanceToSquared(a.p));
        for (let j = 0; j < eventos.length; j++) {
          const ev = eventos[j],
            t = Math.max(0, sim.t - ev.t),
            agua = ev.tipo === 'mar',
            casco = ev.tipo === 'casco';
          const dur = agua ? 8 : casco ? 23 : 11;
          if (t > dur) {
            bancos.delete(ev.id);
            eventos.splice(j--, 1);
            continue;
          }
          const p = ev.p,
            patron = banco(ev.id);
          // Compensación de escala aparente en las vistas sinópticas, como los símbolos del visor.
          const k = Math.max(1, cam.position.distanceTo(p) * 0.42),
            radio = (casco ? 0.018 : 0.011) * k;
          if (agua && t < 8) onda(nOndas++, ev, t, k);
          const fuego = casco ? 2.45 : 1.65;
          for (let i = 0; i < Math.ceil(74 * fraccion); i++) {
            const { a, b, c, d, e, k: tile } = patron[i],
              dx = Math.cos(a),
              dz = Math.sin(a);
            if (agua) {
              if (i % 4 === 0 && t < 3) {
                const avance = Math.sqrt(t) * (0.006 + 0.009 * c) * k;
                const ancho = (0.005 + 0.007 * e + t * 0.003) * k;
                velos.poner(
                  p.x + dx * avance,
                  p.y + ancho * 0.18,
                  p.z + dz * avance,
                  ancho * 1.8,
                  ancho * (0.6 + d),
                  0,
                  tile,
                  2,
                  (1 - t / 3) * 0.69,
                  0,
                  0.92,
                );
              }
              const edad = t - 0.28 * b,
                vida = 1.6 + 1.25 * c;
              if (edad < 0 || edad > vida) continue;
              const f = edad / vida,
                arco = 4 * f * (1 - f);
              const abanico = i % 3 === 0;
              const altura = (abanico ? 0.009 + 0.021 * d : 0.019 + 0.03 * d) * (1 - 0.42 * b) * arco * k;
              const s = (abanico ? 0.0016 + 0.0045 * b : 0.004 + 0.01 * (1 - f) + 0.006 * b) * k;
              const desplazamiento = (0.001 + edad * (abanico ? 0.013 + 0.011 * b : 0.006 * b)) * k;
              const v = cam.matrixWorldInverse.elements,
                horizontal = v[0] * dx + v[8] * dz;
              velos.poner(
                p.x + dx * desplazamiento,
                p.y + altura,
                p.z + dz * desplazamiento,
                s,
                s * (1.35 + 2.1 * d),
                -horizontal * (abanico ? 0.69 : 0.13),
                tile,
                2,
                (1 - f) * 0.82,
                0,
                0.8 + 0.32 * e,
              );
              if (abanico) {
                const gota = s * 0.26;
                velos.poner(
                  p.x + dx * desplazamiento * 1.2,
                  p.y + altura + s * 2,
                  p.z + dz * desplazamiento * 1.2,
                  gota,
                  gota * 2,
                  -horizontal * 0.6,
                  tile,
                  2,
                  1 - f,
                  0,
                  1.2,
                );
              }
              continue;
            }
            if (i % 3 === 0 && t < fuego) {
              const f = t / fuego,
                expansion = 1 - Math.exp(-t * 5);
              const s = radio * (0.6 + 0.82 * c) * (0.4 + expansion);
              const x = p.x + dx * b * radio * expansion,
                y = p.y + radio * (0.35 + e) * expansion,
                z = p.z + dz * b * radio * expansion;
              const calor = 0.48 - 0.53 * f - 0.13 * b;
              velos.poner(
                x,
                y,
                z,
                s,
                s * (0.95 + 0.35 * e),
                a + 0.21 * t,
                tile,
                0,
                0.89 * (1 - f * f),
                calor,
                1,
              );
              llamas.poner(
                x,
                y,
                z,
                s * 0.85,
                s * (0.8 + 0.3 * e),
                a + 0.21 * t,
                tile,
                0,
                0.21 * (1 - f * f),
                calor + 0.11,
                1,
              );
            } else if (i % 3 === 1 && t < 1.35) {
              const r = (1 - Math.exp(-3.4 * t)) * radio * (1.2 + 2.5 * d);
              const x = dx * r,
                y = (c - 0.17) * r * 1.7 - 0.12 * t * t * radio;
              const v = cam.matrixWorldInverse.elements;
              const ang = Math.atan2(
                v[1] * dx + v[5] * (c - 0.17) * 1.7 + v[9] * dz,
                v[0] * dx + v[4] * (c - 0.17) * 1.7 + v[8] * dz,
              );
              llamas.poner(
                p.x + x,
                p.y + y,
                p.z + dz * r,
                radio * (0.48 + 0.65 * b),
                radio * 0.045,
                ang,
                tile,
                3,
                (1 - t / 1.35) * 0.95,
                0,
                1,
              );
            }
            const inicio = i % 4 === 0 ? 0.035 + 0.22 * b : 0.28 + b * (casco ? 8.2 : 2.0);
            const edad = t - inicio,
              vida = (dur - inicio) * (0.58 + 0.42 * d);
            if (edad <= 0 || edad > vida) continue;
            const f = edad / vida,
              s = radio * (0.53 + 0.78 * c + Math.sqrt(edad) * 0.6);
            const ext = radio * (0.7 + b) * Math.min(1, edad + 0.2);
            const alturaInicial = inicio < 0.45 ? 0.8 + e : 0.05 + 0.45 * e;
            derivaDesde(ev.t + inicio);
            velos.poner(
              p.x + dx * ext + deriva.x,
              p.y + radio * (alturaInicial + Math.sqrt(edad) * 0.72 + edad * (0.35 + 0.27 * d)),
              p.z + dz * ext - deriva.y,
              s,
              s * (0.95 + 0.3 * b),
              a + 0.09 * edad * (c - 0.5),
              tile,
              1,
              Math.min(1, edad * 4) * (1 - f) * 0.86,
              Math.exp(-edad * 2),
              casco ? 0.72 : 1.05,
            );
          }
          if (!agua && t < 0.46) {
            const s = radio * (5.6 + 2 * t);
            llamas.poner(p.x, p.y + 0.25 * radio, p.z, s, s, 0, 0, 4, 0.66 * Math.exp(-t * 8), 0, 1);
          }
          if (casco && t < fuego) {
            const intensidad = 0.012 * Math.exp(-1.3 * t) * (0.85 + 0.15 * Math.cos(t * 23));
            if (intensidad > luz.intensity) {
              luz.intensity = intensidad;
              luz.position.copy(p);
              luz.position.y += 0.009;
            }
          }
        }
        for (let i = nOndas; i < ondas.length; i++) ondas[i].visible = false;
        velos.cerrar();
        llamas.cerrar();
      },
    };
  };
})(window.CH, window.THREE);
