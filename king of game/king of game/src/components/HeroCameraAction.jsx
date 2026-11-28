import React, { useRef, useState, useEffect } from 'react';
import { Camera, Sparkles } from 'lucide-react';
import { compressImage, analyzeMatchPhotoWithGemini } from '../services/gemini';

export const HeroCameraAction = ({ onScanComplete, players = [] }) => {
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [scanPreview, setScanPreview] = useState('');
  const cancelledRef = useRef(false);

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

    let compressed = null;
    cancelledRef.current = false;
    // Show the photo right away, so a weak connection never leaves a blank screen
    setScanPreview(URL.createObjectURL(file));

    try {
      setIsScanning(true);
      setScanStatus('جاري ضغط وتحسين الصورة في ثوانٍ...');
      
      compressed = await compressImage(file, 800, 0.75);
      setScanPreview(compressed.dataUrl);

      setScanStatus('الذكاء الاصطناعي بيتعرف على الماتش واللاعبين...');
      const detectionResult = await analyzeMatchPhotoWithGemini(compressed.base64, compressed.mimeType, players);

      if (cancelledRef.current) return;
      setIsScanning(false);
      setScanStatus('');
      setScanPreview('');

      // Forward results and preview dataUrl to modal
      onScanComplete({
        previewUrl: compressed.dataUrl,
        detection: detectionResult
      });
    } catch (err) {
      console.error(err);
      if (cancelledRef.current) return;
      setIsScanning(false);
      setScanStatus('');
      setScanPreview('');
      
      // Fallback: Still open modal so the match is never lost and user can review photo directly
      onScanComplete({
        previewUrl: compressed?.dataUrl || '',
        detection: {
          home_team: '',
          home_score: 0,
          away_team: '',
          away_score: 0,
          apiError: err.message
        }
      });
    }
  };

  // Let the user stop waiting on a weak connection and enter the result manually
  const handleCancelScan = () => {
    cancelledRef.current = true;
    setIsScanning(false);
    setScanStatus('');
    const preview = scanPreview;
    setScanPreview('');
    onScanComplete({
      previewUrl: preview,
      detection: {
        home_team: '',
        home_score: 0,
        away_team: '',
        away_score: 0,
        // Non-empty on purpose: '' would leave the modal locked AND skip
        // the player-PIN gate in App.jsx (both check Boolean(apiError)).
        // 'cancelled' marks this as a manual entry: fields editable + PIN required.
        apiError: 'cancelled-manual-entry'
      }
    });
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
    <div className="rounded-3xl bg-white/[0.04] border border-white/10 shadow-lg p-4 sm:p-5">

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

      {isScanning ? (
        /* Fast Scanning Animation with timer */
        <div className="flex flex-col items-center justify-center py-4 text-center">
          {scanPreview && (
            <img
              src={scanPreview}
              alt="صورة الماتش"
              className="w-full max-w-xs rounded-2xl border border-white/10 mb-4 object-cover"
            />
          )}
          <div className="relative w-16 h-16 mb-4 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border-2 border-amber-400/40 animate-spin" />
            <div className="w-12 h-12 rounded-full bg-slate-950 flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-amber-400" />
            </div>
          </div>
          <h3 className="text-base font-black text-amber-300 mb-1 flex items-center gap-2">
            <span>جاري قراءة شاشة الماتش بالذكاء الاصطناعي...</span>
            <span className="text-xs bg-amber-400/10 text-amber-300 px-2 py-0.5 rounded-full font-mono">
              {elapsedSeconds}s
            </span>
          </h3>
          <p className="text-xs text-slate-400 font-medium">
            {scanStatus}
          </p>
          <button
            onClick={handleCancelScan}
            className="mt-4 px-4 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 text-xs font-bold active:scale-95 transition cursor-pointer"
          >
            إلغاء وإدخال النتيجة يدوياً
          </button>
        </div>
      ) : (
        /* Normal Hero Action */
        <div className="flex flex-col items-center text-center">
          
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/20 text-amber-300 text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>مسح فوري بـ Gemini AI لشاشة التلفزيون</span>
          </div>

          <h2 className="text-[22px] leading-snug font-black text-white mb-1.5">
            خلّصتوا الماتش؟ صوّر الشاشة وسجل النتيجة!
          </h2>
          <p className="text-xs text-slate-400 max-w-md mb-4 leading-relaxed">
            وجّه الكاميرا على شاشة التلفزيون والذكاء الاصطناعي هيتعرف على الفرق والسكور وقاعدة التعشير فوراً!
          </p>

          {/* Primary Action Button */}
          <div className="w-full max-w-sm flex flex-col gap-2">
            <button
              onClick={() => cameraInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2.5 py-3.5 px-6 rounded-2xl font-black text-slate-950 text-base bg-amber-400 hover:bg-amber-300 shadow-lg shadow-amber-400/10 active:scale-[0.98] transition-all cursor-pointer"
            >
              <Camera className="w-5 h-5 text-slate-950" />
              <span>صوّر نتيجة الماتش</span>
            </button>

            {/* Quiet Gallery Link */}
            <button
              onClick={() => galleryInputRef.current?.click()}
              className="text-xs text-slate-400 hover:text-slate-200 underline underline-offset-4 py-1 cursor-pointer"
            >
              أو اختر صورة من المعرض
            </button>
          </div>

        </div>
      )}

    </div>
  );
};
