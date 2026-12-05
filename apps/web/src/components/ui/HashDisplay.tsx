import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface HashDisplayProps {
  hash: string;
  label?: string;
  truncate?: boolean;
}

export function HashDisplay({
  hash,
  label,
  truncate = true,
}: HashDisplayProps) {
  const [copied, setCopied] = useState(false);

  const displayValue =
    truncate && hash.length > 18
      ? `${hash.slice(0, 10)}...${hash.slice(-8)}`
      : hash;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored in demo scaffold
    }
  };

  return (
    <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
      {label && (
        <span className="text-xs font-medium text-slate-500">{label}:</span>
      )}
      <code className="font-mono text-xs text-navy-900" title={hash}>
        {displayValue}
      </code>
      <button
        type="button"
        onClick={handleCopy}
        className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-navy-900"
        title="Sao chép mã băm"
        aria-label="Sao chép mã băm"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-teal-700" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
      </button>
    </div>
  );
}
