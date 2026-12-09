import fs from 'fs/promises';
import crypto from 'crypto';
import { marked } from 'marked';

const DOMAIN = "https://kanito.de";

const DEFAULT_SHADER_PALETTE = `vec3 getPalette(float t) { vec3 c_bg=vec3(0.02,0.12,0.18)*0.7; vec3 c_mid=vec3(0.0,0.75,0.85)*0.7; vec3 c_high=vec3(0.7,1.0,1.0)*0.7; if(t<0.5)return mix(c_bg,c_mid,t*2.0); return mix(c_mid,c_high,(t-0.5)*2.0); }`;

const LANDING_SHADER_PALETTE = `vec3 getPalette(float t) {
    vec3 c_bg = vec3(0.035, 0.022, 0.075);
    vec3 c_mid = vec3(0.55, 0.32, 0.98);
    vec3 c_high = vec3(0.92, 0.88, 1.0);
    if (t < 0.5) return mix(c_bg, c_mid, t * 2.0);
    return mix(c_mid, c_high, (t - 0.5) * 2.0);
}`;

const LANDING_THEME_STYLES = `
        :root {
            --c-bg: #08060e;
            --c-mid: #9b69ff;
            --c-high: #fcfaff;
        }
        #glass-overlay {
            background: rgba(8, 6, 14, 0.45);
        }
        .landing-title {
            color: #ffffff;
            text-shadow: 0 0 45px rgba(155, 105, 255, 0.22);
        }
        .nav-link:hover {
            border-color: #9b69ff;
            color: #b78eff;
            background: rgba(155, 105, 255, 0.12);
        }
        footer {
            color: rgba(183, 142, 255, 0.75);
        }

        /* Photos Card Specifics (Monochrome B&W world) */
        .hub-card-photos {
            border: 1px solid rgba(255, 255, 255, 0.16);
            background: #09090b;
        }
        .hub-card-photos::before {
            background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.8), transparent);
        }
        .hub-card-photos:hover {
            border-color: rgba(255, 255, 255, 0.55);
            box-shadow: 0 18px 40px rgba(0, 0, 0, 0.8), 0 0 30px rgba(255, 255, 255, 0.14);
        }
        .hub-card-photos .hub-tag {
            color: rgba(255, 255, 255, 0.88);
        }
        .hub-card-photos .btn-card {
            border-color: rgba(255, 255, 255, 0.35);
            background: rgba(255, 255, 255, 0.08);
            color: #ffffff;
        }
        .hub-card-photos:hover .btn-card {
            background: #ffffff;
            color: #000000;
            border-color: #ffffff;
            box-shadow: 0 0 20px rgba(255, 255, 255, 0.4);
        }

        /* Projects Card Specifics (Cyan/Turquoise world) */
        .hub-card-projects {
            border: 1px solid rgba(0, 180, 210, 0.25);
            background: #061114;
        }
        .hub-card-projects::before {
            background: linear-gradient(90deg, transparent, rgba(0, 180, 210, 0.9), transparent);
        }
        .hub-card-projects:hover {
            border-color: rgba(0, 180, 210, 0.85);
            box-shadow: 0 18px 40px rgba(0, 0, 0, 0.8), 0 0 35px rgba(0, 180, 210, 0.28);
        }
        .hub-card-projects .hub-tag {
            color: #00e5ff;
        }
        .hub-card-projects .btn-card {
            border-color: rgba(0, 180, 210, 0.4);
            background: rgba(0, 180, 210, 0.12);
            color: #e6ffff;
        }
        .hub-card-projects:hover .btn-card {
            background: rgba(0, 180, 210, 1);
            color: #031014;
            border-color: rgba(0, 180, 210, 1);
            box-shadow: 0 0 20px rgba(0, 180, 210, 0.5);
        }
        .hub-card-projects .hub-code-preview {
            border-color: rgba(0, 180, 210, 0.25);
            background: rgba(2, 8, 10, 0.75);
        }
        .hub-card-projects:hover .hub-code-preview {
            border-color: rgba(0, 180, 210, 0.6);
        }
        .hub-card-projects .hub-code-line-dim {
            color: rgba(0, 210, 240, 0.75);
        }
`;

const ERROR_404_SHADER_PALETTE = `
vec3 hsl2rgb(vec3 c) {
    vec3 rgb = clamp(abs(mod(c.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
    return c.z + c.y * (rgb - 0.5) * (1.0 - abs(2.0 * c.z - 1.0));
}

vec3 getPalette(float t) {
    float h = fract(u_hue);
    vec3 c_bg = hsl2rgb(vec3(h, 0.65, 0.038));
    vec3 c_mid = hsl2rgb(vec3(h, 0.90, 0.52));
    vec3 c_high = hsl2rgb(vec3(h, 0.60, 0.95));
    if (t < 0.5) return mix(c_bg, c_mid, t * 2.0);
    return mix(c_mid, c_high, (t - 0.5) * 2.0);
}
`;

const ERROR_404_THEME_STYLES = `
        main {
            justify-content: center;
            min-height: calc(100vh - 190px);
            padding: 0 1.5rem 2rem;
        }
        .error-hero {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            text-align: center;
            margin: auto 0;
            padding: 2rem 0;
            user-select: none;
        }
        .error-num {
            font-family: var(--font-sans);
            font-size: clamp(7rem, 28vw, 24rem);
            font-weight: 900;
            letter-spacing: -0.05em;
            line-height: 0.85;
            color: #ffffff;
            margin: 0;
            text-shadow: 0 0 50px rgba(255, 255, 255, 0.2), 0 0 120px var(--c-mid-glow, rgba(0, 180, 210, 0.35));
            transition: text-shadow 0.4s ease;
        }
        .error-sub {
            font-family: var(--font-mono);
            font-size: clamp(0.75rem, 1.8vw, 0.95rem);
            font-weight: 700;
            letter-spacing: 0.28em;
            text-transform: uppercase;
            color: var(--c-mid);
            margin: 2rem 0 2.5rem 0;
            opacity: 0.9;
            transition: color 0.4s ease;
        }
        .error-btn {
            font-family: var(--font-mono);
            text-decoration: none;
            padding: 0.75rem 1.6rem;
            font-size: 0.85rem;
            letter-spacing: 0.06em;
            transition: all 0.25s ease;
        }
        .error-btn:hover {
            box-shadow: 0 0 25px var(--c-mid-glow, rgba(0, 180, 210, 0.5));
        }
        .nav-link:hover {
            border-color: var(--c-mid);
            color: var(--c-mid);
            background: var(--c-mid-glow, rgba(0, 180, 210, 0.12));
        }
        footer {
            transition: color 0.4s ease;
        }
`;


function renderTemplate(template, {
    title,
    description,
    image,
    url,
    year,
    robots = 'index, follow',
    jsonLd = '',
    content,
    themeStyles = '',
    shaderPalette = DEFAULT_SHADER_PALETTE
}) {
    return template
        .replace(/{{TITLE}}/g, () => title)
        .replace(/{{DESCRIPTION}}/g, () => description)
        .replace(/{{IMAGE}}/g, () => image)
        .replace(/{{URL}}/g, () => url)
        .replace(/{{YEAR}}/g, () => year)
        .replace(/{{ROBOTS}}/g, () => robots)
        .replace('{{JSON_LD}}', () => jsonLd)
        .replace('{{THEME_STYLES}}', () => themeStyles)
        .replace('{{SHADER_PALETTE}}', () => shaderPalette)
        .replace('{{CONTENT}}', () => content);
}

function createProtectedEmailBundle() {
    // Reconstruct target address from XOR-masked byte arrays (M = 0x5A) so no plaintext email resides in source
    const M = 0x5A;
    const dec = (arr) => arr.map((b) => String.fromCharCode(b ^ M)).join('');
    const local = dec([45, 63, 56]);
    const domain = dec([49, 59, 52, 51, 46, 53]);
    const tld = dec([62, 63]);
    const fullAddr = local + String.fromCharCode(64) + domain + String.fromCharCode(46) + tld;

    // Per-build randomized permutation + XOR/affine byte encoding
    const key = Array.from(crypto.randomBytes(16));
    const salt = (crypto.randomInt(125) * 2) + 1;
    const add = crypto.randomInt(1, 256);

    const perm = Array.from({ length: fullAddr.length }, (_, i) => i);
    for (let i = perm.length - 1; i > 0; i--) {
        const j = crypto.randomInt(i + 1);
        [perm[i], perm[j]] = [perm[j], perm[i]];
    }

    const shuffled = new Array(fullAddr.length);
    for (let pos = 0; pos < fullAddr.length; pos++) {
        const idx = perm[pos];
        const code = fullAddr.charCodeAt(idx);
        shuffled[pos] = ((code ^ key[idx % key.length]) + ((idx * salt + add) & 0xFF)) & 0xFF;
    }

    // Build-time decode self-check
    const checkArr = new Array(perm.length);
    for (let pos = 0; pos < perm.length; pos++) {
        const idx = perm[pos];
        const raw = (shuffled[pos] - ((idx * salt + add) & 0xFF) + 256) & 0xFF;
        checkArr[idx] = String.fromCharCode(raw ^ key[idx % key.length]);
    }
    if (checkArr.join('') !== fullAddr) {
        throw new Error('Protected email encode/decode self-check failed.');
    }

    // Per-build randomized CSS class prefix & chaff for <noscript> fallback
    const p = 'k' + crypto.randomBytes(2).toString('hex');
    const chaff1 = crypto.randomBytes(3).toString('hex');
    const chaff2 = crypto.randomBytes(3).toString('hex');

    const htmlEnt = (str) => Array.from(str).map((ch, idx) => {
        const cp = ch.charCodeAt(0);
        return (idx % 2 === 0) ? `&#${cp};` : `&#x${cp.toString(16)};`;
    }).join('');

    const buildWidget = (lang) => {
        const isDe = lang === 'de';
        const btnLabel = isDe ? 'E-Mail-Adresse anzeigen' : 'Show email address';
        const ariaText = isDe
            ? `E-Mail-Adresse: ${local} (bei) ${domain} (Punkt) ${tld}`
            : `Email address: ${local} (at-sign) ${domain} (period) ${tld}`;

        // Scrambled DOM order visually reassembled via CSS Flexbox order; @ and . injected via CSS ::before
        const noscriptMarkup =
            `<span class="${p}_wrap" role="img" aria-label="${ariaText}">` +
            `<span class="${p}_o5" aria-hidden="true">${htmlEnt(tld)}</span>` +
            `<span class="${p}_x" aria-hidden="true">${htmlEnt(chaff1)}</span>` +
            `<span class="${p}_dot" aria-hidden="true"></span>` +
            `<span class="${p}_o3" aria-hidden="true">${htmlEnt(domain)}</span>` +
            `<span class="${p}_x" aria-hidden="true">${htmlEnt(chaff2)}</span>` +
            `<span class="${p}_at" aria-hidden="true"></span>` +
            `<span class="${p}_o1" aria-hidden="true">${htmlEnt(local)}</span>` +
            `</span>`;

        return `<span class="protected-mail" data-pm-lang="${lang}">` +
            `<button type="button" class="pm-reveal-btn" aria-expanded="false">` +
            `<svg class="pm-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>` +
            `<span class="pm-btn-label">${btnLabel}</span>` +
            `</button>` +
            `<span class="pm-mount"></span>` +
            `<noscript>${noscriptMarkup}</noscript>` +
            `</span>`;
    };

    const styles = `
        .hidden-access {
            position: absolute;
            left: -9999px;
            width: 1px;
            height: 1px;
            overflow: hidden;
            opacity: 0;
            pointer-events: none;
        }
        .address-box {
            margin: 0.5rem 0 1.25rem;
            line-height: 1.6;
        }
        .backlink-area {
            margin-top: 2.5rem;
            padding-top: 1.25rem;
            border-top: 1px solid rgba(255, 255, 255, 0.1);
            font-size: 0.85rem;
            opacity: 0.75;
        }
        .protected-mail {
            display: inline-flex;
            align-items: center;
            vertical-align: middle;
            gap: 0.5rem;
            flex-wrap: wrap;
        }
        .pm-reveal-btn {
            display: inline-flex;
            align-items: center;
            gap: 0.45rem;
            background: rgba(0, 180, 210, 0.12);
            color: var(--c-high);
            border: 1px solid var(--c-mid);
            border-radius: 4px;
            padding: 0.35rem 0.75rem;
            font-family: var(--font-mono);
            font-size: 0.85rem;
            font-weight: 700;
            cursor: pointer;
            transition: all 0.2s ease;
        }
        .pm-reveal-btn:hover {
            background: var(--c-mid);
            color: #ffffff;
            box-shadow: 0 0 14px rgba(0, 180, 210, 0.35);
        }
        .pm-reveal-btn:focus-visible {
            outline: 2px solid #ffffff;
            outline-offset: 2px;
        }
        .pm-reveal-btn[hidden] {
            display: none !important;
        }
        .${p}_wrap {
            display: inline-flex;
            flex-direction: row;
            align-items: baseline;
            flex-wrap: nowrap;
            user-select: text;
            font-family: var(--font-mono);
            color: var(--c-mid);
        }
        .${p}_o1 { order: 1; }
        .${p}_at { order: 2; }
        .${p}_at::before { content: "\\0040"; }
        .${p}_o3 { order: 3; }
        .${p}_dot { order: 4; }
        .${p}_dot::before { content: "\\002E"; }
        .${p}_o5 { order: 5; }
        .${p}_x { display: none !important; }
    `;

    const payloadJson = JSON.stringify({
        d: shuffled,
        p: perm,
        k: key,
        s: salt,
        a: add
    });

    const scriptHtml = `
<noscript><style>.pm-reveal-btn{display:none!important;}</style></noscript>
<script>
(function () {
    const payload = ${payloadJson};
    const t0 = Date.now();
    let humanSignals = 0;
    const bump = () => { humanSignals++; };
    ['pointermove', 'touchstart', 'keydown', 'scroll'].forEach((ev) => {
        window.addEventListener(ev, bump, { passive: true, once: true });
    });

    function decodeAddr() {
        const out = new Array(payload.p.length);
        let check = 0;
        for (let pos = 0; pos < payload.p.length; pos++) {
            const idx = payload.p[pos];
            const raw = (payload.d[pos] - ((idx * payload.s + payload.a) & 0xFF) + 256) & 0xFF;
            const ch = raw ^ payload.k[idx % payload.k.length];
            check = (check + ch) & 0xFFFF;
            out[idx] = String.fromCharCode(ch);
        }
        return check > 0 ? out.join('') : '';
    }

    function copyText(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
        }
        return fallbackCopy(text);
    }

    function fallbackCopy(text) {
        return new Promise((resolve) => {
            try {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.setAttribute('readonly', '');
                ta.style.position = 'fixed';
                ta.style.left = '-9999px';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
            } catch (e) {}
            resolve();
        });
    }

    document.querySelectorAll('.protected-mail').forEach((widget) => {
        const btn = widget.querySelector('.pm-reveal-btn');
        const label = widget.querySelector('.pm-btn-label');
        const mount = widget.querySelector('.pm-mount');
        if (!btn || !mount) return;
        const lang = widget.getAttribute('data-pm-lang') === 'en' ? 'en' : 'de';
        let pendingTs = 0;

        btn.addEventListener('click', (e) => {
            if (!e.isTrusted || widget.dataset.pmDone === '1') return;

            const suspicious = (navigator.webdriver === true) || (Date.now() - t0 < 250 && humanSignals === 0);
            if (suspicious && pendingTs === 0) {
                pendingTs = Date.now();
                if (label) {
                    label.textContent = lang === 'de' ? 'Bitte erneut klicken zum Bestätigen' : 'Click again to confirm';
                }
                return;
            }
            if (pendingTs > 0 && (Date.now() - pendingTs) < 350) {
                return;
            }

            widget.dataset.pmDone = '1';
            const addr = decodeAddr();
            const shadow = mount.attachShadow({ mode: 'closed' });

            const style = document.createElement('style');
            style.textContent =
                '.pm-box{display:inline-flex;align-items:center;gap:0.55rem;flex-wrap:wrap;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;}' +
                '.pm-link{color:rgba(0,180,210,0.95);text-decoration:none;border-bottom:1px solid rgba(0,180,210,0.45);padding-bottom:1px;font-size:0.95rem;transition:color 0.2s,border-color 0.2s;}' +
                '.pm-link:hover,.pm-link:focus-visible{color:#ffffff;border-color:#ffffff;outline:none;}' +
                '.pm-copy-btn{background:rgba(255,255,255,0.06);color:#e6ffff;border:1px solid rgba(255,255,255,0.22);border-radius:4px;padding:0.22rem 0.55rem;font-family:inherit;font-size:0.75rem;font-weight:700;cursor:pointer;transition:all 0.2s;}' +
                '.pm-copy-btn:hover{border-color:rgba(0,180,210,0.9);color:rgba(0,180,210,0.95);background:rgba(0,180,210,0.12);}' +
                '.pm-copy-btn:focus-visible{outline:2px solid #ffffff;outline-offset:2px;}';

            const box = document.createElement('span');
            box.className = 'pm-box';
            box.setAttribute('aria-live', 'polite');

            const link = document.createElement('a');
            link.className = 'pm-link';
            link.href = '#contact';
            link.textContent = addr;
            link.addEventListener('click', (ev) => {
                if (!ev.isTrusted) return;
                ev.preventDefault();
                window.location.href = ['m', 'a', 'i', 'l', 't', 'o', ':'].join('') + decodeAddr();
            });

            const copyBtn = document.createElement('button');
            copyBtn.type = 'button';
            copyBtn.className = 'pm-copy-btn';
            const copyTextIdle = lang === 'de' ? 'Kopieren' : 'Copy';
            const copyTextDone = lang === 'de' ? 'Kopiert ✓' : 'Copied ✓';
            copyBtn.textContent = copyTextIdle;
            copyBtn.setAttribute('aria-label', lang === 'de' ? 'E-Mail-Adresse kopieren' : 'Copy email address');
            copyBtn.addEventListener('click', (ev) => {
                if (!ev.isTrusted) return;
                copyText(decodeAddr()).then(() => {
                    copyBtn.textContent = copyTextDone;
                    setTimeout(() => { copyBtn.textContent = copyTextIdle; }, 1800);
                });
            });

            box.appendChild(link);
            box.appendChild(copyBtn);
            shadow.appendChild(style);
            shadow.appendChild(box);

            btn.hidden = true;
            btn.setAttribute('aria-expanded', 'true');
            link.focus();
        });
    });
})();
</script>`;

    return {
        deHtml: buildWidget('de'),
        enHtml: buildWidget('en'),
        styles,
        scriptHtml
    };
}

async function copyDir(src, dest) {
    await fs.mkdir(dest, { recursive: true });
    const entries = await fs.readdir(src, { withFileTypes: true });
    for (const entry of entries) {
        const srcPath = `${src}/${entry.name}`;
        const destPath = `${dest}/${entry.name}`;
        if (entry.isDirectory()) {
            await copyDir(srcPath, destPath);
        } else {
            await fs.copyFile(srcPath, destPath);
        }
    }
}

async function build() {
    console.log('Starting Kanito portfolio build...');

    async function readCleanText(filePath) {
        let text = await fs.readFile(filePath, 'utf-8');
        if (text.charCodeAt(0) === 0xFEFF) {
            text = text.slice(1);
        }
        return text;
    }

    const TEMPLATE = await readCleanText('template.html');
    const PROJECTS = JSON.parse(await readCleanText('projects.json'));
    let SEO_DATA = null;
    try {
        SEO_DATA = JSON.parse(await readCleanText('seo-copy.json'));
    } catch (e) {
        console.warn('Note: Could not parse seo-copy.json, using defaults.');
    }
    const YEAR = new Date().getFullYear().toString();

    let PHOTOS = [];
    let GALLERY_SETTINGS = { show_likes: true, show_like_counts: true, show_views: true };
    try {
        const rawJson = JSON.parse(await readCleanText('photos.json'));
        if (Array.isArray(rawJson)) {
            PHOTOS = rawJson;
        } else if (rawJson && typeof rawJson === 'object') {
            PHOTOS = rawJson.photos || [];
            GALLERY_SETTINGS = { ...GALLERY_SETTINGS, ...(rawJson.settings || {}) };
        }
        PHOTOS = PHOTOS.map(p => {
            if (!p.images || !Array.isArray(p.images) || p.images.length === 0) {
                p.images = [{
                    filename: p.filename,
                    width: p.width,
                    height: p.height,
                    aspect_ratio: p.aspect_ratio
                }];
            }
            return p;
        });
        console.log(`Successfully loaded ${PHOTOS.length} frames from photos.json.`);
    } catch (e) {
        console.error('CRITICAL ERROR: Failed to parse photos.json!', e);
        throw e;
    }

    await fs.rm('dist', { recursive: true, force: true }).catch(() => { });
    await fs.mkdir('dist', { recursive: true });

    // --- CNAME FOR GITHUB PAGES ---
    await fs.writeFile('dist/CNAME', 'kanito.de\n');

    // --- LEGAL & PRIVACY PAGES ---
    const legalPages = [
        { file: 'legal.html', title: 'Impressum / Legal Notice', slug: 'legal.html' },
        { file: 'privacy.html', title: 'Datenschutz / Privacy Policy', slug: 'privacy.html' }
    ];

    for (const page of legalPages) {
        try {
            const bundle = createProtectedEmailBundle();
            let content = await readCleanText(page.file);
            content = content
                .replace(/{{PROTECTED_EMAIL_DE}}/g, () => bundle.deHtml)
                .replace(/{{PROTECTED_EMAIL_EN}}/g, () => bundle.enHtml);
            content += bundle.scriptHtml;

            const finalHtml = renderTemplate(TEMPLATE, {
                title: `${page.title} | Kanito`,
                description: `Legal information for Kanito.`,
                image: `${DOMAIN}/logo.png`,
                url: `${DOMAIN}/${page.slug}`,
                year: YEAR,
                robots: 'noindex, nofollow, noarchive, nosnippet',
                jsonLd: '',
                content: content,
                themeStyles: bundle.styles,
                shaderPalette: DEFAULT_SHADER_PALETTE
            });

            await fs.writeFile(`dist/${page.slug}`, finalHtml);
            console.log(`Generated protected ${page.slug} [NOINDEX]`);
        } catch (e) {
            console.error(`Note: Could not generate ${page.file}`, e);
        }
    }

    // --- 404 NOT FOUND PAGE ---
    try {
        const content404 = await fs.readFile('404.html', 'utf-8');
        const final404Html = renderTemplate(TEMPLATE, {
            title: '404 — Page Not Found | Kanito',
            description: 'The requested page could not be found on Kanito.',
            image: `${DOMAIN}/logo.png`,
            url: `${DOMAIN}/404.html`,
            year: YEAR,
            jsonLd: '',
            content: content404,
            themeStyles: ERROR_404_THEME_STYLES,
            shaderPalette: ERROR_404_SHADER_PALETTE
        });

        await fs.writeFile('dist/404.html', final404Html);
        console.log('Generated 404 Page (dist/404.html)');
    } catch (e) {
        console.warn('Note: Could not generate 404.html', e);
    }

    // Static assets
    try { await fs.copyFile('logo.png', 'dist/logo.png'); } catch (e) { }
    try { await fs.copyFile('logo.png', 'dist/favicon.png'); } catch (e) { }
    try { await fs.copyFile('logo.png', 'dist/favicon.ico'); } catch (e) { }
    try { await copyDir('logo', 'dist/logo'); } catch (e) { }

    // Copy photos.json so admin and client can query it
    try { await fs.copyFile('photos.json', 'dist/photos.json'); } catch (e) { }

    // Copy binary photo storage
    try {
        await copyDir('photos/data', 'dist/photos/data');
        console.log('Synchronized secure photos/data to dist/photos/data');
    } catch (e) {
        console.warn('Note: No photos/data folder found to copy.');
    }

    let indexCardsHtml = '';
    let sitemapUrls = `<url><loc>${DOMAIN}/</loc><priority>1.0</priority></url>\n`;

    // Mapping for local offline repositories inside 'repos'
    const LOCAL_REPOS_MAP = {
        'Silas-Hoerz/Kanito-Tally': {
            dir: 'repos/Kanito-Tally-main/Kanito-Tally-main',
            title: 'Kanito-Tally',
            name: 'Kanito-Tally',
            description: 'Ultra-compact wireless tally light system for live video production featuring ESP32-C6, WiFi 6 and 10+ hours battery life.'
        },
        'Silas-Hoerz/Scrollwheel': {
            dir: 'repos/Scrollwheel-main/Scrollwheel-main',
            title: 'Scrollwheel',
            name: 'Scrollwheel',
            description: 'High-precision capacitive radial touch slider PCB (CY8CMBR3106S) with advanced physics kinematics and gesture algorithms.'
        }
    };

    // --- GITHUB PROJECT PAGES ---
    for (const repo of PROJECTS) {
        console.log(`Processing project ${repo}...`);

        let title = repo.split('/')[1] || repo;
        let desc = `Technical documentation and source code for ${title}.`;
        let md = null;
        let defaultBranch = 'main';
        const localCfg = LOCAL_REPOS_MAP[repo];

        if (localCfg) {
            try {
                const localReadmePath = `${localCfg.dir}/README.md`;
                md = await fs.readFile(localReadmePath, 'utf-8');
                title = localCfg.title;
                desc = localCfg.description;
                console.log(`-> Loaded ${repo} from local repo: ${localCfg.dir}`);

                // Copy local images folder to dist/<slug>/images so all assets are self-contained
                const localImgDir = `${localCfg.dir}/images`;
                try {
                    await copyDir(localImgDir, `dist/${title}/images`);
                    console.log(`-> Copied local images to dist/${title}/images`);
                } catch (e) {
                    console.warn(`-> No local images found in ${localImgDir}`);
                }
            } catch (err) {
                console.warn(`Could not read local repo for ${repo}, falling back to GitHub API`, err);
            }
        }

        if (!md) {
            const headers = process.env.GITHUB_TOKEN
                ? { 'Authorization': `Bearer ${process.env.GITHUB_TOKEN}`, 'Accept': 'application/vnd.github.v3+json' }
                : { 'Accept': 'application/vnd.github.v3+json' };

            try {
                const apiRes = await fetch(`https://api.github.com/repos/${repo}`, { headers });
                if (apiRes.ok) {
                    const data = await apiRes.json();
                    defaultBranch = data.default_branch || 'main';
                    desc = data.description || desc;
                    title = data.name || title;
                }
            } catch (e) { }

            const readmeRes = await fetch(`https://raw.githubusercontent.com/${repo}/${defaultBranch}/README.md`);
            md = readmeRes.ok ? await readmeRes.text() : 'No README found.';
        }

        const slug = title;

        // Clean up any git merge conflict artifacts if present in README
        md = md.replace(/<<<<<<< HEAD[\s\S]*?=======[\s\S]*?>>>>>>> [a-f0-9]+/g, (match) => {
            const headPart = match.split('=======')[0].replace('<<<<<<< HEAD', '').trim();
            return headPart;
        });

        // Function to resolve relative paths
        const resolveImgUrl = (rawPath) => {
            if (!rawPath || rawPath.startsWith('http://') || rawPath.startsWith('https://') || rawPath.startsWith('data:')) {
                return rawPath;
            }
            // Strip leading ./ or /
            const cleanPath = rawPath.replace(/^\.?\//, '');
            if (localCfg) {
                return `/${slug}/${cleanPath}`;
            } else {
                return `https://raw.githubusercontent.com/${repo}/${defaultBranch}/${cleanPath}`;
            }
        };

        let imageUrl = null;
        const mdMatch = md.match(/!\[.*?\]\((.*?)\)/);
        if (mdMatch) {
            imageUrl = mdMatch[1].split(' ')[0];
        } else {
            const htmlMatch = md.match(/<img[^>]+src=["'](.*?)["']/);
            if (htmlMatch) imageUrl = htmlMatch[1];
        }

        if (imageUrl) {
            imageUrl = resolveImgUrl(imageUrl);
        }

        // Fix markdown relative image links: ![alt](path)
        md = md.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (match, alt, rawPath) => {
            const trimmed = rawPath.trim();
            const urlPart = trimmed.split(' ')[0];
            const titlePart = trimmed.slice(urlPart.length).trim();
            const resolved = resolveImgUrl(urlPart);
            return titlePart ? `![${alt}](${resolved} ${titlePart})` : `![${alt}](${resolved})`;
        });

        // Fix HTML relative image links: <img src="path" ...>
        md = md.replace(/(<img\b[^>]*?\bsrc=["'])([^"']+)(["'][^>]*>)/gi, (match, prefix, rawPath, suffix) => {
            return `${prefix}${resolveImgUrl(rawPath)}${suffix}`;
        });

        // --- MATH FIX START ---
        md = md.replace(/\$`(.*?)`\$/g, '$$$1$$');

        const mathBlocks = [];
        md = md.replace(/\$\$([\s\S]+?)\$\$/g, (match) => {
            mathBlocks.push(match);
            return `%%%MATH_BLOCK_${mathBlocks.length - 1}%%%`;
        });
        md = md.replace(/\$((?!\$).+?)\$/g, (match) => {
            mathBlocks.push(match);
            return `%%%MATH_BLOCK_${mathBlocks.length - 1}%%%`;
        });

        let readmeHtml = marked.parse(md, { gfm: true, breaks: true });
        readmeHtml = readmeHtml.replace(/%%%MATH_BLOCK_(\d+)%%%/g, (match, i) => mathBlocks[i]);
        // --- MATH FIX END ---

        const imageDiv = imageUrl ? `<div class="card-image" style="background-image: url('${imageUrl}');" title="Preview of ${title}"></div>` : '';
        indexCardsHtml += `
            <a href="/${slug}/" class="project-card" title="View details for ${title}">
                ${imageDiv}
                <h3>${title}</h3>
                <p>${desc}</p>
                <span class="btn-card">Read Docs</span>
            </a>
        `;

        const subpageContent = `
            <div style="width: 100%; max-width: 800px; margin: 0 auto;">
                <div class="view-controls">
                    <a href="/projects/" class="btn-back" title="Return to projects">← Back to Projects</a>
                    <a href="https://github.com/${repo}" target="_blank" class="btn-repo" title="View source code on GitHub">View Repository</a>
                </div>
                <article>${readmeHtml}</article>
            </div>
        `;

        const jsonLd = {
            "@context": "https://schema.org",
            "@type": "SoftwareSourceCode",
            "name": title,
            "description": desc,
            "codeRepository": `https://github.com/${repo}`,
            "author": {
                "@type": "Person",
                "name": "Silas Hörz",
                "sameAs": "https://github.com/Silas-Hoerz"
            }
        };

        let pageHtml = renderTemplate(TEMPLATE, {
            title: `${title} | Kanito`,
            description: desc.replace(/"/g, '&quot;'),
            image: imageUrl ? (imageUrl.startsWith('http') ? imageUrl : `${DOMAIN}${imageUrl}`) : `${DOMAIN}/logo.png`,
            url: `${DOMAIN}/${slug}/`,
            year: YEAR,
            jsonLd: `<script type="application/ld+json">\n${JSON.stringify(jsonLd)}\n</script>`,
            content: subpageContent,
            themeStyles: '',
            shaderPalette: DEFAULT_SHADER_PALETTE
        });

        await fs.mkdir(`dist/${slug}`, { recursive: true });
        await fs.writeFile(`dist/${slug}/index.html`, pageHtml);

        sitemapUrls += `<url><loc>${DOMAIN}/${slug}/</loc><priority>0.8</priority></url>\n`;
    }

    // --- PROJECTS PAGE (kanito.de/projects/) ---
    const projectsContent = `
        <section class="hero">
            <h1>Projects.</h1>
            <p class="sr-only">Development and distribution of electronic assemblies, microcontroller accessories, and prototyping components.</p>
        </section>
        <section class="projects">
            <h2 class="sr-only">Project Index</h2>
            ${indexCardsHtml}
        </section>
    `;

    const projTitle = (SEO_DATA && SEO_DATA.pages && SEO_DATA.pages.projects && SEO_DATA.pages.projects.title) || 'Projects & Hardware Engineering | Kanito';
    const projDesc = (SEO_DATA && SEO_DATA.pages && SEO_DATA.pages.projects && SEO_DATA.pages.projects.metaDescription) || 'Open-source electronics, microcontroller accessories, and hardware prototypes developed by Kanito. Explore documentation, schematics, and code.';

    const projectsJsonLd = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "name": "Kanito Projects",
        "url": `${DOMAIN}/projects/`,
        "description": projDesc,
        "isPartOf": {
            "@type": "WebSite",
            "name": "Kanito",
            "url": DOMAIN
        }
    };

    let finalProjects = renderTemplate(TEMPLATE, {
        title: projTitle,
        description: projDesc,
        image: `${DOMAIN}/logo.png`,
        url: `${DOMAIN}/projects/`,
        year: YEAR,
        jsonLd: `<script type="application/ld+json">\n${JSON.stringify(projectsJsonLd, null, 2)}\n</script>`,
        content: projectsContent,
        themeStyles: '',
        shaderPalette: DEFAULT_SHADER_PALETTE
    });

    await fs.mkdir('dist/projects', { recursive: true });
    await fs.writeFile('dist/projects/index.html', finalProjects);
    console.log('Generated Projects Page (dist/projects/index.html)');

    sitemapUrls += `<url><loc>${DOMAIN}/projects/</loc><priority>0.9</priority></url>\n`;

    // --- NEW MINIMALIST LANDING PAGE (kanito.de/) ---
    const landscapePhotos = PHOTOS
        .filter(p => (p.width && p.height ? (p.width > p.height) : (p.aspect_ratio > 1)))
        .map(p => `/photos/data/${p.filename}`);

    const landingContent = `
        <section class="landing-hero">
            <h1 class="landing-title">KANITO.</h1>
            <p class="sr-only">Development and distribution of electronic assemblies, microcontroller accessories, and prototyping components.</p>
        </section>

        <section class="hub-grid">

            <!-- Projects Card -->
            <a href="/projects/" class="hub-card hub-card-projects" id="hub-card-projects" title="View Hardware Projects &amp; Documentation">
                <div class="hub-card-canvas-wrap">
                    <canvas id="hub-canvas-projects" class="hub-tile-canvas"></canvas>
                    <div class="hub-card-tint"></div>
                </div>
                <div class="hub-card-inner">
                    <div class="hub-visual hub-visual-projects">
                        <div class="hub-code-preview">
                            <span class="hub-code-line-dim">// Embedded Hardware &amp; Firmware</span>
                            <span class="hub-code-line-hi">kanito.prototype.init();</span>
                            <span class="hub-code-line-dim">export const Tally = new Device();</span>
                        </div>
                    </div>
                    <h2 class="hub-card-title">PROJECTS.</h2>
                    <p class="hub-card-desc">A collection of hardware prototypes and engineering projects I'm currently working on. Feel free to take a look around and explore.</p>
                    <div class="hub-card-footer">
                        <span class="btn-card">Explore →</span>
                    </div>
                </div>
            </a>

            <!-- Photos Card -->
            <a href="/photos/" class="hub-card hub-card-photos" id="hub-card-photos" title="Explore Photography Portfolio">
                <div class="hub-card-canvas-wrap">
                    <canvas id="hub-canvas-photos" class="hub-tile-canvas"></canvas>
                    <div class="hub-card-tint"></div>
                </div>
                <div class="hub-card-inner">
                    <div class="hub-visual hub-visual-photos">
                        <div class="hub-frame-preview" id="hub-frame-preview" aria-label="Curated landscape photographs slideshow">
                            <img class="hub-slide-img is-active" id="hub-slide-a" alt="Curated photograph" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 230 153'%3E%3Crect fill='%230d0c14' width='230' height='153'/%3E%3C/svg%3E">
                            <img class="hub-slide-img" id="hub-slide-b" alt="Curated photograph">
                        </div>
                    </div>
                    <h2 class="hub-card-title">PHOTOS.</h2>
                    <p class="hub-card-desc">A space where we simply share our photographs with the world. Feel free to take a look around and explore.</p>
                    <div class="hub-card-footer">
                        <span class="btn-card">Explore →</span>
                    </div>
                </div>
            </a>

            
        </section>

        <section class="landing-about" aria-label="About Kanito">
            <h2 class="landing-about-intro">${(SEO_DATA && SEO_DATA.pages && SEO_DATA.pages.landing && SEO_DATA.pages.landing.aboutIntro) || "Welcome to Kanito."}</h2>
            <p class="landing-about-text">${(SEO_DATA && SEO_DATA.pages && SEO_DATA.pages.landing && SEO_DATA.pages.landing.aboutSnippet) || "Kanito is a space dedicated to building and sharing projects for the pure joy of creating — spanning electronics design, embedded firmware, CAD mechanical design, and photography shared with a good friend. Everything here is open to explore, learn from, and collaborate on."}</p>
            <div class="landing-about-links">
                <a href="https://github.com/Silas-Hoerz" target="_blank" rel="noopener noreferrer" title="GitHub Profile">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>
                    <span>GitHub</span>
                </a>
                <a href="https://instagram.com/silas.ah" target="_blank" rel="noopener noreferrer" title="Instagram Profile">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>
                    <span>Instagram</span>
                </a>
                <a href="/projects/" title="Explore all engineering projects">
                    <span>Projects →</span>
                </a>
                <a href="/photos/" title="Explore photo portfolio">
                    <span>Photography →</span>
                </a>
            </div>
        </section>

        <script>
        (function() {
            // --- LIVE TILE WEBGL DITHER SHADERS ---
            function initTileShader(canvasId, paletteCode, blobCount) {
                const canvas = document.getElementById(canvasId);
                if (!canvas) return null;
                const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
                if (!gl) return null;

                const vsSource = 'attribute vec4 position; void main() { gl_Position = position; }';
                const fsSource = 'precision mediump float;' +
                    'uniform vec2 u_resolution; uniform vec2 u_blobs[25]; uniform int u_blob_count; uniform float u_blob_radius; uniform float u_blob_force;' +
                    'float bayer4x4(vec2 uv) { int x=int(mod(uv.x,4.0)); int y=int(mod(uv.y,4.0)); if(y==0){if(x==0)return 0.0/16.0;if(x==1)return 8.0/16.0;if(x==2)return 2.0/16.0;return 10.0/16.0;} else if(y==1){if(x==0)return 12.0/16.0;if(x==1)return 4.0/16.0;if(x==2)return 14.0/16.0;return 6.0/16.0;} else if(y==2){if(x==0)return 3.0/16.0;if(x==1)return 11.0/16.0;if(x==2)return 1.0/16.0;return 9.0/16.0;} else{if(x==0)return 15.0/16.0;if(x==1)return 7.0/16.0;if(x==2)return 13.0/16.0;return 5.0/16.0;} return 0.5; }' +
                    paletteCode +
                    'void main() { vec2 st = gl_FragCoord.xy; float influence=0.0; for(int i=0;i<25;i++){if(i>=u_blob_count)break; float dist=distance(st,u_blobs[i]); float val=exp(-(dist*dist)/(2.0*u_blob_radius*u_blob_radius)); influence+=val*u_blob_force;} influence*=0.6; float ditherVal=bayer4x4(st); float layers=6.0; float spread=0.2; float dithered=influence+(ditherVal-0.5)*spread; float finalLevel=floor(dithered*(layers-1.0)+0.5)/(layers-1.0); finalLevel=clamp(finalLevel,0.0,1.0); gl_FragColor=vec4(getPalette(finalLevel),1.0); }';

                function createShader(type, src) {
                    const s = gl.createShader(type);
                    gl.shaderSource(s, src);
                    gl.compileShader(s);
                    return s;
                }

                const prog = gl.createProgram();
                gl.attachShader(prog, createShader(gl.VERTEX_SHADER, vsSource));
                gl.attachShader(prog, createShader(gl.FRAGMENT_SHADER, fsSource));
                gl.linkProgram(prog);
                gl.useProgram(prog);

                const buf = gl.createBuffer();
                gl.bindBuffer(gl.ARRAY_BUFFER, buf);
                gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

                const pos = gl.getAttribLocation(prog, "position");
                gl.enableVertexAttribArray(pos);
                gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

                const locs = {
                    res: gl.getUniformLocation(prog, "u_resolution"),
                    blobs: gl.getUniformLocation(prog, "u_blobs"),
                    count: gl.getUniformLocation(prog, "u_blob_count"),
                    radius: gl.getUniformLocation(prog, "u_blob_radius"),
                    force: gl.getUniformLocation(prog, "u_blob_force")
                };

                const count = Math.min(blobCount, 25);
                const blobs = [];
                for (let i = 0; i < count; i++) {
                    const angle = Math.random() * Math.PI * 2;
                    blobs.push({
                        x: Math.random() * 400,
                        y: Math.random() * 450,
                        vx: Math.cos(angle) * 0.35,
                        vy: Math.sin(angle) * 0.35
                    });
                }
                const blobBuffer = new Float32Array(count * 2);

                return function render() {
                    const rect = canvas.getBoundingClientRect();
                    const pixelScale = 2;
                    const w = Math.max(10, Math.floor(rect.width / pixelScale));
                    const h = Math.max(10, Math.floor(rect.height / pixelScale));
                    if (canvas.width !== w || canvas.height !== h) {
                        canvas.width = w;
                        canvas.height = h;
                        gl.viewport(0, 0, w, h);
                        gl.uniform2f(locs.res, w, h);
                    }

                    const dynamicRadius = Math.max(45, Math.min(95, rect.width * 0.22));
                    for (let i = 0; i < count; i++) {
                        const b = blobs[i];
                        b.vx += (Math.random() - 0.5) * 0.05;
                        b.vy += (Math.random() - 0.5) * 0.05;
                        if (b.x < -30) b.vx += 0.04;
                        if (b.x > rect.width + 30) b.vx -= 0.04;
                        if (b.y < -30) b.vy += 0.04;
                        if (b.y > rect.height + 30) b.vy -= 0.04;
                        const spd = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
                        if (spd > 0.4) {
                            b.vx = (b.vx / spd) * 0.4;
                            b.vy = (b.vy / spd) * 0.4;
                        }
                        b.x += b.vx;
                        b.y += b.vy;
                        blobBuffer[i * 2] = b.x / pixelScale;
                        blobBuffer[i * 2 + 1] = canvas.height - (b.y / pixelScale);
                    }

                    gl.uniform2fv(locs.blobs, blobBuffer);
                    gl.uniform1i(locs.count, count);
                    gl.uniform1f(locs.radius, dynamicRadius / pixelScale);
                    gl.uniform1f(locs.force, 0.16);
                    gl.drawArrays(gl.TRIANGLES, 0, 6);
                };
            }

            // Photos: Monochrome B&W palette from photos/template-photos.html
            const renderPhotos = initTileShader('hub-canvas-photos', 'vec3 getPalette(float t) { vec3 c_bg=vec3(0.02,0.02,0.02); vec3 c_mid=vec3(0.35,0.35,0.35); vec3 c_high=vec3(0.9,0.9,0.9); if(t<0.5)return mix(c_bg,c_mid,t*2.0); return mix(c_mid,c_high,(t-0.5)*2.0); }', 18);
            // Projects: Cyan/Turquoise palette from template.html
            const renderProjects = initTileShader('hub-canvas-projects', 'vec3 getPalette(float t) { vec3 c_bg=vec3(0.02,0.12,0.18)*0.7; vec3 c_mid=vec3(0.0,0.75,0.85)*0.7; vec3 c_high=vec3(0.7,1.0,1.0)*0.7; if(t<0.5)return mix(c_bg,c_mid,t*2.0); return mix(c_mid,c_high,(t-0.5)*2.0); }', 18);

            function loopTiles() {
                if (renderPhotos) renderPhotos();
                if (renderProjects) renderProjects();
                requestAnimationFrame(loopTiles);
            }
            requestAnimationFrame(loopTiles);

            // --- PHOTOS DIASHOW IN WHITE FRAME ---
            const photos = ${JSON.stringify(landscapePhotos)};
            if (!photos || photos.length === 0) return;

            async function unscrambleUrl(url) {
                try {
                    const res = await fetch(url);
                    if (!res.ok) return null;
                    const buf = await res.arrayBuffer();
                    const bytes = new Uint8Array(buf);
                    const header = "KANITOPHOTOS";
                    let isScrambled = true;
                    for (let i = 0; i < header.length; i++) {
                        if (bytes[i] !== header.charCodeAt(i)) { isScrambled = false; break; }
                    }
                    let clean;
                    if (isScrambled) {
                        clean = new Uint8Array(bytes.length - 16);
                        for (let i = 0; i < clean.length; i++) {
                            const k = 0xAA ^ ((i * 31) & 0xFF);
                            clean[i] = bytes[i + 16] ^ k;
                        }
                    } else {
                        clean = bytes;
                    }
                    return URL.createObjectURL(new Blob([clean], { type: 'image/webp' }));
                } catch (e) {
                    return null;
                }
            }

            async function initSlideshow() {
                const slideA = document.getElementById('hub-slide-a');
                const slideB = document.getElementById('hub-slide-b');
                if (!slideA || !slideB) return;

                const loaded = [];
                for (const p of photos) {
                    const blobUrl = await unscrambleUrl(p);
                    if (blobUrl) loaded.push(blobUrl);
                }
                if (loaded.length === 0) return;

                slideA.src = loaded[0];
                slideA.classList.add('is-active');

                if (loaded.length === 1) return;

                let idx = 0;
                let onA = true;
                setInterval(() => {
                    idx = (idx + 1) % loaded.length;
                    const nextSrc = loaded[idx];
                    if (onA) {
                        slideB.src = nextSrc;
                        slideB.onload = () => {
                            slideB.classList.add('is-active');
                            slideA.classList.remove('is-active');
                            onA = false;
                        };
                    } else {
                        slideA.src = nextSrc;
                        slideA.onload = () => {
                            slideA.classList.add('is-active');
                            slideB.classList.remove('is-active');
                            onA = true;
                        };
                    }
                }, 3800);
            }

            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', initSlideshow);
            } else {
                initSlideshow();
            }
        })();
        </script>
    `;

    const landingTitle = (SEO_DATA && SEO_DATA.pages && SEO_DATA.pages.landing && SEO_DATA.pages.landing.title) || 'Kanito — Hardware Engineering & Photography';
    const landingDesc = (SEO_DATA && SEO_DATA.pages && SEO_DATA.pages.landing && SEO_DATA.pages.landing.metaDescription) || 'Personal engineering & creative portfolio of Silas Hörz: Custom embedded electronics, CAD hardware prototyping, and curated fine-art photography.';

    const indexJsonLd = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebSite",
                "@id": `${DOMAIN}/#website`,
                "url": DOMAIN,
                "name": "Kanito",
                "description": landingDesc,
                "publisher": {
                    "@id": `${DOMAIN}/#organization`
                },
                "inLanguage": "en"
            },
            {
                "@type": "Organization",
                "@id": `${DOMAIN}/#organization`,
                "name": (SEO_DATA && SEO_DATA.brand && SEO_DATA.brand.name) || "Kanito",
                "alternateName": (SEO_DATA && SEO_DATA.brand && SEO_DATA.brand.alternateNames) || ["Kanito Studio", "Kanito Engineering", "Kanito Photography"],
                "url": DOMAIN,
                "logo": `${DOMAIN}/logo.png`,
                "image": `${DOMAIN}/logo.png`,
                "description": (SEO_DATA && SEO_DATA.brand && SEO_DATA.brand.description) || landingDesc,
                "founder": {
                    "@type": "Person",
                    "name": (SEO_DATA && SEO_DATA.brand && SEO_DATA.brand.founder) || "Silas Hörz",
                    "sameAs": [
                        "https://github.com/Silas-Hoerz",
                        "https://instagram.com/silas.ah"
                    ]
                },
                "sameAs": (SEO_DATA && SEO_DATA.brand && SEO_DATA.brand.socialProfiles) || [
                    "https://github.com/Silas-Hoerz",
                    "https://instagram.com/silas.ah"
                ]
            }
        ]
    };

    let finalIndex = renderTemplate(TEMPLATE, {
        title: landingTitle,
        description: landingDesc,
        image: `${DOMAIN}/logo.png`,
        url: `${DOMAIN}/`,
        year: YEAR,
        jsonLd: `<script type="application/ld+json">\n${JSON.stringify(indexJsonLd, null, 2)}\n</script>`,
        content: landingContent,
        themeStyles: LANDING_THEME_STYLES,
        shaderPalette: LANDING_SHADER_PALETTE
    });

    await fs.writeFile('dist/index.html', finalIndex);
    console.log('Generated Minimalist Landing Page (dist/index.html)');

    // --- PHOTOS GALLERY PAGE (kanito.de/photos) ---
    try {
        const PHOTOS_TEMPLATE = await readCleanText('photos/template-photos.html');

        // Smart Ranking Index calculation (Freshness boost + engagement time decay)
        function calculateRankingScore(photo) {
            const likes = Number(photo.likes || 0);
            const views = Number(photo.views || 0);
            let photoTime = Date.now();
            if (photo.date) {
                const parsed = Date.parse(photo.date);
                if (!isNaN(parsed)) photoTime = parsed;
            } else if (photo.year) {
                const parsed = Date.parse(photo.year + '-01-01');
                if (!isNaN(parsed)) photoTime = parsed;
            }
            const ageInDays = Math.max(0, (Date.now() - photoTime) / (1000 * 60 * 60 * 24));
            // Freshness bonus: 60 points on Day 0, decaying with half-life ~21-28 days
            const freshnessBonus = 60 * Math.exp(-ageInDays / 28);
            // 1 Like = 7 Views
            const engagement = (likes * 7) + (views * 1);
            const ageFactor = Math.pow((ageInDays + 14) / 14, 0.55);
            return Number((freshnessBonus + (engagement / ageFactor)).toFixed(2));
        }

        // Pre-sort photos by smart ranking index for static render
        PHOTOS.sort((a, b) => calculateRankingScore(b) - calculateRankingScore(a));

        function getMetricsDisplay(photo, settings) {
            let showLikes = settings.show_likes !== false;
            let showLikeCounts = settings.show_like_counts !== false;
            let showViews = settings.show_views !== false;

            if (photo.show_likes === 'both' || photo.show_likes === true) {
                showLikes = true;
                showLikeCounts = true;
            } else if (photo.show_likes === 'nocount') {
                showLikes = true;
                showLikeCounts = false;
            } else if (photo.show_likes === 'hide' || photo.show_likes === false) {
                showLikes = false;
                showLikeCounts = false;
            }

            if (photo.show_views === 'show' || photo.show_views === true) {
                showViews = true;
            } else if (photo.show_views === 'hide' || photo.show_views === false) {
                showViews = false;
            }

            return { showLikes, showLikeCounts, showViews };
        }

        let galleryCardsHtml = '';
        const igSvg = `<svg class="ig-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>`;
        for (const p of PHOTOS) {
            const igBadge = p.instagram ? ` <a href="https://instagram.com/${p.instagram.replace(/^@/, '')}" target="_blank" rel="noopener noreferrer" class="photo-ig-badge" onclick="event.stopPropagation();">${igSvg}<span>${p.instagram}</span></a>` : '';
            const metrics = getMetricsDisplay(p, GALLERY_SETTINGS);
            const likeBtnHtml = metrics.showLikes ? `
                            <button type="button" class="photo-card-like-btn" data-id="${p.id}" data-base-likes="${p.likes || 0}" aria-label="Like ${p.title}">
                                <svg class="heart-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                                <span class="like-count"${metrics.showLikeCounts ? '' : ' style="display:none;"'}>${p.likes || 0}</span>
                            </button>
            ` : '';

            const pFrame = p.frame || GALLERY_SETTINGS.default_frame || 'none';
            const pFrameWidth = (p.frame_width != null && p.frame_width !== '') ? Number(p.frame_width) : Number(GALLERY_SETTINGS.frame_width || 16);
            let frameClass = '';
            let frameAttr = `style="aspect-ratio: ${p.width} / ${p.height};"`;
            if (pFrame === 'white') {
                frameClass = 'frame-white';
                frameAttr = `style="aspect-ratio: ${p.width} / ${p.height}; --frame-w: ${pFrameWidth}px;"`;
            } else if (pFrame === 'black') {
                frameClass = 'frame-black';
                frameAttr = `style="aspect-ratio: ${p.width} / ${p.height}; --frame-w: ${pFrameWidth}px;"`;
            }

            const hasLocName = Boolean(p.location_name && p.location_name.trim() && p.location_name.toLowerCase() !== 'location');
            const locTagHtml = (hasLocName && p.has_location !== false) ? `<div class="photo-location-tag">${p.location_name}</div>` : '';
            const descPart = p.description ? ` ${p.description}` : '';
            const locPart = hasLocName ? ` in ${p.location_name}.` : '.';

            const stackCount = (p.images && p.images.length) || 1;
            const stackBadgeHtml = (stackCount > 1) ? `
                        <div class="photo-card-stack-badge" aria-label="${stackCount} photos in stack" title="${stackCount} photos in stack">
                            <svg class="stack-badge-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="7" width="14" height="14" rx="2" ry="2"></rect><path d="M3 17V5a2 2 0 0 1 2-2h12"></path></svg>
                            <span class="stack-badge-count">${stackCount}</span>
                        </div>` : '';

            const isAnalog = p.medium === 'analog' || Boolean(p.film);
            const mediumTag = isAnalog ? `<div class="photo-medium-badge-card">${p.film || 'Analog Film'}</div>` : '';
            const viewsCount = Number(p.views || 0);
            const viewsTagHtml = `<span class="card-views-tag"${metrics.showViews ? '' : ' style="display:none;"'} title="${viewsCount} Views">👁️ <span class="view-num">${viewsCount}</span></span>`;
            const scoreVal = calculateRankingScore(p);

            galleryCardsHtml += `
                <figure class="photo-item" data-id="${p.id}" data-author="${p.photographer}" data-medium="${isAnalog ? 'analog' : 'digital'}" data-date="${p.date || p.year || ''}" data-likes="${p.likes || 0}" data-views="${viewsCount}" data-score="${scoreVal}" tabindex="0" role="button" aria-label="View photo: ${p.title}">
                    <div class="canvas-container-box ${frameClass}" ${frameAttr}>
                        <canvas width="${p.width}" height="${p.height}" aria-hidden="true"></canvas>
                        <div class="photo-shield" title="View details: ${p.title}"></div>
                        ${stackBadgeHtml}
                    </div>
                    <div class="photo-meta-bar">
                        <div>
                            <div class="photo-title">${p.title}</div>
                            <div class="photo-author">${p.photographer}${igBadge}</div>
                            ${mediumTag}
                        </div>
                        <div class="photo-meta-right">
                            ${locTagHtml}
                            <div class="card-stats-row">
                                ${viewsTagHtml}
                                ${likeBtnHtml}
                            </div>
                        </div>
                    </div>
                    <figcaption class="sr-only">
                        <h3>${p.title}</h3>
                        <p>Fine art monochrome photograph by ${p.photographer} (${p.instagram || ''})${locPart}${descPart} Medium: ${isAnalog ? 'Analog ' + (p.film || 'Film') : 'Digital'}. Camera: ${p.camera || 'Leica'}, Lens: ${p.lens || 'Prime'}.</p>
                    </figcaption>
                </figure>
            `;
        }

        const photosTitle = (SEO_DATA && SEO_DATA.pages && SEO_DATA.pages.photos && SEO_DATA.pages.photos.title) || 'Photos & Gallery | Kanito';
        const photosDesc = (SEO_DATA && SEO_DATA.pages && SEO_DATA.pages.photos && SEO_DATA.pages.photos.metaDescription) || 'A curated photography portfolio and visual collection by Kanito and collaborating friends.';

        const photosJsonLd = {
            "@context": "https://schema.org",
            "@type": "ImageGallery",
            "name": "Kanito Photos",
            "url": `${DOMAIN}/photos/`,
            "description": photosDesc,
            "hasPart": PHOTOS.map(p => ({
                "@type": "Photograph",
                "name": p.title,
                "description": p.description || p.title,
                "author": {
                    "@type": "Person",
                    "name": p.photographer || "Kanito",
                    ...(p.instagram ? { "sameAs": `https://instagram.com/${p.instagram.replace(/^@/, '')}` } : {})
                },
                "contentLocation": p.location_name,
                "dateCreated": p.date
            }))
        };

        const finalPhotosHtml = PHOTOS_TEMPLATE
            .replace(/{{TITLE}}/g, photosTitle)
            .replace(/{{DESCRIPTION}}/g, photosDesc)
            .replace(/{{IMAGE}}/g, `${DOMAIN}/logo.png`)
            .replace(/{{URL}}/g, `${DOMAIN}/photos/`)
            .replace(/{{YEAR}}/g, YEAR)
            .replace('{{JSON_LD}}', () => `<script type="application/ld+json">\n${JSON.stringify(photosJsonLd, null, 2)}\n</script>`)
            .replace('{{GALLERY_ITEMS}}', () => galleryCardsHtml)
            .replace('{{PHOTOS_JSON}}', () => JSON.stringify(PHOTOS))
            .replace('{{SHOW_LIKES}}', GALLERY_SETTINGS.show_likes !== false ? 'true' : 'false')
            .replace('{{SHOW_LIKE_COUNTS}}', GALLERY_SETTINGS.show_like_counts !== false ? 'true' : 'false')
            .replace('{{SHOW_VIEWS}}', GALLERY_SETTINGS.show_views !== false ? 'true' : 'false')
            .replace('{{SETTINGS_JSON}}', () => JSON.stringify(GALLERY_SETTINGS));

        await fs.mkdir('dist/photos', { recursive: true });
        await fs.writeFile('dist/photos/index.html', finalPhotosHtml);
        console.log(`Generated Photos Gallery (dist/photos/index.html) with ${PHOTOS.length} frames.`);

        sitemapUrls += `<url><loc>${DOMAIN}/photos/</loc><priority>0.9</priority></url>\n`;
    } catch (e) {
        console.error('Error generating photos gallery:', e);
    }

    // --- CURATOR STUDIO & ADMIN (kanito.de/photos/edit) ---
    // Security & Crawling Hygiene: Kept strictly unindexed (noindex, nofollow) and excluded from sitemap!
    try {
        const EDIT_TEMPLATE = await readCleanText('photos/template-edit.html');
        const finalEditHtml = EDIT_TEMPLATE.replace(/{{YEAR}}/g, YEAR);
        await fs.mkdir('dist/photos/edit', { recursive: true });
        await fs.writeFile('dist/photos/edit/index.html', finalEditHtml);
        console.log('Generated Curator Studio & Admin (dist/photos/edit/index.html) [NOINDEX]');
    } catch (e) {
        console.error('Error generating photos edit page:', e);
    }

    // --- SITEMAP & ROBOTS ---
    // Legal and privacy pages are excluded from sitemap.xml to minimize email scraper exposure
    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls}</urlset>`;
    await fs.writeFile('dist/sitemap.xml', sitemap);

    const blockedBots = [
        'CCBot',
        'ia_archiver',
        'GPTBot',
        'ChatGPT-User',
        'ClaudeBot',
        'anthropic-ai',
        'Bytespider',
        'AhrefsBot',
        'SemrushBot',
        'MJ12bot',
        'DotBot',
        'BLEXBot',
        'PetalBot',
        'DataForSeoBot',
        'Scrapy',
        'EmailCollector',
        'EmailSiphon',
        'EmailWolf',
        'ExtractorPro',
        'CherryPicker',
        'WebEMailExtrac'
    ];
    const botRules = blockedBots.map((bot) =>
        `User-agent: ${bot}\nDisallow: /legal.html\nDisallow: /privacy.html\nDisallow: /photos/edit/\nDisallow: /sys/`
    ).join('\n\n');

    const robotsTxt = `${botRules}\n\nUser-agent: *\nAllow: /\nDisallow: /photos/edit/\nDisallow: /sys/\n\nSitemap: ${DOMAIN}/sitemap.xml`;
    await fs.writeFile('dist/robots.txt', robotsTxt);

    console.log('Build successful! ✅ All pages generated.');
}

build();