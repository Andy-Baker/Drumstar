"use strict";
// Teilen per Link (#32, Stufe 1, ohne Server). Ohne DOM: Beat/Song ↔ Text für den Teil hinter dem # der Adresse.
// Format: '#b=' (Beat) bzw. '#s=' (Song) + Kennbuchstabe + base64url. 'z' = JSON, deflate-raw komprimiert
// (CompressionStream), 'j' = JSON unkomprimiert (Browser ohne CompressionStream). Der Hash geht an keinen Server.
const SHARE_KIND={b:'beat', s:'song'};
function shareB64(u8){ let s=''; for(let i=0;i<u8.length;i+=0x8000) s+=String.fromCharCode.apply(null, u8.subarray(i,i+0x8000));
  return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
function shareUnB64(s){ const b=atob(s.replace(/-/g,'+').replace(/_/g,'/')); const u=new Uint8Array(b.length); for(let i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return u; }
async function shareStream(u8, T){ const st=new T('deflate-raw'), w=st.writable.getWriter(); w.write(u8).catch(()=>{}); w.close().catch(()=>{}); // Fehler kommt über readable
  return new Uint8Array(await new Response(st.readable).arrayBuffer()); }
// Daten zum Teilen: ohne lokale id/Zeitstempel
function shareStrip(d){ const o=Object.assign({}, d); delete o.id; delete o.savedAt; return o; }
// Enthält der Stand eigene Samples (Bibliothek)? Die reisen nicht mit.
function shareHasOwnSamples(d){ return /"lib:|"t":"smp"/.test(JSON.stringify(d)); }
async function shareEncode(kind, d){
  const raw=new TextEncoder().encode(JSON.stringify(shareStrip(d)));
  const k=kind==='song'?'s':'b';
  if(typeof CompressionStream==='function'){ try{ return '#'+k+'=z'+shareB64(await shareStream(raw, CompressionStream)); }catch(e){} }
  return '#'+k+'=j'+shareB64(raw);
}
// Liefert {kind, data} oder null (kein Teilen-Link); wirft bei kaputtem Link.
async function shareDecode(hash){
  const m=/^#([bs])=([zj])([A-Za-z0-9_-]+)$/.exec(hash||''); if(!m) return null;
  let u8=shareUnB64(m[3]);
  if(m[2]==='z'){ if(typeof DecompressionStream!=='function') throw new Error('Browser kann den Link nicht entpacken'); u8=await shareStream(u8, DecompressionStream); }
  const d=JSON.parse(new TextDecoder().decode(u8)), kind=SHARE_KIND[m[1]];
  if(!d || typeof d!=='object' || !Array.isArray(d.tracks)) throw new Error('Kein gültiger Beat');
  if(kind==='song' && (!d.arrangement || typeof d.arrangement!=='object')) throw new Error('Kein gültiger Song');
  d.name=String(d.name||'').slice(0,40) || (kind==='song'?'Geteilter Song':'Geteilter Beat');
  return {kind, data:d};
}
