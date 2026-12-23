# Changelog

All notable changes to this project are documented in this file.

## 0.5.1 - 2026-12-23

### Fixed

- `flex: none` and other `flex` values with an `auto` basis no longer collapse a
  view to zero when they override `flex: 1`. They now also set `flex: 0`.
- Compiled `css` templates keep both values of an interpolated `inset-inline` or
  `inset-block`, as in `inset-inline: ${'4px 8px'}`.
- `inset-block`, `inset-inline` and `border-block-color` replace earlier
  declarations, and those of a parent, for the sides they cover.
  `margin-block` and `padding-block` with two values do so too.
- A `border`, `border-width` or `border-color` after an interpolated single side,
  as in `border-top: 1px solid ${color}; border: none;`, wins. So does a
  `text-decoration-color` after an interpolated `text-decoration`.
- In compiled `css` templates, an interpolated shorthand after an interpolated
  group of declarations resets everything it covers, as at runtime.
- `border: ${0}`, `border-top: ${0}` and `outline: ${0}` remove the line, like
  `border: 0`. They used to give a property that React Native ignores.
- `background: ${color}` works with a `PlatformColor`.
- In one `style` object, the more specific `padding` or `margin` property wins in
  any order, as in React Native: `{ paddingHorizontal: 16, padding: 8 }` gives
  `16` at the left and right instead of `8`. Between the objects of a `style`
  array, the later one still wins.
- A chained `.attrs()` function sees the prop that was passed, not the default of
  an earlier `.attrs()`.

### Types

- Accept `ref` on styled class components. React Native 0.86 and older declare
  `View` and the other components as classes.
- Interpolations see the props that `.attrs<Props>()` declares, as the
  documentation shows.
- Interpolations accept a `PlatformColor` and a `transform` array.

### Documentation and packaging

- Say when an interpolation that is not a function is evaluated.
- Include the license in both packages.

## 0.5.0 - 2026-12-23

The Babel plugin and the runtime parser now share one implementation of what a
CSS declaration means, so a template gives the same style whether or not it was
compiled. Upgrade both packages together: templates with interpolated
declarations need the new runtime.

### Changed output

These fixes change what existing code renders. Styles that already worked are
not affected, but styles that were silently dropped or overridden now apply.
Check the following in your app:

- The later declaration wins between a shorthand and its longhand, as in CSS.
  `padding-top: 4px; padding: 8px;` gave `4` at the top and now gives `8`.
  `padding: ${8}px; padding-top: 4px;` gave `8` and now gives `4`.
- A child component's static style overrides its parent's dynamic style, and a
  child's shorthand overrides its parent's longhand. `padding: 16px` on top of
  `padding: 4px 8px` used to keep `4` and `8`.
- `borderRadius` and `borderWidth` in the `style` prop override single corners
  and sides from the template and from `attrs`, as `padding` and `margin`
  already did.
- `${50}%`, `${50}vh` and `${50}vw` keep their unit. They used to become `50`.
- `false` and empty strings count as no value, so `${(p) => p.$on && 'red'}` no
  longer passes `false` to React Native.
- `styled(Animated.View)` uses the component it is given. The compiler used to
  replace it with a new `Animated.createAnimatedComponent(View)`, also for other
  libraries that export an `Animated` object.

### Added

- Expand `border`, `border-top` and the other sides, `outline`, `flex`,
  `flex-flow`, `font`, `text-decoration`, `text-shadow`, a single-color
  `background`, and multi-value `border-radius`, `border-width`, `border-color`,
  `inset`, `gap` and `*-block` / `*-inline`.
- Accept whole declarations as an interpolation: a `css` style, a style object,
  a string, or a falsy value that adds nothing. It takes part in the source order
  like the declarations around it.
- Support style functions, such as the one `Pressable` takes, in the `style`
  prop of a styled component.
- Compile namespace imports, several import aliases, and chained `.attrs()`.
- Warn at build time, with file and line, about skipped nested blocks, text that
  is not a declaration, and lines that look like they miss a semicolon.
- Export the `InterpolationValue` type.

### Fixed

- Ignore `/* */` and `//` comments. A comment used to break the declaration next
  to it.
- Use every interpolation of a declaration in the runtime parser.
  `padding: ${4}px ${8}px`, `transform: translateX(${x}px)` and
  `rgba(${r}, ${g}, 0, 1)` only used the first one.
- Turn static `transform` and `shadow-offset` into the values React Native
  expects in the runtime parser, and dynamic `shadow-offset: 0 ${y}px` and
  `transform` strings in both paths.
- Call functions kept in a variable, as in `color: ${getColor}`, when they are
  part of a compiled value.
- Do not capture an outer variable named `p` in compiled interpolations.
- Leave local variables that shadow `css` or `styled` alone.
- Keep the static styles of a `css` template whose interpolation reads a theme.
  The compiled module used to throw while loading.
- Parse `.5`, `aspect-ratio: 16 / 9`, `include-font-padding`, `font-variant`,
  quoted font lists, `scale(x, y)`, `skew(x, y)`, six-value `matrix()`,
  `transform: none`, `!important`, and semicolons inside quotes and `url()`.
- Report `styled.View.attrs` followed by a template, without a call, in `strict`
  mode.
- Point source maps of extracted styles at the template instead of line 1.

### Types

- `styled.View` and the other shortcuts check the props of their component. The
  published declarations typed them as `any`, so TypeScript may now report
  mistakes in existing code.
- `DefaultTheme` properties such as `colors` can be narrowed with module
  augmentation, as the documentation describes.
- Interpolations accept `false`, `null`, `undefined` and style objects.
- `.attrs()` functions may return props that are not in their type argument.
- Do not depend on `RegisteredStyle`, which React Native 0.88 no longer exports.

### Compatibility

- Tested with React 19.3, React Native 0.88 and Expo 58. The supported minimum
  versions are unchanged.

### Performance

- Rendering a component with a `style` prop takes about a third less time.
  Rendering dynamic components takes about 15% more, roughly 0.1 microseconds
  each, and compiling about a third more.
- Creating components, which happens once per definition, takes about twice as
  long: 1 microsecond each when compiled, and 17 instead of 7 when parsed at
  runtime.
- The minified ESM runtime grows from 12.3 kB to 19.0 kB (4.4 kB to 7.6 kB
  gzipped) because it now understands the same CSS as the compiler.

## 0.4.1 - 2026-07-11

### Fixed

- Expand runtime-computed `padding` and `margin` values such as
  `"12px 24px"` into React Native longhand properties.
- Compile dynamic box shorthands used by function-scoped `css` templates
  without passing unsupported multi-value strings to Fabric.
- Apply the same shorthand normalization to styled-component dynamic patches,
  runtime fallback styles, and externally merged style objects.

See the [patch release notes](./packages/docs/docs/releases/0.4.1.md) for the
affected authoring patterns and upgrade guidance.

## 0.4.0 - 2026-07-11

### Upgrade

Install the runtime and compiler at the same version.

```bash
pnpm add kstyled@0.4.0
pnpm add -D babel-plugin-kstyled@0.4.0
```

### Added

- Compile function-scoped `css` templates to native style expressions.
- Add `strict` compiler mode for build-time transform failures.
- Add `defineTheme` and generic `useTheme` typing.
- Add ActivityIndicator, KeyboardAvoidingView, Switch, and
  TouchableHighlight styled shortcuts.
- Publish package export maps, source maps, and provenance from CI.

### Fixed

- Keep Hook ordering stable when an external `style` prop changes.
- Preserve parent dynamic styles when extending a styled component.
- Prevent compiled style key collisions across nested styled components.
- Collapse nested styled wrappers to the original render target.
- Preserve chained factory and component `attrs` values.
- Compile shortcut `attrs` syntax such as `styled.TextInput.attrs(...)`.
- Serialize transform arrays and shadow-offset objects correctly.
- Normalize compiler-emitted numeric strings before they reach React Native
  Fabric, including nested transform and offset values.

### Performance

- Reuse single compiled style references instead of wrapping them in arrays.
- Avoid cloning external styles when no shorthand expansion is needed.
- Avoid cloning already-normalized dynamic style objects.
- Remove stack-trace collection from the normal runtime fallback path.

### Compatibility

- Resolve React Native and CommonJS consumers to the CJS build while ESM
  consumers receive matching `.mjs` declarations.
- `optimizeStatic`, `autoHoist`, and `platformStyles` remain accepted as
  deprecated configuration keys. Static components now use the
  API-compatible runtime fast path.

See the [full release notes](./packages/docs/docs/releases/0.4.0.md)
for migration guidance and the beta validation checklist.
