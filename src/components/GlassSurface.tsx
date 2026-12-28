"use client";

import React from "react";

// Monochrome glass surface inspired by reactbits.dev/components/glass-surface
// with solid fallback when backdrop-filter is unavailable.
export function GlassSurface({
  children,
  className = "",
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div className={`ow-glass ${className}`} style={style}>
      {children}
    </div>
  );
}
