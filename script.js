// ============================================================
// UI/UX CREATIVE INTERACTIONS & UTILITIES
// ============================================================
const clickSound = new Audio("data:audio/wav;base64,UklGRlQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YTEAAAAAEAAgAC4AMQA2ADIAKgAaAAsA/v/0//L/9f/6//3//P/7//7//f8BAA==");
clickSound.volume = 0.35;

document.addEventListener('click', (e) => {
    if (e.target.closest('button') || e.target.closest('.convert-card') || e.target.closest('.tab-btn') || e.target.closest('.hero-feature-card')) {
        clickSound.currentTime = 0;
        clickSound.play().catch(() => {});
    }
});

document.addEventListener('mousemove', (e) => {
    const glow = document.getElementById('cursor-glow');
    if (glow) {
        glow.style.left = e.clientX + 'px';
        glow.style.top = e.clientY + 'px';
    }
});

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatSafeMarkdown(text) {
    const safe = escapeHtml(text);
    return safe
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/\n/g, '<br>');
}

window.showToast = function (message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? '✅' : (type === 'warning' ? '⚠️' : '❌');
    toast.innerHTML = `<span style="font-size:1.1rem; flex-shrink:0;">${icon}</span><span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.classList.add('hide');
        setTimeout(() => toast.remove(), 350);
    }, 4500);
};

window.originalAlert = window.alert;
window.alert = function (message) {
    if (typeof message !== 'string') message = String(message);
    const lower = message.toLowerCase();
    let type = 'success';
    if (lower.includes('hata') || lower.includes('başarısız') || lower.includes('yanlış') || lower.includes('geçersiz')) {
        type = 'error';
    } else if (lower.includes('lütfen') || lower.includes('uyarı') || lower.includes('bulunamadı') || lower.includes('destekle') || lower.includes('önce')) {
        type = 'warning';
    }
    showToast(message, type);
};

const topProgressBox = {
    el: null,
    start() {
        if (!this.el) this.el = document.getElementById('top-progress');
        if (this.el) {
            this.el.style.opacity = '1';
            this.el.style.width = '25%';
        }
    },
    update(pct) {
        if (!this.el) this.el = document.getElementById('top-progress');
        if (this.el) {
            this.el.style.opacity = '1';
            this.el.style.width = Math.min(100, Math.max(0, pct)) + '%';
        }
    },
    done() {
        if (this.el) {
            this.el.style.width = '100%';
            setTimeout(() => {
                this.el.style.opacity = '0';
                setTimeout(() => { this.el.style.width = '0%'; }, 300);
            }, 400);
        }
    }
};

function extractBaseName(fullName) {
    if (!fullName) return 'belge';
    const dotIdx = fullName.lastIndexOf('.');
    return dotIdx > 0 ? fullName.slice(0, dotIdx) : fullName;
}

function getFileExtension(file) {
    if (!file || !file.name) return '';
    const parts = file.name.toLowerCase().split('.');
    return parts.length > 1 ? parts.pop() : '';
}

function triggerDownload(bytes, name, mime = 'application/pdf') {
    const blob = bytes instanceof Blob ? bytes : new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function base64ToUint8Array(b64) {
    const binaryString = window.atob(b64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
}

function dataUrlToUint8Array(dataUrl) {
    return base64ToUint8Array(dataUrl.split(',')[1]);
}

// ============================================================
// UNICODE / TURKISH FONT HELPER FOR PDF-LIB
// ============================================================
let cachedUnicodeFontBytes = null;

async function fetchUnicodeFontBytes() {
    if (cachedUnicodeFontBytes) return cachedUnicodeFontBytes;
    const urls = [
        'https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf/DejaVuSans.ttf',
        'https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.2.7/fonts/Roboto/Roboto-Regular.ttf'
    ];
    for (const url of urls) {
        try {
            const res = await fetch(url);
            if (res.ok) {
                cachedUnicodeFontBytes = await res.arrayBuffer();
                return cachedUnicodeFontBytes;
            }
        } catch (e) {
            // Try next fallback URL
        }
    }
    return null;
}

async function getEmbeddedUnicodeFont(pdfDoc) {
    if (window.fontkit) {
        const fontBytes = await fetchUnicodeFontBytes();
        if (fontBytes) {
            try {
                pdfDoc.registerFontkit(window.fontkit);
                return await pdfDoc.embedFont(fontBytes);
            } catch (e) {
                console.warn('Unicode font embed failed, using fallback:', e);
            }
        }
    }
    return null;
}

function hasNonWinAnsiChars(str) {
    // WinAnsi lacks Turkish characters like ğ, Ğ, ş, Ş, ı, İ and emojis/special symbols
    return /[^\x20-\x7E\xA0-\xFF]/.test(str);
}

async function drawTextOnPdfPage(pdfDoc, page, unicodeFont, text, opts) {
    const { rgb, degrees } = PDFLib;
    const {
        x, y, size = 24, colorHex = '#000000',
        opacity = 1, rotateDeg = 0, centered = false
    } = opts;

    const r = parseInt(colorHex.substring(1, 3), 16) / 255;
    const g = parseInt(colorHex.substring(3, 5), 16) / 255;
    const b = parseInt(colorHex.substring(5, 7), 16) / 255;

    // 1) Vector Unicode Font (crispest & searchable)
    if (unicodeFont) {
        let drawX = x;
        let drawY = y;
        if (centered) {
            const textW = unicodeFont.widthOfTextAtSize(text, size);
            const textH = unicodeFont.heightAtSize(size);
            const rad = (rotateDeg * Math.PI) / 180;
            drawX = x - (textW / 2) * Math.cos(rad) + (textH / 2) * Math.sin(rad);
            drawY = y - (textW / 2) * Math.sin(rad) - (textH / 2) * Math.cos(rad);
        }
        page.drawText(text, {
            x: drawX,
            y: drawY,
            size,
            font: unicodeFont,
            color: rgb(r, g, b),
            opacity,
            rotate: rotateDeg ? degrees(rotateDeg) : undefined
        });
        return;
    }

    // 2) Safe standard font when ASCII/WinAnsi only
    if (!hasNonWinAnsiChars(text)) {
        const stdFont = await pdfDoc.embedFont(PDFLib.StandardFonts.Helvetica);
        let drawX = x;
        let drawY = y;
        if (centered) {
            const textW = stdFont.widthOfTextAtSize(text, size);
            const textH = stdFont.heightAtSize(size);
            const rad = (rotateDeg * Math.PI) / 180;
            drawX = x - (textW / 2) * Math.cos(rad) + (textH / 2) * Math.sin(rad);
            drawY = y - (textW / 2) * Math.sin(rad) - (textH / 2) * Math.cos(rad);
        }
        page.drawText(text, {
            x: drawX,
            y: drawY,
            size,
            font: stdFont,
            color: rgb(r, g, b),
            opacity,
            rotate: rotateDeg ? degrees(rotateDeg) : undefined
        });
        return;
    }

    // 3) Bulletproof Canvas-to-PNG fallback for Turkish/Unicode when offline
    const dpr = 3;
    const tempCanvas = document.createElement('canvas');
    const tCtx = tempCanvas.getContext('2d');
    tCtx.font = `600 ${size * dpr}px Inter, Arial, sans-serif`;
    const metrics = tCtx.measureText(text);
    const textW = Math.ceil(metrics.width) + 20 * dpr;
    const textH = Math.ceil(size * 1.45 * dpr);

    if (rotateDeg) {
        const rad = (rotateDeg * Math.PI) / 180;
        const absCos = Math.abs(Math.cos(rad));
        const absSin = Math.abs(Math.sin(rad));
        const boxW = Math.ceil(textW * absCos + textH * absSin);
        const boxH = Math.ceil(textW * absSin + textH * absCos);
        tempCanvas.width = boxW;
        tempCanvas.height = boxH;
        tCtx.globalAlpha = opacity;
        tCtx.translate(boxW / 2, boxH / 2);
        tCtx.rotate(-rad); // Canvas Y is inverted vs PDF
        tCtx.font = `600 ${size * dpr}px Inter, Arial, sans-serif`;
        tCtx.fillStyle = colorHex;
        tCtx.textAlign = 'center';
        tCtx.textBaseline = 'middle';
        tCtx.fillText(text, 0, 0);

        const pngImg = await pdfDoc.embedPng(dataUrlToUint8Array(tempCanvas.toDataURL('image/png')));
        const pdfW = boxW / dpr;
        const pdfH = boxH / dpr;
        page.drawImage(pngImg, {
            x: centered ? x - pdfW / 2 : x,
            y: centered ? y - pdfH / 2 : y,
            width: pdfW,
            height: pdfH
        });
    } else {
        tempCanvas.width = textW;
        tempCanvas.height = textH;
        tCtx.globalAlpha = opacity;
        tCtx.font = `600 ${size * dpr}px Inter, Arial, sans-serif`;
        tCtx.fillStyle = colorHex;
        tCtx.textAlign = 'left';
        tCtx.textBaseline = 'top';
        tCtx.fillText(text, 0, 2 * dpr);

        const pngImg = await pdfDoc.embedPng(dataUrlToUint8Array(tempCanvas.toDataURL('image/png')));
        const pdfW = textW / dpr;
        const pdfH = textH / dpr;
        page.drawImage(pngImg, {
            x: centered ? x - pdfW / 2 : x,
            y: centered ? y - pdfH / 2 : y - pdfH * 0.15,
            width: pdfW,
            height: pdfH
        });
    }
}

// ============================================================
// THEME MANAGEMENT
// ============================================================
function initTheme() {
    const savedTheme = localStorage.getItem('pdf-studio-theme') || 'dark';
    const body = document.body;
    const sunIcon = document.getElementById('theme-icon-sun');
    const moonIcon = document.getElementById('theme-icon-moon');

    if (savedTheme === 'light') {
        body.classList.add('light-mode');
        if (sunIcon) sunIcon.style.display = 'block';
        if (moonIcon) moonIcon.style.display = 'none';
    }

    document.getElementById('theme-toggle')?.addEventListener('click', () => {
        body.classList.toggle('light-mode');
        const isLight = body.classList.contains('light-mode');
        localStorage.setItem('pdf-studio-theme', isLight ? 'light' : 'dark');

        if (sunIcon) sunIcon.style.display = isLight ? 'block' : 'none';
        if (moonIcon) moonIcon.style.display = isLight ? 'none' : 'block';
        showToast(`${isLight ? 'Aydınlık' : 'Karanlık'} tema aktif edildi.`);
    });
}
initTheme();

// ============================================================
// GLOBAL STATE & DOM REFERENCES
// ============================================================
let currentMode = 'tab-redaksiyon';
let pdfjsDoc = null;
let currentPdfFile = null;
let isCurrentPdfEncrypted = false;
let pageNum = 1;
let pageRendering = false;
let pageNumPending = null;
const scale = 1.5;
let currentViewport = null;
let fileName = 'belge';

// Feature States
let redactions = {};       // { pageNum: [{x,y,w,h,vw,vh}] }
let textElements = {};     // { pageNum: [{x,y,text,color,size,vw,vh}] }
let imageElements = {};    // { pageNum: [{x,y,dataUrl,mime,width,height,vw,vh,imgElement}] }
let textTabHistory = {};   // { pageNum: ['text' | 'image', ...] }
let pendingImageData = null;
let pendingImageMime = null;
let mergeFilesList = [];   // [{id, file, name}]
let orgPagesState = [];    // [{pageNum, originalIdx, selected, rotation, deleted}]
let convertActiveMode = 'conv-pdf-to-txt';
let selectedConvertImages = [];
let securityActiveMode = 'sec-encrypt';

// DOM Elements
const bgCanvas = document.getElementById('pdf-bg-layer');
const intCanvas = document.getElementById('pdf-interactive-layer');
const ctxBg = bgCanvas.getContext('2d');
const ctxInt = intCanvas.getContext('2d');

const canvasWrapper = document.getElementById('canvas-wrapper');
const gridWrapper = document.getElementById('grid-wrapper');
const emptyState = document.getElementById('empty-state');
const readyState = document.getElementById('ready-state');
const readyStateIcon = document.getElementById('ready-state-icon');
const readyStateFilename = document.getElementById('ready-state-filename');
const readyStateDesc = document.getElementById('ready-state-desc');
const fileInputEl = document.getElementById('file-input');
const uploadLabelText = document.getElementById('upload-label-text');
const globalUploadWrapper = document.getElementById('global-upload-wrapper');

const spinLoader = `<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" class="spin" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>`;

function showReadyState(icon, title, htmlDesc) {
    emptyState.style.display = 'none';
    canvasWrapper.style.display = 'none';
    gridWrapper.style.display = 'none';
    readyStateIcon.textContent = icon;
    readyStateFilename.textContent = title;
    readyStateDesc.innerHTML = htmlDesc;
    readyState.style.display = 'flex';
}

function hideReadyState() {
    readyState.style.display = 'none';
}

function setPdfDependentButtons(enabled) {
    const ids = [
        'download-redact-btn', 'download-org-btn', 'download-text-btn',
        'download-advanced-btn', 'auto-redact-btn', 'org-rotate-btn',
        'org-delete-btn', 'download-zip-btn'
    ];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.disabled = !enabled;
    });
}

function switchToTab(tabId) {
    const targetBtn = document.querySelector(`.tab-btn[data-tab="${tabId}"]`);
    if (targetBtn) targetBtn.click();
}

// Make Hero Feature Cards & CTA button interactive
document.querySelectorAll('.hero-feature-card[data-goto-tab]').forEach(card => {
    card.addEventListener('click', () => {
        switchToTab(card.dataset.gotoTab);
    });
});
document.getElementById('hero-upload-btn')?.addEventListener('click', () => {
    if (currentMode === 'tab-convert' && convertActiveMode === 'conv-img-to-pdf') {
        document.getElementById('img-to-pdf-input')?.click();
    } else {
        fileInputEl.click();
    }
});

// Quick navigation buttons
document.getElementById('goto-security-btn')?.addEventListener('click', () => switchToTab('tab-guvenlik'));
document.getElementById('ai-goto-apikey-btn')?.addEventListener('click', () => {
    switchToTab('tab-gelismis');
    setTimeout(() => document.getElementById('gemini-api-key-adv')?.focus(), 150);
});

// ============================================================
// CONVERT TAB UI STATE HELPER
// ============================================================
function updateConvertTabControls() {
    const btn = document.getElementById('execute-convert-btn');
    if (!btn) return;

    const hasFile = !!currentPdfFile;
    const ext = getFileExtension(currentPdfFile);
    btn.disabled = false;

    if (convertActiveMode === 'conv-img-to-pdf') {
        globalUploadWrapper.style.display = 'none';
        if (selectedConvertImages.length > 0) {
            btn.innerText = `${selectedConvertImages.length} Resim Seçildi — PDF Oluştur`;
            if (currentMode === 'tab-convert') {
                showReadyState('🖼️', `${selectedConvertImages.length} Resim Seçildi`, 'Resimleri tek PDF yapmak için sol menüden <b>"PDF Oluştur"</b> butonuna tıklayın.');
            }
        } else {
            btn.innerText = 'Resimleri Seç & PDF Yap';
            if (currentMode === 'tab-convert') {
                hideReadyState();
                canvasWrapper.style.display = 'none';
                emptyState.style.display = 'flex';
            }
        }
        return;
    }

    globalUploadWrapper.style.display = 'block';
    fileInputEl.multiple = false;

    if (['conv-pdf-to-txt', 'conv-pdf-to-docx', 'conv-pdf-to-xlsx', 'conv-pdf-to-pptx'].includes(convertActiveMode)) {
        fileInputEl.accept = 'application/pdf';
        const ready = hasFile && ext === 'pdf' && !isCurrentPdfEncrypted;
        uploadLabelText.innerText = ready ? currentPdfFile.name : 'PDF Seç (Dönüşüm İçin)';
        btn.innerText = ready ? 'İşlemi Başlat' : 'Önce PDF Dosyası Seçin';
    } else if (convertActiveMode === 'conv-docx-to-pdf') {
        fileInputEl.accept = '.docx,.doc,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        const ready = hasFile && ['docx', 'doc'].includes(ext);
        uploadLabelText.innerText = ready ? currentPdfFile.name : 'Word Dosyası Seç (.docx)';
        btn.innerText = ready ? 'İşlemi Başlat' : 'Önce Word Dosyası Seçin';
    } else if (convertActiveMode === 'conv-xlsx-to-pdf') {
        fileInputEl.accept = '.xlsx,.xls,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        const ready = hasFile && ['xlsx', 'xls'].includes(ext);
        uploadLabelText.innerText = ready ? currentPdfFile.name : 'Excel Dosyası Seç (.xlsx)';
        btn.innerText = ready ? 'İşlemi Başlat' : 'Önce Excel Dosyası Seçin';
    } else if (convertActiveMode === 'conv-pptx-to-pdf') {
        fileInputEl.accept = '.pptx,.ppt,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation';
        const ready = hasFile && ['pptx', 'ppt'].includes(ext);
        uploadLabelText.innerText = ready ? currentPdfFile.name : 'Sunum Dosyası Seç (.pptx)';
        btn.innerText = ready ? 'İşlemi Başlat' : 'Önce Sunum Dosyası Seçin';
    }
}

// ============================================================
// TABS LOGIC & ACTIVE TOOL HEADER
// ============================================================
const TOOL_METADATA = {
    'tab-redaksiyon': { title: 'Akıllı Redaksiyon', desc: 'Hassas bilgileri kalıcı olarak gizleyin veya OCR ile otomatik kapatın.' },
    'tab-merge':      { title: 'PDF Birleştir', desc: 'Birden fazla PDF belgesini sürükleyip sıralayın ve tek dosyada birleştirin.' },
    'tab-organize':   { title: 'Sayfa Düzenleyici', desc: 'Sayfaları döndürün, yeniden sıralayın, silin veya seçili sayfaları ayıklayın.' },
    'tab-text':       { title: 'Metin & Görsel Ekle', desc: 'Tam Türkçe karakter desteğiyle metin veya görsel/imza yerleştirin.' },
    'tab-imza':       { title: 'Dijital İmza & Damga', desc: 'Kendi imzanızı çizin veya hazır damgalarla belgenizi onaylayın.' },
    'tab-convert':    { title: 'Dosya Dönüştürücü', desc: 'Yerel ve Bulut API motorlarıyla formatlar arası kusursuz dönüşüm yapın.' },
    'tab-guvenlik':   { title: 'Güvenlik & Şifreleme', desc: 'AES-256 ile belge kilitleyin veya parolalı PDF kilidini yerel olarak kırın.' },
    'tab-ai':         { title: 'AI Belge Asistanı', desc: 'Belgenizi yerel motor veya Gemini AI ile özetleyin ve analiz edin.' },
    'tab-gelismis':   { title: 'Gelişmiş Araçlar', desc: 'Filigran, sayfa numarası, PNG/ZIP dışa aktarım ve API anahtar ayarları.' },
    'tab-kilavuz':    { title: 'Kullanım Kılavuzu', desc: 'PDF Studio özelliklerine hızlı bakış ve temel ipuçları.' }
};

document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

        btn.classList.add('active');
        currentMode = btn.dataset.tab;
        document.getElementById(currentMode)?.classList.add('active');

        const meta = TOOL_METADATA[currentMode];
        if (meta) {
            const titleEl = document.getElementById('active-tool-title');
            const descEl = document.getElementById('active-tool-desc');
            if (titleEl) titleEl.textContent = meta.title;
            if (descEl) descEl.textContent = meta.desc;
        }

        const aiPanel = document.getElementById('ai-split-panel');
        if (aiPanel) aiPanel.style.display = currentMode === 'tab-ai' ? 'flex' : 'none';

        hideReadyState();
        gridWrapper.style.display = 'none';
        canvasWrapper.style.display = 'none';
        emptyState.style.display = 'none';

        // Always reset file-input defaults unless overridden below
        fileInputEl.accept = 'application/pdf';
        fileInputEl.multiple = false;

        if (currentMode === 'tab-kilavuz') {
            globalUploadWrapper.style.display = 'none';
            showReadyState('📖', 'PDF Studio Kullanım Kılavuzu', 'Sol menüdeki adımları inceleyebilir veya üstten herhangi bir araca geçerek belgenizle çalışmaya başlayabilirsiniz.');
            return;
        }

        globalUploadWrapper.style.display = 'block';

        if (currentMode === 'tab-merge') {
            fileInputEl.multiple = true;
            uploadLabelText.innerText = "PDF'leri Seç (Çoklu)";
            if (mergeFilesList.length === 0) {
                emptyState.style.display = 'flex';
            } else {
                showReadyState('📑', `${mergeFilesList.length} PDF Birleştirmeye Hazır`, 'Sol menüden dosyaların sırasını sürükleyip düzenleyebilir, ardından <b>"Tümünü Birleştir &amp; İndir"</b> butonuna basabilirsiniz.');
            }
        } else if (currentMode === 'tab-organize') {
            uploadLabelText.innerText = pdfjsDoc ? currentPdfFile.name : 'PDF Dosyası Seç';
            if (pdfjsDoc) {
                gridWrapper.style.display = 'grid';
                if (orgPagesState.length === 0) initOrganizeGrid();
            } else if (isCurrentPdfEncrypted && currentPdfFile) {
                showReadyState('🔒', currentPdfFile.name, 'Bu PDF şifre korumalı. Organize etmek için önce <b>Güvenlik</b> sekmesinden kilidini kaldırın.');
            } else {
                emptyState.style.display = 'flex';
            }
        } else if (currentMode === 'tab-convert') {
            updateConvertTabControls();
            if (convertActiveMode !== 'conv-img-to-pdf') {
                if (pdfjsDoc) {
                    canvasWrapper.style.display = 'block';
                    renderPage(pageNum);
                } else if (currentPdfFile) {
                    showReadyState('📄', currentPdfFile.name, 'Dosyanız dönüşüm için hazır. Sol menüden uygun aracı seçip <b>"İşlemi Başlat"</b> butonuna tıklayın.');
                } else {
                    emptyState.style.display = 'flex';
                }
            }
        } else if (currentMode === 'tab-guvenlik') {
            uploadLabelText.innerText = currentPdfFile && getFileExtension(currentPdfFile) === 'pdf' ? currentPdfFile.name : 'PDF Seç (İşlem İçin)';
            const secBtn = document.getElementById('security-execute-btn');
            if (secBtn) secBtn.disabled = !(currentPdfFile && getFileExtension(currentPdfFile) === 'pdf');

            if (pdfjsDoc) {
                canvasWrapper.style.display = 'block';
                renderPage(pageNum);
            } else if (isCurrentPdfEncrypted && currentPdfFile) {
                showReadyState('🔒', currentPdfFile.name, 'Şifreli PDF algılandı! Sol menüden <b>"Şifre Kilidini Kır"</b> seçeneğini seçip parolayı girerek kilidi kaldırabilirsiniz.');
            } else {
                emptyState.style.display = 'flex';
            }
        } else {
            // Redaksiyon, Metin/Görsel, İmza, Gelişmiş, AI
            const defaultLabel = currentMode === 'tab-ai' ? 'PDF Seç (AI Analiz)' : 'PDF Dosyası Seç';
            uploadLabelText.innerText = pdfjsDoc && currentPdfFile ? currentPdfFile.name : defaultLabel;

            if (pdfjsDoc) {
                canvasWrapper.style.display = 'block';
                renderPage(pageNum);
            } else if (isCurrentPdfEncrypted && currentPdfFile) {
                showReadyState('🔒', currentPdfFile.name, 'Bu PDF şifre korumalı. İşlem yapabilmek için önce <b>Güvenlik</b> sekmesinden şifresini kaldırın.');
            } else {
                emptyState.style.display = 'flex';
            }
        }
    });
});

// ============================================================
// FILE UPLOAD & GLOBAL DRAG-AND-DROP HANDLER
// ============================================================
async function handleIncomingFiles(files) {
    if (!files || !files.length) return;

    // Smart auto-route when dropping image files anywhere
    const allImages = files.every(f => f.type && f.type.startsWith('image/'));
    if (allImages) {
        selectedConvertImages = files;
        if (currentMode !== 'tab-convert') {
            switchToTab('tab-convert');
        }
        document.querySelectorAll('#tab-convert .convert-card').forEach(c => c.classList.remove('active'));
        document.getElementById('conv-img-to-pdf')?.classList.add('active');
        convertActiveMode = 'conv-img-to-pdf';
        updateConvertTabControls();
        showToast(`${files.length} adet görsel PDF'e dönüştürmeye hazır!`, 'success');
        return;
    }

    // Smart auto-route when dropping multiple PDFs outside Merge tab
    const pdfCount = files.filter(f => getFileExtension(f) === 'pdf').length;
    if (pdfCount > 1 && currentMode !== 'tab-merge') {
        switchToTab('tab-merge');
    }

    if (currentMode === 'tab-merge') {
        const pdfFiles = files.filter(f => getFileExtension(f) === 'pdf');
        if (pdfFiles.length === 0) {
            return showToast('Birleştirme için yalnızca PDF dosyaları seçebilirsiniz.', 'warning');
        }
        pdfFiles.forEach(file => {
            mergeFilesList.push({ id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, file, name: file.name });
        });
        renderMergeList();
        document.getElementById('download-merge-btn').disabled = false;
        showReadyState('📑', `${mergeFilesList.length} PDF Birleştirmeye Hazır`, 'Sol menüden dosyaların sırasını sürükleyip düzenleyebilir, ardından <b>"Tümünü Birleştir &amp; İndir"</b> butonuna basabilirsiniz.');
        return;
    }

    const file = files[0];
    const fileExt = getFileExtension(file);

    // Handle Office files (.docx/.xlsx/.pptx) — auto-switch to Convert tab if needed
    const officeMap = {
        docx: 'conv-docx-to-pdf', doc: 'conv-docx-to-pdf',
        xlsx: 'conv-xlsx-to-pdf', xls: 'conv-xlsx-to-pdf',
        pptx: 'conv-pptx-to-pdf', ppt: 'conv-pptx-to-pdf'
    };

    if (fileExt !== 'pdf') {
        if (officeMap[fileExt] || currentMode === 'tab-convert') {
            if (currentMode !== 'tab-convert') {
                switchToTab('tab-convert');
            }
            currentPdfFile = file;
            pdfjsDoc = null;
            isCurrentPdfEncrypted = false;
            fileName = extractBaseName(file.name);
            setPdfDependentButtons(false);
            const secBtn = document.getElementById('security-execute-btn');
            if (secBtn) secBtn.disabled = true;

            if (officeMap[fileExt]) {
                document.querySelectorAll('#tab-convert .convert-card').forEach(c => c.classList.remove('active'));
                const cardEl = document.getElementById(officeMap[fileExt]);
                if (cardEl) cardEl.classList.add('active');
                convertActiveMode = officeMap[fileExt];
            }

            updateConvertTabControls();
            showReadyState('📄', file.name, 'Dosyanız PDF\'e dönüştürülmeye hazır. Sol menüden <b>"İşlemi Başlat"</b> butonuna tıklayın.');
            showToast(`${file.name} yüklendi.`, 'success');
        } else {
            showToast('Bu sekmede yalnızca PDF belgesi yükleyebilirsiniz.', 'warning');
        }
        return;
    }

    // Load PDF file
    currentPdfFile = file;
    fileName = extractBaseName(file.name);
    isCurrentPdfEncrypted = false;
    uploadLabelText.innerText = file.name;

    topProgressBox.start();
    try {
        const arrBuf = await file.arrayBuffer();
        topProgressBox.update(40);
        const pdfData = new Uint8Array(arrBuf);
        pdfjsDoc = await pdfjsLib.getDocument({ data: pdfData }).promise;
        topProgressBox.update(75);

        // Reset per-document feature states
        pageNum = 1;
        redactions = {};
        textElements = {};
        imageElements = {};
        textTabHistory = {};
        activeImageIndex = null;
        orgPagesState = [];
        document.getElementById('org-restore-btn').disabled = true;

        setPdfDependentButtons(true);
        const secBtn = document.getElementById('security-execute-btn');
        if (secBtn) secBtn.disabled = false;

        document.getElementById('page-count').textContent = pdfjsDoc.numPages;
        document.getElementById('text-page-count').textContent = pdfjsDoc.numPages;

        if (currentMode === 'tab-convert') {
            if (['conv-docx-to-pdf', 'conv-xlsx-to-pdf', 'conv-pptx-to-pdf', 'conv-img-to-pdf'].includes(convertActiveMode)) {
                document.querySelectorAll('#tab-convert .convert-card').forEach(c => c.classList.remove('active'));
                document.getElementById('conv-pdf-to-txt')?.classList.add('active');
                convertActiveMode = 'conv-pdf-to-txt';
            }
            updateConvertTabControls();
        }

        hideReadyState();
        emptyState.style.display = 'none';

        if (currentMode === 'tab-organize') {
            canvasWrapper.style.display = 'none';
            gridWrapper.style.display = 'grid';
            await initOrganizeGrid();
        } else if (currentMode !== 'tab-kilavuz') {
            gridWrapper.style.display = 'none';
            canvasWrapper.style.display = 'block';
            await renderPage(pageNum);
        }

        topProgressBox.done();
        showToast(`${file.name} (${pdfjsDoc.numPages} sayfa) yüklendi.`, 'success');
    } catch (err) {
        topProgressBox.done();
        pdfjsDoc = null;
        setPdfDependentButtons(false);

        if (err && err.name === 'PasswordException') {
            isCurrentPdfEncrypted = true;
            const secBtn = document.getElementById('security-execute-btn');
            if (secBtn) secBtn.disabled = false;

            // Automatically highlight decrypt option in Security tab
            document.querySelectorAll('#tab-guvenlik .convert-card').forEach(c => c.classList.remove('active'));
            document.getElementById('sec-decrypt')?.classList.add('active');
            securityActiveMode = 'sec-decrypt';

            showReadyState('🔒', file.name, 'Bu PDF şifre korumalı! <b>Güvenlik</b> sekmesinden parolasını girerek kilidini yerel olarak kaldırabilirsiniz.');
            showToast('Şifreli PDF algılandı. Kilidi açmak için Güvenlik sekmesini kullanın.', 'warning');
            if (currentMode !== 'tab-guvenlik') {
                switchToTab('tab-guvenlik');
            }
        } else {
            currentPdfFile = null;
            uploadLabelText.innerText = 'PDF Dosyası Seç';
            console.error(err);
            showToast('PDF yüklenirken bir hata oluştu. Dosya bozuk olabilir.', 'error');
        }
    }
}

fileInputEl.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files);
    e.target.value = '';
    await handleIncomingFiles(files);
});

// Global Drag & Drop Support (ignores internal card drag-and-drop)
(function initGlobalDragDrop() {
    const overlay = document.getElementById('drop-overlay');
    if (!overlay) return;
    let dragCounter = 0;

    function isExternalFileDrag(e) {
        return e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    }

    window.addEventListener('dragenter', (e) => {
        if (!isExternalFileDrag(e)) return;
        e.preventDefault();
        dragCounter++;
        overlay.classList.add('visible');
    });

    window.addEventListener('dragover', (e) => {
        if (!isExternalFileDrag(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
    });

    window.addEventListener('dragleave', (e) => {
        if (!isExternalFileDrag(e)) return;
        e.preventDefault();
        dragCounter = Math.max(0, dragCounter - 1);
        if (dragCounter === 0) overlay.classList.remove('visible');
    });

    window.addEventListener('drop', async (e) => {
        if (!isExternalFileDrag(e)) return;
        e.preventDefault();
        dragCounter = 0;
        overlay.classList.remove('visible');
        const droppedFiles = Array.from(e.dataTransfer.files || []);
        if (droppedFiles.length) {
            await handleIncomingFiles(droppedFiles);
        }
    });
})();

// ============================================================
// RENDER SINGLE PAGE & NAVIGATION
// ============================================================
function renderPage(num) {
    if (!pdfjsDoc) return;
    pageRendering = true;
    pdfjsDoc.getPage(num).then((page) => {
        const viewport = page.getViewport({ scale });
        currentViewport = viewport;

        bgCanvas.width = intCanvas.width = viewport.width;
        bgCanvas.height = intCanvas.height = viewport.height;

        const renderTask = page.render({ canvasContext: ctxBg, viewport });
        renderTask.promise.then(() => {
            pageRendering = false;
            drawInteractiveLayer();
            updateUIButtons();

            if (pageNumPending !== null) {
                const next = pageNumPending;
                pageNumPending = null;
                renderPage(next);
            }
        });
    });

    document.getElementById('page-num').textContent = num;
    document.getElementById('text-page-num').textContent = num;
}

function queueRenderPage(num) {
    if (pageRendering) pageNumPending = num;
    else renderPage(num);
}

['prev-btn', 'text-prev-btn'].forEach(id => {
    document.getElementById(id)?.addEventListener('click', () => {
        if (!pdfjsDoc || pageNum <= 1) return;
        pageNum--;
        activeImageIndex = null;
        queueRenderPage(pageNum);
    });
});
['next-btn', 'text-next-btn'].forEach(id => {
    document.getElementById(id)?.addEventListener('click', () => {
        if (!pdfjsDoc || pageNum >= pdfjsDoc.numPages) return;
        pageNum++;
        activeImageIndex = null;
        queueRenderPage(pageNum);
    });
});

function updateUIButtons() {
    if (!pdfjsDoc) return;
    ['prev-btn', 'text-prev-btn'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.disabled = (pageNum <= 1);
    });
    ['next-btn', 'text-next-btn'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.disabled = (pageNum >= pdfjsDoc.numPages);
    });

    document.getElementById('undo-btn').disabled = !(redactions[pageNum] && redactions[pageNum].length > 0);
    const hasHistory = textTabHistory[pageNum] && textTabHistory[pageNum].length > 0;
    const textHas = textElements[pageNum] && textElements[pageNum].length > 0;
    const imgHas = imageElements[pageNum] && imageElements[pageNum].length > 0;
    document.getElementById('text-undo-btn').disabled = !(hasHistory || textHas || imgHas);
}

// ============================================================
// INTERACTIVE LAYER (REDACTION, TEXT, IMAGE, SIGNATURE)
// ============================================================
let actionState = 'none';
let startX = 0, startY = 0;
let activeImageIndex = null;
let activeImageDragType = 'none';
let dragStartX = 0, dragStartY = 0;
let originalImageState = null;

function drawInteractiveLayer() {
    ctxInt.clearRect(0, 0, intCanvas.width, intCanvas.height);

    if (currentMode === 'tab-redaksiyon' && redactions[pageNum]) {
        redactions[pageNum].forEach((r) => {
            ctxInt.fillStyle = '#000000';
            ctxInt.fillRect(r.x, r.y, r.w, r.h);
        });
    }

    if (currentMode === 'tab-text' || currentMode === 'tab-imza') {
        if (textElements[pageNum]) {
            textElements[pageNum].forEach(t => {
                ctxInt.fillStyle = t.color;
                // Scale font by canvas scale (1.5x) so preview matches exported PDF 1:1
                ctxInt.font = `600 ${t.size * scale}px 'Inter', sans-serif`;
                ctxInt.textBaseline = 'top';
                ctxInt.shadowColor = 'rgba(0,0,0,0.25)';
                ctxInt.shadowBlur = 2;
                ctxInt.fillText(t.text, t.x, t.y);
                ctxInt.shadowBlur = 0;
            });
        }
        if (imageElements[pageNum]) {
            imageElements[pageNum].forEach((imgObj, idx) => {
                ctxInt.drawImage(imgObj.imgElement, imgObj.x, imgObj.y, imgObj.width, imgObj.height);

                if (idx === activeImageIndex) {
                    ctxInt.strokeStyle = '#3b82f6';
                    ctxInt.lineWidth = 2;
                    ctxInt.setLineDash([5, 5]);
                    ctxInt.strokeRect(imgObj.x, imgObj.y, imgObj.width, imgObj.height);
                    ctxInt.setLineDash([]);

                    // Resize handle (bottom-right)
                    ctxInt.fillStyle = '#3b82f6';
                    ctxInt.fillRect(imgObj.x + imgObj.width - 7, imgObj.y + imgObj.height - 7, 14, 14);
                }
            });
        }
    }
}

function setAddMode(modeVal) {
    const radio = document.querySelector(`input[name="add-mode"][value="${modeVal}"]`);
    if (radio) radio.checked = true;
    document.getElementById('add-text-panel').style.display = modeVal === 'text' ? 'flex' : 'none';
    document.getElementById('add-image-panel').style.display = modeVal === 'image' ? 'block' : 'none';
}

document.querySelectorAll('input[name="add-mode"]').forEach(r => {
    r.addEventListener('change', (e) => setAddMode(e.target.value));
});

document.getElementById('add-image-input')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    pendingImageMime = file.type;
    const reader = new FileReader();
    reader.onload = (re) => {
        pendingImageData = re.target.result;
        document.getElementById('img-loaded-label').textContent = `${file.name} yüklendi. Sayfaya tıklayarak yerleştirin.`;
        showToast('Görsel hazır! PDF sayfasına tıklayın.', 'success');
    };
    reader.readAsDataURL(file);
});

intCanvas.addEventListener('mousedown', (e) => {
    if (!pdfjsDoc || e.button !== 0) return;
    const rect = intCanvas.getBoundingClientRect();
    const scX = intCanvas.width / rect.width;
    const scY = intCanvas.height / rect.height;
    startX = (e.clientX - rect.left) * scX;
    startY = (e.clientY - rect.top) * scY;

    if (currentMode === 'tab-redaksiyon') {
        actionState = 'drawing';
    } else if (currentMode === 'tab-text' || currentMode === 'tab-imza') {
        const currentX = startX;
        const currentY = startY;

        if (imageElements[pageNum] && imageElements[pageNum].length > 0) {
            // Check resize handle on active image
            if (activeImageIndex !== null && imageElements[pageNum][activeImageIndex]) {
                const img = imageElements[pageNum][activeImageIndex];
                if (currentX >= img.x + img.width - 16 && currentX <= img.x + img.width + 16 &&
                    currentY >= img.y + img.height - 16 && currentY <= img.y + img.height + 16) {
                    actionState = 'image-manipulation';
                    activeImageDragType = 'resize';
                    dragStartX = currentX;
                    dragStartY = currentY;
                    originalImageState = { w: img.width, h: img.height };
                    return;
                }
            }
            // Check click inside existing image to move
            for (let i = imageElements[pageNum].length - 1; i >= 0; i--) {
                const img = imageElements[pageNum][i];
                if (currentX >= img.x && currentX <= img.x + img.width && currentY >= img.y && currentY <= img.y + img.height) {
                    activeImageIndex = i;
                    actionState = 'image-manipulation';
                    activeImageDragType = 'move';
                    dragStartX = currentX;
                    dragStartY = currentY;
                    originalImageState = { x: img.x, y: img.y };
                    drawInteractiveLayer();
                    return;
                }
            }
            if (activeImageIndex !== null) {
                activeImageIndex = null;
                drawInteractiveLayer();
            }
        }

        const mode = currentMode === 'tab-imza' ? 'image' : document.querySelector('input[name="add-mode"]:checked').value;
        if (mode === 'text') {
            const txt = document.getElementById('add-text-input').value;
            const clr = document.getElementById('add-text-color').value;
            const sz = Math.max(8, Math.min(150, parseInt(document.getElementById('add-text-size').value, 10) || 24));

            if (!txt.trim()) return showToast('Lütfen eklenecek metni girin.', 'warning');

            if (!textElements[pageNum]) textElements[pageNum] = [];
            if (!textTabHistory[pageNum]) textTabHistory[pageNum] = [];
            textElements[pageNum].push({
                x: startX, y: startY, text: txt, color: clr, size: sz,
                vw: currentViewport.width, vh: currentViewport.height
            });
            textTabHistory[pageNum].push('text');
            drawInteractiveLayer();
            updateUIButtons();
        } else {
            if (!pendingImageData) return showToast('Lütfen önce bir resim seçin veya İmza sekmesinden imza/damga kaydedin.', 'warning');
            const pct = (parseInt(document.getElementById('add-image-size').value, 10) || 25) / 100;
            const nativeImg = new Image();
            nativeImg.onload = () => {
                const drawW = currentViewport.width * pct;
                const ratio = nativeImg.height / nativeImg.width;
                const drawH = drawW * ratio;
                if (!imageElements[pageNum]) imageElements[pageNum] = [];
                if (!textTabHistory[pageNum]) textTabHistory[pageNum] = [];
                imageElements[pageNum].push({
                    x: startX - drawW / 2,
                    y: startY - drawH / 2,
                    dataUrl: pendingImageData,
                    mime: pendingImageMime || 'image/png',
                    width: drawW,
                    height: drawH,
                    vw: currentViewport.width,
                    vh: currentViewport.height,
                    imgElement: nativeImg
                });
                textTabHistory[pageNum].push('image');
                activeImageIndex = imageElements[pageNum].length - 1;
                drawInteractiveLayer();
                updateUIButtons();
            };
            nativeImg.src = pendingImageData;
        }
    }
});

intCanvas.addEventListener('mousemove', (e) => {
    if (actionState === 'none') return;
    const rect = intCanvas.getBoundingClientRect();
    const scX = intCanvas.width / rect.width;
    const scY = intCanvas.height / rect.height;
    const currentX = (e.clientX - rect.left) * scX;
    const currentY = (e.clientY - rect.top) * scY;

    if (currentMode === 'tab-redaksiyon' && actionState === 'drawing') {
        drawInteractiveLayer();
        ctxInt.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctxInt.fillRect(startX, startY, currentX - startX, currentY - startY);
    } else if ((currentMode === 'tab-text' || currentMode === 'tab-imza') && actionState === 'image-manipulation') {
        const deltaX = currentX - dragStartX;
        const deltaY = currentY - dragStartY;

        if (activeImageIndex !== null && imageElements[pageNum] && imageElements[pageNum][activeImageIndex]) {
            const img = imageElements[pageNum][activeImageIndex];
            if (activeImageDragType === 'move') {
                img.x = originalImageState.x + deltaX;
                img.y = originalImageState.y + deltaY;
            } else if (activeImageDragType === 'resize') {
                const ratio = img.imgElement.height / img.imgElement.width;
                const newWidth = Math.max(30, originalImageState.w + deltaX);
                img.width = newWidth;
                img.height = newWidth * ratio;
            }
            drawInteractiveLayer();
        }
    }
});

function finishCanvasAction(e) {
    if (actionState === 'none') return;
    const rect = intCanvas.getBoundingClientRect();
    const scX = intCanvas.width / rect.width;
    const scY = intCanvas.height / rect.height;
    const currentX = Math.max(0, Math.min(intCanvas.width, (e.clientX - rect.left) * scX));
    const currentY = Math.max(0, Math.min(intCanvas.height, (e.clientY - rect.top) * scY));

    if (currentMode === 'tab-redaksiyon' && actionState === 'drawing') {
        const x = Math.min(startX, currentX);
        const y = Math.min(startY, currentY);
        const w = Math.abs(currentX - startX);
        const h = Math.abs(currentY - startY);

        if (w > 8 && h > 8) {
            if (!redactions[pageNum]) redactions[pageNum] = [];
            redactions[pageNum].push({ x, y, w, h, vw: currentViewport.width, vh: currentViewport.height });
        }
        actionState = 'none';
        drawInteractiveLayer();
        updateUIButtons();
    } else if (actionState === 'image-manipulation') {
        actionState = 'none';
        activeImageDragType = 'none';
    }
}

window.addEventListener('mouseup', finishCanvasAction);

// Delete objects via Right Click
intCanvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (!pdfjsDoc) return;
    const rect = intCanvas.getBoundingClientRect();
    const currentX = (e.clientX - rect.left) * (intCanvas.width / rect.width);
    const currentY = (e.clientY - rect.top) * (intCanvas.height / rect.height);

    if (currentMode === 'tab-redaksiyon' && redactions[pageNum]) {
        for (let i = redactions[pageNum].length - 1; i >= 0; i--) {
            const r = redactions[pageNum][i];
            if (currentX >= r.x && currentX <= r.x + r.w && currentY >= r.y && currentY <= r.y + r.h) {
                redactions[pageNum].splice(i, 1);
                break;
            }
        }
    } else if (currentMode === 'tab-text' || currentMode === 'tab-imza') {
        let deleted = false;
        if (imageElements[pageNum]) {
            for (let i = imageElements[pageNum].length - 1; i >= 0; i--) {
                const img = imageElements[pageNum][i];
                if (currentX >= img.x && currentX <= img.x + img.width && currentY >= img.y && currentY <= img.y + img.height) {
                    imageElements[pageNum].splice(i, 1);
                    activeImageIndex = null;
                    deleted = true;
                    break;
                }
            }
        }
        if (!deleted && textElements[pageNum]) {
            for (let i = textElements[pageNum].length - 1; i >= 0; i--) {
                const t = textElements[pageNum][i];
                ctxInt.font = `600 ${t.size * scale}px 'Inter', sans-serif`;
                const w = ctxInt.measureText(t.text).width;
                const h = t.size * scale * 1.2;
                if (currentX >= t.x && currentX <= t.x + w && currentY >= t.y && currentY <= t.y + h) {
                    textElements[pageNum].splice(i, 1);
                    break;
                }
            }
        }
    }
    drawInteractiveLayer();
    updateUIButtons();
});

// Undo Buttons
document.getElementById('undo-btn').addEventListener('click', () => {
    if (redactions[pageNum] && redactions[pageNum].length > 0) {
        redactions[pageNum].pop();
    }
    drawInteractiveLayer();
    updateUIButtons();
});

document.getElementById('text-undo-btn').addEventListener('click', () => {
    const hist = textTabHistory[pageNum];
    if (hist && hist.length > 0) {
        const lastType = hist.pop();
        if (lastType === 'text' && textElements[pageNum]?.length) {
            textElements[pageNum].pop();
        } else if (lastType === 'image' && imageElements[pageNum]?.length) {
            imageElements[pageNum].pop();
            activeImageIndex = null;
        }
    } else if (imageElements[pageNum]?.length) {
        imageElements[pageNum].pop();
        activeImageIndex = null;
    } else if (textElements[pageNum]?.length) {
        textElements[pageNum].pop();
    }
    drawInteractiveLayer();
    updateUIButtons();
});

// ============================================================
// OCR & AKILLI KVKK REDAKSİYON (SATIR + KELİME BAZLI)
// ============================================================
document.getElementById('auto-redact-btn').addEventListener('click', async () => {
    if (!pdfjsDoc) return showToast('Lütfen önce bir PDF dosyası yükleyin.', 'warning');
    const btn = document.getElementById('auto-redact-btn');
    const ogBtnText = btn.innerHTML;
    btn.innerHTML = `${spinLoader} Hazırlanıyor...`;
    btn.disabled = true;

    try {
        const { Tesseract } = window;
        if (!Tesseract) throw new Error('Tesseract OCR kütüphanesi yüklenemedi.');

        const keywordsInput = document.getElementById('search-names').value;
        const keywords = keywordsInput.trim()
            ? keywordsInput.toLocaleLowerCase('tr-TR').split(',').map(s => s.trim()).filter(s => s.length > 1)
            : [];

        const regexPatterns = [];
        if (document.getElementById('kvkk-tc').checked) regexPatterns.push(/\b[1-9][0-9]{10}\b/g);
        if (document.getElementById('kvkk-iban').checked) regexPatterns.push(/\bTR\s?\d{2}(?:\s?[A-Z0-9]{4}){5}\s?[A-Z0-9]{2}\b/gi);
        if (document.getElementById('kvkk-phone').checked) regexPatterns.push(/(?:\+90|0)?\s?5\d{2}[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}\b/g);
        if (document.getElementById('kvkk-email').checked) regexPatterns.push(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/gi);
        if (document.getElementById('kvkk-date').checked) regexPatterns.push(/\b\d{1,2}[./\-]\d{1,2}[./\-]\d{2,4}\b/g);

        if (!keywords.length && !regexPatterns.length) {
            showToast('Lütfen aranacak kelime girin veya en az bir KVKK tespiti seçin.', 'warning');
            return;
        }

        const padX = parseInt(document.getElementById('opt-w').value, 10) || 0;
        const padY = parseInt(document.getElementById('opt-h').value, 10) || 0;
        const offsetY = parseInt(document.getElementById('opt-y').value, 10) || 0;

        let totalMatches = 0;
        topProgressBox.start();

        for (let i = 1; i <= pdfjsDoc.numPages; i++) {
            btn.innerHTML = `${spinLoader} Sayfa ${i} / ${pdfjsDoc.numPages} Taranıyor...`;
            topProgressBox.update(Math.round((i / pdfjsDoc.numPages) * 90));

            const page = await pdfjsDoc.getPage(i);
            const vp = page.getViewport({ scale });
            const cv = document.createElement('canvas');
            cv.width = vp.width;
            cv.height = vp.height;
            await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;

            const result = await Tesseract.recognize(cv, 'tur', { logger: () => {} });
            const lines = result.data.lines || [];

            for (const line of lines) {
                const words = line.words || [];
                if (!words.length) continue;

                // Build line text with exact character ranges per word
                let lineText = '';
                const spans = [];
                for (const w of words) {
                    if (!w.text) continue;
                    const start = lineText.length;
                    lineText += w.text;
                    const end = lineText.length;
                    spans.push({ start, end, bbox: w.bbox });
                    lineText += ' ';
                }

                const matchedRanges = [];

                // Match multi-word & single-word regexes on full line
                for (const rx of regexPatterns) {
                    rx.lastIndex = 0;
                    let m;
                    while ((m = rx.exec(lineText)) !== null) {
                        matchedRanges.push([m.index, m.index + m[0].length]);
                        if (m.index === rx.lastIndex) rx.lastIndex++;
                    }
                }

                // Match manual keywords (supports multi-word phrases too)
                const lowerLine = lineText.toLocaleLowerCase('tr-TR');
                for (const kw of keywords) {
                    let pos = 0;
                    while ((pos = lowerLine.indexOf(kw, pos)) !== -1) {
                        matchedRanges.push([pos, pos + kw.length]);
                        pos += kw.length;
                    }
                }

                // Convert character spans to union bounding boxes
                for (const [mStart, mEnd] of matchedRanges) {
                    const hitWords = spans.filter(s => s.end > mStart && s.start < mEnd);
                    if (!hitWords.length) continue;

                    const minX0 = Math.min(...hitWords.map(s => s.bbox.x0));
                    const minY0 = Math.min(...hitWords.map(s => s.bbox.y0));
                    const maxX1 = Math.max(...hitWords.map(s => s.bbox.x1));
                    const maxY1 = Math.max(...hitWords.map(s => s.bbox.y1));

                    if (!redactions[i]) redactions[i] = [];
                    redactions[i].push({
                        x: Math.max(0, minX0 - padX),
                        y: Math.max(0, minY0 - padY + offsetY),
                        w: (maxX1 - minX0) + padX * 2,
                        h: (maxY1 - minY0) + padY * 2,
                        vw: vp.width,
                        vh: vp.height
                    });
                    totalMatches++;
                }
            }
        }

        topProgressBox.done();
        if (totalMatches > 0) {
            drawInteractiveLayer();
            updateUIButtons();
            showToast(`OCR taraması tamamlandı: ${totalMatches} hassas alan işaretlendi!`, 'success');
        } else {
            showToast('Eşleşme bulunamadı. Anahtar kelimeleri veya KVKK filtrelerini kontrol edin.', 'warning');
        }
    } catch (err) {
        topProgressBox.done();
        console.error(err);
        showToast(`Tarama hatası: ${err.message}`, 'error');
    } finally {
        btn.innerHTML = ogBtnText;
        btn.disabled = false;
    }
});

// ============================================================
// MERGE TAB LOGIC
// ============================================================
function renderMergeList() {
    const cont = document.getElementById('merge-list-container');
    cont.innerHTML = '';

    mergeFilesList.forEach((item, index) => {
        const el = document.createElement('div');
        el.className = 'merge-item';
        el.draggable = true;

        const handle = document.createElement('div');
        handle.className = 'drag-handle';
        handle.textContent = '≡';

        const nameEl = document.createElement('div');
        nameEl.className = 'file-name';
        nameEl.title = item.name;
        nameEl.textContent = `${index + 1}. ${item.name}`;

        const removeBtn = document.createElement('button');
        removeBtn.className = 'remove-file';
        removeBtn.type = 'button';
        removeBtn.textContent = 'Sil';
        removeBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            removeMergeItem(item.id);
        });

        el.appendChild(handle);
        el.appendChild(nameEl);
        el.appendChild(removeBtn);

        el.addEventListener('dragstart', (e) => {
            e.dataTransfer.setData('text/plain', String(index));
            setTimeout(() => { el.style.opacity = '0.45'; }, 0);
        });
        el.addEventListener('dragover', (e) => {
            e.preventDefault();
            el.style.borderColor = '#3b82f6';
        });
        el.addEventListener('dragleave', () => {
            el.style.borderColor = '';
        });
        el.addEventListener('drop', (e) => {
            e.preventDefault();
            el.style.borderColor = '';
            const fromIndex = parseInt(e.dataTransfer.getData('text/plain'), 10);
            if (!isNaN(fromIndex) && fromIndex !== index) {
                const [moved] = mergeFilesList.splice(fromIndex, 1);
                mergeFilesList.splice(index, 0, moved);
                renderMergeList();
            }
        });
        el.addEventListener('dragend', () => {
            el.style.opacity = '1';
            el.style.borderColor = '';
        });

        cont.appendChild(el);
    });
}

function removeMergeItem(id) {
    mergeFilesList = mergeFilesList.filter(i => String(i.id) !== String(id));
    renderMergeList();
    if (mergeFilesList.length === 0) {
        hideReadyState();
        emptyState.style.display = 'flex';
        document.getElementById('download-merge-btn').disabled = true;
    } else {
        showReadyState('📑', `${mergeFilesList.length} PDF Birleştirmeye Hazır`, 'Sol menüden dosyaların sırasını sürükleyip düzenleyebilir, ardından <b>"Tümünü Birleştir &amp; İndir"</b> butonuna basabilirsiniz.');
    }
}
window.removeMergeItem = removeMergeItem;

document.getElementById('download-merge-btn').addEventListener('click', async () => {
    if (mergeFilesList.length === 0) return;
    const btn = document.getElementById('download-merge-btn');
    const og = btn.innerHTML;
    btn.innerHTML = `${spinLoader} Birleştiriliyor...`;
    btn.disabled = true;
    topProgressBox.start();

    try {
        const { PDFDocument } = PDFLib;
        const mergedPdf = await PDFDocument.create();

        for (let idx = 0; idx < mergeFilesList.length; idx++) {
            const item = mergeFilesList[idx];
            topProgressBox.update(Math.round(((idx + 1) / mergeFilesList.length) * 85));
            const arr = await item.file.arrayBuffer();
            const doc = await PDFDocument.load(arr);
            const copiedPages = await mergedPdf.copyPages(doc, doc.getPageIndices());
            copiedPages.forEach(page => mergedPdf.addPage(page));
        }

        const bytes = await mergedPdf.save();
        triggerDownload(bytes, 'Birlestirilmis_Dosya.pdf');
        topProgressBox.done();
        showToast(`${mergeFilesList.length} PDF başarıyla birleştirildi!`, 'success');
    } catch (e) {
        topProgressBox.done();
        console.error(e);
        showToast('Birleştirme sırasında hata oluştu. Şifreli bir PDF eklenmiş olabilir.', 'error');
    } finally {
        btn.innerHTML = og;
        btn.disabled = mergeFilesList.length === 0;
    }
});

// ============================================================
// ORGANIZE TAB LOGIC
// ============================================================
async function initOrganizeGrid() {
    if (!pdfjsDoc) return;
    gridWrapper.innerHTML = '';
    orgPagesState = [];
    document.getElementById('org-restore-btn').disabled = true;

    for (let i = 1; i <= pdfjsDoc.numPages; i++) {
        orgPagesState.push({ pageNum: i, originalIdx: i - 1, selected: false, rotation: 0, deleted: false });

        const card = document.createElement('div');
        card.className = 'page-thumbnail-card';
        card.id = `org-card-${i}`;
        card.draggable = true;
        card.dataset.idx = String(i - 1);

        const canvas = document.createElement('canvas');
        const page = await pdfjsDoc.getPage(i);
        const vp = page.getViewport({ scale: 0.35 });
        canvas.width = vp.width;
        canvas.height = vp.height;
        await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;

        const label = document.createElement('div');
        label.className = 'page-label';
        label.textContent = `Sayfa ${i}`;

        card.appendChild(canvas);
        card.appendChild(label);

        card.addEventListener('click', () => {
            const state = orgPagesState.find(s => s.originalIdx === parseInt(card.dataset.idx, 10));
            if (state && !state.deleted) {
                state.selected = !state.selected;
                card.classList.toggle('selected', state.selected);
            }
        });

        card.addEventListener('dragstart', (e) => {
            e.dataTransfer.setData('text/plain', card.dataset.idx);
            setTimeout(() => { card.style.opacity = '0.45'; }, 0);
        });
        card.addEventListener('dragover', (e) => {
            e.preventDefault();
            card.style.borderColor = '#3b82f6';
        });
        card.addEventListener('dragleave', () => {
            card.style.borderColor = '';
        });
        card.addEventListener('drop', (e) => {
            e.preventDefault();
            card.style.borderColor = '';
            const fromIdx = parseInt(e.dataTransfer.getData('text/plain'), 10);
            const toIdx = parseInt(card.dataset.idx, 10);
            if (!isNaN(fromIdx) && fromIdx !== toIdx) {
                const fromArrIdx = orgPagesState.findIndex(s => s.originalIdx === fromIdx);
                const toArrIdx = orgPagesState.findIndex(s => s.originalIdx === toIdx);
                if (fromArrIdx !== -1 && toArrIdx !== -1) {
                    const [movedItem] = orgPagesState.splice(fromArrIdx, 1);
                    orgPagesState.splice(toArrIdx, 0, movedItem);
                    orgPagesState.forEach(st => {
                        const c = document.getElementById(`org-card-${st.originalIdx + 1}`);
                        if (c) gridWrapper.appendChild(c);
                    });
                }
            }
        });
        card.addEventListener('dragend', () => {
            document.querySelectorAll('.page-thumbnail-card').forEach(c => {
                c.style.opacity = '1';
                c.style.borderColor = '';
            });
        });

        gridWrapper.appendChild(card);
    }
}

document.getElementById('org-sel-all').addEventListener('click', () => {
    orgPagesState.forEach(st => {
        if (!st.deleted) {
            st.selected = true;
            document.getElementById(`org-card-${st.originalIdx + 1}`)?.classList.add('selected');
        }
    });
});

document.getElementById('org-sel-none').addEventListener('click', () => {
    orgPagesState.forEach(st => {
        st.selected = false;
        document.getElementById(`org-card-${st.originalIdx + 1}`)?.classList.remove('selected');
    });
});

document.getElementById('org-rotate-btn').addEventListener('click', () => {
    let count = 0;
    orgPagesState.forEach((st) => {
        if (st.selected && !st.deleted) {
            st.rotation = (st.rotation + 90) % 360;
            const canvas = document.getElementById(`org-card-${st.originalIdx + 1}`)?.querySelector('canvas');
            if (canvas) canvas.style.transform = `rotate(${st.rotation}deg)`;
            count++;
        }
    });
    if (count === 0) showToast('Lütfen döndürmek için en az bir sayfa seçin.', 'warning');
});

document.getElementById('org-delete-btn').addEventListener('click', () => {
    let count = 0;
    orgPagesState.forEach((st) => {
        if (st.selected && !st.deleted) {
            st.deleted = true;
            st.selected = false;
            const card = document.getElementById(`org-card-${st.originalIdx + 1}`);
            if (card) {
                card.style.display = 'none';
                card.classList.remove('selected');
            }
            count++;
        }
    });
    if (count > 0) {
        document.getElementById('org-restore-btn').disabled = false;
        showToast(`${count} sayfa gizlendi (Yeni PDF'e dahil edilmeyecek).`, 'success');
    } else {
        showToast('Lütfen silmek için en az bir sayfa seçin.', 'warning');
    }
});

document.getElementById('org-restore-btn').addEventListener('click', () => {
    orgPagesState.forEach((st) => {
        if (st.deleted) {
            st.deleted = false;
            const card = document.getElementById(`org-card-${st.originalIdx + 1}`);
            if (card) card.style.display = 'flex';
        }
    });
    document.getElementById('org-restore-btn').disabled = true;
    showToast('Silinen tüm sayfalar geri getirildi.', 'success');
});

document.getElementById('download-org-btn').addEventListener('click', async () => {
    if (!currentPdfFile || !pdfjsDoc) return;
    const btn = document.getElementById('download-org-btn');
    const og = btn.innerHTML;
    btn.innerHTML = `${spinLoader} İşleniyor...`;
    btn.disabled = true;

    try {
        const { PDFDocument, degrees } = PDFLib;
        const outDoc = await PDFDocument.create();
        const arr = await currentPdfFile.arrayBuffer();
        const srcDoc = await PDFDocument.load(arr);

        const selectedPages = orgPagesState.filter(s => s.selected && !s.deleted);
        const pagesToProcess = selectedPages.length > 0 ? selectedPages : orgPagesState.filter(s => !s.deleted);

        if (pagesToProcess.length === 0) {
            showToast('İşlenecek sayfa kalmadı! Silinen sayfaları geri alabilirsiniz.', 'warning');
            return;
        }

        const toCopy = pagesToProcess.map(s => s.pageNum - 1);
        const copied = await outDoc.copyPages(srcDoc, toCopy);

        pagesToProcess.forEach((st, idx) => {
            const page = copied[idx];
            if (st.rotation !== 0) {
                page.setRotation(degrees((page.getRotation().angle + st.rotation) % 360));
            }
            outDoc.addPage(page);
        });

        const bytes = await outDoc.save();
        triggerDownload(bytes, `${fileName}_Duzenli.pdf`);
        showToast('Düzenlenen PDF indirildi!', 'success');
    } catch (e) {
        console.error(e);
        showToast(`Organize hatası: ${e.message}`, 'error');
    } finally {
        btn.innerHTML = og;
        btn.disabled = false;
    }
});

// ============================================================
// DOWNLOADING: REDACT, TEXT/IMAGE & ADVANCED
// ============================================================
document.getElementById('download-redact-btn').addEventListener('click', () => processAndDownloadDoc('redact'));
document.getElementById('download-text-btn').addEventListener('click', () => processAndDownloadDoc('text'));

async function processAndDownloadDoc(mode) {
    if (!currentPdfFile || !pdfjsDoc) return showToast('Lütfen önce bir PDF yükleyin.', 'warning');
    const btnId = mode === 'redact' ? 'download-redact-btn' : 'download-text-btn';
    const btn = document.getElementById(btnId);
    const og = btn.innerHTML;
    btn.innerHTML = `${spinLoader} İşleniyor...`;
    btn.disabled = true;
    topProgressBox.start();

    try {
        const { PDFDocument, rgb } = PDFLib;
        const arr = await currentPdfFile.arrayBuffer();
        const srcDoc = await PDFDocument.load(arr);

        if (mode === 'redact') {
            const realRedact = document.getElementById('real-redact-check')?.checked ?? true;
            const totalRedactedPages = Object.values(redactions).filter(arrR => arrR && arrR.length > 0).length;

            if (totalRedactedPages === 0) {
                showToast('Herhangi bir redaksiyon kutusu çizilmedi.', 'warning');
                topProgressBox.done();
                return;
            }

            if (realRedact) {
                // True KVKK redaction: rasterize redacted pages so hidden text cannot be copied!
                const outDoc = await PDFDocument.create();
                const srcPages = srcDoc.getPages();

                for (let i = 0; i < srcPages.length; i++) {
                    const pNum = i + 1;
                    topProgressBox.update(Math.round((pNum / srcPages.length) * 90));
                    const pageRects = redactions[pNum];

                    if (pageRects && pageRects.length > 0) {
                        const pdfPage = await pdfjsDoc.getPage(pNum);
                        const renderScale = 2.0;
                        const vp = pdfPage.getViewport({ scale: renderScale });
                        const cv = document.createElement('canvas');
                        cv.width = vp.width;
                        cv.height = vp.height;
                        const ctx = cv.getContext('2d');
                        await pdfPage.render({ canvasContext: ctx, viewport: vp }).promise;

                        ctx.fillStyle = '#000000';
                        pageRects.forEach(r => {
                            const sx = cv.width / r.vw;
                            const sy = cv.height / r.vh;
                            ctx.fillRect(r.x * sx, r.y * sy, r.w * sx, r.h * sy);
                        });

                        const pngBytes = dataUrlToUint8Array(cv.toDataURL('image/png'));
                        const embeddedImg = await outDoc.embedPng(pngBytes);
                        const origSize = srcPages[i].getSize();
                        const newPage = outDoc.addPage([origSize.width, origSize.height]);
                        newPage.drawImage(embeddedImg, { x: 0, y: 0, width: origSize.width, height: origSize.height });
                    } else {
                        const [copiedPage] = await outDoc.copyPages(srcDoc, [i]);
                        outDoc.addPage(copiedPage);
                    }
                }

                const bytes = await outDoc.save();
                triggerDownload(bytes, `${fileName}_Redakte.pdf`);
                showToast('Kalıcı KVKK redaksiyonu tamamlandı! Alt metin yok edildi.', 'success');
            } else {
                // Fast vector overlay mode
                const pages = srcDoc.getPages();
                for (const [pNum, rects] of Object.entries(redactions)) {
                    const page = pages[parseInt(pNum, 10) - 1];
                    if (!page || !rects?.length) continue;
                    const { width, height } = page.getSize();
                    rects.forEach(r => {
                        page.drawRectangle({
                            x: r.x * (width / r.vw),
                            y: height - ((r.y + r.h) * (height / r.vh)),
                            width: r.w * (width / r.vw),
                            height: r.h * (height / r.vh),
                            color: rgb(0, 0, 0)
                        });
                    });
                }
                const bytes = await srcDoc.save();
                triggerDownload(bytes, `${fileName}_Redakte.pdf`);
                showToast('Redaksiyon tamamlandı ve indirildi!', 'success');
            }
        } else if (mode === 'text') {
            const pages = srcDoc.getPages();
            const hasTexts = Object.values(textElements).some(arrT => arrT && arrT.length > 0);
            const hasImages = Object.values(imageElements).some(arrI => arrI && arrI.length > 0);

            if (!hasTexts && !hasImages) {
                showToast('Henüz sayfaya herhangi bir metin veya görsel eklemediniz.', 'warning');
                topProgressBox.done();
                return;
            }

            const unicodeFont = hasTexts ? await getEmbeddedUnicodeFont(srcDoc) : null;
            topProgressBox.update(45);

            for (const [pNum, texts] of Object.entries(textElements)) {
                const page = pages[parseInt(pNum, 10) - 1];
                if (!page || !texts?.length) continue;
                const { width, height } = page.getSize();

                for (const t of texts) {
                    await drawTextOnPdfPage(srcDoc, page, unicodeFont, t.text, {
                        x: t.x * (width / t.vw),
                        y: height - (t.y * (height / t.vh)) - t.size * 0.88,
                        size: t.size,
                        colorHex: t.color
                    });
                }
            }

            topProgressBox.update(75);
            for (const [pNum, imgs] of Object.entries(imageElements)) {
                const page = pages[parseInt(pNum, 10) - 1];
                if (!page || !imgs?.length) continue;
                const { width, height } = page.getSize();

                for (const imgObj of imgs) {
                    try {
                        const bytes = dataUrlToUint8Array(imgObj.dataUrl);
                        const pdfImage = imgObj.mime === 'image/png'
                            ? await srcDoc.embedPng(bytes)
                            : await srcDoc.embedJpg(bytes);

                        page.drawImage(pdfImage, {
                            x: imgObj.x * (width / imgObj.vw),
                            y: height - ((imgObj.y + imgObj.height) * (height / imgObj.vh)),
                            width: imgObj.width * (width / imgObj.vw),
                            height: imgObj.height * (height / imgObj.vh)
                        });
                    } catch (er) {
                        console.error('Image embed error:', er);
                    }
                }
            }

            const bytes = await srcDoc.save();
            triggerDownload(bytes, `${fileName}_Duzenlenmis.pdf`);
            showToast('Metin/Görsel değişiklikleri PDF\'e işlendi!', 'success');
        }
        topProgressBox.done();
    } catch (e) {
        topProgressBox.done();
        console.error(e);
        showToast(`İşlem hatası: ${e.message}`, 'error');
    } finally {
        btn.innerHTML = og;
        btn.disabled = false;
    }
}

document.getElementById('download-advanced-btn')?.addEventListener('click', async () => {
    if (!currentPdfFile || !pdfjsDoc) return showToast('Lütfen önce bir PDF yükleyin.', 'warning');

    const watermarkTxt = document.getElementById('watermark-text').value.trim();
    const watermarkOpacity = parseFloat(document.getElementById('watermark-opacity').value) || 0.3;
    const addPageNumbers = document.getElementById('page-numbers-check').checked;

    if (!watermarkTxt && !addPageNumbers) {
        return showToast('Lütfen bir filigran metni girin veya sayfa numarası seçeneğini işaretleyin.', 'warning');
    }

    const btn = document.getElementById('download-advanced-btn');
    const og = btn.innerHTML;
    btn.innerHTML = `${spinLoader} İşleniyor...`;
    btn.disabled = true;
    topProgressBox.start();

    try {
        const { PDFDocument } = PDFLib;
        const arr = await currentPdfFile.arrayBuffer();
        const doc = await PDFDocument.load(arr);
        const pages = doc.getPages();
        const unicodeFont = await getEmbeddedUnicodeFont(doc);

        for (let i = 0; i < pages.length; i++) {
            topProgressBox.update(Math.round(((i + 1) / pages.length) * 90));
            const page = pages[i];
            const { width, height } = page.getSize();

            if (watermarkTxt) {
                const fontSize = Math.max(24, Math.min(64, Math.floor((width * 0.9) / Math.max(4, watermarkTxt.length * 0.65))));
                await drawTextOnPdfPage(doc, page, unicodeFont, watermarkTxt, {
                    x: width / 2,
                    y: height / 2,
                    size: fontSize,
                    colorHex: '#808080',
                    opacity: watermarkOpacity,
                    rotateDeg: 45,
                    centered: true
                });
            }

            if (addPageNumbers) {
                const pageText = `${i + 1} / ${pages.length}`;
                await drawTextOnPdfPage(doc, page, unicodeFont, pageText, {
                    x: width - 65,
                    y: 28,
                    size: 13,
                    colorHex: '#333333'
                });
            }
        }

        const bytes = await doc.save();
        triggerDownload(bytes, `${fileName}_Filigranli.pdf`);
        topProgressBox.done();
        showToast('Gelişmiş değişiklikler başarıyla uygulandı!', 'success');
    } catch (e) {
        topProgressBox.done();
        console.error(e);
        showToast(`Hata: ${e.message}`, 'error');
    } finally {
        btn.innerHTML = og;
        btn.disabled = false;
    }
});

document.getElementById('download-zip-btn')?.addEventListener('click', async () => {
    if (!pdfjsDoc) return showToast('Lütfen önce bir PDF yükleyin.', 'warning');
    const btn = document.getElementById('download-zip-btn');
    const og = btn.innerHTML;
    btn.innerHTML = `${spinLoader} Hazırlanıyor...`;
    btn.disabled = true;
    topProgressBox.start();

    try {
        const zip = new JSZip();
        for (let i = 1; i <= pdfjsDoc.numPages; i++) {
            btn.innerHTML = `${spinLoader} Sayfa ${i} / ${pdfjsDoc.numPages}...`;
            topProgressBox.update(Math.round((i / pdfjsDoc.numPages) * 85));
            const page = await pdfjsDoc.getPage(i);
            const vp = page.getViewport({ scale: 2.0 });
            const cv = document.createElement('canvas');
            cv.width = vp.width;
            cv.height = vp.height;
            await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;

            const dataStr = cv.toDataURL('image/png').split(',')[1];
            zip.file(`Sayfa_${i}.png`, dataStr, { base64: true });
        }
        btn.innerHTML = `${spinLoader} ZIP Paketleniyor...`;
        const content = await zip.generateAsync({ type: 'blob' });
        triggerDownload(content, `${fileName}_Resimler.zip`, 'application/zip');
        topProgressBox.done();
        showToast('Tüm sayfalar ZIP olarak indirildi!', 'success');
    } catch (err) {
        topProgressBox.done();
        console.error(err);
        showToast('ZIP dışa aktarımında hata oluştu.', 'error');
    } finally {
        btn.innerHTML = og;
        btn.disabled = false;
    }
});

// ============================================================
// API KEY MANAGEMENT (UNIFIED & SYNCED)
// ============================================================
function updateAiEngineBadge() {
    const badge = document.getElementById('ai-engine-badge');
    if (!badge) return;
    const hasGemini = !!(localStorage.getItem('gemini_api_key') || '').trim();
    badge.textContent = hasGemini
        ? 'Gemini 2.0 Flash • Bulut AI Aktif'
        : 'Yerel Analiz Motoru • Çevrimdışı';
}

function loadSavedApiKeys() {
    // Migrate legacy key if present
    const legacyKey = localStorage.getItem('convertapi_secret_key');
    if (legacyKey && !localStorage.getItem('convertapi_secret')) {
        localStorage.setItem('convertapi_secret', legacyKey);
    }
    if (legacyKey) localStorage.removeItem('convertapi_secret_key');

    const savedConvert = localStorage.getItem('convertapi_secret') || '';
    const savedGemini = localStorage.getItem('gemini_api_key') || '';

    const keyInputAdv = document.getElementById('api-secret-key-adv');
    const gemInputAdv = document.getElementById('gemini-api-key-adv');
    const keyInputConv = document.getElementById('api-secret-key-conv');

    if (keyInputAdv) keyInputAdv.value = savedConvert;
    if (gemInputAdv) gemInputAdv.value = savedGemini;
    if (keyInputConv) keyInputConv.value = savedConvert;

    updateAiEngineBadge();
}

function saveApiKeys(convertKey, geminiKey) {
    if (convertKey !== null) {
        if (convertKey) localStorage.setItem('convertapi_secret', convertKey);
        else localStorage.removeItem('convertapi_secret');
    }

    if (geminiKey !== null) {
        if (geminiKey) localStorage.setItem('gemini_api_key', geminiKey);
        else localStorage.removeItem('gemini_api_key');
    }

    loadSavedApiKeys();
    showToast('API anahtarları başarıyla güncellendi.', 'success');
}

function getConvertApiSecret() {
    return (
        document.getElementById('api-secret-key-conv')?.value.trim() ||
        document.getElementById('api-secret-key-adv')?.value.trim() ||
        localStorage.getItem('convertapi_secret') ||
        ''
    );
}

document.getElementById('save-api-key-btn-adv')?.addEventListener('click', () => {
    const convertVal = document.getElementById('api-secret-key-adv').value.trim();
    const geminiVal = document.getElementById('gemini-api-key-adv').value.trim();
    saveApiKeys(convertVal, geminiVal);
});

document.getElementById('save-api-key-btn-conv')?.addEventListener('click', () => {
    const convertVal = document.getElementById('api-secret-key-conv').value.trim();
    saveApiKeys(convertVal, null);
});

loadSavedApiKeys();

// ============================================================
// CONVERT TAB LOGIC (SINGLE CLEAN IMPLEMENTATION)
// ============================================================
async function parseConvertApiError(res, fallbackMsg) {
    const raw = await res.text();
    try {
        const parsed = JSON.parse(raw);
        if (parsed.Message) {
            const extra = parsed.InvalidParameters ? ` (${JSON.stringify(parsed.InvalidParameters)})` : '';
            return `${parsed.Message}${extra}`;
        }
        if (parsed.InvalidParameters) return JSON.stringify(parsed.InvalidParameters);
        return fallbackMsg;
    } catch {
        return raw ? `${fallbackMsg} (HTTP ${res.status})` : `${fallbackMsg} (HTTP ${res.status})`;
    }
}

async function callConvertApi(path, buildFormData, rawToken) {
    const token = rawToken.replace(/^Bearer\s+/i, '').trim();
    const baseUrl = `https://v2.convertapi.com/${path}`;

    // 1) Try modern Authorization: Bearer header first
    try {
        const res = await fetch(baseUrl, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` },
            body: buildFormData()
        });
        if (res.ok || res.status !== 401) {
            return res;
        }
    } catch (netErr) {
        console.warn('Bearer request failed (possible CORS preflight), retrying with Token query param:', netErr);
    }

    // 2) Fallback: ?Token= query param (CORS simple request, supports modern API tokens)
    const tokenRes = await fetch(`${baseUrl}?Token=${encodeURIComponent(token)}`, {
        method: 'POST',
        body: buildFormData()
    });
    if (tokenRes.ok || tokenRes.status !== 401) {
        return tokenRes;
    }

    // 3) Legacy fallback: ?Secret= query param (for older ConvertAPI secrets)
    return await fetch(`${baseUrl}?Secret=${encodeURIComponent(token)}`, {
        method: 'POST',
        body: buildFormData()
    });
}

async function imageFileToPngBytes(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            const cv = document.createElement('canvas');
            cv.width = img.naturalWidth || img.width;
            cv.height = img.naturalHeight || img.height;
            cv.getContext('2d').drawImage(img, 0, 0);
            URL.revokeObjectURL(url);
            resolve(dataUrlToUint8Array(cv.toDataURL('image/png')));
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error(`${file.name} görseli okunamadı.`));
        };
        img.src = url;
    });
}

document.getElementById('test-convert-api-btn')?.addEventListener('click', async () => {
    const rawToken = getConvertApiSecret();
    if (!rawToken) return showToast('Lütfen önce ConvertAPI Token veya Secret değerini girin.', 'warning');
    const token = rawToken.replace(/^Bearer\s+/i, '').trim();
    const btn = document.getElementById('test-convert-api-btn');
    const og = btn.innerHTML;
    btn.innerHTML = `${spinLoader} Test Ediliyor...`;
    btn.disabled = true;

    try {
        let res;
        try {
            res = await fetch('https://v2.convertapi.com/user', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.status === 401) {
                res = await fetch(`https://v2.convertapi.com/user?Token=${encodeURIComponent(token)}`);
            }
            if (res.status === 401) {
                res = await fetch(`https://v2.convertapi.com/user?Secret=${encodeURIComponent(token)}`);
            }
        } catch {
            res = await fetch(`https://v2.convertapi.com/user?Token=${encodeURIComponent(token)}`);
        }

        if (!res.ok) {
            const msg = await parseConvertApiError(res, 'Geçersiz API anahtarı veya yetki hatası.');
            throw new Error(msg);
        }
        const user = await res.json();
        const left = user.SecondsLeft ?? user.ConversionsLeft ?? '?';
        showToast(`ConvertAPI bağlantısı başarılı! Kalan kredi/saniye: ${left}`, 'success');
    } catch (err) {
        console.error(err);
        showToast(`ConvertAPI Test Hatası: ${err.message}`, 'error');
    } finally {
        btn.innerHTML = og;
        btn.disabled = false;
    }
});

function downloadConvertApiResult(data, outFileName, mime = 'application/octet-stream') {
    if (!data.Files || data.Files.length === 0) {
        throw new Error('Sunucu boş dosya döndürdü.');
    }
    const fileObj = data.Files[0];
    if (fileObj.FileData) {
        const bytes = base64ToUint8Array(fileObj.FileData);
        triggerDownload(bytes, outFileName, mime);
    } else if (fileObj.Url) {
        const link = document.createElement('a');
        link.href = fileObj.Url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.download = outFileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } else {
        throw new Error('Dönüştürülen dosya verisi alınamadı.');
    }
}

document.querySelectorAll('#tab-convert .convert-card').forEach(card => {
    card.addEventListener('click', () => {
        document.querySelectorAll('#tab-convert .convert-card').forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        convertActiveMode = card.id;
        updateConvertTabControls();

        if (convertActiveMode === 'conv-img-to-pdf') {
            document.getElementById('img-to-pdf-input')?.click();
        }
    });
});

document.getElementById('img-to-pdf-input')?.addEventListener('change', (e) => {
    selectedConvertImages = Array.from(e.target.files);
    e.target.value = '';
    updateConvertTabControls();
    if (selectedConvertImages.length > 0) {
        showToast(`${selectedConvertImages.length} adet resim seçildi. "İşlemi Başlat"a basabilirsiniz.`, 'success');
    }
});

document.getElementById('execute-convert-btn')?.addEventListener('click', async () => {
    const btn = document.getElementById('execute-convert-btn');
    const og = btn.innerHTML;

    try {
        if (convertActiveMode === 'conv-pdf-to-txt') {
            if (!pdfjsDoc) {
                fileInputEl.click();
                return showToast('Lütfen metni çıkarılacak bir PDF dosyası seçin.', 'warning');
            }
            btn.innerHTML = `${spinLoader} Metin Ayıklanıyor...`;
            btn.disabled = true;
            topProgressBox.start();

            let fullText = '';
            let charCount = 0;
            for (let i = 1; i <= pdfjsDoc.numPages; i++) {
                btn.innerHTML = `${spinLoader} Sayfa ${i} / ${pdfjsDoc.numPages}...`;
                topProgressBox.update(Math.round((i / pdfjsDoc.numPages) * 90));
                const page = await pdfjsDoc.getPage(i);
                const textContent = await page.getTextContent();
                const pageText = textContent.items.map(item => item.str).join(' ').trim();
                charCount += pageText.length;
                fullText += `--- Sayfa ${i} ---\n${pageText}\n\n`;
            }

            triggerDownload(new Blob([fullText], { type: 'text/plain;charset=utf-8' }), `${fileName}_Metinler.txt`, 'text/plain;charset=utf-8');
            topProgressBox.done();
            if (charCount === 0) {
                showToast('Dosya indirildi ancak PDF içinde seçilebilir metin bulunamadı (taranmış görsel olabilir).', 'warning');
            } else {
                showToast('Metin başarıyla ayıklandı ve indirildi!', 'success');
            }
        } else if (convertActiveMode === 'conv-img-to-pdf') {
            if (selectedConvertImages.length === 0) {
                document.getElementById('img-to-pdf-input')?.click();
                return showToast('Lütfen PDF\'e dönüştürülecek resimleri seçin.', 'warning');
            }
            btn.innerHTML = `${spinLoader} PDF Oluşturuluyor...`;
            btn.disabled = true;
            topProgressBox.start();

            const doc = await PDFLib.PDFDocument.create();
            let addedCount = 0;
            for (let idx = 0; idx < selectedConvertImages.length; idx++) {
                const file = selectedConvertImages[idx];
                topProgressBox.update(Math.round(((idx + 1) / selectedConvertImages.length) * 90));
                let pdfImage;
                if (file.type === 'image/png') {
                    pdfImage = await doc.embedPng(await file.arrayBuffer());
                } else if (file.type === 'image/jpeg' || file.type === 'image/jpg') {
                    pdfImage = await doc.embedJpg(await file.arrayBuffer());
                } else {
                    const pngBytes = await imageFileToPngBytes(file);
                    pdfImage = await doc.embedPng(pngBytes);
                }

                const { width, height } = pdfImage.scaleToFit(595.28, 841.89);
                const page = doc.addPage([width + 40, height + 40]);
                page.drawImage(pdfImage, { x: 20, y: 20, width, height });
                addedCount++;
            }

            if (addedCount === 0) throw new Error('Seçilen resimlerden hiçbiri PDF\'e eklenemedi.');
            const bytes = await doc.save();
            triggerDownload(bytes, 'Resimlerden_Uretildi.pdf');
            topProgressBox.done();
            showToast(`${addedCount} resim tek PDF haline getirildi!`, 'success');
        } else {
            const ext = getFileExtension(currentPdfFile);
            let fromFmt = 'pdf';
            let toFmt = 'docx';

            if (convertActiveMode === 'conv-pdf-to-docx') {
                if (!currentPdfFile || ext !== 'pdf') {
                    fileInputEl.click();
                    return showToast('Lütfen Word\'e dönüştürülecek bir PDF dosyası seçin.', 'warning');
                }
                fromFmt = 'pdf'; toFmt = 'docx';
            } else if (convertActiveMode === 'conv-pdf-to-xlsx') {
                if (!currentPdfFile || ext !== 'pdf') {
                    fileInputEl.click();
                    return showToast('Lütfen Excel\'e dönüştürülecek bir PDF dosyası seçin.', 'warning');
                }
                fromFmt = 'pdf'; toFmt = 'xlsx';
            } else if (convertActiveMode === 'conv-pdf-to-pptx') {
                if (!currentPdfFile || ext !== 'pdf') {
                    fileInputEl.click();
                    return showToast('Lütfen Sunuma dönüştürülecek bir PDF dosyası seçin.', 'warning');
                }
                fromFmt = 'pdf'; toFmt = 'pptx';
            } else if (convertActiveMode === 'conv-docx-to-pdf') {
                if (!currentPdfFile || !['docx', 'doc'].includes(ext)) {
                    fileInputEl.click();
                    return showToast('Lütfen PDF\'e dönüştürülecek bir Word (.docx/.doc) dosyası seçin.', 'warning');
                }
                fromFmt = ext; toFmt = 'pdf';
            } else if (convertActiveMode === 'conv-xlsx-to-pdf') {
                if (!currentPdfFile || !['xlsx', 'xls'].includes(ext)) {
                    fileInputEl.click();
                    return showToast('Lütfen PDF\'e dönüştürülecek bir Excel (.xlsx/.xls) dosyası seçin.', 'warning');
                }
                fromFmt = ext; toFmt = 'pdf';
            } else if (convertActiveMode === 'conv-pptx-to-pdf') {
                if (!currentPdfFile || !['pptx', 'ppt'].includes(ext)) {
                    fileInputEl.click();
                    return showToast('Lütfen PDF\'e dönüştürülecek bir PowerPoint (.pptx/.ppt) dosyası seçin.', 'warning');
                }
                fromFmt = ext; toFmt = 'pdf';
            }

            const secret = getConvertApiSecret();
            if (!secret) {
                document.getElementById('api-secret-key-conv')?.focus();
                return showToast('Bu dönüşüm için yukarıya ConvertAPI Token / Secret girmelisiniz.', 'warning');
            }

            btn.innerHTML = `${spinLoader} Cloud'da Dönüştürülüyor...`;
            btn.disabled = true;
            topProgressBox.start();
            topProgressBox.update(25);

            const res = await callConvertApi(`convert/${fromFmt}/to/${toFmt}`, () => {
                const fd = new FormData();
                fd.append('File', currentPdfFile);
                return fd;
            }, secret);
            topProgressBox.update(75);

            if (!res.ok) {
                const errMsg = await parseConvertApiError(res, 'ConvertAPI dönüşümü başarısız oldu.');
                throw new Error(errMsg);
            }

            const data = await res.json();
            const outMime = toFmt === 'pdf' ? 'application/pdf' : 'application/octet-stream';
            downloadConvertApiResult(data, `${fileName || 'Belge'}_Donusturuldu.${toFmt}`, outMime);
            topProgressBox.done();
            showToast('Dönüştürme başarıyla tamamlandı!', 'success');
        }
    } catch (err) {
        topProgressBox.done();
        console.error(err);
        showToast(`Dönüştürme Hatası: ${err.message}`, 'error');
    } finally {
        btn.innerHTML = og;
        updateConvertTabControls();
    }
});

// ============================================================
// SECURITY TAB LOGIC (ENCRYPT VIA API, DECRYPT 100% OFFLINE)
// ============================================================
document.querySelectorAll('#tab-guvenlik .convert-card').forEach(card => {
    card.addEventListener('click', () => {
        document.querySelectorAll('#tab-guvenlik .convert-card').forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        securityActiveMode = card.id;
    });
});

document.getElementById('security-execute-btn')?.addEventListener('click', async () => {
    if (!currentPdfFile) return showToast('Lütfen önce bir PDF dosyası seçin.', 'warning');
    if (getFileExtension(currentPdfFile) !== 'pdf') return showToast('Güvenlik işlemleri yalnızca PDF dosyalarını destekler.', 'warning');

    const pwd = document.getElementById('security-password-input').value.trim();
    if (!pwd) return showToast('Lütfen uygulanacak veya açılacak parolayı kutuya yazın.', 'warning');

    const btn = document.getElementById('security-execute-btn');
    const ogText = btn.innerHTML;
    btn.innerHTML = `${spinLoader} İşleniyor...`;
    btn.disabled = true;
    topProgressBox.start();

    try {
        if (securityActiveMode === 'sec-decrypt') {
            // Real 100% offline decryption via pdf.js (verifies password & rebuilds clean PDF)
            const arrBuf = await currentPdfFile.arrayBuffer();
            topProgressBox.update(20);

            let unlockedDoc;
            try {
                unlockedDoc = await pdfjsLib.getDocument({ data: new Uint8Array(arrBuf), password: pwd }).promise;
            } catch (pwErr) {
                if (pwErr && pwErr.name === 'PasswordException') {
                    throw new Error('Girilen parola yanlış! Lütfen parolayı kontrol edin.');
                }
                throw pwErr;
            }

            const outDoc = await PDFLib.PDFDocument.create();
            for (let i = 1; i <= unlockedDoc.numPages; i++) {
                btn.innerHTML = `${spinLoader} Sayfa ${i} / ${unlockedDoc.numPages} Çözülüyor...`;
                topProgressBox.update(20 + Math.round((i / unlockedDoc.numPages) * 70));

                const page = await unlockedDoc.getPage(i);
                const vpOrig = page.getViewport({ scale: 1.0 });
                const vpRender = page.getViewport({ scale: 2.0 });

                const cv = document.createElement('canvas');
                cv.width = vpRender.width;
                cv.height = vpRender.height;
                await page.render({ canvasContext: cv.getContext('2d'), viewport: vpRender }).promise;

                const pngBytes = dataUrlToUint8Array(cv.toDataURL('image/png'));
                const embeddedImg = await outDoc.embedPng(pngBytes);
                const newPage = outDoc.addPage([vpOrig.width, vpOrig.height]);
                newPage.drawImage(embeddedImg, { x: 0, y: 0, width: vpOrig.width, height: vpOrig.height });
            }

            const u8 = await outDoc.save();
            triggerDownload(u8, `${fileName}_Kilitsiz.pdf`);
            topProgressBox.done();
            showToast('PDF kilidi yerel olarak başarıyla kaldırıldı!', 'success');
        } else if (securityActiveMode === 'sec-encrypt') {
            const secret = getConvertApiSecret();
            if (!secret) {
                showToast('Şifreleme ConvertAPI üzerinden çalışır. Lütfen Gelişmiş veya Dönüştür sekmesinden Secret Key giriniz.', 'warning');
                topProgressBox.done();
                return;
            }

            topProgressBox.update(25);
            btn.innerHTML = `${spinLoader} Şifreleniyor (AES-256)...`;

            const res = await callConvertApi('convert/pdf/to/encrypt', () => {
                const fd = new FormData();
                fd.append('File', currentPdfFile);
                fd.append('UserPassword', pwd);
                return fd;
            }, secret);
            topProgressBox.update(70);

            if (!res.ok) {
                const errMsg = await parseConvertApiError(res, 'Şifreleme başarısız oldu.');
                throw new Error(errMsg);
            }

            const data = await res.json();
            downloadConvertApiResult(data, `${fileName}_Kilitlendi.pdf`, 'application/pdf');
            topProgressBox.done();
            showToast('Belge 256-bit AES ile şifrelendi ve indirildi!', 'success');
        }
    } catch (err) {
        topProgressBox.done();
        console.error(err);
        showToast(err.message || 'Güvenlik işlemi sırasında hata oluştu.', 'error');
    } finally {
        btn.innerHTML = ogText;
        btn.disabled = false;
    }
});

// ============================================================
// SIGNATURE & STAMP MODULE
// ============================================================
const sigPad = document.getElementById('signature-pad');
const sigCtx = sigPad ? sigPad.getContext('2d') : null;
let isDrawingSig = false;
let hasSigStroke = false;

if (sigPad && sigCtx) {
    sigCtx.lineWidth = 2.5;
    sigCtx.lineCap = 'round';
    sigCtx.lineJoin = 'round';
    sigCtx.strokeStyle = '#0f172a';

    function getSigPos(e) {
        const rect = sigPad.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        return {
            x: (clientX - rect.left) * (sigPad.width / rect.width),
            y: (clientY - rect.top) * (sigPad.height / rect.height)
        };
    }

    sigPad.addEventListener('mousedown', (e) => {
        isDrawingSig = true;
        hasSigStroke = true;
        sigCtx.beginPath();
        const p = getSigPos(e);
        sigCtx.moveTo(p.x, p.y);
    });
    sigPad.addEventListener('mousemove', (e) => {
        if (!isDrawingSig) return;
        const p = getSigPos(e);
        sigCtx.lineTo(p.x, p.y);
        sigCtx.stroke();
    });
    sigPad.addEventListener('mouseup', () => { isDrawingSig = false; });
    sigPad.addEventListener('mouseleave', () => { isDrawingSig = false; });
    window.addEventListener('mouseup', () => { isDrawingSig = false; });

    sigPad.addEventListener('touchstart', (e) => {
        e.preventDefault();
        isDrawingSig = true;
        hasSigStroke = true;
        sigCtx.beginPath();
        const p = getSigPos(e);
        sigCtx.moveTo(p.x, p.y);
    }, { passive: false });
    sigPad.addEventListener('touchmove', (e) => {
        e.preventDefault();
        if (!isDrawingSig) return;
        const p = getSigPos(e);
        sigCtx.lineTo(p.x, p.y);
        sigCtx.stroke();
    }, { passive: false });
    sigPad.addEventListener('touchend', () => { isDrawingSig = false; });
}

document.getElementById('clear-sig-btn')?.addEventListener('click', () => {
    if (sigCtx) sigCtx.clearRect(0, 0, sigPad.width, sigPad.height);
    hasSigStroke = false;
});

function activateImagePlacement(dataUrl, labelText, toastText) {
    pendingImageData = dataUrl;
    pendingImageMime = 'image/png';
    const lbl = document.getElementById('img-loaded-label');
    if (lbl) lbl.textContent = labelText;
    setAddMode('image');
    switchToTab('tab-text');
    showToast(toastText, 'success');
}

document.getElementById('save-sig-btn')?.addEventListener('click', () => {
    if (!sigPad || !hasSigStroke) {
        return showToast('Lütfen önce kutunun içine imzanızı çizin.', 'warning');
    }
    activateImagePlacement(
        sigPad.toDataURL('image/png'),
        'Dijital imzanız hazır. Sayfaya tıklayarak yerleştirin.',
        'İmza kaydedildi! PDF sayfasına tıklayarak yerleştirebilirsiniz.'
    );
});

document.querySelectorAll('.stamp-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const text = btn.dataset.text;
        const color = text === 'GİZLİDİR' ? '#ef4444' : '#10b981';
        const tempC = document.createElement('canvas');
        tempC.width = 340;
        tempC.height = 110;
        const tCtx = tempC.getContext('2d');

        // Stamp border + text
        tCtx.strokeStyle = color;
        tCtx.lineWidth = 6;
        tCtx.strokeRect(8, 8, 324, 94);
        tCtx.font = 'bold 40px Inter, Arial, sans-serif';
        tCtx.fillStyle = color;
        tCtx.textAlign = 'center';
        tCtx.textBaseline = 'middle';
        tCtx.fillText(text, 170, 56);

        activateImagePlacement(
            tempC.toDataURL('image/png'),
            `Hazır damga (${text}) yüklendi. Sayfaya tıklayarak basın.`,
            `Damga (${text}) hazır! Sayfaya tıklayarak yerleştirebilirsiniz.`
        );
    });
});

// ============================================================
// AI ASISTAN MODÜLÜ (GERÇEK GEMINI API + YEREL FALLBACK)
// ============================================================
async function getFullText() {
    if (!pdfjsDoc) return '';
    let full = '';
    for (let i = 1; i <= pdfjsDoc.numPages; i++) {
        const page = await pdfjsDoc.getPage(i);
        const content = await page.getTextContent();
        full += content.items.map(item => item.str).join(' ') + '\n';
    }
    return full;
}

function addChatMessage(msgHtml, sender = 'ai', isAlreadyHtml = false) {
    const list = document.getElementById('ai-chat-messages');
    if (!list) return null;

    const placeholder = document.getElementById('ai-empty-placeholder');
    if (placeholder) placeholder.remove();

    const div = document.createElement('div');
    div.className = `ai-msg ${sender}`;

    const senderEl = document.createElement('div');
    senderEl.className = 'ai-msg-sender';
    senderEl.textContent = sender === 'user' ? 'Siz' : '🤖 AI Analiz';

    const bubbleEl = document.createElement('div');
    bubbleEl.className = 'ai-bubble';
    if (isAlreadyHtml) {
        bubbleEl.innerHTML = msgHtml;
    } else {
        bubbleEl.innerHTML = formatSafeMarkdown(msgHtml);
    }

    div.appendChild(senderEl);
    div.appendChild(bubbleEl);
    list.appendChild(div);
    list.scrollTop = list.scrollHeight;
    return div;
}

// Offline Analysis Engine
const TR_STOP_WORDS = new Set([
    've', 'ile', 'bir', 'bu', 'da', 'de', 'ki', 'mi', 'mu', 'mü', 'için', 'olan', 'olarak',
    'ancak', 'veya', 'ya', 'hem', 'ise', 'her', 'hiç', 'çok', 'daha', 'en', 'bunu', 'buna',
    'şu', 'o', 'bunun', 'onun', 'onlar', 'bunlar', 'ben', 'sen', 'biz', 'siz', 'ama',
    'fakat', 'gibi', 'kadar', 'göre', 'doğru', 'karşı', 'ne', 'nasıl', 'neden', 'niçin',
    'kim', 'hangi', 'nerede', 'zaman', 'bile', 'dahi', 'üzere', 'rağmen', 'karşın',
    'olmak', 'olup', 'olduğu', 'olduğunu', 'den', 'dan', 'tan', 'ten', 'nin', 'nın',
    'nun', 'nün', 'ye', 'ya', 'yu', 'yü', 'in', 'ın', 'un', 'ün', 'dir', 'dır', 'dur',
    'dür', 'tir', 'tır', 'tur', 'tür', 'deki', 'daki', 'teki', 'taki', 'mı', 'lar', 'ler',
    'the', 'and', 'for', 'that', 'with', 'this', 'from', 'are', 'was'
]);

const RISK_WORDS = [
    'tazminat', 'ceza', 'yaptırım', 'fesih', 'iptal', 'ihlal', 'yükümlülük',
    'sorumluluk', 'borç', 'ödeme', 'gecikme', 'faiz', 'zarar', 'ziyan', 'kayıp',
    'hukuki', 'dava', 'yasal', 'müeyyide', 'ihtar', 'ihtarname', 'icra',
    'tasfiye', 'haciz', 'iflas', 'konkordato', 'uyarı', 'ihraç', 'disiplin'
];

function getDocStats(text) {
    const words = text.trim().split(/\s+/).filter(w => w.length > 0);
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 3);
    const chars = text.replace(/\s/g, '').length;
    const readingMins = Math.max(1, Math.ceil(words.length / 200));
    return { words: words.length, sentences: sentences.length, chars, readingMins };
}

function extractKeywords(text, topN = 12) {
    const words = text.toLocaleLowerCase('tr-TR')
        .replace(/[^a-züğışöç\s]/gi, ' ')
        .split(/\s+/)
        .filter(w => w.length > 3 && !TR_STOP_WORDS.has(w));

    const freq = {};
    words.forEach(w => { freq[w] = (freq[w] || 0) + 1; });

    return Object.entries(freq)
        .sort((a, b) => b[1] - a[1])
        .slice(0, topN)
        .map(([word, count]) => ({ word, count }));
}

function extractEntities(text) {
    const entities = {};

    const dates = text.match(/\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/g) || [];
    if (dates.length) entities['📅 Tarihler'] = [...new Set(dates)].slice(0, 8);

    const tc = text.match(/\b[1-9]\d{10}\b/g) || [];
    if (tc.length) entities['🪪 Olası T.C. No'] = [...new Set(tc)].slice(0, 4).map(t => t.substring(0, 3) + '****' + t.slice(-4));

    const iban = text.match(/\bTR\s?\d{2}(?:\s?[A-Z0-9]{4}){5}\s?[A-Z0-9]{2}\b/gi) || [];
    if (iban.length) entities['🏦 IBAN'] = [...new Set(iban)].slice(0, 3);

    const emails = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
    if (emails.length) entities['📧 E-posta'] = [...new Set(emails)].slice(0, 5);

    const phones = text.match(/(\+90|0)[\s\-]?5\d{2}[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}/g) || [];
    if (phones.length) entities['📞 Telefon'] = [...new Set(phones)].slice(0, 5);

    const money = text.match(/[\d.,]+\s*(TL|₺|USD|\$|EUR|€)/gi) || [];
    if (money.length) entities['💰 Para Tutarları'] = [...new Set(money)].slice(0, 6);

    return entities;
}

function extractRisks(text) {
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 10);
    const risks = [];
    sentences.forEach(s => {
        const lower = s.toLocaleLowerCase('tr-TR');
        const matches = RISK_WORDS.filter(w => lower.includes(w));
        if (matches.length > 0) {
            risks.push({ sentence: s.trim(), keywords: matches });
        }
    });
    return risks.slice(0, 8);
}

function generateLocalSummary(text, numSentences = 6) {
    const sentences = text.split(/[.!?]+/).map(s => s.trim()).filter(s => s.length > 30);
    if (sentences.length === 0) return 'Belgeden özetlenecek yeterli metin çıkarılamadı.';

    const selected = [];
    const step = Math.max(1, Math.floor(sentences.length / numSentences));
    for (let i = 0; i < sentences.length && selected.length < numSentences; i += step) {
        selected.push(sentences[i]);
    }
    return selected.join('.\n\n') + '.';
}

function searchInDoc(text, query) {
    const queryWords = query.toLocaleLowerCase('tr-TR').split(/\s+/).filter(w => w.length > 2);
    const sentences = text.split(/[.!?\n]+/).map(s => s.trim()).filter(s => s.length > 15);

    const scored = sentences.map(s => {
        const lower = s.toLocaleLowerCase('tr-TR');
        const score = queryWords.reduce((acc, w) => acc + (lower.includes(w) ? 1 : 0), 0);
        return { s, score };
    }).filter(x => x.score > 0).sort((a, b) => b.score - a.score);

    return scored.slice(0, 4).map(x => x.s);
}

function formatOfflineResponse(query, text) {
    const lower = query.toLocaleLowerCase('tr-TR');

    if (/özet|özetle|anlat|ne hakkında|konusu ne/.test(lower)) {
        const stats = getDocStats(text);
        const summary = generateLocalSummary(text);
        return `📄 **BELGE ÖZETİ (Yerel Analiz)**\n\n` +
            `📊 *${stats.words} kelime • ${stats.sentences} cümle • ~${stats.readingMins} dk okuma*\n\n` +
            `**Temel İçerik:**\n${summary}`;
    }

    if (/istatistik|kaç kelime|kaç sayfa|kaç karakter|uzunluk/.test(lower)) {
        const stats = getDocStats(text);
        const kw = extractKeywords(text, 8);
        return `📊 **BELGE İSTATİSTİKLERİ**\n\n` +
            `• **Toplam Kelime:** ${stats.words.toLocaleString('tr-TR')}\n` +
            `• **Toplam Cümle:** ${stats.sentences}\n` +
            `• **Karakter Sayısı:** ${stats.chars.toLocaleString('tr-TR')}\n` +
            `• **Tahmini Okuma:** ~${stats.readingMins} dakika\n\n` +
            `🔑 **En Sık Geçen Kelimeler:**\n${kw.map(k => `• *${k.word}* (${k.count}x)`).join('\n')}`;
    }

    if (/risk|tehlike|dikkat|ceza|tazminat|hukuk|yasal/.test(lower)) {
        const risks = extractRisks(text);
        if (risks.length === 0) {
            return `✅ **RİSK ANALİZİ**\n\nBelgede belirgin bir risk ifadesi tespit edilemedi.`;
        }
        return `⚠️ **RİSK ANALİZİ** (${risks.length} bulgu)\n\n` +
            risks.map((r, i) => `**${i + 1}.** ${r.sentence.substring(0, 220)}${r.sentence.length > 220 ? '...' : ''}\n   🏷️ *Anahtar: ${r.keywords.join(', ')}*`).join('\n\n');
    }

    if (/tarih|iban|tc|kimlik|telefon|e.?posta|mail|para|tutar|kvkk/.test(lower)) {
        const entities = extractEntities(text);
        if (Object.keys(entities).length === 0) {
            return `🔍 **VARLIK TESPİTİ**\n\nBelgede tespit edilebilir hassas veri/varlık bulunamadı.`;
        }
        return `🔍 **VARLIK TESPİTİ**\n\n` +
            Object.entries(entities).map(([k, v]) => `${k}:\n${v.map(x => `  • ${x}`).join('\n')}`).join('\n\n');
    }

    if (/anahtar|kelime|önemli|konu|tema/.test(lower)) {
        const kw = extractKeywords(text, 15);
        return `🔑 **ANAHTAR KELİMELER**\n\n` +
            kw.map((k, i) => `${i + 1}. **${k.word}** — ${k.count} kez`).join('\n');
    }

    const results = searchInDoc(text, query);
    if (results.length === 0) {
        return `🔍 "${query}" ifadesiyle ilgili belgede eşleşme bulunamadı. Daha akıllı yanıtlar için Gelişmiş sekmesinden Gemini API Key ekleyebilirsiniz.`;
    }
    return `🔍 **"${query}" İÇİN BELGE ARAMA SONUÇLARI**\n\n` +
        results.map((r, i) => `**${i + 1}.** ...${r}...`).join('\n\n');
}

async function callGeminiApi(apiKey, promptText) {
    const models = ['gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-1.5-flash'];
    let lastError = null;

    for (const model of models) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: promptText }] }]
            })
        });

        if (res.ok) {
            const data = await res.json();
            const reply = data?.candidates?.[0]?.content?.parts?.map(p => p.text).join('\n');
            if (reply) return { reply, model };
            throw new Error('Gemini boş yanıt döndürdü.');
        }

        const errText = await res.text();
        let errMsg = `HTTP ${res.status}`;
        try {
            const errJson = JSON.parse(errText);
            errMsg = errJson?.error?.message || errMsg;
        } catch {}

        lastError = new Error(errMsg);
        // Only retry another model on 404 (model not found)
        if (res.status !== 404) throw lastError;
    }

    throw lastError || new Error('Gemini API bağlantısı kurulamadı.');
}

async function handleAiSend() {
    const inp = document.getElementById('ai-chat-input');
    const q = inp.value.trim();
    if (!q) return;
    if (!pdfjsDoc) return showToast('Lütfen önce bir PDF yükleyin.', 'warning');

    addChatMessage(q, 'user');
    inp.value = '';

    const loadingMsg = addChatMessage(`<span class="spin" style="display:inline-block">⚙️</span> Analiz ediliyor...`, 'ai', true);

    try {
        topProgressBox.start();
        const docText = await getFullText();
        topProgressBox.update(45);

        if (!docText || docText.trim().length < 20) {
            loadingMsg?.remove();
            addChatMessage('⚠️ Bu PDF taranmış görsel olabilir — seçilebilir metin çıkarılamadı. OCR için Redaksiyon sekmesini kullanabilirsiniz.', 'ai');
            return;
        }

        const geminiKey = (localStorage.getItem('gemini_api_key') || '').trim();
        if (geminiKey) {
            try {
                const truncatedText = docText.length > 30000 ? docText.slice(0, 30000) + '\n[...metin kırpıldı...]' : docText;
                const prompt = `Sen profesyonel bir Türkçe belge analiz asistanısın. Aşağıdaki PDF belgesinin içeriğine dayanarak kullanıcının sorusunu net, anlaşılır ve maddeler halinde Türkçe yanıtla.\n\nBELGE İÇERİĞİ:\n${truncatedText}\n\nKULLANICI SORUSU:\n${q}`;
                const { reply } = await callGeminiApi(geminiKey, prompt);
                topProgressBox.update(100);
                loadingMsg?.remove();
                addChatMessage(reply, 'ai');
                return;
            } catch (apiErr) {
                console.warn('Gemini API failed, falling back to offline engine:', apiErr);
                showToast(`Gemini API hatası (${apiErr.message}) — Yerel analize geçildi.`, 'warning');
            }
        }

        const response = formatOfflineResponse(q, docText);
        topProgressBox.update(100);
        loadingMsg?.remove();
        addChatMessage(response, 'ai');
    } catch (err) {
        loadingMsg?.remove();
        addChatMessage(`❌ Hata: ${err.message}`, 'ai');
    } finally {
        topProgressBox.done();
    }
}

document.getElementById('ai-chat-send-btn')?.addEventListener('click', handleAiSend);
document.getElementById('ai-chat-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleAiSend();
    }
});

document.getElementById('ai-test-btn')?.addEventListener('click', async () => {
    const geminiKey = (localStorage.getItem('gemini_api_key') || '').trim();
    const loadingMsg = addChatMessage(`<span class="spin" style="display:inline-block">⚙️</span> Sistem kontrol ediliyor...`, 'ai', true);

    try {
        let statusLines = [];

        if (geminiKey) {
            try {
                const { model } = await callGeminiApi(geminiKey, 'Sadece "Bağlantı başarılı" yaz.');
                statusLines.push(`✅ **Gemini API Aktif** (${model})`);
            } catch (apiErr) {
                statusLines.push(`❌ **Gemini API Hatası:** ${apiErr.message}\n*(Yerel analiz motoru yedek olarak çalışmaya devam eder.)*`);
            }
        } else {
            statusLines.push(`✅ **Yerel Analiz Motoru Hazır** *(Gemini API anahtarı girilmemiş)*`);
        }

        if (pdfjsDoc) {
            const textT = await getFullText();
            const statsT = getDocStats(textT);
            const kwT = extractKeywords(textT, 6);
            const entitiesT = extractEntities(textT);
            const entityCount = Object.values(entitiesT).reduce((sum, arr) => sum + arr.length, 0);

            statusLines.push(`📊 **Yüklü Belge:** ${pdfjsDoc.numPages} sayfa • ${statsT.words.toLocaleString('tr-TR')} kelime • ~${statsT.readingMins} dk okuma`);
            if (kwT.length) statusLines.push(`🔑 **Öne Çıkan Kelimeler:** ${kwT.map(k => k.word).join(', ')}`);
            if (entityCount > 0) statusLines.push(`🔍 **Tespit Edilen Varlıklar:** ${Object.keys(entitiesT).join(', ')} (${entityCount} bulgu)`);
        } else {
            statusLines.push(`ℹ️ Analiz etmek için sol menüden bir PDF yükleyebilirsiniz.`);
        }

        loadingMsg?.remove();
        addChatMessage(statusLines.join('\n\n'), 'ai');
    } catch (err) {
        loadingMsg?.remove();
        addChatMessage(`❌ Test sırasında hata oluştu: ${err.message}`, 'ai');
    }
});

document.getElementById('ai-summarize-btn-new')?.addEventListener('click', () => {
    document.getElementById('ai-chat-input').value = 'Bu dökümanı detaylıca ve maddeler halinde özetle.';
    handleAiSend();
});

document.getElementById('ai-analyze-risk-btn')?.addEventListener('click', () => {
    document.getElementById('ai-chat-input').value = 'Bu belgedeki kritik riskleri ve dikkat edilmesi gereken hukuki/mali maddeleri analiz et.';
    handleAiSend();
});

// Quick prompt chips inside AI split panel
document.querySelectorAll('.ai-chip').forEach(chip => {
    chip.addEventListener('click', () => {
        const prompt = chip.dataset.prompt;
        if (!prompt) return;
        document.getElementById('ai-chat-input').value = prompt;
        handleAiSend();
    });
});
