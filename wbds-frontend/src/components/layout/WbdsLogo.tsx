import React from 'react';

interface WbdsLogoProps {
  height?: number;
}

export const WbdsLogo: React.FC<WbdsLogoProps> = ({ height = 34 }) => {
  return (
    <img
      src="/assets/wbds-logo-transparent.svg"
      alt="Wbds Ají Panca"
      style={{ height, width: 'auto', display: 'block' }}
    />
  );
};
