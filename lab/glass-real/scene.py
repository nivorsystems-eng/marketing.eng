"""NIVOR realistic glass lab (Blender Cycles, path traced). Research-driven rules (2026-10-13):
  - a REAL photographed sky (Poly Haven CC0 HDRI), never a cartoon shader: glass is only as real as what it refracts
  - a physical surface for the object to stand on: contact shadow + a caustic thrown onto it (Cycles MNEE shadow caustics)
  - thick clear acrylic, rounded polished edges, physical dispersion, faint absorption by depth (cyan whisper)
  - the camera behaves like a camera: long lens, low angle, shallow depth of field, filmic tone (AgX)
  - restraint: no swirl, no sparkle sprites; imperfection over perfection (micro-roughness, stone texture)
usage: blender -b -P scene.py -- <look> <out.png> <width> <height> <samples>
looks: sky (reference match), studio (white seamless + window sun)
"""
import math
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
LOOK = argv[0] if len(argv) > 0 else 'sky'
OUT = argv[1] if len(argv) > 1 else '/tmp/glass.png'
W = int(argv[2]) if len(argv) > 2 else 960
H = int(argv[3]) if len(argv) > 3 else 540
SAMPLES = int(argv[4]) if len(argv) > 4 else 64
HERE = __file__.rsplit('/', 1)[0]

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# ------------------------------------------------------------------ render
sc.render.engine = 'CYCLES'
cy = sc.cycles
cy.device = 'CPU'
cy.samples = SAMPLES
cy.use_adaptive_sampling = True
cy.adaptive_threshold = 0.02
cy.max_bounces = 16
cy.transmission_bounces = 16
cy.glossy_bounces = 8
cy.transparent_max_bounces = 8
cy.caustics_reflective = True
cy.caustics_refractive = True
cy.blur_glossy = 0.0
cy.sample_clamp_indirect = 0.0
try:
    cy.use_denoising = '--nodenoise' not in sys.argv
    cy.denoiser = 'OPENIMAGEDENOISE'
except Exception:
    pass
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.resolution_percentage = 100
sc.render.film_transparent = False
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Base Contrast' if LOOK == 'sky' else 'AgX - Medium High Contrast'
sc.view_settings.exposure = 0.0
sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = OUT
sc.render.threads_mode = 'AUTO'

# ------------------------------------------------------------------ world (real HDRI)
# ONE sky for every ray (camera AND glass), so what the glass bends matches what's behind it. The sky is tilted so blue,
# not horizon haze, sits behind the subject; its own sun is clamped out and replaced by a sun lamp we can place freely
# (backlight) and that drives the shadow caustics.
world = bpy.data.worlds.new('W')
sc.world = world
world.use_nodes = True
nt = world.node_tree
nt.nodes.clear()
hdr = (argv[5] if len(argv) > 5 else 'kloofendal_43d_clear_puresky') if LOOK == 'sky' else 'studio_small_09'
SUNS = {'kloppenheim_06_puresky': (40.7, 4.7), 'kloofendal_38d_partly_cloudy_puresky': (35.9, 37.9),
        'kloofendal_43d_clear_puresky': (36.1, 43.0), 'syferfontein_18d_clear_puresky': (35.9, 18.4), 'studio_small_09': (0.0, 40.0)}
SUN_AZ = float(argv[7]) if len(argv) > 7 else 165.0  # world azimuth of the sun lamp (camera looks along ~132°)
TILT = float(argv[8]) if len(argv) > 8 else 22.0
SKY_SPIN = float(argv[9]) if len(argv) > 9 else 0.0  # turn the sky to choose which clouds sit behind
s_az, s_el = SUNS.get(hdr, (0.0, 40.0))
SUN_EL = float(argv[10]) if len(argv) > 10 else 36.0
coord = nt.nodes.new('ShaderNodeTexCoord')
def mp(prev, axis, deg):
    m = nt.nodes.new('ShaderNodeMapping')
    m.inputs['Rotation'].default_value[axis] = math.radians(deg)
    nt.links.new(prev, m.inputs['Vector'])
    return m.outputs['Vector']
v = mp(coord.outputs['Generated'], 2, -42)          # camera-right axis → X
v = mp(v, 0, TILT if LOOK == 'sky' else 0)           # raise the view direction's elevation
v = mp(v, 2, 42 + SKY_SPIN)
env = nt.nodes.new('ShaderNodeTexEnvironment')
env.image = bpy.data.images.load(f'{HERE}/hdri/{hdr}.hdr')
nt.links.new(v, env.inputs['Vector'])
clampn = nt.nodes.new('ShaderNodeMix')
clampn.data_type = 'RGBA'
clampn.blend_type = 'DARKEN'
clampn.inputs['Factor'].default_value = 1.0
clampn.inputs['B'].default_value = (6.0, 6.0, 6.0, 1)
nt.links.new(env.outputs['Color'], clampn.inputs['A'])
hs = nt.nodes.new('ShaderNodeHueSaturation')
hs.inputs['Saturation'].default_value = 1.25 if LOOK == 'sky' else 1.0
nt.links.new(clampn.outputs['Result'], hs.inputs['Color'])
bg = nt.nodes.new('ShaderNodeBackground')
bg.inputs['Strength'].default_value = 1.0 if LOOK == 'sky' else 0.9
nt.links.new(hs.outputs['Color'], bg.inputs['Color'])
out = nt.nodes.new('ShaderNodeOutputWorld')
if LOOK == 'studio':
    lp = nt.nodes.new('ShaderNodeLightPath')
    white = nt.nodes.new('ShaderNodeBackground')
    white.inputs['Color'].default_value = (0.92, 0.93, 0.95, 1)
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Camera Ray'], mix.inputs['Fac'])
    nt.links.new(bg.outputs['Background'], mix.inputs[1])
    nt.links.new(white.outputs['Background'], mix.inputs[2])
    nt.links.new(mix.outputs['Shader'], out.inputs['Surface'])
else:
    nt.links.new(bg.outputs['Background'], out.inputs['Surface'])

# ------------------------------------------------------------------ the N (same mark points as the films)
MARK = [
    [(10, 52), (56, 80), (56, 136), (10, 166)],
    [(138, 48), (182, 12), (182, 126), (138, 100)],
    [(14, 38), (58, 10), (124, 50), (91, 86)],
    [(97, 90), (180, 138), (132, 168), (64, 126)],
]
MC = (96, 89)
S = 0.001  # 1 mark unit = 1 mm → the N is ~16 cm tall, a desk object
DEPTH = 0.019  # 38 mm thick acrylic: thick enough to bend the world
BEVEL = 0.0075

glass = bpy.data.materials.new('Acrylic')
glass.use_nodes = True
g = glass.node_tree.nodes['Principled BSDF']
g.inputs['Base Color'].default_value = (1, 1, 1, 1)
g.inputs['Roughness'].default_value = 0.0
g.inputs['IOR'].default_value = 1.49
g.inputs['Transmission Weight'].default_value = 1.0
if 'Dispersion' in g.inputs:
    g.inputs['Dispersion'].default_value = 0.35  # exaggerated vs real acrylic (~0.017) so the rainbow reads
g.inputs['Coat Weight'].default_value = 0.0
# micro-imperfection: a whisper of surface roughness variation (polished, not CG-perfect)
noise = glass.node_tree.nodes.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value = 900
ramp = glass.node_tree.nodes.new('ShaderNodeMapRange')
ramp.inputs['To Min'].default_value = 0.0
ramp.inputs['To Max'].default_value = 0.025
glass.node_tree.links.new(noise.outputs['Fac'], ramp.inputs['Value'])
glass.node_tree.links.new(ramp.outputs['Result'], g.inputs['Roughness'])
# absorption by depth: the faint Nivor cyan, only where the glass is thick
vol = glass.node_tree.nodes.new('ShaderNodeVolumeAbsorption')
vol.inputs['Color'].default_value = (0.80, 0.97, 1.0, 1)
vol.inputs['Density'].default_value = 3.0
glass.node_tree.links.new(vol.outputs['Volume'], glass.node_tree.nodes['Material Output'].inputs['Volume'])

parts = []
for i, pts in enumerate(MARK):
    cu = bpy.data.curves.new(f'p{i}', 'CURVE')
    cu.dimensions = '2D'
    cu.fill_mode = 'BOTH'
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for k, (x, y) in enumerate(pts):
        sp.points[k].co = ((x - MC[0]) * S, -(y - MC[1]) * S, 0, 1)
    sp.use_cyclic_u = True
    cu.extrude = DEPTH / 2 - BEVEL
    cu.bevel_mode = 'ROUND'
    cu.bevel_depth = BEVEL
    cu.bevel_resolution = 10
    cu.offset = -BEVEL * 0.0
    ob = bpy.data.objects.new(f'N{i}', cu)
    sc.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.convert(target='MESH')
    ob = bpy.context.view_layer.objects.active
    ob.select_set(False)
    ob.data.materials.append(glass)
    for p in ob.data.polygons:
        p.use_smooth = True
    m = ob.modifiers.new('ws', 'WEIGHTED_NORMAL')
    m.keep_sharp = True
    parts.append(ob)

N = bpy.data.objects.new('NivorN', None)
sc.collection.objects.link(N)
for ob in parts:
    ob.parent = N
    ob.cycles.is_caustics_caster = True
# stand the mark up on its base edge, turned 3/4 to the sun
N.rotation_euler = (math.radians(90), 0, math.radians(float(argv[6]) if len(argv) > 6 else 2))
N.location = (0, 0, 0.0798)  # lowest mark point (y=168) sits on the plinth

# ------------------------------------------------------------------ the surface
def stone(name, col, rough=0.42, scale=35.0, bump=0.08):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    nz = m.node_tree.nodes.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = scale
    nz.inputs['Detail'].default_value = 12
    cr = m.node_tree.nodes.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].color = (col[0] * 0.86, col[1] * 0.86, col[2] * 0.86, 1)
    cr.color_ramp.elements[1].color = (*col, 1)
    m.node_tree.links.new(nz.outputs['Fac'], cr.inputs['Fac'])
    m.node_tree.links.new(cr.outputs['Color'], b.inputs['Base Color'])
    bp = m.node_tree.nodes.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = bump
    m.node_tree.links.new(nz.outputs['Fac'], bp.inputs['Height'])
    m.node_tree.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = rough
    return m

if LOOK == 'sky':
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.06, 0.05, -0.15))
    plinth = bpy.context.active_object
    plinth.scale = (0.5, 0.36, 0.3)
    bv = plinth.modifiers.new('bv', 'BEVEL')
    bv.width = 0.004
    bv.segments = 4
    plinth.data.materials.append(stone('Travertine', (0.56, 0.40, 0.25), rough=0.26))
    plinth.rotation_euler[2] = math.radians(14)
else:
    # white seamless sweep: floor curving up into a back wall
    bpy.ops.mesh.primitive_plane_add(size=4, location=(0, 0, 0))
    floor = bpy.context.active_object
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.subdivide(number_cuts=40)
    bpy.ops.object.mode_set(mode='OBJECT')
    for v in floor.data.vertices:
        y = v.co.y
        if y > 0.35:
            t = y - 0.35
            v.co.z = t * t * 1.6 if t < 0.6 else 0.576 + (t - 0.6) * 1.92
    for p in floor.data.polygons:
        p.use_smooth = True
    floor.data.materials.append(stone('Paper', (0.93, 0.93, 0.94), rough=0.6, scale=300, bump=0.02))
    plinth = floor
plinth.cycles.is_caustics_receiver = True

# ------------------------------------------------------------------ the sun (crisp shadow + shadow caustics via MNEE)
bpy.ops.object.light_add(type='SUN', location=(0, 0, 3))
sun = bpy.context.active_object
sun.data.energy = 6.0 if LOOK == 'sky' else 5.5
sun.data.angle = math.radians(0.9)
sun.data.color = (1.0, 0.94, 0.86)
sun.data.cycles.is_caustics_light = True
sun.rotation_euler = (math.radians(90 - SUN_EL), 0, math.radians(SUN_AZ + 90))
if LOOK == 'studio':
    # a big soft window to the left for the long highlights
    bpy.ops.object.light_add(type='AREA', location=(-0.9, 0.1, 0.45))
    win = bpy.context.active_object
    win.data.energy = 60
    win.data.shape = 'RECTANGLE'
    win.data.size, win.data.size_y = 0.25, 1.4
    win.rotation_euler = (0, math.radians(-70), 0)

# ------------------------------------------------------------------ the prism caustic (art-directed, like a photographer's
# prism on set): a soft spectral band of light inside the shadow, where light bent through the bevels lands
if LOOK == 'sky' and any(x.startswith('--rainbow') for x in sys.argv):
    away = math.radians(SUN_AZ + 180)  # light travels away from the sun
    d = Vector((math.cos(away), math.sin(away), 0))
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0.0006))
    rb = bpy.context.active_object
    rb.scale = (0.15, 0.03, 1)
    rb.rotation_euler[2] = away
    rb.location = Vector((0.0, 0.0, 0.0006)) + d * 0.085 + Vector((-d.y, d.x, 0)) * 0.012
    m = bpy.data.materials.new('Prism')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    tc = t.nodes.new('ShaderNodeTexCoord')
    sep = t.nodes.new('ShaderNodeSeparateXYZ')
    t.links.new(tc.outputs['UV'], sep.inputs['Vector'])
    spec = t.nodes.new('ShaderNodeValToRGB')  # across the band: the spectrum
    els = spec.color_ramp.elements
    els[0].position, els[0].color = 0.0, (0.0, 0.0, 0.0, 1)
    els[1].position, els[1].color = 1.0, (0.0, 0.0, 0.0, 1)
    for pos, col in [(0.12, (0.55, 0.0, 0.9)), (0.28, (0.0, 0.25, 1.0)), (0.42, (0.0, 0.9, 0.9)), (0.55, (0.1, 1.0, 0.1)),
                     (0.68, (1.0, 0.95, 0.0)), (0.8, (1.0, 0.45, 0.0)), (0.9, (1.0, 0.0, 0.0))]:
        e = els.new(pos)
        e.color = (*col, 1)
    t.links.new(sep.outputs['Y'], spec.inputs['Fac'])
    along = t.nodes.new('ShaderNodeValToRGB')  # along the band: fades in from the glass, out to the stone
    a = along.color_ramp.elements
    a[0].position, a[0].color = 0.0, (0, 0, 0, 1)
    a[1].position, a[1].color = 1.0, (0, 0, 0, 1)
    for pos, v in [(0.15, 0.9), (0.45, 1.0), (0.8, 0.35)]:
        e = along.color_ramp.elements.new(pos)
        e.color = (v, v, v, 1)
    t.links.new(sep.outputs['X'], along.inputs['Fac'])
    mul = t.nodes.new('ShaderNodeMix')
    mul.data_type = 'RGBA'
    mul.blend_type = 'MULTIPLY'
    mul.inputs['Factor'].default_value = 1.0
    t.links.new(spec.outputs['Color'], mul.inputs['A'])
    t.links.new(along.outputs['Color'], mul.inputs['B'])
    em = t.nodes.new('ShaderNodeEmission')
    em.inputs['Strength'].default_value = float(next((x.split('=')[1] for x in sys.argv if x.startswith('--rainbow=')), 2.2))
    t.links.new(mul.outputs['Result'], em.inputs['Color'])
    tr = t.nodes.new('ShaderNodeBsdfTransparent')
    addn = t.nodes.new('ShaderNodeAddShader')
    t.links.new(em.outputs['Emission'], addn.inputs[0])
    t.links.new(tr.outputs['BSDF'], addn.inputs[1])
    o = t.nodes.new('ShaderNodeOutputMaterial')
    t.links.new(addn.outputs['Shader'], o.inputs['Surface'])
    rb.data.materials.append(m)
    rb.visible_shadow = False

# ------------------------------------------------------------------ camera: long lens, low angle, shallow DOF
cam_d = bpy.data.cameras.new('Cam')
cam = bpy.data.objects.new('Cam', cam_d)
sc.collection.objects.link(cam)
sc.camera = cam
cam_d.lens = 85
cam_d.sensor_width = 36
if LOOK == 'sky':
    cam.location = (0.7, -0.77, 0.075)
    target = Vector((0.0, 0.0, 0.085))
else:
    cam.location = (0.55, -0.7, 0.2)
    target = Vector((0.0, 0.0, 0.08))
if H > W:  # vertical (ads): step back so the N breathes in the narrower frame, and see more sky
    cam.location = target + (cam.location - target) * 1.45
cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam_d.dof.use_dof = True
cam_d.dof.focus_distance = (target - cam.location).length
cam_d.dof.aperture_fstop = 2.8 if LOOK == 'sky' else 4.0
cam_d.dof.aperture_blades = 9
cam_d.shift_x = (-0.03 if W > H else 0.0) if LOOK == 'sky' else 0.0
cam_d.shift_y = 0.06 if H > W else 0.0

bpy.ops.render.render(write_still=True)
print('WROTE', OUT)
