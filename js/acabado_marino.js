/* Acabado de pantalla de los perfiles alto y ultra. Las muestras están en luz lineal. */
(function (CH, T) {
  'use strict';
  CH.crearFiltroMarino = function (renderer) {
    const camara = new T.Camera();
    const pantalla = new T.Scene();
    const hdr = renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float');
    const imagen = new T.WebGLRenderTarget(1, 1, { type: hdr ? T.HalfFloatType : T.UnsignedByteType });
    const luz = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
    const pixel = new T.Vector2();
    const pasoLuz = new T.Vector2();
    const comunes = {
      imagen: { value: imagen.texture },
      pixel: { value: pixel },
      brillo: { value: luz.texture },
      pasoLuz: { value: pasoLuz },
    };
    const vertexShader = 'varying vec2 uvP; void main(){ uvP=uv; gl_Position=vec4(position.xy,0.,1.); }';
    const cabecera = `varying vec2 uvP; uniform sampler2D imagen,brillo; uniform vec2 pixel,pasoLuz;
      float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
      vec3 lee(vec2 desplazamiento){return texture2D(imagen,uvP+pixel*desplazamiento).rgb;}`;
    function material(fragmento) {
      return new T.ShaderMaterial({
        uniforms: comunes,
        vertexShader,
        fragmentShader: cabecera + fragmento,
        depthWrite: false,
        depthTest: false,
      });
    }
    const extraer = material(`void main(){
      vec3 c=(lee(vec2(-1.5,-1.5))+lee(vec2(1.5,-1.5))+lee(vec2(-1.5,1.5))+lee(vec2(1.5,1.5)))*.25;
      gl_FragColor=vec4(c*smoothstep(.78,1.45,luma(c)),1.);
    }`);
    const resolver = material(`void main(){
      vec3 centro=lee(vec2(0.));
      float a=luma(lee(vec2(-1.,-1.))), b=luma(lee(vec2(1.,-1.)));
      float c=luma(lee(vec2(-1.,1.))), d=luma(lee(vec2(1.,1.))), m=luma(centro);
      float bajo=min(m,min(min(a,b),min(c,d))), alto=max(m,max(max(a,b),max(c,d)));
      if(alto-bajo>max(.028,alto*.11)){
        vec2 dir=vec2(c+d-a-b,a+c-b-d);
        dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+max(.012,(a+b+c+d)*.03125)),vec2(-6.),vec2(6.));
        vec3 aa=(lee(-dir/6.)+lee(dir/6.))*.5;
        vec3 ab=aa*.5+(lee(-dir*.5)+lee(dir*.5))*.25;
        centro=luma(ab)<bajo || luma(ab)>alto ? aa : ab;
      }
      vec3 halo=texture2D(brillo,uvP).rgb*.28;
      for(int i=0;i<6;i++){
        float ang=float(i)*1.0472;
        halo+=texture2D(brillo,uvP+pasoLuz*vec2(cos(ang),sin(ang))*1.8).rgb*.12;
      }
      gl_FragColor=vec4(centro+halo*.085,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`);
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), resolver);
    quad.frustumCulled = false;
    pantalla.add(quad);
    const tam = new T.Vector2();
    return {
      ajustar() {
        renderer.getDrawingBufferSize(tam);
        imagen.setSize(tam.x, tam.y);
        luz.setSize(Math.max(1, Math.ceil(tam.x / 4)), Math.max(1, Math.ceil(tam.y / 4)));
        pixel.set(1 / tam.x, 1 / tam.y);
        pasoLuz.set(1 / luz.width, 1 / luz.height);
      },
      dibujar(escena, cam) {
        renderer.setRenderTarget(imagen);
        renderer.render(escena, cam);
        quad.material = extraer;
        renderer.setRenderTarget(luz);
        renderer.render(pantalla, camara);
        quad.material = resolver;
        renderer.setRenderTarget(null);
        renderer.render(pantalla, camara);
      },
      dispose() {
        imagen.dispose();
        luz.dispose();
        extraer.dispose();
        resolver.dispose();
        quad.geometry.dispose();
      },
    };
  };
})(window.CH, window.THREE);
