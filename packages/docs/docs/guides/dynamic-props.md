---
sidebar_position: 2
---

# Dynamic Props

## Transient props

Use props prefixed with `$` to pass values to your styles. These props won't be passed to the underlying component:

```tsx
const Button = styled.Pressable<{ $primary?: boolean }>`
  padding: 12px 24px;
  background-color: ${p => p.$primary ? '#007AFF' : '#ccc'};
  border-radius: 8px;
`;

// Usage
<Button $primary onPress={handlePress}>
  <Text>Primary Button</Text>
</Button>
```

## Type safety

Define prop types using TypeScript generics:

```tsx
interface BoxProps {
  $size?: 'small' | 'medium' | 'large';
  $color?: string;
}

const Box = styled.View<BoxProps>`
  background-color: ${p => p.$color || '#007AFF'};
  width: ${p => {
    switch (p.$size) {
      case 'small': return '50px';
      case 'large': return '200px';
      default: return '100px';
    }
  }};
  height: ${p => {
    switch (p.$size) {
      case 'small': return '50px';
      case 'large': return '200px';
      default: return '100px';
    }
  }};
`;

// Usage with full type checking
<Box $size="large" $color="#FF0000" />
```

## Conditional styles

### Boolean props

```tsx
const Badge = styled.View<{ $active?: boolean }>`
  padding: 4px 8px;
  border-radius: 4px;
  background-color: ${p => p.$active ? '#34C759' : '#8E8E93'};
`;
```

### Multiple conditions

```tsx
type Variant = 'primary' | 'secondary' | 'success' | 'danger';

const Button = styled.Pressable<{ $variant?: Variant }>`
  padding: 12px 24px;
  border-radius: 8px;
  background-color: ${p => {
    switch (p.$variant) {
      case 'primary': return '#007AFF';
      case 'secondary': return '#5856D6';
      case 'success': return '#34C759';
      case 'danger': return '#FF3B30';
      default: return '#8E8E93';
    }
  }};
`;
```

## Combining static and dynamic

Static styles are compiled, dynamic styles computed at runtime:

```tsx
const Card = styled.View<{ $highlighted?: boolean }>`
  /* Static - compiled */
  padding: 16px;
  border-radius: 12px;

  /* Dynamic - runtime */
  background-color: ${p => p.$highlighted ? '#FFF3CD' : '#FFFFFF'};
  border-width: ${p => p.$highlighted ? '2px' : '1px'};
  border-color: ${p => p.$highlighted ? '#FFC107' : '#E5E5EA'};
`;
```

## Units

A numeric value can be written in three ways:

### 1. Number with px suffix (compile-time)

The Babel plugin strips the unit at build time:

```tsx
const Box = styled.View<{ $size?: 'small' | 'large' }>`
  width: ${p => p.$size === 'small' ? 16 : 24}px;
  height: ${p => p.$size === 'small' ? 16 : 24}px;
`;
```

### 2. String with 'px' (runtime)

String values with units are automatically normalized at runtime:

```tsx
const Box = styled.View<{ $size?: 'small' | 'large' }>`
  width: ${p => p.$size === 'small' ? '16px' : '24px'};
  height: ${p => p.$size === 'small' ? '16px' : '24px'};
`;
```

### 3. Plain numbers (no unit)

Direct numeric values work as-is (React Native default):

```tsx
const Box = styled.View<{ $size?: 'small' | 'large' }>`
  width: ${p => p.$size === 'small' ? 16 : 24};
  height: ${p => p.$size === 'small' ? 16 : 24};
`;
```

### Other units

`px`, `em`, `rem` and `pt` are dropped, not converted: React Native has no root
font size, so `1.5em` means `1.5`. `%`, `vh`, `vw`, `deg` and `rad` stay part of
the value:

```tsx
const Bar = styled.View<{ $progress: number; $angle: number }>`
  width: ${p => p.$progress}%;
  transform: rotate(${p => p.$angle}deg);
`;
```

### Several values

Interpolations can be combined in one declaration, and one interpolation can
give a whole shorthand:

```tsx
const Control = styled.View<{ $spacing?: string }>`
  margin: ${4}px ${8}px;
  padding: ${p => p.$spacing || '12px 24px'};
  border: 1px solid ${p => p.theme.colors.border};
`;
```

### Transform arrays

Even nested transform objects are normalized:

```tsx
const Shifted = styled.View<{ $offset?: number }>`
  transform: ${p => [
    { translateX: `${p.$offset || 0}px` },
    { translateY: '10px' },
    { scale: 1.5 }
  ]};
`;
```

## Groups of declarations

An interpolation in place of a declaration adds everything it contains. It can
be a `css` style, a style object or a string. `false`, `null` and `undefined`
add nothing:

```tsx
const raised = css`
  shadow-color: #000;
  shadow-opacity: 0.1;
  elevation: 4;
`;

const Card = styled.View<{ $raised?: boolean }>`
  padding: 16px;
  ${p => p.$raised && raised}
`;
```

Strings are parsed on the device, so prefer `css` or an object.

## Performance tip

For best performance, keep dynamic styles minimal. More static styles = better performance:

```tsx
// Good - mostly static
const Button = styled.Pressable<{ $primary?: boolean }>`
  padding: 12px 24px;
  border-radius: 8px;
  background-color: ${p => p.$primary ? '#007AFF' : '#ccc'};
`;

// Less optimal - everything dynamic
const Button = styled.Pressable<{ $size?: number; $radius?: number }>`
  padding: ${p => p.$size || 12}px;
  border-radius: ${p => p.$radius || 8}px;
`;
```
