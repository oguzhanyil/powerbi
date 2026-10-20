// docs/howdo/*.md dosyalarini PDF'e cevirir: Markdown -> HTML (marked), Mermaid diyagramlari
// tarayicida cizilir, Chrome/Edge (puppeteer-core) ile A4 PDF basilir. Cikti: docs/howdo/pdf/
// Kullanim:  cd tools/docs-pdf && npm install && node build.mjs
// Tarayici yolu: CHROME_PATH ortam degiskeni ya da asagidaki varsayilan yollar.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import puppeteer from 'puppeteer-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const docs = path.resolve(here, '../../docs/howdo');
const out = path.join(docs, 'pdf');
const mermaidJs = fs.readFileSync(path.join(here, 'node_modules/mermaid/dist/mermaid.min.js'), 'utf8');
const chrome = process.env.CHROME_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find(p => fs.existsSync(p));
if (!chrome) throw new Error('Chrome/Edge bulunamadi; CHROME_PATH verin.');

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
marked.use({
  renderer: {
    code({ text, lang }) {
      if (lang === 'mermaid') return `<div class="diyagram"><pre class="mermaid">${esc(text)}</pre></div>`;
      return `<pre class="kod"><code>${esc(text)}</code></pre>`;
    },
    // .md baglantilari PDF'lerde .pdf'e
    link({ href, text }) {
      const h = /\.md(#.*)?$/.test(href) ? href.replace(/\.md(#.*)?$/, '.pdf') : href;
      return `<a href="${h}">${text}</a>`;
    },
  },
});

const css = `
  @page { size: A4; margin: 18mm 14mm 18mm 14mm; }
  body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 10.5pt; color: #0F172A; line-height: 1.45; }
  h1 { font-size: 20pt; color: #0B1220; border-bottom: 3px solid #2563EB; padding-bottom: 6px; margin-top: 0; }
  h2 { font-size: 14.5pt; color: #1A2747; border-bottom: 1px solid #E2E8F0; padding-bottom: 3px; margin-top: 22px; page-break-after: avoid; }
  h3 { font-size: 12pt; color: #1A2747; margin-top: 16px; page-break-after: avoid; }
  table { border-collapse: collapse; width: 100%; margin: 8px 0 12px; font-size: 9.2pt; page-break-inside: auto; }
  tr { page-break-inside: avoid; }
  th { background: #1A2747; color: #fff; text-align: left; padding: 5px 7px; }
  td { border-bottom: 1px solid #E2E8F0; padding: 4px 7px; vertical-align: top; }
  tr:nth-child(even) td { background: #F8FAFC; }
  code { font-family: Consolas, monospace; font-size: 9pt; background: #F1F5F9; padding: 1px 4px; border-radius: 3px; }
  pre.kod { background: #F1F5F9; border: 1px solid #E2E8F0; border-radius: 6px; padding: 8px 10px; font-size: 8.4pt; white-space: pre-wrap; page-break-inside: avoid; }
  pre.kod code { background: none; padding: 0; }
  blockquote { margin: 10px 0; padding: 6px 12px; border-left: 4px solid #2563EB; background: #EFF6FF; color: #1E3A8A; }
  .diyagram { margin: 10px 0 14px; text-align: center; page-break-inside: avoid; }
  .diyagram svg { max-width: 100%; height: auto; }
  pre.mermaid { background: none; border: none; }
  a { color: #2563EB; text-decoration: none; }
  hr { border: none; border-top: 1px solid #E2E8F0; margin: 16px 0; }
`;

const files = fs.readdirSync(docs).filter(f => f.endsWith('.md')).sort();
fs.mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
try {
  for (const f of files) {
    const md = fs.readFileSync(path.join(docs, f), 'utf8');
    const baslik = (md.match(/^#\s+(.+)$/m) || [, f])[1];
    const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${esc(baslik)}</title><style>${css}</style></head>
<body>${marked.parse(md)}
<script>${mermaidJs}</script>
<script>
  mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'loose',
    flowchart: { htmlLabels: true, useMaxWidth: true }, fontFamily: 'Segoe UI, Arial, sans-serif' });
  mermaid.run({ querySelector: 'pre.mermaid' })
    .then(() => { document.body.dataset.hazir = '1'; })
    .catch(e => { document.body.dataset.hazir = 'hata'; document.body.dataset.hata = String(e); });
</script></body></html>`;
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.waitForFunction(() => document.body.dataset.hazir, { timeout: 60000 });
    const durum = await page.evaluate(() => [document.body.dataset.hazir, document.body.dataset.hata || '',
      document.querySelectorAll('pre.mermaid svg').length, document.querySelectorAll('pre.mermaid').length]);
    if (durum[0] !== '1') throw new Error(`${f}: Mermaid hatasi: ${durum[1]}`);
    // Kontrol icin: SHOTS=<klasor> verilirse her diyagramin PNG goruntusu kaydedilir.
    if (process.env.SHOTS) {
      fs.mkdirSync(process.env.SHOTS, { recursive: true });
      await page.setViewport({ width: 1000, height: 1200 });
      const els = await page.$$('.diyagram');
      for (let i = 0; i < els.length; i++) {
        await els[i].screenshot({ path: path.join(process.env.SHOTS, `${f.replace(/\.md$/, '')}-${i + 1}.png`) });
      }
    }
    const hedef = path.join(out, f.replace(/\.md$/, '.pdf'));
    await page.pdf({
      path: hedef, format: 'A4', printBackground: true, displayHeaderFooter: true,
      margin: { top: '18mm', bottom: '18mm', left: '14mm', right: '14mm' },
      headerTemplate: `<div style="font-size:7.5pt;color:#64748B;width:100%;padding:0 14mm;font-family:Segoe UI,Arial">${esc(baslik)}</div>`,
      footerTemplate: `<div style="font-size:7.5pt;color:#64748B;width:100%;padding:0 14mm;font-family:Segoe UI,Arial;display:flex;justify-content:space-between"><span>Üretim Tarihçe Raporu · PAV-CANLI</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
    });
    await page.close();
    console.log(`${f} -> pdf/${path.basename(hedef)}  (diyagram ${durum[2]}/${durum[3]})`);
  }
} finally {
  await browser.close();
}
