"use client";

import { CloudUpload, FileImage, X } from "lucide-react";
import { useId, useRef, useState, type DragEvent } from "react";
import { cn } from "@/lib/cn";
import { validateImageUpload } from "@/lib/files";

/**
 * Upload box (Figma "Click to upload or drag and drop · PNG, JPG (up to 2MB)").
 * A real <input type="file"> stays in the tab order; dropping a file works too.
 */
export function FileDrop({
  label,
  file,
  onFile,
  error,
  disabled,
}: {
  label: string;
  file: File | null;
  onFile: (f: File | null) => void;
  error?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const shownError = localError ?? error;

  const accept = async (f: File | undefined) => {
    if (!f) return;
    const problem = await validateImageUpload(f);
    setLocalError(problem);
    onFile(problem ? null : f);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (!disabled) accept(e.dataTransfer.files[0]);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${id}-label`} className="sr-only">
        {label}
      </span>
      {file ? (
        <div className="flex items-center gap-3 rounded-[12px] border border-gray-150 bg-white px-4 py-3">
          <FileImage className="size-5 shrink-0 text-brand-700" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-ink">{file.name}</span>
            <span className="block text-xs text-gray-600">{(file.size / 1024).toFixed(0)} KB</span>
          </span>
          <button
            type="button"
            onClick={() => {
              onFile(null);
              if (input.current) input.current.value = "";
            }}
            disabled={disabled}
            className="grid size-9 place-items-center rounded-md text-gray-700 hover:bg-gray-50 pop"
            aria-label={`Remove ${file.name}`}
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ) : (
        <label
          htmlFor={id}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "flex cursor-pointer flex-col items-center gap-3 rounded-[12px] border bg-white px-6 py-5 text-center transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand-700",
            dragging ? "border-brand-500 bg-brand-50" : "border-gray-150",
            shownError && "border-danger",
          )}
        >
          <span className="grid size-10 place-items-center rounded-full border-[6px] border-gray-50 bg-gray-100 text-gray-700" aria-hidden>
            <CloudUpload className="size-5" />
          </span>
          <span className="text-sm text-gray-700">
            <span className="font-semibold text-[#1d2b5c]">Click to upload</span> or drag and drop
            <span className="mt-1 block text-xs text-gray-700">PNG, JPG (up to 2MB)</span>
          </span>
        </label>
      )}
      <input
        ref={input}
        id={id}
        type="file"
        accept="image/png,image/jpeg"
        className="sr-only"
        disabled={disabled}
        aria-labelledby={`${id}-label`}
        aria-invalid={shownError ? true : undefined}
        aria-describedby={shownError ? `${id}-error` : undefined}
        onChange={(e) => accept(e.target.files?.[0])}
      />
      {shownError && (
        <p id={`${id}-error`} role="alert" className="text-sm text-danger">
          {shownError}
        </p>
      )}
    </div>
  );
}
