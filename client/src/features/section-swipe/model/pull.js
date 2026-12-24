export const threshold = 56;
export const minimumDuration = 200;
const cancelDistance = 72;
const rearmDistance = 24;
const releaseFloor = 36;

// Chrome iOS tracks the drag up to 56pt. Approximate UIKit's rubber band beyond it.
export function displacement(distance, height) {
  const extra = Math.max(0, distance - threshold);
  return Math.min(distance, threshold) + height * 0.55 * extra / (height + 0.55 * extra);
}

export function updatePull({ ready, peak, trough }, distance) {
  // Only disarm on reversal. The page follows the finger until touchend.
  if (ready && (distance <= releaseFloor || peak - distance >= cancelDistance)) {
    ready = false;
    trough = distance;
  }
  if (trough != null) {
    trough = Math.min(trough, distance);
    if (distance - trough >= rearmDistance) trough = null;
  }
  peak = ready ? Math.max(peak, distance) : distance;
  return { ready, peak, trough };
}
