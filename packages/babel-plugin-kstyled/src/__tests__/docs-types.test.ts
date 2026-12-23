/**
 * Examples in these guides name everything they use, so they are type-checked
 * as well.
 * They run against the source of kstyled, so nothing has to be built first.
 */
import { readFileSync } from 'fs';
import path from 'path';
import ts from 'typescript';

const root = path.resolve(__dirname, '../../../..');
const source = path.join(root, 'packages/kstyled/src');
const GUIDES = ['guides/attrs.md'];

/** The tsx blocks of a guide as modules, by a file name that shows the line. */
function readExamples(guide: string): Array<[string, string]> {
  const text = readFileSync(
    path.join(root, 'packages/docs/docs', guide),
    'utf8'
  );
  return [...text.matchAll(/^```tsx\n([\s\S]*?)^```/gm)].map(
    ({ index, 1: code }) => [
      path.join(
        source,
        `${path.basename(guide)}_${text.slice(0, index).split('\n').length}.tsx`
      ),
      // On the first line, so that line numbers stay those of the example.
      `import React from 'react'; import { styled } from 'kstyled'; ${code}`,
    ]
  );
}

test('examples type-check', () => {
  const examples = new Map(GUIDES.flatMap(readExamples));
  expect(examples.size).toBeGreaterThan(GUIDES.length);

  const options: ts.CompilerOptions = {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    jsx: ts.JsxEmit.React,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    types: [],
    paths: { kstyled: [path.join(source, 'index.ts')] },
  };
  const host = ts.createCompilerHost(options);
  const { fileExists, readFile, getSourceFile } = host;
  host.fileExists = (file) => examples.has(file) || fileExists(file);
  host.readFile = (file) => examples.get(file) ?? readFile(file);
  host.getSourceFile = (file, languageVersion, ...rest) => {
    const code = examples.get(file);
    return code === undefined
      ? getSourceFile(file, languageVersion, ...rest)
      : ts.createSourceFile(file, code, languageVersion);
  };

  const program = ts.createProgram([...examples.keys()], options, host);
  const problems = [...examples.keys()].flatMap((file) =>
    ts
      .getPreEmitDiagnostics(program, program.getSourceFile(file))
      .map(
        ({ messageText }) =>
          `${path.basename(file)}: ${ts.flattenDiagnosticMessageText(messageText, ' ')}`
      )
  );
  expect(problems).toEqual([]);
});
