/**
 * Every example in the documentation must compile without a warning.
 */
import { transformSync } from '@babel/core';
import { readFileSync, readdirSync } from 'fs';
import path from 'path';
import plugin from '../index';

const root = path.resolve(__dirname, '../../../..');
const docs = path.join(root, 'packages/docs/docs');
const files = [
  'README.md',
  'packages/kstyled/README.md',
  'packages/babel-plugin-kstyled/README.md',
  ...readdirSync(docs, { recursive: true })
    .map(String)
    // Release notes describe what older versions did.
    .filter((file) => file.endsWith('.md') && !file.startsWith('releases'))
    .map((file) => path.join('packages/docs/docs', file)),
];

/** The tsx blocks of a file, with the line they start at. */
function readExamples(file: string): Array<{ line: number; code: string }> {
  const text = readFileSync(path.join(root, file), 'utf8');
  return [...text.matchAll(/^( *)```tsx.*\n([\s\S]*?)^ *```/gm)].map(
    (match) => ({
      line: text.slice(0, match.index).split('\n').length + 1,
      code: match[2]
        .replace(new RegExp(`^${match[1]}`, 'gm'), '')
        // Examples put one element after another.
        .replace(/^<(?=[A-Z])/gm, ';<'),
    })
  );
}

describe.each(files)('%s', (file) => {
  const examples = readExamples(file).filter(
    // Signatures such as styled(Component)`css styles`.
    ({ code }) => !/css styles`|\(props\) => props\)/.test(code)
  );

  test('examples compile', () => {
    for (const { line, code } of examples) {
      const warn = jest
        .spyOn(console, 'warn')
        .mockImplementation(() => undefined);
      // Some examples show two versions of one component.
      const names = new Set<string>();
      const source = code.replace(
        /^(export default function|const) (\w+)/gm,
        (text, keyword: string, name: string) => {
          if (!names.has(name)) {
            names.add(name);
            return text;
          }
          return `const ${name}${names.size}_${line}${
            keyword === 'const' ? '' : ' = function'
          }`;
        }
      );

      const output = transformSync(
        /^import .*'kstyled'/m.test(source)
          ? source
          : `import { css, styled } from 'kstyled';\n${source}`,
        {
          filename: `${file}:${line}.tsx`,
          configFile: false,
          babelrc: false,
          parserOpts: { plugins: ['typescript', 'jsx'] },
          plugins: [[plugin, { strict: true }]],
        }
      )?.code;
      const warnings = warn.mock.calls.map(([message]) => String(message));
      warn.mockRestore();

      expect(warnings).toEqual([]);
      expect(output).not.toMatch(/(?:css|styled[\w.()]*)`/);
    }
  });
});
