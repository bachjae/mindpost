import bpy,math,random,os,sys
from mathutils import Vector,noise,Euler
O='/tmp/mindpost-mocks/out/'
def srgb(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in(0,2,4)]
    return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(1,)
def reset(samples=48,bg='#000000',strength=1,exposure=0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=samples;s.cycles.use_denoising=True;s.cycles.denoiser='OPENIMAGEDENOISE'
    s.cycles.max_bounces=10;s.cycles.transmission_bounces=10;s.cycles.transparent_max_bounces=12;s.cycles.caustics_refractive=False;s.cycles.caustics_reflective=False
    w=bpy.data.worlds.new('w');s.world=w
    try:w.use_nodes=True
    except Exception:pass
    b=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    if not w.node_tree.nodes.get('World Output'):
        o=w.node_tree.nodes.new('ShaderNodeOutputWorld');w.node_tree.links.new(b.outputs[0],o.inputs[0])
    b.inputs[0].default_value=srgb(bg);b.inputs[1].default_value=strength
    s.render.film_transparent=True;s.view_settings.exposure=exposure
    for vt in('AgX','Filmic','Standard'):
        try:s.view_settings.view_transform=vt;break
        except Exception:pass
    return s
def mat(col='#ffffff',rough=.6,metal=0,trans=0,emit=None,es=0,sss=0,coat=0,sheen=0,ior=1.45,alpha=1,bump=None,haze=None):
    m=bpy.data.materials.new('m')
    try:m.use_nodes=True
    except Exception:pass
    n=m.node_tree.nodes;l=m.node_tree.links;p=n.get('Principled BSDF')
    if not p:
        n.clear();p=n.new('ShaderNodeBsdfPrincipled');out=n.new('ShaderNodeOutputMaterial');l.new(p.outputs[0],out.inputs[0])
    i=p.inputs;i['Base Color'].default_value=srgb(col);i['Roughness'].default_value=rough;i['Metallic'].default_value=metal;i['IOR'].default_value=ior;i['Alpha'].default_value=alpha
    i['Transmission Weight'].default_value=trans;i['Coat Weight'].default_value=coat;i['Sheen Weight'].default_value=sheen
    if sss:i['Subsurface Weight'].default_value=sss;i['Subsurface Radius'].default_value=(.3,.2,.12);i['Subsurface Scale'].default_value=.3
    if emit:i['Emission Color'].default_value=srgb(emit);i['Emission Strength'].default_value=es
    if bump:
        t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=bump[0];t.inputs['Detail'].default_value=6
        co=n.new('ShaderNodeTexCoord');l.new(co.outputs['Object'],t.inputs['Vector'])
        b=n.new('ShaderNodeBump');b.inputs['Strength'].default_value=bump[1];b.inputs['Distance'].default_value=bump[2] if len(bump)>2 else .02;l.new(t.outputs[0],b.inputs['Height']);l.new(b.outputs[0],i['Normal'])
    if haze: # (color, near, far, max)
        cd=n.new('ShaderNodeCameraData');mr=n.new('ShaderNodeMapRange');mr.inputs['From Min'].default_value=haze[1];mr.inputs['From Max'].default_value=haze[2];mr.inputs['To Max'].default_value=haze[3]
        l.new(cd.outputs['View Z Depth'],mr.inputs['Value']);e=n.new('ShaderNodeEmission');e.inputs[0].default_value=srgb(haze[0]);mx=n.new('ShaderNodeMixShader')
        l.new(mr.outputs[0],mx.inputs[0]);l.new(p.outputs[0],mx.inputs[1]);l.new(e.outputs[0],mx.inputs[2]);o=[x for x in n if x.type=='OUTPUT_MATERIAL'][0];l.new(mx.outputs[0],o.inputs[0])
    return m
def smooth(o,on=True):
    for p in o.data.polygons:p.use_smooth=on
    return o
def add(kind,m=None,loc=(0,0,0),rot=(0,0,0),scale=(1,1,1),bevel=0,sub=0,sm=True,seg=4,**k):
    getattr(bpy.ops.mesh,'primitive_'+kind+'_add')(location=loc,rotation=rot,**k);o=bpy.context.object
    o.scale=scale if hasattr(scale,'__len__') else(scale,)*3
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bevel:
        b=o.modifiers.new('b','BEVEL');b.width=bevel;b.segments=seg;b.limit_method='ANGLE'
    if sub:
        x=o.modifiers.new('s','SUBSURF');x.levels=sub;x.render_levels=sub
    if m:o.data.materials.append(m)
    if sm:smooth(o)
    return o
def box(m,loc,size,bevel=.05,rot=(0,0,0),seg=4):return add('cube',m,loc,rot,(size[0]/2,size[1]/2,size[2]/2),bevel,seg=seg)
def tube(pts,r,m,cyclic=False,res=10,radii=None):
    c=bpy.data.curves.new('c','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=res;c.use_fill_caps=True;c.resolution_u=16
    s=c.splines.new('NURBS' if len(pts)>3 else 'POLY');s.points.add(len(pts)-1)
    for i,(p,q) in enumerate(zip(s.points,pts)):
        p.co=(*q,1)
        if radii:p.radius=radii[i]
    s.use_endpoint_u=not cyclic;s.use_cyclic_u=cyclic;s.order_u=min(4,len(pts))
    o=bpy.data.objects.new('t',c);bpy.context.collection.objects.link(o)
    if m:c.materials.append(m)
    return o
def lathe(prof,m,loc=(0,0,0),steps=64):
    vs=[];fs=[];n=len(prof)
    for i in range(steps):
        a=2*math.pi*i/steps
        for r,z in prof:vs.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(steps):
        for j in range(n-1):
            a=i*n+j;b=((i+1)%steps)*n+j;fs.append((a,b,b+1,a+1))
    me=bpy.data.meshes.new('l');me.from_pydata(vs,[],fs);o=bpy.data.objects.new('l',me);bpy.context.collection.objects.link(o);o.location=loc;me.materials.append(m);smooth(o);return o
def text(t,m,loc,size,rot=(0,0,0),ext=.02,bev=.004,font=None):
    c=bpy.data.curves.new('x','FONT');c.body=t;c.size=size;c.extrude=ext;c.bevel_depth=bev;c.align_x='CENTER';c.align_y='CENTER'
    if font:c.font=bpy.data.fonts.load(font)
    o=bpy.data.objects.new('x',c);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=rot;c.materials.append(m);return o
def area(loc,to,size,energy,col='#ffffff'):
    d=bpy.data.lights.new('a','AREA');d.energy=energy;d.size=size;d.color=srgb(col)[:3];o=bpy.data.objects.new('a',d);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
def sun(rot,energy,col='#ffffff',ang=.05):
    d=bpy.data.lights.new('s','SUN');d.energy=energy;d.color=srgb(col)[:3];d.angle=ang;o=bpy.data.objects.new('s',d);bpy.context.collection.objects.link(o);o.rotation_euler=rot;return o
def point(loc,energy,col,r=.1):
    d=bpy.data.lights.new('p','POINT');d.energy=energy;d.color=srgb(col)[:3];d.shadow_soft_size=r;o=bpy.data.objects.new('p',d);bpy.context.collection.objects.link(o);o.location=loc;return o
def cam(loc,to,lens=50,ortho=None,dof=None,shift=(0,0)):
    c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();c.lens=lens;c.clip_end=2000;c.shift_x,c.shift_y=shift
    if ortho:c.type='ORTHO';c.ortho_scale=ortho
    if dof:c.dof.use_dof=True;c.dof.focus_distance=dof[0];c.dof.aperture_fstop=dof[1]
    bpy.context.scene.camera=o;return o
def render(name,w,h,transparent=True):
    s=bpy.context.scene;s.render.resolution_x=w;s.render.resolution_y=h;s.render.film_transparent=transparent;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA' if transparent else 'RGB';s.render.filepath=O+name+'.png';bpy.ops.render.render(write_still=True)
def objs():return [o for o in bpy.context.scene.objects if o.type in('MESH','CURVE','FONT')]
def join(os_):
    bpy.ops.object.select_all(action='DESELECT')
    for o in os_:o.select_set(True)
    bpy.context.view_layer.objects.active=os_[0];bpy.ops.object.convert(target='MESH');bpy.ops.object.join();return bpy.context.object
def shadowcatch(z=0,size=30):
    o=add('plane',mat('#ffffff'),(0,0,z),scale=size);o.is_shadow_catcher=True;return o
