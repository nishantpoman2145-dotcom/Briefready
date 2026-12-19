import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent, FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  FileText,
  Image as ImageIcon,
  Upload,
  X,
} from 'lucide-react';
import { BriefReadyLoader } from './BriefReadyLoader.tsx';
import type { BriefAttachment } from '../types/brief.ts';
import { validateClientInput } from '../utils/inputValidation.ts';

const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
const ACCEPTED_FILE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

const SAMPLE_CLIENT_ANSWERS =
  'We will launch with 45 physical apparel products with sizes S/M/L. Let us use Stripe in USD with standard US sales tax. Email + Google login works great. We have Shopify/Vercel hosting and brand guidelines ready. Target launch date is January 25. For performance, under 2 seconds page load with subtle fade and hover animations only.';

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface ClientAnswerModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  projectTitle: string;
  onClose: () => void;
  onSubmitAnswers: (answersText: string, attachment: BriefAttachment | null) => Promise<void>;
}

export function ClientAnswerModal({
  isOpen,
  isSubmitting,
  projectTitle,
  onClose,
  onSubmitAnswers,
}: ClientAnswerModalProps) {
  const [answersText, setAnswersText] = useState('');
  const [attachment, setAttachment] = useState<BriefAttachment | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setAnswersText('');
      setLocalError(null);
      setIsDragging(false);
      setAttachment((prev) => {
        if (prev?.previewUrl) {
          URL.revokeObjectURL(prev.previewUrl);
        }
        return null;
      });
      return;
    }
    function handleKeyDown(e: globalThis.KeyboardEvent) {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  useEffect(() => {
    return () => {
      if (attachment?.previewUrl) {
        URL.revokeObjectURL(attachment.previewUrl);
      }
    };
  }, [attachment]);

  if (!isOpen) return null;

  function processFile(file: File) {
    if (!ACCEPTED_FILE_TYPES.has(file.type)) {
      setLocalError('Unsupported file format. Please upload a PNG, JPG, WEBP image or a PDF document.');
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setLocalError('File exceeds the 8 MB limit. Please upload a smaller image or PDF.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64Index = result.indexOf(',');
      const dataBase64 = base64Index >= 0 ? result.slice(base64Index + 1) : '';
      if (!dataBase64) {
        setLocalError('Could not read the selected file.');
        return;
      }
      if (attachment?.previewUrl) {
        URL.revokeObjectURL(attachment.previewUrl);
      }
      const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;
      setAttachment({
        name: file.name,
        mimeType: file.type,
        size: file.size,
        dataBase64,
        previewUrl,
      });
      setLocalError(null);
    };
    reader.onerror = () => setLocalError('Failed to read the selected file.');
    reader.readAsDataURL(file);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = '';
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  }

  function handleRemoveAttachment() {
    if (attachment?.previewUrl) {
      URL.revokeObjectURL(attachment.previewUrl);
    }
    setAttachment(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const validation = validateClientInput(answersText, Boolean(attachment), 'followup');
    if (!validation.ok) {
      setLocalError(validation.error ?? 'Please provide a clear client reply or attach a file.');
      return;
    }
    setLocalError(null);
    await onSubmitAnswers(validation.sanitizedText, attachment);
    setAnswersText('');
    handleRemoveAttachment();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="client-answer-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-2xl rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-6 sm:p-7 space-y-5 shadow-2xl transition-all duration-200">
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#E5E7EB] dark:border-[#1E293B]">
          <div className="space-y-1">
            <h2
              id="client-answer-modal-title"
              className="font-display text-xl font-bold tracking-[-0.02em] text-slate-950 dark:text-white"
            >
              Upload Client Update Answers
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Updating brief for: <span className="font-semibold text-slate-700 dark:text-slate-200">{projectTitle}</span> · Previous brief turns remain preserved above.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close upload client answers dialog"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors duration-200 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="client-answers-textarea"
              className="text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Client&apos;s Reply / Answers
            </label>
            <button
              type="button"
              onClick={() => {
                setAnswersText(SAMPLE_CLIENT_ANSWERS);
                setLocalError(null);
              }}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline underline-offset-4 cursor-pointer transition-opacity duration-200 hover:opacity-80"
            >
              Load Sample Client Answers
            </button>
          </div>

          <textarea
            id="client-answers-textarea"
            rows={4}
            value={answersText}
            onChange={(e) => {
              setAnswersText(e.target.value);
              if (localError) setLocalError(null);
            }}
            placeholder="Paste the client's reply email, chat messages, or call notes answering your follow-up questions..."
            className="textarea-inner-shadow w-full rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] px-4 py-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#0F172A] focus:border-blue-600 dark:focus:border-blue-500 focus:ring-4 focus:ring-blue-600/12 dark:focus:ring-blue-500/20 focus:outline-none transition-all duration-200"
          />

          {/* Optional image/PDF upload of client reply */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-xl border border-dashed p-4 transition-all duration-200 ${
              isDragging
                ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 ring-4 ring-blue-600/10'
                : 'border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
              onChange={handleFileChange}
              aria-label="Upload screenshot or PDF of client answers"
              className="sr-only"
            />

            {attachment ? (
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  {attachment.previewUrl ? (
                    <img
                      src={attachment.previewUrl}
                      alt={`Preview of ${attachment.name}`}
                      className="h-12 w-12 rounded-lg object-cover border border-[#E5E7EB] dark:border-[#1E293B] shrink-0"
                    />
                  ) : (
                    <div className="h-12 w-12 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {attachment.name}
                    </p>
                    <p className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatFileSize(attachment.size)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveAttachment}
                  className="text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer shrink-0"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 shrink-0">
                    <ImageIcon className="w-4 h-4" aria-hidden="true" />
                    <FileText className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Optional: drag &amp; drop a screenshot or PDF of the client&apos;s reply
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 shadow-2xs text-slate-800 dark:text-slate-100 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Attach File</span>
                </button>
              </div>
            )}
          </div>

          {localError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 flex items-start gap-2 text-xs text-red-800 dark:text-red-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{localError}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all duration-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] disabled:opacity-60 text-white shadow-xs hover:shadow-sm transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <BriefReadyLoader size="sm" />
                  <span>Updating Brief...</span>
                </>
              ) : (
                <>
                  <span>Generate Updated Brief</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
