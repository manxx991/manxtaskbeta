import React from 'react';

const Ionicons = (props: Record<string, unknown>) =>
  React.createElement('span', { 'data-icon': String(props.name ?? '') });

export default Ionicons;
