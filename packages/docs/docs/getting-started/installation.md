---
sidebar_position: 1
---

# Installation

## Prerequisites

- React 17 or higher and React Native 0.64 or higher
- Node.js 18 or higher

kstyled is developed and tested with React 19.3, React Native 0.88 and Expo
SDK 58.

## Install packages

Install both the runtime library and Babel plugin:

```bash
# npm
npm install kstyled
npm install --save-dev babel-plugin-kstyled

# pnpm
pnpm add kstyled
pnpm add -D babel-plugin-kstyled

# yarn
yarn add kstyled
yarn add -D babel-plugin-kstyled

# bun
bun add kstyled
bun add -D babel-plugin-kstyled
```

## Configure Babel

Add the plugin to your `babel.config.js`:

```javascript
module.exports = {
  presets: ['babel-preset-expo'], // or 'module:@react-native/babel-preset'
  plugins: [['babel-plugin-kstyled', { strict: true }]],
};
```

`strict` fails the build when a template cannot be compiled. Without it, the
template is parsed on the device instead.

Put the plugin before plugins that must run last, such as
`react-native-reanimated/plugin`.

## Clear cache

After adding the plugin, clear your bundler cache:

```bash
# Expo
npx expo start -c

# React Native CLI
npx react-native start --reset-cache
```

## Verify installation

Create a simple component to test:

```tsx
import { styled } from 'kstyled';

const Title = styled.Text`
  font-size: 24px;
  color: #007AFF;
`;

export default function App() {
  return <Title>kstyled works!</Title>;
}
```

If you see the styled text, you're ready to go!
