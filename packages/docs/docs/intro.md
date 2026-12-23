---
sidebar_position: 1
---

# kstyled

> Compile-time CSS-in-JS for React Native

**kstyled** is a compile-time CSS-in-JS library specifically designed for [React Native](https://reactnative.dev) that transforms [styled-components](https://styled-components.com/) syntax into native `StyleSheet.create()` calls at build time.

## Why kstyled?

<img src="/kstyled/img/k-dev.png" alt="K-Dev Demon Styles" style={{ maxWidth: '600px', margin: '20px auto', display: 'block' }} />

Traditional CSS-in-JS libraries like styled-components and emotion parse and compute styles at runtime. kstyled moves this work to compile time using Babel, resulting in:

- **Predictable runtime work** - Static declarations become registered StyleSheet entries
- **Familiar API** - Use the styled-components syntax you already know
- **Flexible units** - `${16}px`, `${'16px'}`, and `${16}` all work
- **Type safety** - Full TypeScript support with prop inference
- **Small runtime** - Dynamic props, themes, attrs, and refs stay composable
- **Build-time warnings** - Malformed declarations are reported with their file and line

## How it works

```tsx
// You write this:
const Button = styled.Pressable<{ $primary?: boolean }>`
  padding: 16px;
  background-color: ${(p) => (p.$primary ? '#007AFF' : '#ccc')};
  border-radius: 8px;
`;

// Babel transforms it to the equivalent of:
const __ks0 = StyleSheet.create({
  base: { padding: 16, borderRadius: 8 },
});
const Button = styled(Pressable).__withStyles({
  compiledStyles: __ks0,
  styleKeys: ['base'],
  getDynamicPatch: (p) => ({
    backgroundColor: p.$primary ? '#007AFF' : '#ccc',
  }),
});
```

Static styles are extracted at compile time, while dynamic prop-based styles remain as minimal runtime functions.

## Next steps

- [Installation](./getting-started/installation) - Set up kstyled in your project
- [Basic Usage](./getting-started/basic-usage) - Write your first styled component
- [Performance](./performance) - Understand the compilation and runtime paths
