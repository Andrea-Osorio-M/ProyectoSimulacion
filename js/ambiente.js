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
    vec2 uvCielo(vec3 d){
      return vec2(fract(.5+atan(d.z,d.x)*.15915494),.5+asin(clamp(d.y,-1.,1.))*.31830989);
    }
    vec3 cielo(vec3 d){ return texture2D(panorama,uvCielo(d)).rgb; }
  `;
  CH.crearAmbiente = function (scene, alCargar) {
    // Centro del resplandor en el JPG equirectangular local de Kloppenheim.
    const angulo = (0.42 - 0.5) * Math.PI * 2,
      altura = (0.5 - 0.478) * Math.PI;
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
      amplitud: { value: 0 },
      numeroOnda: { value: 0 },
      velocidad: { value: 0 },
      reflejoCasco: { value: null },
      matrizEspejo: { value: new T.Matrix4() },
      espejoActivo: { value: false },
      viento: { value: new T.Vector2(1, 0) },
      buque: { value: new T.Vector2() },
      proa: { value: new T.Vector2(0, -1) },
      tam: { value: 1 },
      marcha: { value: 0 },
      detalle: { value: 1 },
      foco: { value: new T.Vector3() },
      intensidadFoco: { value: 0 },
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
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
      }),
    );
    domo.renderOrder = -100;
    scene.add(domo);
    const mallas = { bajo: superficie(64, 64), medio: superficie(144, 146), alta: superficie(224, 180) };
    // Altura y pendientes analíticas de tres trenes de ondas sobre el mismo punto.
    const trenes = `
      uniform float fase, amplitud, numeroOnda;
      uniform vec2 viento;
      vec3 oleaje(vec2 m){
        vec2 k1=numeroOnda*viento;
        vec2 k2=numeroOnda*1.83*(mat2(.83,.557,-.557,.83)*viento);
        vec2 k3=numeroOnda*3.61*(mat2(.65,-.76,.76,.65)*viento);
        vec3 a=vec3(dot(k1,m)-fase,dot(k2,m)-1.35*fase+1.6,dot(k3,m)-1.9*fase+.7);
        // Paquetes de oleaje: la fase varía suavemente en dirección transversal.
        vec3 u=vec3(dot(k2,m)*.089,dot(k3,m)*.068,dot(k1,m)*.21);
        a+=vec3(1.7,1.4,1.25)*sin(u);
        vec3 du=vec3(.1513,.0952,.2625)*cos(u);
        vec3 pesos=amplitud*vec3(.64,.24,.12);
        vec3 c=cos(a)*pesos;
        return vec3(dot(sin(a),pesos),(k1+du.x*k2)*c.x+(k2+du.y*k3)*c.y+(k3+du.z*k1)*c.z);
      }`;
    const agua = new T.Mesh(
      mallas.medio,
      new T.ShaderMaterial({
        extensions: { derivatives: true },
        uniforms: uniformes,
        vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        varying vec3 mundo;
        ${trenes}
        void main(){mundo=(modelMatrix*vec4(position,1.)).xyz;
        vec2 m=mundo.xz*1000.;
        mundo.y+=.001*oleaje(m).x*(1.-smoothstep(.24,.86,length(position.xz)));
        gl_Position=projectionMatrix*viewMatrix*vec4(mundo,1.);
        #include <logdepthbuf_vertex>
        }`,
        fragmentShader:
          comun +
          `
        #include <common>
        #include <logdepthbuf_pars_fragment>
        varying vec3 mundo;
        ${trenes}
        uniform vec2 buque,proa;
        uniform float mar,tam,marcha,detalle,velocidad;
        uniform sampler2D olas;
        uniform sampler2D reflejoCasco;
        uniform mat4 matrizEspejo;
        uniform bool espejoActivo;
        uniform vec3 foco;
        uniform float intensidadFoco;
        void main(){
          #include <logdepthbuf_fragment>
          vec2 m=mundo.xz*1000., lado=vec2(-viento.y,viento.x);
          vec2 q=vec2(dot(m,viento),dot(m,lado));
          vec3 ola=oleaje(m);
          vec2 p=q/24.;
          vec2 mov=vec2(fase*.014,fase*.005);
          vec2 paquetes=vec2(noise2(q*.009+mov*.23),noise2(q*.013+19.-mov*.17));
          p+=1.9*paquetes+.38*vec2(noise2(q*.043-mov),noise2(q*.035+5.+mov));
          vec3 onda=texture2D(olas,p-mov).rgb-.5;
          mat2 rot=mat2(.8,.6,-.6,.8);
          vec2 s=onda.xy*.79+ (texture2D(olas,rot*p*2.37+mov).rg-.5)*rot*.49;
          if(detalle>.5) s+=(texture2D(olas,(p*rot)*7.83-mov*1.6+paquetes).rg-.5)*rot*(.17+.22*paquetes.x);
          float huella=max(fwidth(q.x),fwidth(q.y));
          float resolucion=1.-smoothstep(.6,5.,huella);
          // A grandes distancias el píxel integra muchas facetas de agua.
          s*=mix(.17,1.,1.-smoothstep(2.,30.,huella));
          s*=mar;
          vec2 slope=s.x*viento+s.y*lado+ola.yz*resolucion;
          vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
          vec3 v=normalize(cameraPosition-mundo);
          vec3 reflejo=reflect(-v,n);
          float mirada=clamp(dot(n,v),.0,1.);
          float fresnel=.028+.91*pow(1.-mirada,4.6);
          vec2 local=(mundo.xz-buque)*1000./tam;
          float a=dot(local,proa), b=abs(dot(local,vec2(-proa.y,proa.x)));
          float cerca=exp(-max(0.,b-7.)*.47)*exp(-max(0.,abs(a)-52.)*.14);
          float cresta=ola.x/max(.01,amplitud)*(1.-smoothstep(.35,2.3,huella*numeroOnda));
          float contraluz=max(0.,dot(-v,luz))*.5+.5;
          float transmision=smoothstep(-.4,1.,cresta)*contraluz;
          // Trayecto óptico por la cara de la ola; el motor no contiene batimetría.
          float profundidadOptica=(1.25-.55*cresta)/max(.32,mirada);
          vec3 agua=vec3(.008,.037,.051)+vec3(.049,.16,.15)*exp(-.55*profundidadOptica)*transmision;
          agua*=1.+(noise2(mundo.xz*.48)-.5)*.22*(1.-resolucion);
          float lejano=smoothstep(.8,18.,huella);
          vec2 uvReflejo=uvCielo(normalize(vec3(reflejo.x,abs(reflejo.y),reflejo.z)));
          vec3 entorno=texture2D(panorama,uvReflejo,5.5*lejano).rgb;
          entorno=mix(entorno,vec3(.19,.25,.29),lejano*.72);
          vec3 color=mix(agua,entorno,fresnel*(1.-.4*lejano));
          if(espejoActivo && length(local)<450.){
            vec4 clip=matrizEspejo*vec4(mundo.x,0.,mundo.z,1.);
            vec2 uv=.5+.5*clip.xy/clip.w;
            uv+=slope*.032*min(1.,length(local)*.038);
            if(all(greaterThan(uv,vec2(.001))) && all(lessThan(uv,vec2(.999)))){
              vec4 casco=texture2D(reflejoCasco,uv);
              color=mix(color,casco.rgb,casco.a*clamp(fresnel+.35,.0,.9));
            }
          }
          color*=1.-.52*cerca;
          vec3 mitad=normalize(luz+v);
          float nh=max(0.,dot(n,mitad));
          float brillo=(pow(nh,920.)*1.14+pow(nh,105.)*.11)*(1.-smoothstep(.34,3.6,huella));
          color+=vec3(1.,.69,.34)*brillo*smoothstep(.0,.08,luz.y);
          if(intensidadFoco>.0){
            vec3 alFoco=foco-mundo;
            float dist2=max(.000035,dot(alFoco,alFoco));
            vec3 l=normalize(alFoco);
            float destello=pow(max(0.,dot(n,normalize(l+v))),42.)+.045*max(0.,dot(n,l));
            color+=vec3(1.,.35,.065)*intensidadFoco*destello/dist2;
          }
          // La estela se extiende con la distancia que ya recorrió el buque.
          float cola=max(0.,-a-62.), anchura=8.+cola*.14;
          float remolino=noise2(vec2(cola*.093+fase*.12,b*.12))-.5;
          float banda=exp(-pow((b-anchura+remolino*3.)/(1.9+cola*.037),2.));
          float interior=exp(-pow(b/(6.5+cola*.08),2.));
          vec2 turbulencia=local+vec2(2.4,1.8)*sin(fase*.6+cola*.12+remolino*2.);
          float grano=.53*noise2(turbulencia*.68)+.31*noise2(turbulencia*1.5)+.16*noise2(turbulencia*3.1);
          float estela=(banda*.78+interior)*exp(-cola*.009)*smoothstep(0.,14.,-a-51.)*
                       (1.-smoothstep(marcha,marcha+7.,cola));
          float arco=exp(-pow((b-(77.-a)*.27)/1.65,2.))*smoothstep(39.,63.,a)*(1.-smoothstep(73.,79.,a));
          float anchoCasco=mix(8.7,0.,pow(clamp((a-15.)/62.,0.,1.),1.55));
          float lavado=exp(-pow((b-anchoCasco-.35)/(1.+abs(onda.z)*3.),2.))*
            smoothstep(-75.,-71.,a)*(1.-smoothstep(72.,77.,a))*mar*.67;
          float rotor=estela*velocidad*smoothstep(0.,5.,marcha);
          float filamentos=1.-smoothstep(.018,.14,abs(noise2(turbulencia*.58)-.53));
          float espuma=clamp((rotor+arco*velocidad*smoothstep(0.,5.,marcha)+lavado*.65)*
            (.12+.63*smoothstep(.3,.7,grano)+.26*filamentos),0.,.89);
          float rompiente=smoothstep(.61,.96,cresta)*smoothstep(.52,.76,grano)*smoothstep(.45,1.65,amplitud)*resolucion;
          color=mix(color,vec3(.16,.36,.39),clamp(rotor*.42,0.,.6));
          color=mix(color,vec3(.66,.75,.73),max(espuma,rompiente*.56));
          float rasante=1.-smoothstep(.025,.19,v.y);
          float bruma=(1.-exp(-length(cameraPosition-mundo)*.108))*rasante;
          color=mix(color,cielo(normalize(vec3(-v.x,.004,-v.z))),bruma);
          gl_FragColor=vec4(color,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      }),
    );
    agua.position.y = -0.00035;
    scene.add(agua);
    const camEspejo = new T.PerspectiveCamera();
    camEspejo.layers.set(1);
    const mira = new T.Vector3(),
      arriba = new T.Vector3(),
      fondo = new T.Color();
    const planoAgua = [new T.Plane(new T.Vector3(0, 1, 0), 0.00035)];
    let destino = null,
      divisor = 3;
    return {
      direccion,
      calidad(nivel) {
        uniformes.detalle.value = nivel === 'bajo' ? 0 : 1;
        agua.geometry = nivel === 'bajo' ? mallas.bajo : nivel === 'medio' ? mallas.medio : mallas.alta;
        if (nivel === 'bajo') {
          destino?.dispose();
          destino = null;
        } else {
          destino ??= new T.WebGLRenderTarget(1, 1);
          divisor = nivel === 'medio' ? 3 : 2;
        }
        uniformes.reflejoCasco.value = destino?.texture || null;
      },
      reflejar(renderer, cam, casco) {
        const visible = !!destino && cam.position.distanceTo(casco.position) < 0.6;
        uniformes.espejoActivo.value = visible;
        if (!visible) return;
        destino.setSize(
          Math.max(1, Math.ceil(renderer.domElement.width / divisor)),
          Math.max(1, Math.ceil(renderer.domElement.height / divisor)),
        );
        camEspejo.position.copy(cam.position);
        camEspejo.position.y *= -1;
        cam.getWorldDirection(mira).add(cam.position);
        mira.y *= -1;
        arriba.set(0, 1, 0).applyQuaternion(cam.quaternion);
        arriba.y *= -1;
        camEspejo.up.copy(arriba);
        camEspejo.lookAt(mira);
        camEspejo.projectionMatrix.copy(cam.projectionMatrix);
        camEspejo.near = cam.near;
        camEspejo.far = cam.far;
        camEspejo.updateMatrixWorld();
        uniformes.matrizEspejo.value.multiplyMatrices(
          camEspejo.projectionMatrix,
          camEspejo.matrixWorldInverse,
        );
        const fondoEscena = scene.background,
          alfa = renderer.getClearAlpha();
        const planos = renderer.clippingPlanes;
        renderer.getClearColor(fondo);
        scene.background = null;
        renderer.setClearColor(0, 0);
        renderer.setRenderTarget(destino);
        renderer.clippingPlanes = planoAgua;
        renderer.render(scene, camEspejo);
        renderer.clippingPlanes = planos;
        renderer.setRenderTarget(null);
        renderer.setClearColor(fondo, alfa);
        scene.background = fondoEscena;
      },
      actualizar(sim, cam, escala, foco) {
        domo.position.copy(cam.position);
        if (!sim) return;
        const u = uniformes,
          dir = (sim.vientoDir * Math.PI) / 180;
        const rumbo = (sim.P.rumbo_buque * Math.PI) / 180;
        u.intensidadFoco.value = foco.intensity;
        u.foco.value.copy(foco.position);
        u.fase.value = (2 * Math.PI * sim.t) / Math.max(0.1, sim.P.T_ola);
        u.amplitud.value = sim.Hs * 0.5;
        u.numeroOnda.value = (2 * Math.PI) / Math.max(2, 1.56 * sim.P.T_ola ** 2);
        u.velocidad.value = Math.min(1.5, sim.P.v_buque / 5);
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
