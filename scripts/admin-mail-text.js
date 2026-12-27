// What is sent keeps the lines as typed: a new line is a new line, a blank one starts a paragraph.
function msText(node){const copy=node.cloneNode(true);
  copy.querySelectorAll("p,div").forEach(b=>{if(!b.textContent.trim()&&b.children.length===1&&b.firstElementChild.tagName==="BR")b.firstElementChild.remove()});
  copy.querySelectorAll("li").forEach(li=>li.prepend(li.parentElement.tagName==="OL"?[...li.parentElement.children].indexOf(li)+1+". ":"• "));
  // A line that is not in its own block still ends where the next block starts.
  copy.querySelectorAll("p,div,ul,ol").forEach(b=>{const s=b.previousSibling;if(s&&s.textContent.trim()&&!/^(P|DIV|UL|OL)$/.test(s.nodeName))b.before("\n")});
  copy.querySelectorAll("br").forEach(br=>br.replaceWith("\n"));
  copy.querySelectorAll("p,div,li").forEach(b=>b.append("\n"));
  return copy.textContent.replace(/\u00a0/g," ").replace(/\n{3,}/g,"\n\n").trim()}
