// Several shapes, one mesh. Keeps whichever attributes all of them have.
import * as THREE from 'three';

export function mergeGeometries(list) {
  const names = Object.keys(list[0].attributes).filter((k) => k !== 'uv' && list.every((g) => g.attributes[k]));
  const out = new THREE.BufferGeometry();
  const index = [];
  let base = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    for (let i = 0; i < (g.index?.count ?? n); i++) index.push(base + (g.index ? g.index.array[i] : i));
    base += n;
  }
  for (const k of names) {
    const size = list[0].attributes[k].itemSize;
    const all = new Float32Array(base * size);
    let at = 0;
    for (const g of list) {
      all.set(g.attributes[k].array, at);
      at += g.attributes[k].array.length;
    }
    out.setAttribute(k, new THREE.BufferAttribute(all, size));
  }
  out.setIndex(index);
  return out;
}
