// Default only on Apple touch devices. Explicit preview for A/B tests on a Mac.
const profile=new URLSearchParams(location.search).get('ios')
export const compact=profile==='1'||(profile!=='0'&&
 (/iPhone|iPad|iPod/.test(navigator.userAgent)||
  (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)))

// Split up first-frame work on WebKit. No extra waits in the walk or transit.
export async function settle(renderer){
 await renderer.backend.device.queue.onSubmittedWorkDone()
 await new Promise(resolve=>setTimeout(resolve,0))
}
