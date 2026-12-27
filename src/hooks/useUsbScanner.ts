import { useEffect, useRef } from 'react';
import { cleanIsbn } from '../utils/location';

/** Valida se o código é um ISBN-13 válido (prefixo 978/979 + dígito verificador EAN-13) */
export function isValidIsbn13(raw: string): boolean {
  const digits = cleanIsbn(raw);
  if (digits.length !== 13) return false;
  if (!digits.startsWith('978') && !digits.startsWith('979')) return false;

  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const n = parseInt(digits[i], 10);
    sum += i % 2 === 0 ? n : n * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return check === parseInt(digits[12], 10);
}

interface UseUsbScannerOptions {
  enabled?: boolean;
  onScan: (code: string, isIsbn13: boolean) => void;
  /** Intervalo máximo em ms entre teclas para considerar leitura de scanner (padrão: 65ms) */
  maxIntervalMs?: number;
}

export function useUsbScanner({
  enabled = true,
  onScan,
  maxIntervalMs = 65,
}: UseUsbScannerOptions) {
  const bufferRef = useRef<string>('');
  const lastKeyTimeRef = useRef<number>(0);

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignora se o foco estiver em algum campo de digitação
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }

      const now = Date.now();
      if (now - lastKeyTimeRef.current > maxIntervalMs) {
        bufferRef.current = '';
      }
      lastKeyTimeRef.current = now;

      if (e.key === 'Enter') {
        const scanned = bufferRef.current.trim();
        bufferRef.current = '';

        if (scanned.length >= 8) {
          e.preventDefault();
          const cleaned = cleanIsbn(scanned);
          if (isValidIsbn13(cleaned)) {
            onScan(cleaned, true);
          } else {
            onScan(scanned, false);
          }
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        bufferRef.current += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, onScan, maxIntervalMs]);
}
