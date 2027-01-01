import React from 'react';
import { ExternalLink } from 'lucide-react';
import { buildAmazonBookUrl } from '../services/isbnLookup';

interface AmazonSearchButtonProps {
  isbn?: string;
  title?: string;
  label?: string;
  className?: string;
}

export const AmazonSearchButton: React.FC<AmazonSearchButtonProps> = ({
  isbn,
  title,
  label = 'Buscar na Amazon',
  className = '',
}) => {
  const url = buildAmazonBookUrl(isbn, title);
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1.5 rounded-xl border border-[#D8CEBC] bg-white px-3 py-1.5 text-xs font-semibold text-[#1D221F] hover:bg-[#F5EFE6] transition-colors ${className}`}
    >
      <ExternalLink className="h-3.5 w-3.5 text-[#C05A2C]" />
      <span>{label}</span>
    </a>
  );
};
