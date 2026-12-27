// A conversation reads like email: who, to whom and when, then the words as they were typed.
// A file that arrived opens in a new tab; a picture is shown. One we attached is listed by name.
function mmFile(f){const clip='<svg class="i" style="width:15px;height:15px"><use href="#f-clip"/></svg>';
  if(!f.key)return `<span class="ac-file">${clip}${esc(f)}</span>`;
  const u="/api/admin/mail-file/"+f.key.split("/").map(encodeURIComponent).join("/");
  return /\.(png|jpe?g|gif|webp)$/i.test(f.n)?`<a href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="${esc(f.n)}" style="display:block;max-width:220px;max-height:180px;border-radius:12px"></a>`:`<a class="ac-file" href="${u}" target="_blank" rel="noopener">${clip}${esc(f.n)}</a>`}
function mmCard(cls,name,address,to,time,body,files){
  const ini=String(name).split(/\s+/).filter(Boolean).map(w=>w[0]).slice(0,2).join("").toUpperCase();
  return `<article class="mm ${cls}"><header><span class="ini">${esc(ini)}</span><div><p><b>${esc(name)}</b> <span>&lt;${esc(address)}&gt;</span></p><p class="mm-to">to ${esc(to)}</p></div><time>${time||""}</time></header><div class="mm-body">${body}</div>${files&&files.length?`<div class="ac-files">${files.map(mmFile).join("")}</div>`:""}</article>`}
const mmPlain=t=>`<p class="mm-plain">${esc(String(t||"").replace(/\n{3,}/g,"\n\n").trim())}</p>`;
function mmThread(m){const us="info@24fpsstudios.com";
  return (m.body?mmCard("is-them",m.name,m.email,us,m.date,mmPlain(m.body)):"")+m.replies.map(r=>r[5]
    ?mmCard("is-them",r[0],m.email,us,r[2],mmPlain(r[1]),r[4])
    :mmCard("is-us",r[0],us,m.email,r[2],(r[3]?r[1]:mmPlain(r[1]))+`<div class="ac-sig">${signature({name:r[0],role:r[0]===ME.name?ME.role:"24fps"})}</div>`,r[4])).join("")}
