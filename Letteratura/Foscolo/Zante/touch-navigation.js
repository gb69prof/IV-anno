/* One-finger navigation. The same pointer events also cover pens and mouse-emulating boards. */
'use strict';
let touchGesture = null;
let walkDestination = null;
let walkMarker = null;

function stopTouchWalk() {
  walkDestination = null;
  walkMarker?.dispose(false, true);
  walkMarker = null;
  $('walk-stop').hidden = true;
}

function resetTouchNavigation() {
  const canvas = $('world');
  const id = touchGesture?.id;
  touchGesture = null;
  if (id !== undefined && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  stopTouchWalk();
}

function canUseTouchScene() {
  return APP.touch && APP.started && APP.ready && !APP.xr && !changingChapter &&
    !document.hidden && !$('menu').open && !$('help').open && !$('choice').open;
}

function setWalkDestination(point) {
  walkDestination = point.clone();
  walkMarker = B.MeshBuilder.CreateTorus('Destinazione', {
    diameter: .55, thickness: .045, tessellation: 32
  }, scene);
  walkMarker.isPickable = false;
  walkMarker.position.copyFrom(point);
  walkMarker.position.y += .055;
  const material = new B.StandardMaterial('Segno sul terreno', scene);
  material.disableLighting = true;
  material.emissiveColor = new B.Color3(1, .82, .46);
  walkMarker.material = material;
  $('walk-stop').hidden = false;
}

function advanceTouchWalk(dt) {
  if (!walkDestination) return;
  const dx = walkDestination.x - camera.position.x;
  const dz = walkDestination.z - camera.position.z;
  const remaining = Math.hypot(dx, dz);
  if (remaining < .12) {
    stopTouchWalk();
    return;
  }
  const k = Math.min(1, 2.6 * dt / remaining);
  if (!move(new B.Vector3(dx * k, 0, dz * k))) {
    stopTouchWalk();
    toast('Il passaggio è chiuso. Tocca un punto libero lungo il sentiero.', 3);
  }
}

function tapOnScene(x, y) {
  if (crossing) {
    toast('La barca ti porta al pontile. Intanto puoi guardarti intorno.', 4);
    return;
  }
  const canvas = $('world');
  const rect = canvas.getBoundingClientRect();
  const ray = scene.createPickingRay((x - rect.left) * canvas.clientWidth / rect.width,
    (y - rect.top) * canvas.clientHeight / rect.height, B.Matrix.IdentityReadOnly, camera);
  const surface = scene.pickWithRay(ray, m => m.isEnabled() && m.isVisible && m.visibility > 0 &&
    (m.isPickable || m.metadata?.questBatch));
  const solid = scene.pickWithRay(ray, m => m.isEnabled() && m.metadata?.solid);
  // A glass case or a book can have its touch target just inside its physical collider.
  const visibleAction = surface?.pickedMesh?.metadata?.touchAction || surface?.pickedMesh?.metadata?.action;
  const solidAction = solid?.pickedMesh?.metadata?.touchAction;
  let action = null;
  let distance = 0;
  if (visibleAction && (!solid?.hit || surface.distance <= solid.distance + .4)) {
    action = visibleAction;
    distance = surface.distance;
  } else if (solidAction && (!surface?.hit || solid.distance <= surface.distance + .4)) {
    action = solidAction;
    distance = solid.distance;
  }
  if (action) {
    if (distance > (action.range || 5)) toast('Avvicinati toccando il terreno davanti a te.', 3);
    else if (!videoStates.has(action.id) || videoStates.get(action.id).ended) activate(action);
    return;
  }
  if (solid?.hit && Math.abs(solid.getNormal(true)?.y || 0) > .48) {
    const point = solid.pickedPoint;
    const floor = getGround(point.x, point.z, point.y);
    if (floor && Math.abs(floor.y - point.y) < .65) {
      setWalkDestination(floor);
      return;
    }
  }
  toast('Tocca il terreno per camminare. Trascina per guardarti intorno.', 3);
}

function bindTouchNavigation(canvas) {
  canvas.addEventListener('pointerdown', e => {
    if (!canUseTouchScene() || e.button !== 0) return;
    if (!e.isPrimary || touchGesture) {
      resetTouchNavigation();
      return;
    }
    e.preventDefault();
    stopTouchWalk();
    touchGesture = {id:e.pointerId, startX:e.clientX, startY:e.clientY,
      x:e.clientX, y:e.clientY, dragged:false};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    const g = touchGesture;
    if (!g || g.id !== e.pointerId || !canUseTouchScene()) return;
    if (!g.dragged && Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < 8) return;
    g.dragged = true;
    const sensitivity = Math.min(.006, 2.8 / Math.min(canvas.clientWidth, canvas.clientHeight));
    camera.rotation.y -= (e.clientX - g.x) * sensitivity;
    camera.rotation.x = Math.max(-1.25, Math.min(1.25, camera.rotation.x - (e.clientY - g.y) * sensitivity));
    g.x = e.clientX;
    g.y = e.clientY;
  });
  canvas.addEventListener('pointerup', e => {
    const g = touchGesture;
    if (!g || g.id !== e.pointerId) return;
    touchGesture = null;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    if (!canUseTouchScene() || g.dragged || Math.hypot(e.clientX - g.startX, e.clientY - g.startY) >= 8) return;
    e.preventDefault();
    tapOnScene(e.clientX, e.clientY);
  });
  for (const event of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(event, e => {
      if (touchGesture?.id === e.pointerId) resetTouchNavigation();
    });
  }
  canvas.addEventListener('contextmenu', e => { if (APP.touch) e.preventDefault(); });
  $('walk-stop').onclick = stopTouchWalk;
}
