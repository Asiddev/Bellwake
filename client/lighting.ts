import * as T from 'three'
// Single full-screen pass for contact shadows, a warm highlight halo and cool shadow tones.
// Render in linear light. The default framebuffer gets the sRGB conversion only once.
export function lighting(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera){
 const depth=new T.DepthTexture(1,1)
 const target=new T.WebGLRenderTarget(1,1,{samples:2,depthTexture:depth})
 const size=new T.Vector2()
 const material=new T.ShaderMaterial({
   uniforms:{
     sceneColor:{value:target.texture},zMap:{value:depth},pixels:{value:size},
     near:{value:camera.near},far:{value:camera.far}
   },
   depthTest:false,depthWrite:false,
   vertexShader:`varying vec2 st;
    void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`uniform sampler2D sceneColor,zMap;uniform vec2 pixels;
   uniform float near,far;varying vec2 st;
   float z(vec2 uv){
     float d=texture2D(zMap,uv).r;
     return near*far/(far+(near-far)*d);
   }
   float blocked(vec2 d,float center,float scale){
     float delta=(center-z(st+d))/scale;
     return smoothstep(.04,.55,delta)*(1.-smoothstep(1.1,4.,delta));
   }
   void main(){
      vec3 c=texture2D(sceneColor,st).rgb;
      float center=z(st),occ=0.;
      float radius=clamp(130./center,2.,22.);
      vec3 light=vec3(0.);
      vec2 dir=vec2(.96,.28);
      for(int i=0;i<8;i++){
        float r=.19+float(i)*.105;
        vec2 d=dir*r/pixels;
        float scale=radius*r*center/pixels.y;
        float a=blocked(d*radius,center,scale);
        float b=blocked(-d*radius,center,scale);
        // A pair of opposite samples cancels a continuous slope.
        float plane=z(st+d*radius)+z(st-d*radius)-2.*center;
        occ+=(a+b)*smoothstep(.085,.75,abs(plane)/scale);
        vec3 sampleColor=texture2D(sceneColor,st+d*23.).rgb;
        light+=max(vec3(0.),sampleColor-.68);
        dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
      }
      c*=1.-min(.39,occ*.103)*(1.-smoothstep(18.,55.,center));
      c+=light*vec3(.052,.042,.026);
      float y=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(y),c,1.065);
      c+=vec3(.002,.005,.011)*(1.-smoothstep(.01,.23,y));
      c*=mix(vec3(.95,.967,1.035),vec3(1.055,1.016,.984),smoothstep(.08,.6,y));
      vec2 corner=(st-.5)*1.5;
      c*=1.-.16*dot(corner,corner);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
   }`
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
 quad.frustumCulled=false
 const screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
 return (scene:T.Scene,high:boolean)=>{
   if(!high){renderer.render(scene,camera);return}
   renderer.getDrawingBufferSize(size)
   target.setSize(size.x,size.y)
   renderer.setRenderTarget(target)
   renderer.render(scene,camera)
   renderer.setRenderTarget(null)
   renderer.render(quad,screen)
 }
}
