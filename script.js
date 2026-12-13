/**
 * Text Summarizer - Extractive summarization based on sentence scoring
 * Works for Persian and English without external libraries
 */

// Common stop words
const STOP_WORDS = {
  fa: new Set([
    'و', 'در', 'به', 'از', 'که', 'این', 'را', 'با', 'برای', 'است', 'آن', 'یک',
    'شود', 'می', 'های', 'تا', 'بر', 'یا', 'هم', 'نیز', 'اما', 'اگر', 'چون',
    'چه', 'هر', 'همه', 'بود', 'شد', 'کرد', 'دارد', 'دارند', 'هستند', 'می‌شود',
    'می‌کنند', 'می‌توان', 'باید', 'بعد', 'قبل', 'روی', 'زیر', 'بین', 'مثل',
    'مثل', 'حدود', 'تقریبا', 'خیلی', 'بسیار', 'فقط', 'حتی', 'هنوز', 'دیگر',
    'همین', 'همان', 'چنین', 'چنان', 'اینکه', 'آنکه', 'وقتی', 'زمانی', 'جایی',
    'کسی', 'چیزی', 'هیچ', 'همچنین', 'علاوه', 'براساس', 'نسبت', 'طبق', 'بر اساس'
  ]),
  en: new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of',
    'with', 'by', 'from', 'up', 'about', 'into', 'over', 'after', 'is', 'are',
    'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does',
    'did', 'will', 'would', 'could', 'should', 'may', 'might', 'must', 'shall',
    'can', 'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it',
    'we', 'they', 'me', 'him', 'her', 'us', 'them', 'my', 'your', 'his', 'its',
    'our', 'their', 'what', 'which', 'who', 'whom', 'whose', 'where', 'when',
    'why', 'how', 'all', 'each', 'every', 'both', 'few', 'more', 'most', 'other',
    'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than',
    'too', 'very', 'just', 'also', 'now', 'here', 'there', 'then', 'once'
  ])
};

// Detect language (simple heuristic)
function detectLanguage(text) {
  const persianChars = (text.match(/[\u0600-\u06FF]/g) || []).join('').length;
  const totalChars = text.replace(/\s/g, '').length;
  if (totalChars === 0) return 'en';
  return (persianChars / totalChars) > 0.3 ? 'fa' : 'en';
}

// Split text into sentences
function splitSentences(text, lang) {
  // Normalize whitespace
  text = text.replace(/\s+/g, ' ').trim();
  
  if (lang === 'fa') {
    // Persian sentence endings: . ! ? ؟ ۔
    return text
      .split(/(?<=[.!?؟۔])\s+/)
      .map(s => s.trim())
      .filter(s => s.length > 10);
  } else {
    return text
      .split(/(?<=[.!?])\s+/)
      .map(s => s.trim())
      .filter(s => s.length > 15);
  }
}

// Tokenize words
function tokenize(text, lang) {
  if (lang === 'fa') {
    return text
      .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 1);
  } else {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 2);
  }
}

// Calculate word frequencies
function getWordFrequencies(sentences, lang) {
  const freq = {};
  const stopWords = STOP_WORDS[lang] || STOP_WORDS.en;

  sentences.forEach(sentence => {
    const words = tokenize(sentence, lang);
    words.forEach(word => {
      if (!stopWords.has(word)) {
        freq[word] = (freq[word] || 0) + 1;
      }
    });
  });

  return freq;
}

// Score sentences
function scoreSentences(sentences, freq, lang) {
  return sentences.map((sentence, index) => {
    const words = tokenize(sentence, lang);
    let score = 0;
    
    words.forEach(word => {
      if (freq[word]) {
        score += freq[word];
      }
    });

    // Normalize by sentence length (avoid favoring long sentences too much)
    const normalizedScore = words.length > 0 ? score / Math.sqrt(words.length) : 0;

    // Slight boost for earlier sentences (often more important)
    const positionBoost = 1 + (0.15 * (1 - index / sentences.length));

    return {
      text: sentence,
      score: normalizedScore * positionBoost,
      index
    };
  });
}

// Main summarization function
function summarize(text, numSentences = 3, lang = 'auto') {
  if (!text || text.trim().length < 30) {
    return { summary: '', error: 'متن خیلی کوتاه است. لطفاً متن طولانی‌تری وارد کنید.' };
  }

  const detectedLang = lang === 'auto' ? detectLanguage(text) : lang;
  const sentences = splitSentences(text, detectedLang);

  if (sentences.length === 0) {
    return { summary: '', error: 'جمله‌ای پیدا نشد. لطفاً متن معتبر وارد کنید.' };
  }

  if (sentences.length <= numSentences) {
    return {
      summary: sentences.join(' '),
      originalSentences: sentences.length,
      summarySentences: sentences.length,
      lang: detectedLang,
      reduction: 0
    };
  }

  const freq = getWordFrequencies(sentences, detectedLang);
  const scored = scoreSentences(sentences, freq, detectedLang);

  // Select top N sentences, then restore original order
  const top = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, numSentences)
    .sort((a, b) => a.index - b.index);

  const summary = top.map(s => s.text).join(detectedLang === 'fa' ? ' ' : ' ');

  const originalWords = text.split(/\s+/).length;
  const summaryWords = summary.split(/\s+/).length;

  return {
    summary,
    originalSentences: sentences.length,
    summarySentences: top.length,
    originalWords,
    summaryWords,
    lang: detectedLang,
    reduction: Math.round((1 - summaryWords / originalWords) * 100)
  };
}

// DOM elements
const inputText = document.getElementById('inputText');
const sentenceCount = document.getElementById('sentenceCount');
const langSelect = document.getElementById('langSelect');
const summarizeBtn = document.getElementById('summarizeBtn');
const output = document.getElementById('output');
const copyBtn = document.getElementById('copyBtn');
const stats = document.getElementById('stats');

// Event listeners
summarizeBtn.addEventListener('click', () => {
  const text = inputText.value.trim();
  const num = parseInt(sentenceCount.value, 10) || 3;
  const lang = langSelect.value;

  const result = summarize(text, num, lang);

  if (result.error) {
    output.innerHTML = `<p class="placeholder" style="color: #ff5c7a;">${result.error}</p>`;
    copyBtn.disabled = true;
    stats.classList.add('hidden');
    return;
  }

  output.textContent = result.summary;
  copyBtn.disabled = false;

  // Update direction
  if (result.lang === 'en') {
    document.body.classList.add('ltr');
  } else {
    document.body.classList.remove('ltr');
  }

  // Stats
  stats.innerHTML = `
    <span>📄 ${result.originalSentences} جمله → ${result.summarySentences} جمله</span>
    <span>📉 کاهش حجم: ${result.reduction}٪</span>
    <span>🔤 ${result.originalWords} کلمه → ${result.summaryWords} کلمه</span>
  `;
  stats.classList.remove('hidden');
});

// Copy button
copyBtn.addEventListener('click', async () => {
  const text = output.textContent;
  try {
    await navigator.clipboard.writeText(text);
    const original = copyBtn.textContent;
    copyBtn.textContent = 'کپی شد ✓';
    setTimeout(() => {
      copyBtn.textContent = original;
    }, 1800);
  } catch (err) {
    // Fallback
    const range = document.createRange();
    range.selectNodeContents(output);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand('copy');
    sel.removeAllRanges();
    copyBtn.textContent = 'کپی شد ✓';
    setTimeout(() => {
      copyBtn.textContent = 'کپی';
    }, 1800);
  }
});

// Enter + Ctrl to summarize
inputText.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 'Enter') {
    summarizeBtn.click();
  }
});
