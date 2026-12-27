// Models travel light. This opens the parcel: places, which way they face, what they are, and their colour.
import * as THREE from 'three';

export async function unpack(name, fine) {
  const file = await fetch(new URL(`./models/${name}.bin`, import.meta.url)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${name}: ${r.status}`))));
  const [count, many, wide] = new Uint32Array(file, 0, 3);
  let at = 12;
  const take = (Kind, n) => { const a = new Kind(file, at, n); at += n * Kind.BYTES_PER_ELEMENT; return a; };
  const place = take(Int16Array, count * 3);
  if (count % 2) at += 2;
  const way = take(Int8Array, count * 4);
  const ink = take(Uint8Array, count * 4);
  const index = take(wide ? Uint32Array : Uint16Array, many);
  const [normal, kind] = [new Float32Array(count * 3), new Float32Array(count)];
  for (let i = 0; i < count; i++) { for (let k = 0; k < 3; k++) normal[i * 3 + k] = way[i * 4 + k] / 127; kind[i] = way[i * 4 + 3]; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(place, (v) => v / fine), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  g.setAttribute('aInk', new THREE.BufferAttribute(ink, 4, true));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}
