import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeDisplayProps {
  value: string;
  size?: number;
  className?: string;
  darkColor?: string;
}

export const QrCodeDisplay: React.FC<QrCodeDisplayProps> = ({
  value,
  size = 64,
  className = '',
  darkColor = '#1D221F',
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value || 'EX-LIBRIS', {
      width: size * 2,
      margin: 1,
      color: {
        dark: darkColor,
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, size, darkColor]);

  if (!dataUrl) {
    return (
      <div
        className={`bg-[#EFE9DE] rounded flex items-center justify-center text-[9px] text-[#767E78] ${className}`}
        style={{ width: size, height: size }}
      >
        QR
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt="QR Code de localização"
      width={size}
      height={size}
      className={`rounded-sm bg-white ${className}`}
      style={{ width: size, height: size }}
    />
  );
};
