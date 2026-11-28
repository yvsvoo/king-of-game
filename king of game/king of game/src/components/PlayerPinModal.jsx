import React, { useState } from 'react';
import { X, Key, ShieldCheck } from 'lucide-react';

// Player's own 4-digit PIN.
// mode 'create': first time — the player picks their own PIN (entered twice).
// mode 'verify': manual match entry — the player proves they are who they claim to be.
// onSubmit(pin) must return true on success, false on a wrong PIN (verify mode).
export const PlayerPinModal = ({ playerName, mode = 'verify', onSubmit, onClose }) => {
  const isCreate = mode === 'create';
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const digitsOnly = (v) => v.replace(/\D/g, '').slice(0, 4);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (pin.length !== 4) {
      setError('الرمز لازم يكون 4 أرقام');
      return;
    }
    if (isCreate && pin !== confirmPin) {
      setError('الرمزين مش زي بعض، اكتبهم تاني');
      return;
    }
    setError('');
    setBusy(true);
    const ok = await onSubmit(pin);
    setBusy(false);
    if (ok === false) {
      setError('الرمز غلط، حاول تاني');
      setPin('');
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md font-cairo">
      <div className="relative w-full max-w-xs rounded-[28px] bg-slate-900/95 border border-white/10 shadow-2xl p-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 left-3 p-1.5 rounded-lg bg-white/[0.04] text-slate-400 hover:text-white transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-400/10 text-amber-300 border border-amber-400/20 flex items-center justify-center mx-auto mb-3">
            {isCreate ? <Key className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
          </div>
          <h3 className="text-base font-black text-white mb-1">
            {isCreate ? 'اختار رمزك الخاص' : `أكّد إنك ${playerName}`}
          </h3>
          <p className="text-xs text-slate-400 mb-4 leading-relaxed">
            {isCreate
              ? 'رمز من 4 أرقام، هتحتاجه لما تدخل نتيجة يدوي عشان محدش يزوّر نتيجة باسمك'
              : 'اكتب الرمز بتاعك عشان نعتمد النتيجة اليدوي'}
          </p>
          <form onSubmit={handleSubmit} className="space-y-2">
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(digitsOnly(e.target.value))}
              placeholder="••••"
              autoFocus
              className="w-full text-center font-mono text-2xl tracking-[0.5em] bg-slate-950 border border-slate-700 rounded-xl py-2 text-white focus:outline-none focus:border-amber-400"
            />
            {isCreate && (
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={confirmPin}
                onChange={(e) => setConfirmPin(digitsOnly(e.target.value))}
                placeholder="أكّد الرمز تاني ••••"
                className="w-full text-center font-mono text-2xl tracking-[0.5em] bg-slate-950 border border-slate-700 rounded-xl py-2 text-white focus:outline-none focus:border-amber-400"
              />
            )}
            {error && <p className="text-xs text-rose-400 font-bold">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm active:scale-95 transition disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'جاري...' : isCreate ? 'حفظ الرمز' : 'تأكيد'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              {isCreate ? 'مش دلوقتي' : 'إلغاء'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
