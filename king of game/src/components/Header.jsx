import React, { useState, useEffect } from 'react';
import { Crown, Settings, UserCheck, Bell, Smartphone, RefreshCw, Trophy } from 'lucide-react';
import { isFirebaseConfigured } from '../services/firebase';
import { requestNotificationPermission } from '../services/notifications';

export const Header = ({ 
  currentPlayer, 
  onSwitchPlayer, 
  onOpenAdmin, 
  settings, 
  installPrompt, 
  onInstallApp 
}) => {
  const [isFirebaseLive, setIsFirebaseLive] = useState(isFirebaseConfigured());
  const [notifGranted, setNotifGranted] = useState(
    typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted'
  );

  const handleEnableNotifications = async () => {
    const success = await requestNotificationPermission(currentPlayer);
    if (success) {
      setNotifGranted(true);
      alert('تم تفعيل إشعارات الدوري بنجاح! 🔔');
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-slate-950/80 backdrop-blur-md border-b border-slate-800/80 px-4 py-3">
      <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
        
        {/* App Title & Crown Branding */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-600 via-amber-500 to-yellow-300 p-0.5 shadow-lg shadow-amber-500/20">
            <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
              <Crown className="w-5 h-5 text-amber-400 animate-crown-glow" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 tracking-tight">
                كينج اوف جيم
              </h1>
              <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                م {settings?.current_season || 1}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium">
              دوري أصدقاء البلايستيشن والإي فوتبول
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">

          {/* Install PWA Prompt Button */}
          {installPrompt && (
            <button
              onClick={onInstallApp}
              className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 active:scale-95 transition"
              title="تثبيت التطبيق على الشاشة الرئيسية"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">تثبيت التطبيق</span>
            </button>
          )}

          {/* Notification Button */}
          <button
            onClick={handleEnableNotifications}
            className={`p-2 rounded-lg border transition ${
              notifGranted 
                ? 'bg-slate-900 border-slate-700 text-amber-400' 
                : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
            title={notifGranted ? 'الإشعارات مفعلة' : 'تفعيل إشعارات الماتشات'}
          >
            <Bell className="w-4 h-4" />
          </button>

          {/* Current User Pill / Switcher */}
          {currentPlayer ? (
            <button
              onClick={onSwitchPlayer}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 active:scale-95 transition"
              title="تبديل اللاعب النشط"
            >
              <span className="text-sm">{currentPlayer.avatar || '⚽'}</span>
              <span className="text-xs font-bold text-slate-200 max-w-[70px] truncate">
                {currentPlayer.name}
              </span>
              <RefreshCw className="w-3 h-3 text-slate-500" />
            </button>
          ) : (
            <button
              onClick={onSwitchPlayer}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30 text-xs font-bold"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>إنت مين؟</span>
            </button>
          )}

          {/* Admin / Settings Gear */}
          <button
            onClick={onOpenAdmin}
            className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-amber-400 hover:border-amber-500/30 active:scale-95 transition"
            title="إعدادات الدوري والأدمن"
          >
            <Settings className="w-4 h-4" />
          </button>

        </div>

      </div>
    </header>
  );
};
