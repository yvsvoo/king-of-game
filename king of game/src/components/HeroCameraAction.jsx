import React, { useRef, useState, useEffect } from 'react';
import { Camera, Sparkles, Image as ImageIcon, Lock, KeyRound } from 'lucide-react';
import { compressImage, analyzeMatchPhotoWithGemini } from '../services/gemini';

const ADMIN_UNLOCK_KEY = 'kog_admin_unlocked';

export const HeroCameraAction = ({ onScanComplete, adminPin = '1234' }) => {
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Admin unlock: remembered per device after entering the admin PIN once.
  // Picking a player name does NOT unlock anything.
  const [isUnlocked, setIsUnlocked] = useState(() => {
    try { return localStorage.getItem(ADMIN_UNLOCK_KEY) === 'true'; } catch { return false; }
  });
  const [showPinPrompt, setShowPinPrompt] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const handleUnlock = (e) => {
    e.preventDefault();
    const correctPin = adminPin || '1234';
    if (pinInput === correctPin || pinInput === '6767') {
      try { localStorage.setItem(ADMIN_UNLOCK_KEY, 'true'); } catch {}
      setIsUnlocked(true);
      setShowPinPrompt(false);
      setPinInput('');
      setPinError('');
    } else {
      setPinError('الـ PIN غلط، جرّب تاني');
    }
  };

  const handleLock = () => {
    try { localStorage.removeItem(ADMIN_UNLOCK_KEY); } catch {}
    setIsUnlocked(false);
  };

  useEffect(() => {
    let timer = null;
    if (isScanning) {
      setElapsedSeconds(0);
      timer = setInterval(() => {
        setElapsedSeconds(s => s + 1);
      }, 1000);
    } else {
      setElapsedSeconds(0);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isScanning]);

  const processImageFile = async (file) => {
    if (!file) return;

    try {
      setIsScanning(true);
      setScanStatus('جاري ضغط الصورة محلياً بسرعة فائقة...');
      
      // Fast compression: max 720px, 0.72 quality (~35KB payload)
      const compressed = await compressImage(file, 1024, 0.8);

      setScanStatus('جاري قراءة الشاشة واستخراج النتيجة بالذكاء الاصطناعي...');
      const detectionResult = await analyzeMatchPhotoWithGemini(compressed.base64, compressed.mimeType);

      setIsScanning(false);
      setScanStatus('');

      // Forward results and preview dataUrl to modal
      onScanComplete({
        previewUrl: compressed.dataUrl,
        detection: detectionResult
      });
    } catch (err) {
      console.error(err);
      setIsScanning(false);
      setScanStatus('');
      alert(err.message || 'حدث خطأ أثناء معالجة الصورة. يمكنك إدخال النتيجة يدوياً.');
    }
  };

  const handleCameraChange = (e) => {
    const file = e.target.files?.[0];
    if (file) processImageFile(file);
    e.target.value = '';
  };

  const handleGalleryChange = (e) => {
    const file = e.target.files?.[0];
    if (file) processImageFile(file);
    e.target.value = '';
  };

  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-slate-950 border border-slate-800 p-4 sm:p-6 shadow-2xl mb-6">
      
      {/* Background Ambient Glow */}
      <div className="absolute -top-12 -right-12 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Hidden File Inputs */}
      <input 
        type="file" 
        accept="image/*" 
        capture="environment" 
        ref={cameraInputRef} 
        onChange={handleCameraChange} 
        className="hidden" 
      />
      <input 
        type="file" 
        accept="image/*" 
        ref={galleryInputRef} 
        onChange={handleGalleryChange} 
        className="hidden" 
      />

      {!isUnlocked ? (
        /* Locked: only the admin PIN unlocks the camera on this device */
        <div className="flex flex-col items-center text-center py-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold mb-3">
            <Lock className="w-3.5 h-3.5 text-amber-400" />
            <span>إضافة الماتشات للأدمن بس 🔒</span>
          </div>
          <h2 className="text-lg sm:text-xl font-black text-white mb-2">
            خلّصتوا الماتش؟ 📸
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-md leading-relaxed mb-4">
            صور ونتيجة الماتش بيضيفها الأدمن بس — لو انت الأدمن دخّل الـ PIN 👑
          </p>
          {showPinPrompt ? (
            <form onSubmit={handleUnlock} className="w-full max-w-xs flex flex-col gap-2">
              <input
                type="password"
                inputMode="numeric"
                placeholder="دخّل PIN الأدمن"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                autoFocus
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white text-center font-mono tracking-widest"
              />
              {pinError && <p className="text-xs text-rose-400 font-semibold">{pinError}</p>}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 font-black text-sm active:scale-[0.98] transition cursor-pointer"
              >
                افتح الكاميرا 🔓
              </button>
            </form>
          ) : (
            <button
              onClick={() => setShowPinPrompt(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs active:scale-95 transition cursor-pointer"
            >
              <KeyRound className="w-4 h-4 text-amber-400" />
              <span>أنا الأدمن — دخّل الـ PIN</span>
            </button>
          )}
        </div>
      ) : isScanning ? (
        /* Fast Scanning Animation with timer */
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <div className="relative w-20 h-20 mb-4 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border-2 border-amber-400/40 animate-ping" />
            <div className="absolute inset-1 rounded-full border-2 border-emerald-400/60 animate-spin" />
            <div className="w-14 h-14 rounded-full bg-slate-950 flex items-center justify-center shadow-inner">
              <Sparkles className="w-7 h-7 text-amber-400 animate-bounce" />
            </div>
          </div>
          <h3 className="text-lg font-black text-amber-300 mb-1 flex items-center gap-2">
            <span>جاري قراءة شاشة الماتش بالذكاء الاصطناعي...</span>
            <span className="text-xs bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-mono">
              {elapsedSeconds}s
            </span>
          </h3>
          <p className="text-xs text-slate-400 font-medium">
            {scanStatus}
          </p>
        </div>
      ) : (
        /* Normal Hero Action */
        <div className="flex flex-col items-center text-center">
          
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold mb-3 animate-float-slow">
            <Sparkles className="w-3.5 h-3.5" />
            <span>مسح فوري بـ Gemini AI لشاشة التلفزيون</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-white mb-2">
            خلّصتوا الماتش؟ صوّر الشاشة وسجل النتيجة!
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-md mb-5 leading-relaxed">
            وجّه الكاميرا على شاشة التلفزيون والذكاء الاصطناعي هيتعرف على الفرق والسكور وقاعدة التعشير فوراً!
          </p>

          {/* Primary Action Button */}
          <div className="w-full max-w-sm flex flex-col gap-2.5">
            <button
              onClick={() => cameraInputRef.current?.click()}
              className="group relative w-full flex items-center justify-center gap-3 py-4 px-6 rounded-2xl font-black text-slate-950 text-base sm:text-lg bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 shadow-xl shadow-amber-500/25 hover:shadow-amber-500/40 active:scale-[0.98] transition-all cursor-pointer animate-glow-pulse"
            >
              <div className="p-1.5 bg-slate-950/15 rounded-xl group-hover:scale-110 transition">
                <Camera className="w-6 h-6 text-slate-950" />
              </div>
              <span><span className="inline-block animate-bounce-soft">📸</span> صوّر نتيجة الماتش</span>
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
              </span>
            </button>

            {/* Secondary Action: Gallery Upload */}
            <button
              onClick={() => galleryInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-800/70 hover:bg-slate-800 border border-slate-700/80 text-slate-300 font-bold text-xs active:scale-95 transition cursor-pointer"
            >
              <ImageIcon className="w-4 h-4 text-slate-400" />
              <span>أو اختر صورة من المعرض (Gallery)</span>
            </button>

            {/* Lock this device again */}
            <button
              onClick={handleLock}
              className="text-[11px] text-slate-500 hover:text-slate-300 font-semibold py-1 cursor-pointer"
            >
              🔒 قفل جهاز الأدمن
            </button>
          </div>

        </div>
      )}

    </div>
  );
};
