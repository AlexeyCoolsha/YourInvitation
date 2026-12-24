export function stripeOffset(top, height, viewport) {
  const progress = ((viewport - top) / Math.max(1, height + viewport)) * 1.2;
  return (1 - Math.max(0, Math.min(1, progress))).toFixed(3);
}
