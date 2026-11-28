import { FormEvent, useEffect, useState } from "react";
import { HeartHandshake, X } from "lucide-react";
import { PioneerUser } from "../types/domain";

interface TipCreatorModalProps {
  open: boolean;
  initialUsername: string;
  user: PioneerUser | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSignIn: () => void;
  onSendTip: (payload: { recipientUsername: string; amountPi: number; note: string }) => void;
}

const PRESET_AMOUNTS = [0.5, 1, 2, 5];

export function TipCreatorModal({
  open,
  initialUsername,
  user,
  isSubmitting,
  onClose,
  onSignIn,
  onSendTip,
}: TipCreatorModalProps) {
  const [recipientUsername, setRecipientUsername] = useState(initialUsername || "pidrop_studio");
  const [amountPi, setAmountPi] = useState("1");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (initialUsername) {
      setRecipientUsername(initialUsername);
    }
  }, [initialUsername]);

  if (!open) return null;

  const parsedAmount = Number(amountPi);
  const isValid =
    recipientUsername.trim().length >= 2 && Number.isFinite(parsedAmount) && parsedAmount >= 0.1;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isValid || isSubmitting) return;
    onSendTip({
      recipientUsername: recipientUsername.replace(/^@/, "").trim(),
      amountPi: parsedAmount,
      note: note.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tip-modal-title"
    >
      <div className="w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HeartHandshake className="h-5 w-5 text-blue-600" aria-hidden="true" />
            <h2 id="tip-modal-title" className="text-xl font-bold text-slate-900">
              Creator Tip Jar
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tip jar"
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="tip-creator" className="block text-xs font-semibold text-slate-700">
              Creator Pi Username
            </label>
            <input
              id="tip-creator"
              required
              value={recipientUsername}
              onChange={(e) => setRecipientUsername(e.target.value)}
              placeholder="pidrop_studio"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700">Quick Amount (Pi)</span>
            <div className="mt-1.5 grid grid-cols-4 gap-2">
              {PRESET_AMOUNTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmountPi(String(preset))}
                  className={`min-h-[44px] cursor-pointer rounded-xl border text-sm font-semibold transition-colors ${
                    Number(amountPi) === preset
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {preset} Pi
                </button>
              ))}
            </div>
            <label htmlFor="tip-amount" className="sr-only">
              Custom tip amount in Pi
            </label>
            <input
              id="tip-amount"
              type="number"
              step="0.1"
              min="0.1"
              required
              value={amountPi}
              onChange={(e) => setAmountPi(e.target.value)}
              className="mt-2 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="tip-note" className="block text-xs font-semibold text-slate-700">
              Appreciation Note (optional)
            </label>
            <input
              id="tip-note"
              maxLength={180}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Thanks for building great Pi resources!"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          {!user ? (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white hover:bg-orange-600"
            >
              Sign in with Pi to Send Tip
            </button>
          ) : (
            <button
              type="submit"
              disabled={!isValid || isSubmitting}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition-colors hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Sending Pi Tip..." : `Send ${amountPi || 0} Pi Tip`}
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
