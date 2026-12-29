import { createRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  CuboidCollider,
  RigidBody,
  interactionGroups,
  useRapier,
  type RapierRigidBody,
} from "@react-three/rapier";
import { Euler, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from "three";
import { looseBook, tableBook } from "@/lib/archive";

function prepareBook(source: Mesh) {
  const scale = source.getWorldScale(new Vector3());
  const rotation = new Euler().setFromQuaternion(source.getWorldQuaternion(new Quaternion()));
  const bounds = source.geometry.boundingBox!;
  const center = bounds.getCenter(new Vector3());
  const position = center.clone().applyMatrix4(source.matrixWorld);
  const half = bounds.getSize(new Vector3()).multiply(scale).multiplyScalar(0.49);
  const mesh = new Mesh(source.geometry, source.material);
  const shelved = !tableBook.test(source.parent?.name ?? "");
  mesh.visible = !shelved;
  mesh.scale.copy(scale);
  mesh.position.copy(center).multiply(scale).negate();
  return {
    mesh,
    shelved,
    position,
    rotation,
    body: createRef<RapierRigidBody>(),
    half: [Math.abs(half.x), Math.abs(half.y), Math.abs(half.z)] as [number, number, number],
  };
}

type Book = ReturnType<typeof prepareBook>;
// All closed books in room.glb share one shape, with four different UV layouts.
// Keep one draw per cover until a book needs its own moving mesh.
function batchShelves(books: Book[]) {
  const groups = new Map<string, Book[]>();
  for (const book of books) {
    if (!book.shelved) continue;
    const key = book.mesh.geometry.attributes.uv.array.join(",");
    const group = groups.get(key) ?? [];
    group.push(book);
    groups.set(key, group);
  }
  const slots = new Map<Mesh, { batch: InstancedMesh; index: number }>();
  const batches = Array.from(groups.values(), (group) => {
    const { geometry, material } = group[0].mesh;
    const batch = new InstancedMesh(geometry, material, group.length);
    const transform = new Matrix4();
    group.forEach(({ mesh, position, rotation }, index) => {
      mesh.updateMatrix();
      transform.makeRotationFromEuler(rotation).setPosition(position).multiply(mesh.matrix);
      batch.setMatrixAt(index, transform);
      slots.set(mesh, { batch, index });
    });
    return batch;
  });
  function detach(mesh: Mesh) {
    const slot = slots.get(mesh);
    if (!slot) return;
    slot.batch.setMatrixAt(slot.index, new Matrix4().makeScale(0, 0, 0));
    slot.batch.instanceMatrix.needsUpdate = true;
    slots.delete(mesh);
  }
  return { batches, detach };
}

const grip = new Quaternion().setFromEuler(new Euler(-0.86, 0.18, -0.26));

export function useLooseBooks(scene: Group) {
  const camera = useThree((state) => state.camera);
  const { world, rapier } = useRapier();
  const books = useMemo(() => {
    scene.updateMatrixWorld(true);
    const result: Book[] = [];
    scene.traverse((m) => {
      if (m instanceof Mesh && looseBook.test(m.parent?.name ?? "")) result.push(prepareBook(m));
    });
    return result;
  }, [scene]);
  const { batches, detach } = useMemo(() => batchShelves(books), [books]);
  useEffect(() => () => batches.forEach((batch) => batch.dispose()), [batches]);

  const activate = useCallback(
    (mesh: Mesh) => {
      const book = books.find((b) => b.mesh === mesh);
      const body = book?.body.current;
      if (!book || !body?.isEnabled()) return;
      if (body.isFixed()) {
        detach(mesh);
        body.setBodyType(rapier.RigidBodyType.Dynamic, true);
        mesh.visible = true;
      }
      return book;
    },
    [books, detach, rapier],
  );

  const [held, setHeld] = useState<Book | null>(null);
  const hand = useRef<Group>(null);
  useFrame(({ viewport }) => {
    if (!hand.current) return;
    hand.current.quaternion.copy(camera.quaternion).multiply(grip);
    hand.current.position
      .set(Math.min(0.32, viewport.aspect * 0.25), -0.26, -0.72)
      .applyQuaternion(camera.quaternion)
      .add(camera.position);
  });

  const take = useCallback(
    (mesh: Mesh) => {
      const book = activate(mesh);
      if (!book?.body.current) return;
      book.body.current.setEnabled(false);
      setHeld(book);
    },
    [activate],
  );

  const release = useCallback(
    (throwBook: boolean) => {
      const body = held?.body.current;
      if (!held || !body) return;
      const direction = camera.getWorldDirection(new Vector3());
      const rotation = camera.quaternion.clone().multiply(grip);
      // Sweep from the eye to avoid spawning a fast book on the far side of a wall.
      const hit = world.castShape(
        camera.position,
        rotation,
        direction,
        new rapier.Cuboid(...held.half),
        0.02,
        0.72,
        true,
        rapier.QueryFilterFlags.EXCLUDE_KINEMATIC,
      );
      body.setTranslation(
        camera.position.clone().addScaledVector(direction, hit?.time_of_impact ?? 0.72),
        false,
      );
      body.setRotation(rotation, false);
      body.setEnabled(true);
      const velocity = direction.multiplyScalar(throwBook ? 7.5 : 0.45);
      if (throwBook) velocity.y += 1.45;
      body.setLinvel(velocity, true);
      body.setAngvel(throwBook ? { x: 3, y: 5, z: -2 } : { x: 0, y: 0, z: 0 }, true);
      setHeld(null);
    },
    [camera, held, world, rapier],
  );

  const objects = (
    <>
      {batches.map((batch) => (
        <primitive key={batch.uuid} object={batch} />
      ))}
      {books.map((book) => (
        <RigidBody
          key={book.mesh.uuid}
          ref={book.body}
          type={book.shelved ? "fixed" : "dynamic"}
          position={book.position}
          rotation={book.rotation}
          colliders={false}
          ccd
          angularDamping={0.6}
        >
          <CuboidCollider
            args={book.half}
            friction={0.72}
            restitution={0.14}
            collisionGroups={interactionGroups(2, [0, 2])}
          />
          {held !== book && <primitive object={book.mesh} />}
        </RigidBody>
      ))}
      {held && (
        <group ref={hand}>
          <mesh
            geometry={held.mesh.geometry}
            material={held.mesh.material}
            position={held.mesh.position}
            scale={held.mesh.scale}
          />
        </group>
      )}
    </>
  );
  return { books, held, take, release, activate, objects };
}
