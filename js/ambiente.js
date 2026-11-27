/* Mar y cielo comparten el horizonte y la dirección de luz. El ruido periódico
 * se crea una vez y solo se usa para color, normales y espuma decorativos. */
(function (CH, T) {
  'use strict';
  function texturaRuido() {
    const n = 256,
      data = new Uint8Array(n * n * 4);
    let estado = 1337;
    for (let i = 0; i < data.length; i++) {
      estado = (Math.imul(1664525, estado) + 1013904223) >>> 0;
      data[i] = estado >>> 24;
    }
    const tx = new T.DataTexture(data, n, n, T.RGBAFormat);
    tx.wrapS = tx.wrapT = T.RepeatWrapping;
    tx.magFilter = T.LinearFilter;
    tx.minFilter = T.LinearMipmapLinearFilter;
    tx.generateMipmaps = true;
    tx.needsUpdate = true;
    return tx;
  }
  // Anillos concéntricos concentran vértices cerca de la línea de flotación.
  function superficie(sectores, filas) {
    const posiciones = [0, 0, 0],
      indices = [];
    const crecimiento = Math.log(1500 / 0.0018) / (filas - 1);
    for (let j = 0; j < filas; j++) {
      const r = 0.0018 * Math.exp(crecimiento * j);
      for (let i = 0; i < sectores; i++) {
        const ang = (i * 2 * Math.PI) / sectores;
        posiciones.push(r * Math.cos(ang), 0, r * Math.sin(ang));
        const a = 1 + j * sectores + i,
          b = 1 + j * sectores + ((i + 1) % sectores);
        if (j === 0) indices.push(0, b, a);
        else indices.push(a - sectores, b - sectores, a, b - sectores, b, a);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(posiciones, 3));
    geo.setIndex(indices);
    return geo;
  }
  const comun = `
    uniform sampler2D ruido, panorama;
    uniform vec3 luz;
    float noise2(vec2 p){
      vec2 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      return texture2D(ruido,(i+f+.5)/256.).r;
    }
    vec3 cielo(vec3 d){
      vec2 uv=vec2(fract(.5+atan(d.z,d.x)*.15915494+.46),.5+asin(clamp(d.y,-1.,1.))*.31830989);
      return texture2D(panorama,uv).rgb;
    }
  `;
  CH.crearAmbiente = function (scene, alCargar) {
    const angulo = (0.595 - 0.5 - 0.46) * Math.PI * 2,
      altura = (0.5 - 0.235) * Math.PI;
    const direccion = new T.Vector3(
      Math.cos(angulo) * Math.cos(altura),
      Math.sin(altura),
      Math.sin(angulo) * Math.cos(altura),
    );
    const cargador = new T.TextureLoader();
    const cielo = cargador.load(CH.texturasMarinas.cielo, alCargar);
    cielo.wrapS = T.RepeatWrapping;
    cielo.colorSpace = T.SRGBColorSpace;
    cielo.mapping = T.EquirectangularReflectionMapping;
    scene.environment = cielo;
    const normales = cargador.load(CH.texturasMarinas.normales, alCargar);
    normales.wrapS = normales.wrapT = T.RepeatWrapping;
    normales.anisotropy = 4;
    const uniformes = {
      luz: { value: direccion },
      ruido: { value: texturaRuido() },
      panorama: { value: cielo },
      olas: { value: normales },
      fase: { value: 0 },
      mar: { value: 0.5 },
      viento: { value: new T.Vector2(1, 0) },
      buque: { value: new T.Vector2() },
      proa: { value: new T.Vector2(0, -1) },
      tam: { value: 1 },
      marcha: { value: 0 },
      detalle: { value: 1 },
    };
    const domo = new T.Mesh(
      new T.SphereGeometry(900, 40, 16),
      new T.ShaderMaterial({
        uniforms: uniformes,
        side: T.BackSide,
        depthWrite: false,
        depthTest: false,
        vertexShader: `varying vec3 rayo;
        void main(){rayo=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww;}`,
        fragmentShader:
          comun +
          `varying vec3 rayo;
        void main(){gl_FragColor=vec4(cielo(normalize(rayo)),1.);
        #include <colorspace_fragment>
        }`,
      }),
    );
    domo.renderOrder = -100;
    scene.add(domo);
    const mallas = { bajo: superficie(48, 48), medio: superficie(112, 106) };
    const agua = new T.Mesh(
      mallas.medio,
      new T.ShaderMaterial({
        uniforms: uniformes,
        vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        varying vec3 mundo;
        uniform float fase, mar;
        uniform vec2 viento;
        void main(){mundo=(modelMatrix*vec4(position,1.)).xyz;
        vec2 m=mundo.xz*1000.;
        vec2 lado=vec2(-viento.y,viento.x);
        float q=dot(m,viento), l=dot(m,lado);
        float h=.38*sin(.27*q+.055*l-fase)+.19*sin(.44*q-.09*l-1.4*fase)+.11*sin(.74*q+.26*l-1.7*fase);
        mundo.y+=.001*mar*h*(1.-smoothstep(.18,.58,length(position.xz)));
        gl_Position=projectionMatrix*viewMatrix*vec4(mundo,1.);
        #include <logdepthbuf_vertex>
        }`,
        fragmentShader:
          comun +
          `
        #include <common>
        #include <logdepthbuf_pars_fragment>
        varying vec3 mundo;
        uniform vec2 viento,buque,proa;
        uniform float fase,mar,tam,marcha,detalle;
        uniform sampler2D olas;
        void main(){
          #include <logdepthbuf_fragment>
          vec2 m=mundo.xz*1000., lado=vec2(-viento.y,viento.x);
          vec2 q=vec2(dot(m,viento),dot(m,lado));
          vec2 p=q/37.;
          vec2 mov=vec2(fase*.014,fase*.005);
          vec3 onda=texture2D(olas,p-mov).rgb-.5;
          mat2 rot=mat2(.8,.6,-.6,.8);
          vec2 s=onda.xy*1.37+rot* (texture2D(olas,rot*p*2.63+mov).rg-.5)*.72;
          if(detalle>.5) s+=(texture2D(olas,p*8.4-mov*1.6).rg-.5)*.34;
          float huella=max(fwidth(q.x),fwidth(q.y));
          float resolucion=1.-smoothstep(.6,5.,huella);
          s+=resolucion*vec2(.102*cos(.27*q.x+.055*q.y-fase)+.084*cos(.44*q.x-.09*q.y-1.4*fase),.025);
          // A grandes distancias el píxel integra muchas facetas de agua.
          s*=mix(.17,1.,1.-smoothstep(2.,30.,huella));
          s*=mar;
          vec2 slope=s.x*viento+s.y*lado*.65;
          vec3 n=normalize(vec3(slope.x,1.,slope.y));
          vec3 v=normalize(cameraPosition-mundo);
          vec3 reflejo=reflect(-v,n);
          float mirada=clamp(dot(n,v),.0,1.);
          float fresnel=.045+.69*pow(1.-mirada,4.2);
          vec2 local=(mundo.xz-buque)*1000./tam;
          float a=dot(local,proa), b=abs(dot(local,vec2(-proa.y,proa.x)));
          float cerca=exp(-max(0.,b-7.)*.47)*exp(-max(0.,abs(a)-52.)*.14);
          float cresta=clamp(.47+onda.z*1.9+s.x*.4,0.,1.);
          vec3 agua=mix(vec3(.006,.033,.055),vec3(.021,.111,.141),cresta);
          vec3 color=mix(agua,cielo(normalize(vec3(reflejo.x,abs(reflejo.y),reflejo.z))),fresnel);
          color*=1.-.52*cerca;
          vec3 mitad=normalize(luz+v);
          float brillo=pow(max(dot(n,mitad),0.),145.)*1.9;
          color+=vec3(1.,.85,.64)*brillo;
          // La estela se extiende con la distancia que ya recorrió el buque.
          float cola=max(0.,-a-56.), anchura=8.+cola*.11;
          float banda=exp(-pow((b-anchura)/(1.8+cola*.028),2.));
          float interior=exp(-pow(b/(4.+cola*.06),2.))*.46;
          float grano=.56*noise2(local*.38)+.29*noise2(local*.92)+.15*noise2(local*2.2);
          float estela=(banda+interior)*exp(-cola*.011)*smoothstep(0.,18.,-a-49.)*
                       (1.-smoothstep(marcha,marcha+7.,cola));
          float arco=exp(-pow((b-(77.-a)*.27)/1.65,2.))*smoothstep(39.,63.,a)*(1.-smoothstep(73.,79.,a));
          float anchoCasco=mix(8.7,0.,pow(clamp((a-15.)/62.,0.,1.),1.55));
          float lavado=exp(-pow((b-anchoCasco-.35)/(1.+abs(onda.z)*3.),2.))*
            smoothstep(-75.,-71.,a)*(1.-smoothstep(72.,77.,a))*mar*.67;
          float espuma=clamp(((estela+arco)*smoothstep(.0,5.,marcha)+lavado)*smoothstep(.27,.72,grano)*1.32,0.,.91);
          color=mix(color,vec3(.69,.83,.81),espuma);
          float bruma=1.-exp(-length(cameraPosition-mundo)*.009);
          color=mix(color,cielo(normalize(vec3(-v.x,.008,-v.z))),bruma*.91);
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
        }`,
      }),
    );
    agua.position.y = -0.00035;
    scene.add(agua);
    return {
      direccion,
      calidad(nivel) {
        uniformes.detalle.value = nivel === 'bajo' ? 0 : 1;
        agua.geometry = nivel === 'bajo' ? mallas.bajo : mallas.medio;
      },
      actualizar(sim, cam, escala) {
        domo.position.copy(cam.position);
        if (!sim) return;
        const u = uniformes,
          dir = (sim.vientoDir * Math.PI) / 180;
        const rumbo = (sim.P.rumbo_buque * Math.PI) / 180;
        u.fase.value = (2 * Math.PI * sim.t) / Math.max(0.1, sim.P.T_ola);
        u.mar.value = Math.min(2.1, 0.25 + 0.48 * Math.sqrt(sim.Hs) + sim.vientoVel * 0.014);
        u.viento.value.set(Math.sin(dir), -Math.cos(dir));
        u.proa.value.set(Math.sin(rumbo), -Math.cos(rumbo));
        const pb = sim.posBuque(sim.t);
        u.buque.value.set(pb[0] / 1000, -pb[1] / 1000);
        agua.position.set(u.buque.value.x, -0.00035, u.buque.value.y);
        u.tam.value = escala;
        u.marcha.value = Math.min(250, Math.hypot(pb[0], pb[1]) / escala);
      },
    };
  };
})(window.CH, window.THREE);
