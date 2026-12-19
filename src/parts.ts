// From norio/tokyo-platform (MIT)
export function random(seed: number) {
  return () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296)
}
