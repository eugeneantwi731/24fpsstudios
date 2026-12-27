// The same small changes to the designer's chat in Crew and in the admin: files go up for
// real, can be downloaded, and the sync code can reach the chat's own settings.
export function chatSwaps(swap) {
  swap('else if(nm.img.length||nm.files.length)upload(nm)}', 'else if(nm.img.length||nm.files.length)cfg.upload(nm)}');
  swap('return {unreadList:', 'return {cfg,unreadList:');
  swap('const o={n:f.name,size:f.size};if(f.size>MAX)', 'const o={n:f.name,size:f.size,file:f};if(f.size>MAX)');
  swap('img:p.filter(f=>f.src).map(f=>({n:f.n,src:f.src})),files:p.filter(f=>!f.src).map(f=>({n:f.n,size:f.size}))};', 'img:p.filter(f=>f.src).map(f=>({n:f.n,src:f.src,file:f.file})),files:p.filter(f=>!f.src).map(f=>({n:f.n,size:f.size,file:f.file}))};');
  swap('<button type="button" aria-label="Download ${esc(f.n)}"><svg class="i"><use href="#dl"/></svg></button>', '${f.url?`<a href="${esc(f.url)}" download="${esc(f.n)}" target="_blank" rel="noopener" aria-label="Download ${esc(f.n)}"><svg class="i"><use href="#dl"/></svg></a>`:""}');
}
