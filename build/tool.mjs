import fs from 'node:fs/promises';
import * as cheerio from 'cheerio';
import { esc } from './util.mjs';

const MAX_MEGABYTES = 3;
// Addresses that work from inside the page: other websites, data, in-page anchors, phone and email links
const SELF_CONTAINED = /^(https?:|data:|blob:|#|mailto:|tel:|sms:|javascript:|about:)/i;

/**
 * An interactive tool (a single .html file, such as a calculator) becomes a page that shows it
 * in a sandboxed frame. The file is placed in the page itself (srcdoc), so it is kept offline
 * with the page and has no address of its own. The sandbox gives it a separate, empty origin:
 * its scripts run but cannot read the guide's storage, cookies or offline copy.
 *
 * The page and the tool talk by messages (see README, "Interactive tools"):
 *  - tool → page {type:'fog:tool-height', height}  the frame grows to fit, so the page scrolls as one
 *  - tool → page {type:'fog:tool-ready'}            the page answers with the settings below
 *  - page → tool {type:'fog:settings', theme:'light'|'dark', textSize:'normal'|'large'|'larger'}
 * Returns { html, text, headings, warnings, wide }.
 */
export async function convertTool(file, { title }) {
  const warnings = [];
  const data = await fs.readFile(file);
  if (data.length > MAX_MEGABYTES * 1048576) throw new Error(`the file is larger than ${MAX_MEGABYTES} MB`);
  const source = data.toString('utf8').replace(/^﻿/, '');
  if (!/<(html|body|script|div|main|form)\b/i.test(source)) throw new Error('the file does not look like a web page');

  const $ = cheerio.load(source);
  // Files saved next to it (pictures, styles, scripts) are not published: a tool must be one file
  const outside = new Set();
  $('img[src], script[src], link[rel~="stylesheet"][href], iframe[src], video[src], audio[src], source[src]').each((_, el) => {
    const address = ($(el).attr('src') || $(el).attr('href') || '').trim();
    if (address && !SELF_CONTAINED.test(address)) outside.add(address);
  });
  if (outside.size) warnings.push(`it uses files that are not inside it (${[...outside].slice(0, 3).join(', ')}${outside.size > 3 ? ', …' : ''}); save the tool as one file`);

  // Text for search: what a person reads, without code
  $('script, style, noscript, template, head').remove();
  const text = $('body').text().replace(/\s+/g, ' ').trim();

  const html = `<div class="tool">
<iframe class="tool-frame" title="${esc(title)}" sandbox="allow-scripts allow-modals allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" srcdoc="${esc(source)}"></iframe>
<noscript><p class="empty">This tool needs JavaScript.</p></noscript>
</div>`;
  return { html, text, headings: [], warnings, wide: true };
}
