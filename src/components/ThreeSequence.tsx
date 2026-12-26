import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { getProject, types } from '@theatre/core';
import { getFrameUrl, TOTAL_FRAMES } from '../data/nourishData';
import { FrameSequence } from './FrameSequence';

// Theatre.js owns the camera move; GSAP only supplies the scroll position.
const key = (id: string, position: number, value: number) => ({
  id, position, value, connectedRight: true, handles: [0.5, 1, 0.5, 0], type: 'bezier',
});
const track = (name: string, values: number[]) => ({
  type: 'BasicKeyframedTrack', __debugName: name,
  keyframes: values.map((v, i) => key(`${name}${i}`, i / (values.length - 1), v)),
});
const state = {
  definitionVersion: '0.4.0',
  revisionHistory: ['hero-1'],
  sheetsById: { Hero: { staticOverrides: { byObject: {} }, sequence: {
    type: 'PositionalSequence', length: 1, subUnitsPerUnit: 30,
    tracksByObject: { Camera: {
      trackData: { z: track('zoom', [1.02, 1.12, 1.04]), y: track('lift', [0, 0.015, -0.01]) },
      trackIdByPropPath: { '["zoom"]': 'z', '["lift"]': 'y' },
    } },
  } } },
};
const sheet = getProject('NourishLoop Hero', { state }).sheet('Hero');
const camera = sheet.object('Camera', {
  zoom: types.number(1.02, { range: [1, 1.5] }),
  lift: types.number(0, { range: [-0.1, 0.1] }),
});

const vertexShader = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const fragmentShader = `
uniform sampler2D a, b; uniform float blend; uniform vec2 scale, offset; varying vec2 vUv;
void main(){
  vec2 uv = (vUv - 0.5) * scale + 0.5 + offset;
  gl_FragColor = mix(texture2D(a, uv), texture2D(b, uv), blend);
}`;

export const ThreeSequence: React.FC<{ progressRef: React.MutableRefObject<number> }> = ({ progressRef }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    host.appendChild(renderer.domElement);

    // Only two textures live on the GPU: the frames either side of the scroll position.
    const textures = [0, 1].map(() => {
      const t = new THREE.Texture();
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      return t;
    });
    const uniforms = {
      a: { value: textures[0] }, b: { value: textures[1] }, blend: { value: 0 },
      scale: { value: new THREE.Vector2(1, 1) }, offset: { value: new THREE.Vector2() },
    };
    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader });
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(geometry, material));
    const view = new THREE.Camera();

    const images: HTMLImageElement[] = [];
    let disposed = false;
    let next = 0;
    let dirty = true;
    const load = () => {
      if (disposed || next >= TOTAL_FRAMES) return;
      const i = next++;
      const img = new Image();
      img.onload = () => { images[i] = img; dirty = true; load(); };
      img.onerror = () => load();
      img.src = getFrameUrl(i + 1);
    };
    for (let k = 0; k < 6; k++) load();

    const nearest = (i: number) => {
      for (let d = 0; d < TOTAL_FRAMES; d++) {
        const img = images[i - d] || images[i + d];
        if (img) return img;
      }
    };
    const show = (slot: number, img: HTMLImageElement) => {
      if (textures[slot].image === img) return;
      textures[slot].image = img;
      textures[slot].needsUpdate = true;
    };

    const resize = () => {
      renderer.setSize(host.clientWidth, host.clientHeight, false);
      dirty = true;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    let raf = 0;
    let last = -1;
    const render = () => {
      raf = requestAnimationFrame(render);
      const p = Math.min(1, Math.max(0, progressRef.current));
      if (p === last && !dirty) return;
      const exact = p * (TOTAL_FRAMES - 1);
      const i = Math.floor(exact);
      const from = nearest(i);
      const to = nearest(Math.min(i + 1, TOTAL_FRAMES - 1));
      if (!from || !to) return;
      last = p;
      dirty = false;
      show(0, from);
      show(1, to);
      uniforms.blend.value = Math.min(1, Math.max(0, (exact - i - 0.35) / 0.3));

      sheet.sequence.position = p;
      const { zoom, lift } = camera.value;
      const aspect = host.clientWidth / Math.max(1, host.clientHeight);
      const image = 16 / 9;
      const sx = Math.min(1, aspect / image) / zoom;
      const sy = Math.min(1, image / aspect) / zoom;
      // On narrow screens the crop follows the truck across the island.
      const focus = aspect < 1 ? 0.4 + 0.2 * p : 0.5;
      const x = Math.min(1 - sx / 2, Math.max(sx / 2, focus));
      uniforms.scale.value.set(sx, sy);
      uniforms.offset.value.set(x - 0.5, Math.max(-(1 - sy) / 2, Math.min((1 - sy) / 2, lift)));
      renderer.render(scene, view);
    };
    render();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      textures.forEach((t) => t.dispose());
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [progressRef]);

  if (failed) return <FrameSequence progressRef={progressRef} />;
  return <div ref={hostRef} aria-hidden="true" className="h-full w-full" />;
};
