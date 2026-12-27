// Small touches on the membership card, asked for after the design was made.
export function cardTouches(page) {
  const swap = (from, to) => {
    if (!page.includes(from)) throw new Error(`Card: not found: ${from.slice(0, 60)}`);
    page = page.replace(from, () => to);
  };
  swap("ln.forEach(l=>{x.fillText(l,tx,y);y+=fs*1.12});", "ln.forEach((l,i)=>{x.fillText(l,tx,y);const at=l.lastIndexOf(\" \");if(i===ln.length-1&&at>0){x.fillStyle=mc;x.fillText(l.slice(at+1),tx+x.measureText(l.slice(0,at+1)).width,y);x.fillStyle=\"#fff\"}y+=fs*1.12});");
  swap("x.fillStyle=mc;x.fillRect(0,BK_IDH-74,BK_IDW,74);x.fillStyle=\"#1A1A1A\";x.font=\"800 22px Raleway, Arial, sans-serif\";x.fillText(\"24fpsstudios.com\",56,BK_IDH-29);", "x.fillStyle=mc;x.beginPath();x.moveTo(0,BK_IDH);for(let i=0,s=m.id*91+17;i<=BK_IDW+14;i+=14){s=s*48271%2147483647;x.lineTo(i,BK_IDH-74-(s%9)-Math.sin(i/150)*4)}x.lineTo(BK_IDW,BK_IDH);x.fill();x.fillStyle=\"#1A1A1A\";x.font=\"800 22px Raleway, Arial, sans-serif\";x.fillText(\"24fpsstudios.com\",56,BK_IDH-29);");
  swap(".forEach((t,i)=>x.fillText(t,64,334+i*36));", ".forEach((t,i)=>x.fillText(t,64,334+i*36));\n    x.font=\"900 30px Raleway, Arial, sans-serif\";let dx=64;[[\"Decode.\",\"#8A4FBF\"],[\"Create.\",\"#12897C\"],[\"Inspire.\",\"#D92C62\"]].forEach(([t,c])=>{x.fillStyle=c;x.fillText(t,dx,516);dx+=x.measureText(t).width+12});");
  return page;
}
