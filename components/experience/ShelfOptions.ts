import { useEffect, useMemo } from "react";
import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const gold = "#ffd27a";
const walnut = "#863c22";

function makeRelic(id: "itinerary" | "events") {
  const model = new Group();
  const frame: BufferGeometry[] = [];
  const light: BufferGeometry[] = [];
  function add(
    geometry: BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    luminous = false,
  ) {
    const tint = new Color(color);
    const rgb = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) tint.toArray(rgb, i);
    geometry.setAttribute("color", new Float32BufferAttribute(rgb, 3));
    (luminous ? light : frame).push(geometry.translate(x, y, z));
  }
  function disc(r: number, h: number, y: number, color = gold) {
    add(new CylinderGeometry(r, r, h, 32), color, 0, y, 0);
  }
  function turned(profile: number[][]) {
    return new LatheGeometry(
      profile.map(([r, y]) => new Vector2(r, y)),
      32,
    );
  }
  if (id === "itinerary") {
    // Sit directly on the shelf so the neighboring volume can be removed.
    model.position.set(-1.365, 1.311, -4.01);
    model.scale.set(0.8, 1, 0.8);
    model.rotation.y = 0.36;
    for (const y of [0.025, 0.475]) {
      disc(0.145, 0.034, y, walnut);
      disc(0.15, 0.009, y - 0.019);
      disc(0.15, 0.009, y + 0.019);
    }
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI * (i + 0.5)) / 2;
      const x = 0.133 * Math.cos(a),
        z = 0.133 * Math.sin(a);
      add(new CylinderGeometry(0.008, 0.008, 0.41, 10), gold, x, 0.25, z);
      for (const y of [0.064, 0.436]) add(new SphereGeometry(0.017, 10, 8), gold, x, y, z);
    }
    model.add(
      new Mesh(
        turned([
          [0.06, 0.048],
          [0.093, 0.069],
          [0.103, 0.11],
          [0.099, 0.148],
          [0.083, 0.18],
          [0.018, 0.236],
          [0.012, 0.25],
          [0.018, 0.264],
          [0.083, 0.32],
          [0.099, 0.352],
          [0.103, 0.39],
          [0.093, 0.431],
          [0.06, 0.452],
        ]),
        new MeshStandardMaterial({
          color: "#94efff",
          emissive: "#417295",
          transparent: true,
          opacity: 0.37,
          roughness: 0.12,
          depthWrite: false,
        }),
      ),
    );
    add(
      turned([
        [0, 0.049],
        [0.058, 0.049],
        [0.09, 0.072],
        [0.097, 0.105],
        [0.004, 0.153],
        [0.003, 0.25],
        [0.014, 0.266],
        [0.079, 0.322],
        [0.088, 0.347],
        [0, 0.347],
      ]),
      "#ffcb59",
      0,
      0,
      0,
      true,
    );
  } else {
    model.position.set(-0.3, 1.31, 4.4);
    model.rotation.y = Math.PI;
    for (const side of [-1, 1]) {
      const curve = new CatmullRomCurve3(
        [
          [0, 0.076],
          [0.122, 0.12],
          [0.18, 0.255],
          [0.15, 0.425],
          [0.193, 0.537],
        ].map(([x, y]) => new Vector3(side * x, y, 0)),
      );
      add(new TubeGeometry(curve, 24, 0.027, 10), walnut, 0, 0, 0);
      add(new TubeGeometry(curve, 24, 0.007, 8), gold, 0, 0, 0.025);
      add(new SphereGeometry(0.034, 14, 10), gold, side * 0.193, 0.537, 0);
    }
    add(new CylinderGeometry(0.015, 0.015, 0.39, 12).rotateZ(Math.PI / 2), gold, 0, 0.465, 0);
    add(new SphereGeometry(1, 24, 14).scale(0.155, 0.091, 0.067), walnut, 0, 0.114, 0);
    add(new CylinderGeometry(0.108, 0.128, 0.036, 24).scale(1, 1, 0.61), gold, 0, 0.018, 0);
    add(new SphereGeometry(0.029, 16, 10), "#8deeff", 0, 0.104, 0.062, true);
    for (let i = -3; i <= 3; i++) {
      add(
        new CylinderGeometry(0.003, 0.003, 0.294, 6),
        i === 0 ? "#bafaff" : "#ffe3a0",
        i * 0.033,
        0.318,
        0.038,
        true,
      );
      add(new SphereGeometry(0.01, 8, 6), gold, i * 0.033, 0.465, 0.03);
    }
    add(new BoxGeometry(0.24, 0.016, 0.037), gold, 0, 0.172, 0.042);
  }
  const metal = new MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.28,
    roughness: 0.36,
    emissive: "#57300e",
  });
  const glow = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  model.add(new Mesh(mergeGeometries(frame), metal), new Mesh(mergeGeometries(light), glow));
  model.updateMatrixWorld(true);
  // Include the spaces between the strings and the glass pillars in the click target.
  const bounds = new Box3().setFromObject(model, true);
  const hit = new Mesh(new BoxGeometry(...bounds.getSize(new Vector3()).toArray()), glow);
  bounds.getCenter(hit.position);
  hit.updateMatrixWorld();
  return { id, model, hit, bounds, metal };
}

export function useShelfOptions() {
  const options = useMemo(() => [makeRelic("itinerary"), makeRelic("events")], []);
  useEffect(
    () => () =>
      options.forEach(({ model, hit }) => {
        hit.geometry.dispose();
        model.children.forEach((child) => {
          if (child instanceof Mesh) {
            child.geometry.dispose();
            child.material.dispose();
          }
        });
      }),
    [options],
  );
  return options;
}
