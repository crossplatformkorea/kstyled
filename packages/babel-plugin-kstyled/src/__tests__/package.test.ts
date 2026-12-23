/** What goes into both npm packages, besides the build. */
import { readFileSync } from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '../../../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

test.each(['kstyled', 'babel-plugin-kstyled'])('%s', (name) => {
  // npm only packs a license that is next to package.json.
  expect(read(`packages/${name}/LICENSE`)).toBe(read('LICENSE'));
});
