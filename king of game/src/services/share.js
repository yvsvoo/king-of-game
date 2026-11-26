import { toPng, toBlob } from 'html-to-image';

/**
 * Generates Egyptian banter text for WhatsApp group with "التعشير" (10+ Goals) rules
 */
export const generateWhatsAppBanter = (match, topPlayers = []) => {
  const {
    home_player_name,
    away_player_name,
    home_score,
    away_score,
    home_team_detected,
    away_team_detected,
    winner_id,
    streak_broken,
    is_tens,
    trolling_message,
    season
  } = match;

  const scoreText = `(${home_score} - ${away_score})`;
  const teamsText = `${home_team_detected} 🆚 ${away_team_detected}`;

  let header = `👑 *دوري كينج اوف جيم - الموسم ${season || 1}* 👑\n`;
  let resultLine = `⚽ *${home_player_name}* ${scoreText} *${away_player_name}*\n`;
  let teamsLine = `🎮 فرق الماتش: ${teamsText}\n`;
  let banter = '';

  const winnerName = home_score > away_score ? home_player_name : away_player_name;
  const loserName = home_score > away_score ? away_player_name : home_player_name;
  const winnerScore = Math.max(home_score, away_score);

  // 1. Check for "التعشير" (10+ goals)
  if (is_tens || winnerScore >= 10) {
    const troll = trolling_message || `تم التعشير بنجاح! اركن الدراع على جنب يا ${loserName} 🎮💀`;
    banter = `🔟 *فضيحة التعشير الكبرى (+2 نقط للفائز)!* 🚨\n"${troll}"\n${winnerName} روق ${loserName} بسكور تاريخي ونزل بيه في جدول الدوري! 😂🍿`;
  } else if (streak_broken) {
    banter = `😱 *كاسر الاستريك!* 🔥\n${winnerName} وقف سلسلة انتصارات ${loserName} وحرق دمه على البلايستيشن! ❄️🥶 سلامتك يا غالي!`;
  } else if (winner_id === 'draw') {
    banter = `⚖️ تعادل متكافئ على البلايستيشن (${home_score} - ${away_score})! كل واحد نقطة.`;
  } else {
    banter = `👑 ${winnerName} يفوز على ${loserName} ويحصد النقطة بكل ثقة!`;
  }

  // Add Top 3 if provided
  let top3Text = '';
  if (topPlayers && topPlayers.length > 0) {
    const top3 = topPlayers.slice(0, 3);
    top3Text = `\n\n🏆 *توب 3 الدوري حالياً:*\n` +
      top3.map((p, i) => `${i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'} ${p.name}: ${p.points || 0} نقطة (🔟 تعشير: ${p.tens || 0})`).join('\n');
  }

  const footer = `\n\n📲 تابع الترتيب لايف على تطبيق كينج اوف جيم!`;

  return `${header}${resultLine}${teamsLine}\n${banter}${top3Text}${footer}`;
};

/**
 * Shares match card to WhatsApp or downloads image
 */
export const shareMatchCard = async (elementRef, match, topPlayers = []) => {
  if (!elementRef) {
    throw new Error('عنصر البطاقة غير جاهز');
  }

  const banterText = generateWhatsAppBanter(match, topPlayers);

  try {
    const blob = await toBlob(elementRef, {
      quality: 0.95,
      pixelRatio: 2,
      cacheBust: true,
      backgroundColor: '#0b0f19'
    });

    if (!blob) throw new Error('فشل إنشاء صورة الكارت');

    const file = new File([blob], `king-of-game-${match.id || 'match'}.png`, {
      type: 'image/png'
    });

    // Try native Web Share API with file support
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: '👑 كينج اوف جيم',
        text: banterText,
        files: [file]
      });
      return { shared: true, method: 'native_file' };
    }

    // Try native Web Share API without file (text only)
    if (navigator.share) {
      downloadImageBlob(blob, `king-of-game-${match.id || 'match'}.png`);
      await navigator.share({
        title: '👑 كينج اوف جيم',
        text: banterText
      });
      return { shared: true, method: 'native_text_download' };
    }

    // Fallback: Copy banter, download image, open wa.me
    await copyTextToClipboard(banterText);
    downloadImageBlob(blob, `king-of-game-${match.id || 'match'}.png`);
    openWhatsAppDirect(banterText);

    return { shared: true, method: 'fallback_wa_me' };
  } catch (error) {
    if (error.name === 'AbortError') {
      return { shared: false, cancelled: true };
    }
    console.error('Share failed, attempting fallback download & wa.me:', error);
    try {
      const dataUrl = await toPng(elementRef, { quality: 0.95 });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `king-of-game-${match.id || 'match'}.png`;
      a.click();
      await copyTextToClipboard(banterText);
      openWhatsAppDirect(banterText);
      return { shared: true, method: 'fallback_png_wa_me' };
    } catch (e2) {
      console.error('All sharing options failed:', e2);
      throw error;
    }
  }
};

const downloadImageBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const copyTextToClipboard = async (text) => {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text);
  } else {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  }
};

export const openWhatsAppDirect = (text) => {
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank');
};
