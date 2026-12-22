"""Run with blender --background --factory-startup --python tools/cabin.py"""
from pathlib import Path
import bpy
import bmesh

# Metres in the simulator's coordinates. Map right/up/aft to Blender X/Z/-Y.
def paint(name, color, roughness=.65, metal=0.):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    p = mat.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = [((c/255+.055)/1.055)**2.4 for c in bytes.fromhex(color)] + [1.]
    p.inputs["Roughness"].default_value = roughness
    p.inputs["Metallic"].default_value = metal
    return mat

fabric = paint("Umber upholstery","594338",.92)
edge = paint("Bolsters","44342e",.84)
stitch = paint("Piping","987762")
cloth = paint("Headrest cover","c6c1b4")
steel = paint("Brushed steel","9aa6a9",.39,.6)
frame = paint("Graphite","272b2e",.47)
panel = paint("Powder coat","727b80")
rubber = paint("Rubber","161a1e")
red = paint("Release","b93a23")
items = []

def part(x,y,z,w,h,d,mat,r=.006,angle=0,cylinder=False):
    data=bpy.data.meshes.new('part')
    m=bmesh.new()
    if cylinder:
        bmesh.ops.create_cone(m,cap_ends=True,segments=24,radius1=w/2,radius2=w/2,depth=h)
    else:
        bmesh.ops.create_cube(m,size=1.)
        bmesh.ops.scale(m,vec=(w,d,h),verts=list(m.verts))
    if r:
        bmesh.ops.bevel(m,geom=list(m.edges),offset=r,segments=4 if r>.014 else 2,profile=.5,affect='EDGES',clamp_overlap=True)
    for f in m.faces:
        f.smooth=True
    m.to_mesh(data)
    m.free()
    obj=bpy.data.objects.new('Detail',data)
    bpy.context.collection.objects.link(obj)
    obj.location=(x,-z,y)
    obj.rotation_euler.x=angle
    data.materials.append(mat)
    obj.modifiers.new("Normals",'WEIGHTED_NORMAL')
    items.append(obj)

for x,z in [(0,.35),(-.74,.89)]:
    def seat(dx,y,dz,*args):
        part(x+dx,y,z+dz,*args)
    seat(0,1.915,0,.44,.04,.46,frame)
    for y,w,h,mat in [(1.96,.27,.072,frame),(2.04,.183,.12,steel),(2.109,.23,.046,frame)]:
        seat(0,y,0,w,h,w,mat,.008,0,True)
    seat(0,2.173,0,.46,.087,.46,frame,.022)
    seat(0,2.267,0,.537,.132,.54,edge,.055)
    seat(0,2.289,0,.541,.008,.542,stitch,.003)
    seat(0,2.329,-.035,.416,.105,.471,fabric,.05)
    seat(0,2.756,.27,.526,.861,.111,frame,.05,.104)
    seat(0,2.79,.196,.427,.759,.135,fabric,.059,.104)
    for i in range(5):
        seat(0,2.53+i*.112,.112+i*.012,.356,.114,.066,fabric,.032,.104)
    for side in [-1,1]:
        seat(side*.225,2.764,.176,.103,.787,.199,edge,.049,.104)
        seat(side*.191,2.76,.106,.009,.711,.013,stitch,.004,.104)
        seat(side*.228,2.32,-.01,.087,.119,.478,edge,.041)
        seat(side*.3,2.43,.09,.047,.253,.066,frame,.017,.21)
        seat(side*.3,2.54,.004,.079,.062,.391,frame,.027)
        seat(side*.3,2.573,.004,.08,.057,.38,rubber,.026)
        seat(side*.116,3.181,.293,.022,.17,.022,steel,.003,0,True)
        seat(side*.15,2.229,0,.047,.037,.48,steel)
    seat(0,3.283,.281,.395,.237,.17,edge,.063,.06)
    seat(0,3.289,.262,.332,.235,.169,cloth,.049,.06)
    seat(.247,2.167,-.092,.13,.022,.029,steel)
    seat(.325,2.166,-.089,.064,.045,.087,red,.017)

# Non-interactive side lockers, ventilation louvers and door fittings.
for x,w in [(-.48,.79),(.988,.357)]:
    part(x,2.481,1.528,w,1.133,.161,panel,.015)
    part(x,2.488,1.441,w-.045,1.08,.018,frame)
    part(x,2.488,1.432,w-.052,1.07,.018,panel)
    part(x+w*.31,2.682,1.418,.041,.151,.019,steel)
    part(x+w*.31,2.682,1.4,.022,.117,.027,frame)
    for i in range(9):
        part(x,2.115+i*.018,1.419,w*.57,.009,.017,frame,.003,.26)
for y in [2.167,2.943,3.62]:
    part(.033,y,1.519,.031,.105,.043,steel)
for x in [-.59,.59]:
    part(x,2.194,-.36,.565,.472,.045,panel)
    for i in range(10):
        part(x,2.193+i*.018,-.331,.396,.009,.018,frame,.003,-.32)
for x in [-.153,.153]:
    part(x,1.93,-.207,.245,.055,.286,frame,.012)
    part(x,1.998,-.207,.231,.033,.256,steel,.009,.29)
    for i in range(8):
        part(x,1.988+i*.008,-.104-i*.027,.212,.013,.014,rubber,.004,.29)

# Bake modifier normals and merge by material for a small fixed draw-call count.
bpy.ops.object.select_all(action='DESELECT')
for obj in items:
    obj.select_set(True)
bpy.context.view_layer.objects.active=items[0]
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join()
bpy.context.object.name="Cab seating and fittings"
bpy.ops.export_scene.gltf(filepath=str(Path(__file__).resolve().parent.parent/'cabin.glb'),
    export_format='GLB',use_selection=True,export_apply=True,export_texcoords=False)

