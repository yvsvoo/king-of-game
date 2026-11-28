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
    <header className="sticky top-0 z-40 bg-[#070b14]/85 backdrop-blur-md border-b border-white/5 px-4 py-2.5">
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
        
        {/* App Title & Crown Branding */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-amber-400/10 border border-amber-400/20">
            <Crown className="w-4.5 h-4.5 text-amber-400" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-lg sm:text-xl font-black text-white tracking-tight">
                كينج اوف جيم
              </h1>
              <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-amber-400/10 text-amber-300 border border-amber-400/20">
                م {settings?.current_season || 1}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium">
              دوري أصدقاء البلايستيشن
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">

          {/* Install PWA Prompt Button */}
          {installPrompt && (
            <button
              onClick={onInstallApp}
              className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg bg-emerald-400/10 text-emerald-400 border border-emerald-400/20 hover:bg-emerald-400/20 active:scale-95 transition"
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
                ? 'bg-white/[0.04] border-white/10 text-amber-400' 
                : 'bg-white/[0.04] border-white/10 text-slate-400 hover:text-slate-200'
            }`}
            title={notifGranted ? 'الإشعارات مفعلة' : 'تفعيل إشعارات الماتشات'}
          >
            <Bell className="w-4 h-4" />
          </button>

          {/* Current User Pill / Switcher */}
          {currentPlayer ? (
            <button
              onClick={onSwitchPlayer}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/10 hover:border-white/20 active:scale-95 transition"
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
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400/10 text-amber-300 border border-amber-400/20 text-xs font-bold"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>إنت مين؟</span>
            </button>
          )}

          {/* Admin / Settings Gear */}
          <button
            onClick={onOpenAdmin}
            className="p-2 rounded-lg bg-white/[0.04] border border-white/10 text-slate-400 hover:text-amber-300 hover:border-amber-400/20 active:scale-95 transition"
            title="إعدادات الدوري والأدمن"
          >
            <Settings className="w-4 h-4" />
          </button>

        </div>

      </div>
    </header>
  );
};
