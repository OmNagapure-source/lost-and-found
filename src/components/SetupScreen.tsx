import { Check, Copy, Settings2 } from 'lucide-react';
import { useState } from 'react';
import { Wordmark } from './Wordmark';
import { copyToClipboard } from '../utils/helpers';

export function SetupScreen() {
  const [copied, setCopied] = useState(false);
  const envSnippet = 'VITE_API_URL="https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec"';

  const handleCopy = async () => {
    const ok = await copyToClipboard(envSnippet);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <main className="min-h-screen bg-canvas flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg bg-surface rounded-[24px] p-6 sm:p-8 shadow-[var(--shadow-card)] animate-fade-up">
        <div className="flex items-center justify-between gap-4 mb-6">
          <Wordmark size="lg" />
          <div className="w-12 h-12 rounded-2xl bg-steel-50 text-steel-600 flex items-center justify-center shrink-0">
            <Settings2 className="w-6 h-6" aria-hidden="true" />
          </div>
        </div>

        <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight mb-2">
          Connect your backend API
        </h1>
        <p className="text-sm sm:text-[15px] leading-relaxed text-ink-muted mb-6">
          <code className="font-mono text-xs bg-steel-50 text-steel-700 px-1.5 py-0.5 rounded">
            VITE_API_URL
          </code>{' '}
          is not set. Point this app to your deployed Google Apps Script web app URL to enable live
          campus reports and login.
        </p>

        <ol className="space-y-3 text-sm text-ink mb-6 list-decimal list-inside">
          <li>
            Add <span className="font-semibold">VITE_API_URL</span> in your local{' '}
            <code className="font-mono text-xs bg-steel-50 text-steel-700 px-1.5 py-0.5 rounded">
              .env
            </code>{' '}
            file or in Vercel Project Settings &rarr; Environment Variables.
          </li>
          <li>Paste the deployed Apps Script URL ending in <code className="font-mono text-xs bg-steel-50 text-steel-700 px-1.5 py-0.5 rounded">/exec</code>.</li>
          <li>Restart the dev server or redeploy on Vercel.</li>
        </ol>

        <div className="bg-steel-50 rounded-2xl p-3 sm:p-4 flex flex-col gap-3">
          <code className="font-mono text-xs text-steel-800 break-all leading-relaxed">
            {envSnippet}
          </code>
          <button
            type="button"
            onClick={handleCopy}
            className="self-start inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-steel-600 text-white text-sm font-medium hover:bg-steel-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                Copied snippet
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" aria-hidden="true" />
                Copy .env line
              </>
            )}
          </button>
        </div>
      </div>
    </main>
  );
}
