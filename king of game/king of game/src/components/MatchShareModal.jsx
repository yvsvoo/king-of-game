import React, { useRef, useState } from 'react';
import { X, Share2, Download, Copy, Check, MessageCircle, Sparkles } from 'lucide-react';
import { MatchCardPreview } from './MatchCardPreview';
import { shareMatchCard, generateWhatsAppBanter, copyTextToClipboard } from '../services/share';

export const MatchShareModal = ({ match, topPlayers = [], onClose }) => {
  const cardRef = useRef(null);
  const [isSharing, setIsSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareSuccess, setShareSuccess] = useState('');

  if (!match) return null;

  const banterText = generateWhatsAppBanter(match, topPlayers);

  const handleShareToWhatsApp = async () => {
    try {
      setIsSharing(true);
      setShareSuccess('');
      const result = await shareMatchCard(cardRef.current, match, topPlayers);
      if (result.shared) {
        setShareSuccess('تم فتح المشاركة بنجاح! 🚀');
      }
    } catch (err) {
      console.error(err);
      alert('حدث خطأ أثناء المشاركة: ' + err.message);
    } finally {
      setIsSharing(false);
    }
  };

  const handleCopyText = async () => {
    await copyTextToClipboard(banterText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto font-cairo">
      <div className="relative w-full max-w-lg rounded-3xl bg-slate-900 border-2 border-amber-500/40 shadow-2xl p-5 my-8">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-xl bg-emerald-500/20 text-emerald-400">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white">
                مشاركة كارت الماتش على الواتساب
              </h3>
              <p className="text-xs text-slate-400">
                ابعت الكارت لأصحابك في الجروب بلمسة واحدة
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Branded Card Component with Top 3 in League */}
        <div className="flex justify-center mb-5 overflow-hidden rounded-2xl">
          <MatchCardPreview ref={cardRef} match={match} topPlayers={topPlayers} />
        </div>

        {/* WhatsApp Banter Preview */}
        <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800/80 mb-5 text-right">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold text-amber-400 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>رسالة الجروب المقترحة:</span>
            </span>
            <button
              onClick={handleCopyText}
              className="text-[11px] font-bold text-slate-400 hover:text-slate-200 flex items-center gap-1"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'تم النسخ!' : 'نسخ الرسالة'}</span>
            </button>
          </div>
          <p className="text-xs text-slate-300 font-mono whitespace-pre-line leading-relaxed max-h-24 overflow-y-auto">
            {banterText}
          </p>
        </div>

        {shareSuccess && (
          <div className="mb-4 text-center text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 py-2 px-3 rounded-xl">
            {shareSuccess}
          </div>
        )}

        {/* Big Green Share Button */}
        <div className="flex flex-col gap-2.5">
          <button
            onClick={handleShareToWhatsApp}
            disabled={isSharing}
            className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-green-500 hover:from-emerald-400 hover:to-green-400 text-slate-950 font-black text-base flex items-center justify-center gap-2.5 shadow-xl shadow-emerald-500/30 active:scale-98 transition cursor-pointer"
          >
            <MessageCircle className="w-5 h-5 fill-slate-950" />
            <span>{isSharing ? 'جاري تجهيز الصورة والمشاركة...' : '📲 ابعت النتيجة على جروب الواتساب'}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleShareToWhatsApp}
              className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition"
            >
              <Download className="w-4 h-4 text-slate-400" />
              <span>تحميل كارت الصورة</span>
            </button>

            <button
              onClick={handleCopyText}
              className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition"
            >
              <Copy className="w-4 h-4 text-slate-400" />
              <span>{copied ? 'تم النسخ ✅' : 'نسخ النص'}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
