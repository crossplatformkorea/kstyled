---
sidebar_position: 4
---

# API Reference

## styled

Create styled components using template literals.

```tsx
styled(Component)`css styles`
styled(Component).attrs(props)`css styles`
styled(Component)<Props>`css styles`
```

### Parameters

- `Component` - Any React Native component (View, Text, Pressable, etc.)
- `Props` - Optional TypeScript type for component props

### Returns

A new React component with the specified styles applied.

### Example

```tsx
import { styled } from 'kstyled';

const Container = styled.View`
  flex: 1;
  padding: 20px;
`;

const Title = styled.Text<{ $large?: boolean }>`
  font-size: ${p => p.$large ? '32px' : '24px'};
  font-weight: bold;
`;
```

## ThemeProvider

Provides theme context to all child components.

```tsx
<ThemeProvider theme={theme}>
  {children}
</ThemeProvider>
```

### Props

- `theme` - Object containing your theme values
- `children` - React components to receive theme context

### Example

```tsx
import { ThemeProvider } from 'kstyled';

const theme = {
  colors: {
    primary: '#007AFF',
    text: '#000',
  },
  space: {
    md: 16,
  },
};

function App() {
  return (
    <ThemeProvider theme={theme}>
      <YourApp />
    </ThemeProvider>
  );
}
```

## useTheme

Hook to access theme values in components.

```tsx
const theme = useTheme();
```

### Returns

The current theme object from the nearest `ThemeProvider`. It throws when there
is none. Styled components do not need a provider: without one, `p.theme` has
empty `colors`, `space`, `radii`, `fontSizes` and `fonts` objects.

### Example

```tsx
import { useTheme } from 'kstyled';
import { appTheme } from './theme';

function MyComponent() {
  // Or useTheme() after extending DefaultTheme, see below.
  const theme = useTheme<typeof appTheme>();

  return (
    <View style={{ padding: theme.space.md }}>
      <Text style={{ color: theme.colors.text }}>
        Themed text
      </Text>
    </View>
  );
}
```

## css

Helper for writing CSS styles directly in the `style` prop.

### Syntax

```tsx
style={css`css styles`}
```

### Returns

A React Native style object that can be used in the `style` prop.

### Example

```tsx
import { css } from 'kstyled';
import { Text } from 'react-native';

// Basic usage
<Text style={css`
  font-size: 18px;
  font-weight: 600;
  color: #000;
`}>
  Hello World
</Text>

// With dynamic values
function DynamicText({ isActive }: { isActive: boolean }) {
  return (
    <Text style={css`
      font-size: 18px;
      font-weight: 600;
      padding: 12px;
      color: ${isActive ? 'red' : 'yellow'};
    `}>
      Status: {isActive ? 'Active' : 'Inactive'}
    </Text>
  );
}

// Combining with StyleSheet
<View style={[
  staticStyles.container,
  css`border-color: ${theme.borderColor};`,
]} />
```

### Notes

- Compiled at build time like `styled`: the static part becomes a StyleSheet
  entry, and only the interpolated values are computed on each render
- Does not receive props or a theme. Read them before the template, for example
  with `useTheme()`
- Can be interpolated into another template as a set of declarations
- For reusable components, use `styled` instead
- See [CSS Inline Styling](/kstyled/guides/css-inline) guide for more examples

## attrs

Attach default or computed props to styled components.

```tsx
Component.attrs(props | (props) => props)
```

### Parameters

- `props` - Static props object or function that returns props

### Returns

A styled component factory with attrs applied.

### Example

```tsx
const Input = styled.TextInput.attrs({
  placeholderTextColor: '#999',
  autoCapitalize: 'none',
})`
  padding: 12px;
  border-radius: 8px;
`;

const Button = styled.Pressable.attrs<{ $size?: 'small' | 'large' }>(
  (props) => ({
    hitSlop: props.$size === 'small' ? 8 : 16,
  })
)`
  padding: 12px;
`;
```

## TypeScript types

### DefaultTheme

Extend this interface to describe your theme. Declare each property in it:

```tsx
declare module 'kstyled' {
  export interface DefaultTheme {
    colors: {
      primary: string;
      text: string;
    };
    space: {
      md: number;
    };
  }
}
```

`interface DefaultTheme extends MyTheme {}` works only for properties that
kstyled does not declare itself (`colors`, `space`, `radii`, `fontSizes` and
`fonts`). Describe those with a type literal or a `type`, not an `interface`.

### StyledComponent

Type for styled component instances:

```tsx
import { StyledComponent } from 'kstyled';
import { View } from 'react-native';

type BoxComponent = StyledComponent<typeof View, { $highlighted?: boolean }>;
```
