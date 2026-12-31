import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { inferSystem } from '../src/lib/systems.js';
import { bridgesOf, isOxygenRich, nextFrom, nextInto, routeOf } from '../src/lib/circulation.js';

const { regions } = JSON.parse(readFileSync('public/data/regions.json', 'utf8'));
const { structures } = JSON.parse(readFileSync('public/data/structures.json', 'utf8'));
const known = new Set(regions.flatMap((r) => r.nodes));
const flat = (steps) => steps.flat();

test('biceps: the whole way from the heart and back, in order', () => {
  const r = routeOf('long_head_of_biceps_brachii_r', ['brachial_artery_r'], known);
  assert.deepEqual(flat(r.out), ['left_ventricle', 'ascending_aorta', 'aortic_arch', 'brachiocephalic_trunk', 'right_subclavian_artery', 'axillary_artery_r', 'brachial_artery_r']);
  assert.deepEqual([r.feeders, r.drains], [['brachial_artery_r'], ['brachial_veins_r']]);
  assert.deepEqual(flat(r.back), ['brachial_veins_r', 'axillary_vein_r', 'right_subclavian_vein', 'right_brachiocephalic_vein', 'superior_vena_cava', 'right_atrium']);
});
test('left arm leaves the aortic arch directly', () => {
  assert.ok(!flat(routeOf('x_l', ['brachial_artery_l'], known).out).includes('brachiocephalic_trunk'));
});
test('blood from the gut goes through the liver', () => {
  const back = flat(routeOf('jejunum', ['superior_mesenteric_artery'], known).back);
  assert.deepEqual(back.slice(0, 4), ['superior_mesenteric_vein', 'hepatic_portal_vein', 'liver', 'hepatic_veins']);
});
test('the liver is fed by the hepatic artery and the portal vein', () => {
  const r = routeOf('liver', ['proper_hepatic_artery', 'hepatic_portal_vein'], known);
  assert.deepEqual(r.out.at(-1), ['proper_hepatic_artery', 'hepatic_portal_vein']);
  assert.equal(r.back[0][0], 'hepatic_veins');
});
test('lungs: oxygen colours are swapped and blood returns to the left atrium', () => {
  const r = routeOf('superior_lobe_of_left_lung', ['left_pulmonary_artery', 'thoracic_aorta'], known);
  assert.deepEqual(r.out[0], ['right_ventricle']);
  assert.equal(flat(r.back).at(-1), 'left_atrium');
  assert.equal(isOxygenRich('left_pulmonary_artery'), false);
  assert.equal(isOxygenRich('left_superior_pulmonary_vein'), true);
});
test('every supplied structure has a complete loop from a ventricle to an atrium', () => {
  for (const s of structures.filter((x) => x.links?.arteries?.length)) {
    const r = routeOf(s.id, s.links.arteries, known);
    assert.match(r.out[0][0], /ventricle$/, s.id);
    assert.ok(r.back.length, `${s.id} has no way back`);
    assert.match(r.back.at(-1)[0], /atrium$/, s.id);
  }
});
test('left and right structures have the same supply', () => {
  const twin = (id) => id.replace(/_l$/, '_r').replace(/^left_/, 'right_');
  const byId = new Map(structures.map((s) => [s.id, s]));
  const arteries = (s) => (s.links?.arteries ?? []).slice().sort();
  const lefts = structures.filter((s) => /_l$/.test(s.id));
  assert.deepEqual(lefts.filter((s) => !byId.has(twin(s.id))).map((s) => s.id), [], 'no right twin');
  for (const s of lefts) assert.deepEqual(arteries(byId.get(twin(s.id))), arteries(s).map(twin).sort(), s.id);
});
test('every artery and vein in the model is on the map', () => {
  const vessels = [...known].filter((id) => inferSystem(id) === 'Cardiovascular' && !/atrium|ventricle$|leaflet|papillary/.test(id));
  const lost = vessels.filter((id) => {
    const r = routeOf(id, [], known);
    return !r || !/ventricle$|atrium$/.test((r.out[0] ?? r.back.at(-1))[0]);
  });
  assert.deepEqual(lost, []);
});

// Neighbours on the map must touch in 3D, or the lit route has a hole in it.
test('vessels that follow each other touch in the model', async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const points = new Map();
  await Promise.all(
    regions.map(async (r) => {
      const doc = await io.read(`public/${r.files.low.path}`);
      for (const node of doc.getRoot().listNodes()) {
        if (!node.getMesh()) continue;
        const m = node.getWorldMatrix();
        const pts = [];
        for (const prim of node.getMesh().listPrimitives()) {
          const pos = prim.getAttribute('POSITION');
          for (let i = 0; i < pos.getCount(); i++) {
            const [x, y, z] = pos.getElement(i, []);
            pts.push([m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]);
          }
        }
        points.set(node.getName(), pts);
      }
    })
  );
  const gap = (a, b) => {
    let best = Infinity;
    for (const p of points.get(a)) for (const q of points.get(b)) best = Math.min(best, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2);
    return Math.sqrt(best) * 1000;
  };
  const wide = [];
  for (const id of known) {
    const n = nextFrom(id, known) ?? nextInto(id, known);
    if (!n || !points.has(id) || !points.has(n)) continue;
    const path = [id, ...bridgesOf(id, known), n];
    for (let i = 1; i < path.length; i++) {
      const mm = gap(path[i - 1], path[i]);
      if (mm > 12) wide.push(`${path[i - 1]} -> ${path[i]}: ${mm.toFixed(0)} mm`);
    }
  }
  assert.deepEqual(wide, []);
});
