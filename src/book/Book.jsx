import * as THREE from 'three';
import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { ctl } from './controller';
import { W, H, WC, HC, T, CT, SX, SY, L0, BOOK_THICKNESS, deformPaper, coverTransform, coverPivotOffset } from './geometry';
import { texMgr, BLANK } from './textures';
import { gutterAO, edgeTexture, blobTexture, spineTexture } from '../fx/canvasTextures';
import { N } from '../config';

const PAPER = new THREE.Color('#f3eee4');
const WHITE = new THREE.Color('#ffffff');

/** shared handle so effects can find points on the turning pages */
export const bookApi = {
  objs: [],
  group: null,
  /** world-space point on the free edge of leaf i (frac 0 = top, 1 = bottom) */
  edgePoint(i, frac, out) {
    const o = this.objs[i];
    if (!o) return null;
    if (o.cover) {
      out.set(WC, HC / 2 - frac * HC, 0);
      return out.applyMatrix4(o.mesh.matrixWorld);
    }
    const row = Math.round(frac * SY);
    const k = (row * (SX + 1) + SX) * 3;
    const a = o.geo.attributes.position.array;
    out.set(a[k], a[k + 1], a[k + 2]);
    return out.applyMatrix4(o.front.matrixWorld);
  }
};

function paperMaterial(side) {
  return new THREE.MeshStandardMaterial({
    color: WHITE, map: BLANK, roughness: 0.88, metalness: 0, side,
    aoMap: gutterAO(), aoMapIntensity: 1
  });
}

function buildPaper(L) {
  const geo = new THREE.PlaneGeometry(W, H, SX, SY);
  geo.translate(W / 2, 0, 0);
  const front = new THREE.Mesh(geo, paperMaterial(THREE.FrontSide));
  const back = new THREE.Mesh(geo, paperMaterial(THREE.BackSide));
  const g = new THREE.Group();
  for (const m of [front, back]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
  return { L, g, geo, front, back, mats: [front.material, back.material], cover: false, hidden: false };
}

function buildCover(L) {
  const geo = new THREE.BoxGeometry(WC, HC, CT);
  geo.translate(WC / 2, 0, coverPivotOffset(L.i));   // pivot on the page-facing edge
  const edge = new THREE.MeshStandardMaterial({ color: '#5a3a30', roughness: 0.6, metalness: 0.1 });   // brown binding, as on the cover art
  const outside = new THREE.MeshStandardMaterial({ color: WHITE, map: BLANK, roughness: 0.55, metalness: 0.02 });
  const inside = new THREE.MeshStandardMaterial({ color: WHITE, map: BLANK, roughness: 0.85, metalness: 0 });
  // leaf 0: +z = front cover, -z = inside;  last leaf: +z = inside, -z = back cover
  const mats = L.i === 0 ? [outside, inside] : [inside, outside];
  const mesh = new THREE.Mesh(geo, [edge, edge, edge, edge, mats[0], mats[1]]);
  mesh.castShadow = true; mesh.receiveShadow = true;
  const g = new THREE.Group();
  g.add(mesh);
  return { L, g, mesh, mats, cover: true, hidden: false };
}

// swapping between BLANK and a page keeps the same shader (both are maps) → no recompiles mid-flip
function setMap(mat, tex) {
  mat.map = tex || BLANK;
}

export default function Book() {
  const gl = useThree(s => s.gl);
  useEffect(() => texMgr.setRenderer(gl), [gl]);

  const parts = useMemo(() => {
    const root = new THREE.Group();
    const objs = ctl.leaves.map(L => (L.hard ? buildCover(L) : buildPaper(L)));
    objs.forEach(o => root.add(o.g));

    // box faces: ±x faces run u along z, ±y faces run v along z → two stripe orientations
    const edgeX = new THREE.MeshStandardMaterial({ map: edgeTexture(true), roughness: 0.95 });
    const edgeY = new THREE.MeshStandardMaterial({ map: edgeTexture(false), roughness: 0.95 });
    const topMat = new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.95 });
    const block = () => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [edgeX, edgeX, edgeY, edgeY, topMat, topMat]);
      m.castShadow = false; m.receiveShadow = true;
      root.add(m);
      return m;
    };
    const blockL = block(), blockR = block();

    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ map: spineTexture(), roughness: 0.5, metalness: 0.2 })
    );
    spine.rotation.y = Math.PI / 2;   // texture runs along the spine
    root.add(spine);

    const blobMat = () => new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.9 });
    const shadowL = new THREE.Mesh(new THREE.PlaneGeometry(WC * 1.5, HC * 1.35), blobMat());
    const shadowR = new THREE.Mesh(new THREE.PlaneGeometry(WC * 1.5, HC * 1.35), blobMat());
    shadowL.position.set(-W / 2, -0.04, -0.06);
    shadowR.position.set(W / 2, -0.04, -0.06);
    root.add(shadowL, shadowR);

    bookApi.objs = objs;
    bookApi.group = root;
    return { root, objs, blockL, blockR, spine, shadowL, shadowR, texTimer: 0, shadowFrames: 3 };
  }, []);

  useEffect(() => { gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; }, [gl]);

  useFrame((state, dt) => {
    ctl.update(performance.now());
    const { objs, blockL, blockR, spine, shadowL, shadowR } = parts;
    const leaves = ctl.leaves;
    let moved = false, busy = false;

    let Ls = 0, nL = 0, nR = 0;
    for (const o of objs) {
      const L = o.L;
      Ls += L.p;
      if (!L.hard) { if (L.p === 1) nL++; else if (L.p === 0) nR++; }
      if (L.anim || (L.p > 0 && L.p < 1)) busy = true;
      if (L.dirty) {
        moved = true;
        if (o.cover) {
          const t = coverTransform(L);
          o.g.rotation.y = t.rotY;
          o.g.position.z = t.z;
        } else {
          deformPaper(L, o.geo.attributes.position.array);
          o.geo.attributes.position.needsUpdate = true;
          o.geo.computeVertexNormals();
        }
        L.dirty = false;
      }
      // leaves fully covered by the one above are skipped (covers always drawn)
      const i = L.i;
      const hidden = !L.hard && ((L.p === 0 && leaves[i - 1].p === 0) || (L.p === 1 && leaves[i + 1].p === 1));
      if (hidden !== o.hidden) { o.g.visible = !hidden; o.hidden = hidden; }
    }
    const Rs = N - Ls;

    // page blocks (edges of the stacked paper)
    const baseL = CT * leaves[0].p, baseR = CT * (1 - leaves[N - 1].p);
    // only leaves at rest count; the block stays just below the top page's hinge
    const tL = Math.max(0, (nL - 1) * T), tR = Math.max(0, (nR - 1) * T);
    blockL.visible = tL > 0.0006; blockR.visible = tR > 0.0006;
    blockL.scale.set(W - 0.008, H - 0.008, Math.max(tL, 1e-4)); blockL.position.set(-W / 2, 0, baseL + tL / 2);
    blockR.scale.set(W - 0.008, H - 0.008, Math.max(tR, 1e-4)); blockR.position.set(W / 2, 0, baseR + tR / 2);

    // spine: only while the book is (almost) closed — while a cover swings it would stand in the seam
    const closedF = leaves[0].p < 0.08 && Ls < 0.08, closedB = leaves[N - 1].p > 0.92 && Rs < 0.08;
    spine.visible = closedF || closedB;
    spine.scale.set(BOOK_THICKNESS + L0, HC, 0.012);
    spine.position.set(closedF ? -0.006 : 0.006, 0, (BOOK_THICKNESS + L0) / 2);

    shadowL.material.opacity = Math.min(1, Ls) * 0.9;
    shadowR.material.opacity = Math.min(1, Rs) * 0.9;

    // the key light moves with the book, so the shadow map only changes when a page moves
    if (moved || parts.shadowFrames > 0) { gl.shadowMap.needsUpdate = true; parts.shadowFrames = moved ? 2 : parts.shadowFrames - 1; }

    // textures: keep the nearby spreads (and more of them ahead, in the reading direction) decoded & uploaded
    texMgr.pump(ctl.s, busy);
    parts.texTimer -= dt;
    if (parts.texTimer <= 0) {
      parts.texTimer = 0.2;
      const s = ctl.s, dir = ctl.lastDir || 1;
      for (const o of objs) {
        const i = o.L.i;
        const animating = o.L.anim || (o.L.p > 0 && o.L.p < 1);
        const d = Math.min(Math.abs(s - i), Math.abs(s - (i + 1)));
        const ahead = dir > 0 ? i >= s && i - s <= 5 : i < s && s - 1 - i <= 5;
        const faces = [2 * i, 2 * i + 1];
        faces.forEach((f, k) => {
          if (o.L.hard || d <= 3 || ahead || animating) setMap(o.mats[k], texMgr.get(f));
          else if (d > 6) { if (o.mats[k].map !== BLANK) setMap(o.mats[k], null); texMgr.release(f); }
        });
      }
    }
  });

  return <primitive object={parts.root} />;
}
