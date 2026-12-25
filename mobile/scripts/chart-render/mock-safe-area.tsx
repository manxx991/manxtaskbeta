import React from 'react';

export const SafeAreaView = ({
  children,
  style,
  ...props
}: Record<string, unknown> & { children?: React.ReactNode }) => {
  const flatStyle = Array.isArray(style)
    ? Object.assign({}, ...style.filter(Boolean))
    : style && typeof style === 'object'
      ? style
      : undefined;
  return React.createElement(
    'div',
    { ...props, style: flatStyle },
    children,
  );
};

export const useSafeAreaInsets = () => ({
  top: 0,
  bottom: 0,
  left: 0,
  right: 0,
});
