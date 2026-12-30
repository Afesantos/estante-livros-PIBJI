import React from 'react';
import { Barcode, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';

export type IsbnLookupStatus = 'idle' | 'scanning' | 'loading' | 'found' | 'not_found' | 'error';

interface IsbnLookupStatusBannerProps {
  code: string;
  status: IsbnLookupStatus;
  source?: string;
  message?: string;
}

export const IsbnLookupStatusBanner: React.FC<IsbnLookupStatusBannerProps> = ({
  code,
  status,
  source,
  message,
}) => {
  if (!code && status === 'idle') return null;

  return (
    <div
      className="rounded-2xl border border-[#E2D9C9] bg-[#FAF6EE] px-4 py-3 text-[#1D221F] shadow-xs"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Barcode className="h-5 w-5 shrink-0 text-[#24473A]" />
          <div className="min-w-0">
            <p className="m3-label-md text-[#4B534E]">Código ISBN escaneado</p>
            <p className="m3-isbn-code truncate text-[#142B28]">
              {code || 'Aguardando leitura...'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 m3-label-md">
          {status === 'loading' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E3ECE7] px-2.5 py-1 text-[#24473A]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Consultando...
            </span>
          )}
          {status === 'found' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E3ECE7] px-2.5 py-1 text-[#24473A]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {source || 'Encontrado'}
            </span>
          )}
          {(status === 'not_found' || status === 'error') && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F7E7E0] px-2.5 py-1 text-[#9E3F1B]">
              <AlertCircle className="h-3.5 w-3.5" />
              {status === 'not_found' ? 'Não encontrado' : 'Falha na consulta'}
            </span>
          )}
        </div>
      </div>

      {message && (
        <p className="m3-body-sm mt-2 text-[#4B534E]">{message}</p>
      )}
    </div>
  );
};
