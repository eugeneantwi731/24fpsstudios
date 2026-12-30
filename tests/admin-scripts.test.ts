import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

// One typo in any script the admin sends to the browser stops every button working,
// and neither the build nor the other tests notice.
const read = (p: string) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const parses = (code: string) => new Function(code);

describe('the scripts the admin page sends', () => {
  it('has a client script that parses', () => {
    const source = read('src/pages/admin/index.ts');
    const literal = source.slice(source.indexOf('const client = `') + 'const client = '.length, source.indexOf('`;\n\nexport const GET') + 1);
    const client = new Function(`return ${literal}`)() as string;
    expect(() => parses(client)).not.toThrow();
  });
  it('has screen and cropper scripts that parse', () => {
    for (const file of ['src/admin-ui/pages.js', 'src/admin-ui/crop.js', 'src/admin-ui/format-tools.js']) expect(() => parses(read(file)), file).not.toThrow();
  });
  it('has design scripts that parse', () => {
    const page = read('src/admin-ui/admin.html');
    const start = page.indexOf('<script>/*DATA*/</script>');
    const main = page.indexOf('<script>', start + 8);
    expect(() => parses(page.slice(main + 8, page.indexOf('</script>', main)))).not.toThrow();
  });
});
