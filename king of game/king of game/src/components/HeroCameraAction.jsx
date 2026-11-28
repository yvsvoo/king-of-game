import React, { useRef, useState, useEffect } from 'react';
import { Camera, Sparkles, Image as ImageIcon } from 'lucide-react';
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
        apiError: ''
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

      {isScanning ? (
        /* Fast Scanning Animation with timer */
        <div className="flex flex-col items-center justify-center py-6 text-center">
          {scanPreview && (
            <img
              src={scanPreview}
              alt="صورة الماتش"
              className="w-full max-w-xs rounded-2xl border border-slate-700 mb-4 object-cover"
            />
          )}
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
          <button
            onClick={handleCancelScan}
            className="mt-4 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-bold active:scale-95 transition cursor-pointer"
          >
            إلغاء وإدخال النتيجة يدوياً
          </button>
        </div>
      ) : (
        /* Normal Hero Action */
        <div className="flex flex-col items-center text-center">
          
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold mb-3">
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
              className="group relative w-full flex items-center justify-center gap-3 py-4 px-6 rounded-2xl font-black text-slate-950 text-base sm:text-lg bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 shadow-xl shadow-amber-500/25 hover:shadow-amber-500/40 active:scale-[0.98] transition-all cursor-pointer"
            >
              <div className="p-1.5 bg-slate-950/15 rounded-xl group-hover:scale-110 transition">
                <Camera className="w-6 h-6 text-slate-950" />
              </div>
              <span>📸 صوّر نتيجة الماتش</span>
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
          </div>

        </div>
      )}

    </div>
  );
};
