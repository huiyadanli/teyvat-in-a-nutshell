import * as THREE from 'three';
import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import Book from './Book';
import Interaction from './Interaction';
import { ctl } from './controller';
import { W, WC, HC } from './geometry';
import { N, isTouch, reduceMotion, layout } from '../config';

const easeOutBack = t => { const c = 1.25; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

/** frames the book (camera) and gives it its tilt / float / intro motion */
function Rig({ children }) {
  const g = useRef();
  const { camera, size } = useThree();
  const st = useRef({ tx: W / 2, dist: 7, mx: 0, my: 0, tmx: 0, tmy: 0, key: '' });

  useEffect(() => {
    const mm = e => {
      if (e.pointerType !== 'mouse') return;
      st.current.tmx = (e.clientX / innerWidth) * 2 - 1;
      st.current.tmy = (e.clientY / innerHeight) * 2 - 1;
    };
    addEventListener('pointermove', mm);
    return () => removeEventListener('pointermove', mm);
  }, []);

  useFrame((state, dt) => {
    dt = Math.min(dt, 0.05);
    const S = st.current, t = state.clock.elapsedTime;
    const Ls = ctl.totalP(), Rs = N - Ls;
    const portrait = ctl.portrait;

    // where to look: centre of the visible page(s)
    let tx;
    if (!portrait) tx = (W / 2) * (1 - Math.min(1, Ls)) - (W / 2) * (1 - Math.min(1, Rs));
    else {
      const s = ctl.s;
      tx = s === 0 ? W / 2 : s === N ? -W / 2 : ctl.focus === 'left' ? -W / 2 : W / 2;
      const sl = ctl.slideLeaf;
      if (sl) {
        if (!sl.anim && (sl.p === 0 || sl.p === 1)) ctl.slideLeaf = null;
        else tx = W / 2 - W * sl.p;     // follow the turning page
      }
    }
    // how far: fit the band between the top bar and the controls
    const open = Math.min(1, Ls) * Math.min(1, Rs);
    const wantW = portrait ? WC * 1.1 : WC * (1 + open) * 1.05 + 0.06;
    const wantH = HC * 1.08;
    const bandH = Math.max(120, size.height - layout.top - layout.bottom);
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max((wantH * size.height) / (2 * tan * bandH), wantW / (2 * tan * (size.width / size.height) * 0.96));
    S.tx += (tx - S.tx) * (1 - Math.exp(-dt * (portrait ? 6 : 4.5)));
    S.dist += (dist - S.dist) * (1 - Math.exp(-dt * 2.6));
    camera.position.set(S.tx, 0, S.dist);
    camera.lookAt(S.tx, 0, 0);
    const vo = Math.round((layout.bottom - layout.top) / 2);
    const key = `${size.width}x${size.height}:${vo}`;
    if (key !== S.key) { camera.setViewOffset(size.width, size.height, 0, vo, size.width, size.height); camera.updateProjectionMatrix(); S.key = key; }

    // tilt, parallax, float
    S.mx += (S.tmx - S.mx) * (1 - Math.exp(-dt * 3));
    S.my += (S.tmy - S.my) * (1 - Math.exp(-dt * 3));
    const cF = 1 - Math.min(1, Ls), cB = 1 - Math.min(1, Rs);
    let rx = -(portrait ? 0.12 : isTouch ? 0.3 : 0.4) + S.my * 0.05;
    let ry = S.mx * 0.1 + (cF - cB) * (portrait ? 0.18 : 0.34);
    let rz = 0, pz = 0;
    let py = reduceMotion ? 0 : Math.sin(t * 0.8) * 0.012;
    const bt = performance.now() - ctl.bump.t;
    if (bt < 800) ry += Math.sin(bt / 48) * Math.exp(-bt / 180) * 0.07 * ctl.bump.dir;
    if (ctl.introStart < 0) { pz = -60; }
    else {
      const k = Math.min(1, (performance.now() - ctl.introStart) / (reduceMotion ? 300 : 2300));
      const e = 1 - easeOutBack(k);
      pz -= 7 * e; rx += 1.2 * e; ry -= 0.9 * e; rz -= 0.35 * e; py -= 0.6 * e;
    }
    g.current.rotation.set(rx, ry, rz);
    g.current.position.set(0, py, pz);
  });
  return <group ref={g}>{children}</group>;
}

/** fill light in world space */
function Lights() {
  return (
    <>
      <hemisphereLight args={['#f6f9ff', '#eadcc3', 0.95]} />
      <directionalLight position={[3, -1.5, 3]} intensity={0.3} color="#d6e6ff" />
    </>
  );
}

/** key light lives inside the book's rig: it tilts with the book, so its shadows only change when a page moves */
function KeyLight() {
  const size = isTouch ? 1024 : 2048;
  return (
    <directionalLight
      position={[-2.4, 3.4, 5]} intensity={1.55} color="#fff8ec" castShadow
      shadow-mapSize={[size, size]} shadow-bias={-0.0004} shadow-normalBias={0.014} shadow-radius={5}
      shadow-camera-left={-1.9} shadow-camera-right={1.9} shadow-camera-top={1.6} shadow-camera-bottom={-1.6}
      shadow-camera-near={1} shadow-camera-far={14}
    />
  );
}

export default function Scene() {
  return (
    <Canvas
      className="gl"
      flat
      shadows="percentage"
      dpr={[1, isTouch ? 1.75 : 2]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', stencil: false }}
      camera={{ fov: 30, near: 0.1, far: 80, position: [0.5, 0, 7] }}
    >
      <Lights />
      <Environment frames={1} resolution={128} environmentIntensity={0.22}>
        <Lightformer form="rect" intensity={3} color="#fff3dc" position={[0, 3, 5]} scale={[8, 3, 1]} />
        <Lightformer form="circle" intensity={2.2} color="#d2e6ff" position={[-4, 1, 3]} scale={3} />
        <Lightformer form="rect" intensity={1.2} color="#ffffff" position={[4, -1, 3]} scale={[3, 6, 1]} />
      </Environment>
      <Rig>
        <KeyLight />
        <Book />
      </Rig>
      <Interaction />
    </Canvas>
  );
}
