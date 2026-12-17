import { useEffect, useState } from "react";

interface UseCopyToClipboardResult {
  copied: boolean;
  copyError: string | null;
  copy: (text: string) => Promise<void>;
}

export function useCopyToClipboard(
  resetDelayMs = 2000,
): UseCopyToClipboardResult {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = window.setTimeout(() => setCopied(false), resetDelayMs);
    return () => window.clearTimeout(timer);
  }, [copied, resetDelayMs]);

  async function copy(text: string): Promise<void> {
    setCopyError(null);

    if (!navigator.clipboard?.writeText) {
      setCopyError("Clipboard access is unavailable in this browser context.");
      return;
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopyError("Failed to copy to clipboard. Please copy it manually.");
    }
  }

  return { copied, copyError, copy };
}
