import React from 'react';

type MockProps = Record<string, unknown> & { children?: React.ReactNode };

function sanitize(props: MockProps): MockProps {
  const out: MockProps = {};
  for (const [key, value] of Object.entries(props)) {
    if (key === 'children' || key === 'ref') continue;
    if (key === 'style') {
      if (value == null) {
        out.style = undefined;
      } else if (Array.isArray(value)) {
        out.style = Object.assign({}, ...value.filter(Boolean));
      } else if (typeof value === 'object') {
        out.style = value;
      } else {
        out.style = undefined;
      }
      continue;
    }
    if (key === 'testID') {
      out['data-testid'] = value;
      continue;
    }
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      out[`data-${key.toLowerCase()}`] = String(value);
      continue;
    }
    if (Array.isArray(value)) {
      out[`data-${key.toLowerCase()}`] = JSON.stringify(value);
    } else if (value && typeof value === 'object') {
      out[`data-${key.toLowerCase()}`] = JSON.stringify(value);
    }
  }
  return out;
}

export const View = ({ children, ...props }: MockProps) =>
  React.createElement(
    'div',
    sanitize(props) as React.HTMLAttributes<HTMLDivElement>,
    children,
  );
export const Text = ({ children, ...props }: MockProps) =>
  React.createElement(
    'span',
    sanitize(props) as React.HTMLAttributes<HTMLSpanElement>,
    children,
  );
export const Pressable = ({ children, ...props }: MockProps) =>
  React.createElement(
    'button',
    sanitize(props) as React.ButtonHTMLAttributes<HTMLButtonElement>,
    children,
  );
export const Image = (props: MockProps) =>
  React.createElement('img', { style: props.style as React.CSSProperties | undefined });
export const ActivityIndicator = () =>
  React.createElement('span', { 'data-rn': 'ActivityIndicator' });
export const ScrollView = ({ children, ...props }: MockProps) =>
  React.createElement(
    'div',
    sanitize(props) as React.HTMLAttributes<HTMLDivElement>,
    children,
  );
export const Modal = ({ children, ...props }: MockProps) =>
  React.createElement(
    'div',
    sanitize(props) as React.HTMLAttributes<HTMLDivElement>,
    children,
  );
export const TextInput = (props: MockProps) =>
  React.createElement('input', sanitize(props) as React.InputHTMLAttributes<HTMLInputElement>);

export const useWindowDimensions = () => ({
  width: 360,
  height: 800,
  scale: 2,
  fontScale: 1,
});
export const useColorScheme = () => 'light';
export const StyleSheet = {
  create: <T,>(value: T): T => value,
  flatten: (value: unknown) => value,
};
export const Platform = {
  OS: 'android',
  select: (options: Record<string, unknown>) => options.android ?? options.default,
};
export const findNodeHandle = () => 1;
export const processColor = (value: unknown) =>
  typeof value === 'string' && value.startsWith('#') ? { __mockColor: value } : value;
export const PixelRatio = {
  get: () => 2,
  getFontScale: () => 1,
  roundToNearestPixel: (value: number) => value,
};
export const PanResponder = { create: () => ({ panHandlers: {} }) };
export const TurboModuleRegistry = { get: () => ({}) };
export const codegenNativeComponent = (name: string) => {
  const Component = React.forwardRef<unknown, MockProps>((props, _ref) =>
    React.createElement(
      'div',
      { 'data-native': name, ...sanitize(props) },
      props.children as React.ReactNode,
    ),
  );
  Component.displayName = name;
  return Component;
};
export const unstable_createElement = React.createElement;
