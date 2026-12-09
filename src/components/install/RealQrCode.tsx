import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface RealQrCodeProps {
  value: string;
  size?: number;
  label?: string;
}

export function RealQrCode({
  value,
  size = 112,
  label = 'QR Code for Noor AI Installation Center',
}: RealQrCodeProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(value, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: Math.max(240, size * 2),
      color: {
        dark: '#04122B',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  return (
    <div
      className="relative shrink-0 rounded-2xl bg-white p-1.5 shadow-[0_0_24px_rgba(34,211,238,0.45)] ring-2 ring-cyan-300/75"
      style={{ width: size, height: size }}
    >
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={label}
          data-qr-value={value}
          className="h-full w-full rounded-xl block object-contain"
        />
      ) : (
        <div
          aria-label={label}
          data-qr-value={value}
          className="h-full w-full rounded-xl bg-slate-100 animate-pulse"
        />
      )}
    </div>
  );
}
