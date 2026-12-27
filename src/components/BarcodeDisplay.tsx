import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import { cleanIsbn } from '../utils/location';

interface BarcodeDisplayProps {
  value: string;
  height?: number;
  width?: number;
  fontSize?: number;
  displayValue?: boolean;
  className?: string;
  lineColor?: string;
  background?: string;
}

export const BarcodeDisplay: React.FC<BarcodeDisplayProps> = ({
  value,
  height = 44,
  width = 1.6,
  fontSize = 11,
  displayValue = true,
  className = '',
  lineColor = '#1D221F',
  background = 'transparent',
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !value.trim()) return;

    const cleaned = cleanIsbn(value);
    const isEan13 = /^\d{13}$/.test(cleaned);

    try {
      JsBarcode(svg, isEan13 ? cleaned : value.trim(), {
        format: isEan13 ? 'EAN13' : 'CODE128',
        width,
        height,
        fontSize,
        displayValue,
        lineColor,
        background,
        margin: 2,
        font: 'JetBrains Mono, monospace',
        textMargin: 3,
      });
    } catch {
      try {
        JsBarcode(svg, value.trim(), {
          format: 'CODE128',
          width,
          height,
          fontSize,
          displayValue,
          lineColor,
          background,
          margin: 2,
          font: 'JetBrains Mono, monospace',
          textMargin: 3,
        });
      } catch {
        // Invalid barcode characters fallback handled silently
      }
    }
  }, [value, height, width, fontSize, displayValue, lineColor, background]);

  if (!value.trim()) return null;

  return <svg ref={svgRef} className={className} aria-label={`Código de barras ${value}`} />;
};
