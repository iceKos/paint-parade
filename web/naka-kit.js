// Adapted from NAKALITE Game Kit / naka-platform.client.ts.
// The inline bootstrap strips the launch fragment before the main module loads.
export const sessionIdFromUrl=()=>new URLSearchParams(location.search).get('session')
const embedded=window.parent!==window
function parentOrigin(){
  const key='paint-parade:parent:'+sessionIdFromUrl()
  let origin
  try{origin=new URL(document.referrer).origin}catch{}
  // After an iframe reload the referrer can be the game itself.
  if(!origin||origin===location.origin){
    const ancestor=location.ancestorOrigins?.[0]
    if(ancestor)return ancestor
    try{return sessionStorage.getItem(key)||'*'}catch{return '*'}
  }
  try{sessionStorage.setItem(key,origin)}catch{}
  return origin
}
const target=embedded?parentOrigin():null
export function toPlatform({type}){
  if(embedded)window.parent.postMessage({source:'nakalite-game',type},target)
}
