// Initials took the first half of a letter, which broke an emoji in a name into "�".
// Rewrites those expressions to take whole characters. Both build scripts run it,
// so a new design upload does not bring the fault back.
export function wholeLetters(code) {
  return code
    // .split(…).map(w=>w[0])
    .replace(/(split\((?:[^()]|\([^()]*\))*\)(?:\.filter\(Boolean\))?\.map\(\(?)(\w)(\)?\s*=>\s*)\2\[0\]\)/g, '$1$2$3[...$2][0])')
    // w[0][0]+(w.length>1?w[w.length-1][0]:"")
    .replace(/(?<!\[\.\.\.)\b(\w)\[0\]\[0\]/g, '[...$1[0]][0]')
    .replace(/(?<!\[\.\.\.)\b(\w)\[\1\.length-1\]\[0\]/g, '[...$1[$1.length-1]][0]')
    // name.slice(0,2).toUpperCase()
    .replace(/(?<!\[\.\.\.)\b(\w+)\.slice\(0,\s?2\)\.toUpperCase\(\)/g, '[...$1].slice(0,2).join("").toUpperCase()');
}
