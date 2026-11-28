import { FormEvent, useState } from "react";
import { X } from "lucide-react";
import { CreateDropPayload } from "../types/domain";

interface PublishDropModalProps {
  open: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateDropPayload) => void;
}

const CATEGORIES = ["Guides", "Templates", "Assets", "Prompts", "Tools"] as const;

export function PublishDropModal({ open, isSubmitting, onClose, onSubmit }: PublishDropModalProps) {
  const [title, setTitle] = useState("");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>("Guides");
  const [pricePi, setPricePi] = useState("1.5");
  const [previewExcerpt, setPreviewExcerpt] = useState("");
  const [fileName, setFileName] = useState("my-digital-drop.md");
  const [fileContent, setFileContent] = useState("");

  if (!open) return null;

  const parsedPrice = Number(pricePi);
  const isValid =
    title.trim().length >= 3 &&
    tagline.trim().length >= 8 &&
    description.trim().length >= 16 &&
    previewExcerpt.trim().length >= 10 &&
    fileName.trim().length >= 3 &&
    fileContent.trim().length >= 10 &&
    Number.isFinite(parsedPrice) &&
    parsedPrice > 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isValid || isSubmitting) return;
    onSubmit({
      title: title.trim(),
      tagline: tagline.trim(),
      description: description.trim(),
      category,
      pricePi: parsedPrice,
      previewExcerpt: previewExcerpt.trim(),
      fileName: fileName.trim(),
      fileContent,
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <h2 id="publish-modal-title" className="text-xl font-bold text-slate-900">
            List a New Digital Drop
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close publish form"
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="drop-title" className="block text-xs font-semibold text-slate-700">
                Title
              </label>
              <input
                id="drop-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Pi Creator Checklist"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="drop-category" className="block text-xs font-semibold text-slate-700">
                  Category
                </label>
                <select
                  id="drop-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-2.5 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="drop-price" className="block text-xs font-semibold text-slate-700">
                  Price (Pi)
                </label>
                <input
                  id="drop-price"
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={pricePi}
                  onChange={(e) => setPricePi(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="drop-tagline" className="block text-xs font-semibold text-slate-700">
              Short Tagline
            </label>
            <input
              id="drop-tagline"
              required
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="One-line summary of what Pioneers get"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="drop-description" className="block text-xs font-semibold text-slate-700">
              Full Description
            </label>
            <textarea
              id="drop-description"
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="drop-preview" className="block text-xs font-semibold text-slate-700">
              Public Preview Excerpt
            </label>
            <input
              id="drop-preview"
              required
              value={previewExcerpt}
              onChange={(e) => setPreviewExcerpt(e.target.value)}
              placeholder="Includes: template file, setup guide, and examples"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="drop-filename" className="block text-xs font-semibold text-slate-700">
              Download Filename
            </label>
            <input
              id="drop-filename"
              required
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="drop-content" className="block text-xs font-semibold text-slate-700">
              Asset Content (Markdown, JSON, CSV, or Text)
            </label>
            <textarea
              id="drop-content"
              rows={4}
              required
              value={fileContent}
              onChange={(e) => setFileContent(e.target.value)}
              placeholder="# My Drop Content..."
              className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-mono text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={!isValid || isSubmitting}
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Publishing Drop..." : "Publish Digital Drop"}
          </button>
        </form>
      </div>
    </div>
  );
}
