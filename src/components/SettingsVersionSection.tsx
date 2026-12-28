import React from 'react';
import { Info } from 'lucide-react';

export const APP_VERSION = '2.0.0';

interface SettingsVersionSectionProps {
  environmentLabel?: string;
}

export const SettingsVersionSection: React.FC<SettingsVersionSectionProps> = ({
  environmentLabel = 'Nuvem (Multi-usuário)',
}) => {
  return (
    <div className="rounded-xl border border-[#E2D9C9] bg-[#FBF7F0] p-3.5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <Info className="w-4 h-4 text-[#24473A] shrink-0" />
        <div>
          <p className="text-xs font-semibold text-[#1D221F]">Ex Libris</p>
          <p className="text-[11px] text-[#616963]">{environmentLabel}</p>
        </div>
      </div>
      <span className="font-mono text-xs font-semibold text-[#24473A] bg-white border border-[#DCD3C2] px-2.5 py-1 rounded-lg">
        v{APP_VERSION}
      </span>
    </div>
  );
};
