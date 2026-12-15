// End-to-end checks: phone layouts, offline crawl, search, install and update.
// Usage: NODE_PATH=<folder with playwright> node test/e2e.cjs <sample content folder>
const { chromium, devices } = require('playwright');
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const JSZip = require('jszip');

const appDir = path.resolve(__dirname, '..');
const sample = path.resolve(process.argv[2] || '../fog-sample/sample-content');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'fog-test-'));
const content = path.join(work, 'content');
const dist = path.join(work, 'dist');
const PORT = 8047;
const base = `http://localhost:${PORT}/`;
const FONT = 'body,input,button{font-family:"Liberation Sans",sans-serif !important}';

let failures = 0;
let server;
let linkServer;
const check = (ok, label, detail = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? ` (${detail})` : ''}`);
};
const build = () => execFileSync('node', [path.join(appDir, 'build/build.mjs'), content, dist], { stdio: 'pipe' }).toString();

async function editDocx(file, from, to) {
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  const xml = await zip.file('word/document.xml').async('string');
  if (!xml.includes(from)) throw new Error(`"${from}" not found in ${file}`);
  zip.file('word/document.xml', xml.replace(from, to));
  fs.writeFileSync(file, await zip.generateAsync({ type: 'nodebuffer' }));
}

const openSearch = async (page) => {
  if (!(await page.locator('#q').isVisible())) {
    await page.click('.bar-search');
    await page.waitForURL(/search\/$/);
  }
};
const saved = (page) => page.waitForFunction(() => /now works without/.test(document.getElementById('toast').textContent), null, { timeout: 60000 });

(async () => {
  // ----- Test content: the sample plus awkward cases -----
  fs.cpSync(sample, content, { recursive: true });
  const anyDoc = path.join(content, '01 Safety/01 Fatigue/Fatigue.docx');
  const deep = path.join(content, '27 Deep ∕ Nested꞉ a very long section name to check wrapping/01 Level two/01 Level three');
  fs.mkdirSync(deep, { recursive: true });
  fs.copyFileSync(anyDoc, path.join(deep, '01 First document.docx'));
  fs.copyFileSync(anyDoc, path.join(deep, '02 Second document.docx'));
  fs.writeFileSync(path.join(deep, '03 Broken document.docx'), 'not a real document');
  fs.writeFileSync(path.join(deep, 'broken picture.png'), 'not a picture');
  fs.writeFileSync(path.join(deep, '~$First document.docx'), 'lock file');
  fs.writeFileSync(path.join(deep, 'cover.jpg'), 'old cover');
  fs.writeFileSync(
    path.join(content, '27 Deep ∕ Nested꞉ a very long section name to check wrapping/icon.svg'),
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" onload="alert(1)"><script>alert(1)</script><foreignObject><b>x</b></foreignObject><a href="javascript:alert(1)"><circle cx="12" cy="12" r="9" fill="red"/></a></svg>',
  );
  {
    const file = path.join(content, '02 First Aid/08 Asthma/Asthma.docx');
    const zip = await JSZip.loadAsync(fs.readFileSync(file));
    const xml = await zip.file('word/document.xml').async('string');
    zip.file('word/document.xml', xml.replace(/<w:body>/, '<w:body><w:p><w:r><w:t xml:space="preserve">Editor note: EDNOTECHECK keep this short.</w:t></w:r></w:p><w:p><w:r><w:rPr><w:vanish/></w:rPr><w:t>HIDDENCHECK</w:t></w:r><w:r><w:t>Visible after hidden.</w:t></w:r></w:p>'));
    fs.writeFileSync(file, await zip.generateAsync({ type: 'nodebuffer' }));
  }
  // PDFs: one alone in a folder (opens directly), one next to a Word document, one broken
  const pdfDir = path.join(content, '07 Storm & Water Damage/09 Flood Response Card');
  fs.mkdirSync(pdfDir, { recursive: true });
  execFileSync('node', [path.join(__dirname, 'make-pdf.cjs'), path.join(pdfDir, 'Flood Response Card.pdf')]);
  fs.copyFileSync(path.join(pdfDir, 'Flood Response Card.pdf'), path.join(content, '02 First Aid/45 Resources/Quick reference card.pdf'));
  fs.writeFileSync(path.join(deep, '04 Broken card.pdf'), 'not a real pdf');
  // Word document with small warning symbols in the text and pictures of other sizes
  fs.mkdirSync(path.join(content, '01 Safety/06 Fire Support Operations'), { recursive: true });
  fs.copyFileSync(path.join(__dirname, 'fixtures/inline-icons.docx'), path.join(content, '01 Safety/06 Fire Support Operations/Fire Support Operations.docx'));
  // Home page folder: heat card, key contacts and quick access (with Word-style dashes and quotes)
  fs.cpSync(path.join(__dirname, 'fixtures/home-page'), path.join(content, 'Home page'), { recursive: true });

  // Web shortcuts (.url files), served by a small separate server while the site is built
  const linkDir = path.join(work, 'linked');
  fs.mkdirSync(linkDir);
  execFileSync('node', [path.join(__dirname, 'make-pdf.cjs'), path.join(linkDir, 'card.pdf')]);
  fs.writeFileSync(path.join(linkDir, 'page.html'), '<!doctype html><title>Site</title><p>Hello');
  const LINK_PORT = 8048;
  linkServer = spawn('node', ['-e', `require('http').createServer((q,r)=>{const f=require('path').join(${JSON.stringify(linkDir)},q.url.slice(1));require('fs').readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':f.endsWith('.pdf')?'application/pdf':'text/html'});r.end(d)})}).listen(${LINK_PORT},'127.0.0.1')`]);
  await new Promise((r) => setTimeout(r, 500));
  const shortcut = (url) => `[InternetShortcut]\r\nURL=${url}\r\n`;
  fs.mkdirSync(path.join(content, '01 Safety/07 Linked card'), { recursive: true });
  fs.writeFileSync(path.join(content, '01 Safety/07 Linked card/Linked card.url'), shortcut(`http://127.0.0.1:${LINK_PORT}/card.pdf`));
  fs.writeFileSync(path.join(deep, '05 Website link.url'), shortcut(`http://127.0.0.1:${LINK_PORT}/page.html`));
  fs.writeFileSync(path.join(deep, '06 Broken link.url'), shortcut(`http://127.0.0.1:${LINK_PORT}/missing.pdf`));

  // Interactive tools (.html): one that talks to the page, one that does not, a "Save as web page" folder, a broken one
  {
    const toolDir = path.join(content, '07 Storm & Water Damage/10 Sandbag tool');
    fs.mkdirSync(toolDir, { recursive: true });
    fs.writeFileSync(
      path.join(toolDir, 'Sandbag tool.html'),
      `<!doctype html><html><head><title>Tool</title></head><body><div id="t" style="height:900px">TOOLCHECKWORD <span id="s">none</span> <span id="ls"></span></div><script>
try { localStorage.setItem('x', '1'); document.getElementById('ls').textContent = 'storage'; } catch (e) { document.getElementById('ls').textContent = 'no-storage'; }
try { parent.document.title; document.getElementById('ls').textContent += ' parent'; } catch (e) {}
addEventListener('message', function (e) { if (e.data && e.data.type === 'fog:settings') document.getElementById('s').textContent = e.data.theme + '/' + e.data.textSize; });
parent.postMessage({ type: 'fog:tool-height', height: 900 }, '*'); parent.postMessage({ type: 'fog:tool-ready' }, '*');
</script></body></html>`,
    );
    const other = path.join(content, '27 Deep ∕ Nested꞉ a very long section name to check wrapping');
    fs.writeFileSync(path.join(other, 'Saved page.htm'), '<!doctype html><title>x</title><p>Saved page text');
    fs.mkdirSync(path.join(other, 'Saved page_files'));
    fs.writeFileSync(path.join(other, 'Saved page_files/image001.png'), 'x');
    fs.writeFileSync(path.join(deep, '07 Broken tool.html'), 'just text, not a page');
  }

  // Every file type the build reads must also pass the OneDrive download filter
  for (const file of ['.github/workflows/publish.yml', 'bin/sync.sh']) {
    const allowed = (fs.readFileSync(path.join(appDir, file), 'utf8').match(/--filter '\+ \*\.\{([^}]+)\}'/) || [])[1]?.split(',') || [];
    const needed = ['docx', 'pdf', 'url', 'html', 'htm', 'jpg', 'jpeg', 'png', 'webp', 'svg'].filter((ext) => !allowed.includes(ext));
    check(needed.length === 0, `${file}: OneDrive download includes every file type the build reads`, needed.join(' '));
  }

  const report = build();
  linkServer.kill();
  {
    const page = fs.readFileSync(path.join(dist, 'storm-and-water-damage/sandbag-tool/index.html'), 'utf8');
    const sandbox = (page.match(/<iframe class="tool-frame"[^>]*sandbox="([^"]*)"/) || [])[1] || '';
    check(/allow-scripts/.test(sandbox) && !/allow-same-origin|allow-top-navigation/.test(sandbox) && /srcdoc="/.test(page), 'a tool is placed in its page in a sandboxed frame', sandbox);
    check(fs.readFileSync(path.join(dist, 'search.json'), 'utf8').includes('TOOLCHECKWORD'), 'search includes the text of a tool');
    const top = fs.readdirSync(path.join(dist, 'deep-nested-a-very-long-section-name-to-check-wrapping'));
    check(top.includes('saved-page') && !top.some((f) => /files/.test(f)), 'the folder saved next to a web page is not a section', top.join(' '));
  }
  {
    const files = Object.keys(JSON.parse(fs.readFileSync(path.join(dist, 'sw.js'), 'utf8').match(/const FILES = (\{.*?\});/s)[1]));
    check(!files.some((f) => f.startsWith('home-page/')), 'the Home page folder is not published as a section');
    const warnings = JSON.parse(fs.readFileSync(path.join(dist, 'build-report.json'), 'utf8')).warnings.map((w) => w.message).join(' | ');
    check(/no page called "No such page"/.test(warnings) && /"Resources" matches/.test(warnings) && /could not download/.test(warnings), 'unmatched quick access entries and failed downloads are reported as warnings');
  }
  {
    const page = fs.readFileSync(path.join(dist, 'first-aid/asthma/index.html'), 'utf8');
    const search = fs.readFileSync(path.join(dist, 'search.json'), 'utf8');
    check(!/EDNOTECHECK|HIDDENCHECK/.test(page + search) && page.includes('Visible after hidden.'), 'editor notes and hidden text stay out of the site and search');
  }
  check(/3 warnings|[1-9] warning/.test(report), 'bad files are skipped with warnings', report.trim().split('\n').pop());
  const icon = fs.readdirSync(path.join(dist, 'icons')).find((f) => /^s-.*\.svg$/.test(f));
  const iconText = icon ? fs.readFileSync(path.join(dist, 'icons', icon), 'utf8') : '';
  check(icon && !/script|foreignObject|onload|javascript:/i.test(iconText), 'unsafe SVG content is removed from icons');

  server = spawn('node', [path.join(appDir, 'server/serve.mjs'), dist, String(PORT), '127.0.0.1'], { env: { ...process.env, FOG_LOG: '1' } });
  let log = [];
  server.stdout.on('data', (d) => log.push(...d.toString().split('\n').filter((l) => l.startsWith('GET'))));
  await new Promise((r) => setTimeout(r, 600));

  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const files = Object.keys(JSON.parse(fs.readFileSync(path.join(dist, 'sw.js'), 'utf8').match(/const FILES = (\{.*?\});/s)[1]));
  const pages = files.filter((f) => f.endsWith('index.html')).map((f) => f.replace(/index\.html$/, ''));

  // ----- Phones: offline crawl, layout, search -----
  for (const name of ['iPhone 13', 'Pixel 7']) {
    const context = await browser.newContext({ ...devices[name] });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base);
    await saved(page);
    check(await page.locator('#install').isVisible(), `${name}: download icon is shown in the browser`);
    const sizes = await page.evaluate(() => [...document.querySelectorAll('.entries > li:not(.row-break)')].map((li) => li.className.match(/entry-(md|lg|xl)/)[1]).join(''));
    check(/xl/.test(sizes) && /lg/.test(sizes) && /md/.test(sizes), `${name}: home entries have three sizes`);

    await context.setOffline(true);
    let bad = [];
    for (const p of pages) {
      const response = await page.goto(base + p);
      const state = await page.evaluate(async () => {
        const images = [...document.images];
        images.forEach((img) => (img.loading = 'eager'));
        await Promise.all(images.map((img) => img.decode().catch(() => {})));
        return {
          h1: !!document.querySelector('h1'),
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          brokenImages: images.filter((img) => !img.naturalWidth).length,
          back: document.querySelector('.bar-back, .brand') !== null,
          home: document.body.classList.contains('home') || !!document.querySelector('.bar a[aria-label="Home"]'),
          notice: !document.getElementById('offline').hidden,
        };
      });
      if (response.status() !== 200 || !state.h1 || state.overflow > 0 || state.brokenImages || !state.back || !state.home || !state.notice) bad.push(`${p} ${response.status()} ${JSON.stringify(state)}`);
    }
    check(bad.length === 0, `${name}: all ${pages.length} pages load offline, fit the screen and show the offline notice`, bad.slice(0, 3).join(' | '));

    // Every link on a deep page resolves
    await page.goto(base + pages.find((p) => p.split('/').length > 4));
    const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.href).filter((h) => h.startsWith(location.origin)));
    let broken = [];
    for (const link of new Set(links.map((l) => l.split('#')[0]))) {
      const r = await page.request.fetch(link).catch(() => null); // direct request is offline too; use navigation instead
      if (r) continue;
      const nav = await page.goto(link);
      if (nav.status() !== 200) broken.push(link);
    }
    check(broken.length === 0, `${name}: links on a nested page work offline`, broken.join(' '));

    // Search
    await page.goto(base);
    const bar = await page.evaluate(() => ({
      labels: [...document.querySelectorAll('.tabbar a')].map((a) => a.textContent.trim()),
      current: document.querySelector('.tabbar a[aria-current="page"]')?.textContent.trim(),
      small: [...document.querySelectorAll('.tabbar a')].filter((a) => a.getBoundingClientRect().height < 60).length,
    }));
    check(bar.labels.join(',') === 'Home,Sections,Call,what3words' && bar.current === 'Home' && bar.small === 0, `${name}: bottom bar with four labelled buttons, Home marked`, JSON.stringify(bar));
    check(await page.locator('#q').isVisible(), `${name}: search box on the home screen`);
    const titles = await page.$$eval('.entry-title', (els) => els.map((e) => e.textContent));
    check(titles.join('|') === [...titles].sort((a, b) => a.localeCompare(b, 'en-AU', { numeric: true, sensitivity: 'base' })).join('|'), `${name}: home entries in alphabetical order`);
    const search = async (q) => {
      await openSearch(page);
      await page.fill('#q', q);
      await page.waitForFunction((q) => !document.getElementById('results').hidden && location.hash === '#q=' + encodeURIComponent(q), q);
      await page.waitForTimeout(250);
      return page.evaluate(() => ({
        count: document.querySelectorAll('.result').length,
        first: document.querySelector('.result-title')?.textContent || '',
        where: document.querySelector('.result-where')?.textContent || '',
        marks: document.querySelectorAll('.result mark').length,
        text: document.querySelector('.result-text')?.textContent || '',
      }));
    };
    const exact = await search('tourniquet');
    check(exact.count > 0 && exact.marks > 0 && exact.text.length > 20, `${name}: offline full-text search with highlighted snippet`, `${exact.count} results, first "${exact.first}"`);
    const fuzzy = await search('anaphylaxsis');
    check(/Anaphylaxis/.test(fuzzy.first) && /First Aid/.test(fuzzy.where), `${name}: fuzzy search finds Anaphylaxis with its location`, `${fuzzy.first} | ${fuzzy.where}`);
    const prefix = await search('hypoth');
    check(/Hypothermia/.test(prefix.first), `${name}: prefix search`, prefix.first);
    await page.locator('.result').first().click();
    await page.waitForLoadState();
    check((await page.locator('h1').textContent()).includes('Hypothermia'), `${name}: a search result opens its page`);
    await page.goBack();
    await page.waitForFunction(() => document.querySelectorAll('.result').length > 0);
    check(true, `${name}: going back restores the search`);

    // Search from an inner page, through the header search icon
    await page.goto(base + 'safety/');
    await page.click('.bar-search');
    await page.waitForURL(/search\/$/);
    check(await page.locator('#q').isVisible(), `${name}: the header search icon opens the Search page`);
    await page.fill('#q', 'hypoth');
    await page.waitForFunction(() => document.querySelectorAll('.result').length > 0);
    check(await page.locator('#content').isHidden(), `${name}: search works from inside a section`);

    // Home page extras (checked offline)
    await page.goto(base);
    const homeState = await page.evaluate(() => ({
      card: document.querySelector('.home-card h2')?.textContent.trim(),
      quick: [...document.querySelectorAll('.home-quick a')].map((a) => [a.textContent, a.getAttribute('href')]),
      tel: [...document.querySelectorAll('.home-contacts a')].map((a) => a.getAttribute('href')),
      tiles: [...document.querySelectorAll('.entry-title')].map((e) => e.textContent),
    }));
    check(homeState.card === 'Heat safety', `${name}: the heat safety card is on the home page`, homeState.card);
    const quickTitles = homeState.quick.map((q) => q[0]);
    check(
      quickTitles.includes('Primary Assessment - DRSABCD') && quickTitles.includes("Head Injuries / Raccoon Eyes / Battle's Sign") && homeState.quick.some(([t, h]) => t === 'Resources' && h === 'first-aid/resources/'),
      `${name}: quick access finds pages despite Word dashes and quotes`, JSON.stringify(quickTitles),
    );
    const quickLayout = await page.evaluate(() => {
      const ul = document.querySelector('.home-quick ul');
      const rows = [...ul.querySelectorAll('a')].map((a) => a.getBoundingClientRect());
      return { sideways: ul.scrollWidth > ul.clientWidth + 1, fullWidth: rows.every((r) => r.width >= ul.clientWidth - 4), tall: rows.every((r) => r.height >= 60) };
    });
    check(!quickLayout.sideways && quickLayout.fullWidth && quickLayout.tall, `${name}: quick access is a list of full-width rows (no sideways scrolling)`, JSON.stringify(quickLayout));
    let quickBad = [];
    for (const [, href] of homeState.quick) if ((await page.goto(base + href)).status() !== 200) quickBad.push(href);
    check(quickBad.length === 0, `${name}: quick access links open offline`, quickBad.join(' '));
    check(['tel:000', 'tel:1300975707', 'tel:0855501002'].every((t) => homeState.tel.includes(t)), `${name}: key contacts dial correctly (08 added to local numbers)`, homeState.tel.join(' '));
    check(homeState.tel.includes('mailto:south.duty@example.org') && !homeState.tel.includes('mailto:'), `${name}: key contacts with an email address get an email button`);
    check(!homeState.tiles.includes('Home page'), `${name}: no "Home page" section on the home screen`);

    // Web shortcuts
    await page.goto(base + 'safety/linked-card/');
    const linked = await page.evaluate(async () => {
      const imgs = [...document.querySelectorAll('.pdf-page img')];
      imgs.forEach((i) => (i.loading = 'eager'));
      await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
      return { pages: imgs.filter((i) => i.naturalWidth).length, source: !!document.querySelector('.pdf-source a') };
    });
    check(linked.pages === 3 && linked.source, `${name}: a shortcut to a PDF shows the downloaded PDF offline`, JSON.stringify(linked));
    await page.goto(base + pages.find((p) => p.includes('website-link')));
    check((await page.locator('.pdf-open a').textContent()) === 'Open the website', `${name}: a shortcut to a website shows an open button`);
    await page.goto(base + pages.find((p) => p.includes('broken-link')));
    check(/could not be downloaded/.test(await page.locator('.prose').textContent()), `${name}: a shortcut that cannot be downloaded shows a short message`);

    // Bottom bar pages (offline)
    await page.goto(base + 'sections/');
    const listed = await page.locator('.section-list > li').count();
    check(listed === homeState.tiles.length && (await page.locator('.tabbar a[aria-current="page"]').textContent()).trim() === 'Sections', `${name}: Sections page lists every section`, `${listed} of ${homeState.tiles.length}`);
    await page.fill('#filter', 'first');
    check((await page.locator('.section-list > li:visible').count()) >= 1 && (await page.locator('.section-list > li:visible').count()) < listed, `${name}: the Sections page can be filtered`);
    await page.goto(base + 'key-contacts/');
    check((await page.locator('.contact-list a[href="tel:0855501002"]').count()) > 0, `${name}: Contacts page has the key contacts`);
    await page.goto(base + 'my-location/');
    check((await page.locator('#locate').isVisible()) && (await page.locator('#pos-card[data-key]').count()) === 0, `${name}: Location page works without a what3words key`);

    // Section filter
    await page.goto(base + 'first-aid/');
    await page.fill('#filter', 'cardio');
    const shown = await page.locator('#topics > li:visible').count();
    await page.fill('#filter', '');
    const topicTitles = await page.$$eval('.topic-title', (els) => els.map((e) => e.textContent));
    check(topicTitles.join('|') === [...topicTitles].sort((a, b) => a.localeCompare(b, 'en-AU', { numeric: true, sensitivity: 'base' })).join('|'), `${name}: topics inside a section in alphabetical order`);
    check(shown === 4, `${name}: section filter narrows 45 topics`, `${shown} shown`);
    check((await page.locator('#filter').count()) === 1 && (await page.goto(base + 'safety/')) && (await page.locator('#filter').count()) === 0, `${name}: filter only on long sections`);

    // Contents list, colours, full-screen picture
    await page.goto(base + 'map-reading-and-navigation/navigation/');
    await page.locator('.prose img').first().click();
    check(await page.locator('dialog.viewer[open] img').isVisible(), `${name}: tapping a picture shows it full screen`);
    await page.locator('.viewer-close').click();
    check((await page.locator('.gallery img').count()) === 1, `${name}: folder pictures are shown below a single document`);
    await page.goto(base + 'safety/bushfire-safety/');
    const colours = await page.evaluate(() => ({
      cell: getComputedStyle(document.querySelector('td[style]')).backgroundColor,
      text: getComputedStyle(document.querySelector('.prose span[style*="color"]')).color,
      scroll: !!document.querySelector('.table-scroll > table'),
    }));
    check(colours.cell === 'rgb(183, 228, 168)' && colours.text === 'rgb(192, 0, 0)' && colours.scroll, `${name}: text colour and cell shading are kept`, JSON.stringify(colours));

    // Unknown address
    const missing = await page.goto(base + 'no/such/page/');
    check(missing.status() === 404 && /Page not found/.test(await page.content()), `${name}: unknown address shows "Page not found" offline`);
    await page.click('#home');
    await page.waitForLoadState();
    check(page.url() === base, `${name}: the link on that page goes home`);
    await page.goto(base + 'first-aid');
    check(page.url() === base + 'first-aid/', `${name}: address without a trailing slash still opens`);

    // PDF
    await page.goto(base + 'storm-and-water-damage/flood-response-card/');
    const pdfState = await page.evaluate(async () => {
      const imgs = [...document.querySelectorAll('.pdf-page img')];
      imgs.forEach((i) => (i.loading = 'eager'));
      await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
      return { pages: imgs.length, loaded: imgs.filter((i) => i.naturalWidth > 0).length, title: document.querySelector('h1').textContent, link: document.querySelector('.pdf-open a')?.href };
    });
    check(pdfState.pages === 3 && pdfState.loaded === 3 && pdfState.title === 'Flood Response Card', `${name}: a folder with one PDF opens straight to its pages`, JSON.stringify(pdfState));
    const pdfHead = await page.evaluate(async (url) => {
      const r = await fetch(url);
      return `${r.status} ${new TextDecoder().decode((await r.arrayBuffer()).slice(0, 5))}`;
    }, pdfState.link);
    check(pdfHead === '200 %PDF-', `${name}: the original PDF opens offline`, pdfHead);
    await page.goto(base);
    await openSearch(page);
    await page.fill('#q', 'lastpageword');
    await page.waitForSelector('.result');
    check((await page.locator('.result-title').allTextContents()).includes('Flood Response Card'), `${name}: search finds text on any page of a PDF`);
    await page.goto(base + 'storm-and-water-damage/flood-response-card/');
    await page.locator('.pdf-page img').first().click();
    check((await page.locator('dialog.viewer[open]').count()) === 0, `${name}: PDF pages are part of the page (no picture viewer)`);

    // Small symbols in Word stay in the line of text at their Word size
    await page.goto(base + 'safety/fire-support-operations/');
    const icons = await page.evaluate(() =>
      [...document.querySelectorAll('img.icon-inline')].map((img) => {
        const r = img.getBoundingClientRect();
        const text = img.nextElementSibling.getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height), sameLine: r.top < text.bottom && r.bottom > text.top, parent: img.parentElement.tagName };
      }),
    );
    check(icons.length === 2 && icons[0].w === 22 && icons[0].h === 20 && icons.every((i) => i.sameLine && i.parent === 'P'), `${name}: small symbols stay in the line of text`, JSON.stringify(icons));
    const medium = await page.locator('img[alt="Medium diagram"]').evaluate((img) => Math.round(img.getBoundingClientRect().width));
    check(medium === 240, `${name}: pictures keep their size from Word`, `${medium}px`);
    await page.locator('img.icon-inline').first().click();
    check((await page.locator('dialog.viewer[open]').count()) === 0, `${name}: tapping a symbol does not open the picture viewer`);

    await page.goto(base + 'first-aid/resources/');
    check((await page.locator('.topic-title').allTextContents()).includes('Quick reference card'), `${name}: a PDF next to a Word document is listed as a topic`);
    await page.goto(base + pages.find((p) => p.includes('broken-card')));
    check(/could not be displayed/.test(await page.locator('.prose').textContent()), `${name}: a broken PDF shows a short message`);

    // Broken document
    const brokenDoc = pages.find((p) => p.includes('broken-document'));
    await page.goto(base + brokenDoc);
    check(/could not be displayed/.test(await page.locator('.prose').textContent()), `${name}: a broken document shows a short message`);

    if (name === 'iPhone 13') {
      await page.goto(base);
      await page.click('#install');
      check(/Add to Home Screen/.test(await page.locator('dialog.sheet').textContent()), `${name}: download icon shows the Add to Home Screen steps`);
    }
    check(errors.length === 0, `${name}: no script errors`, errors.join('; '));
    await context.setOffline(false);
    await context.close();
  }

  // ----- Online 404 -----
  {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    const page = await context.newPage();
    const r = await page.goto(base + 'no/such/page/');
    check(r.status() === 404 && /Page not found/.test(await page.content()), 'unknown address shows "Page not found" online');
    check(await page.locator('#home').isVisible(), 'the page has a link home');
    await context.close();
  }

  // ----- Interactive tool: grows to fit, follows the guide's theme, has no access to the guide -----
  {
    const tctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' });
    const tpage = await tctx.newPage();
    await tpage.addInitScript(() => localStorage.setItem('fog-text-size', 'large'));
    await tpage.goto(base + 'storm-and-water-damage/sandbag-tool/');
    const frame = tpage.frameLocator('.tool-frame');
    await tpage.waitForFunction(() => document.querySelector('.tool-frame').classList.contains('shown'));
    const state = await tpage.evaluate(() => document.querySelector('.tool-frame').getBoundingClientRect().height);
    const told = await frame.locator('#s').textContent();
    check(Math.round(state) === 900 && told === 'light/large', 'tool: frame fits the tool and the tool gets the guide\'s theme and text size', `${state} ${told}`);
    check((await frame.locator('#ls').textContent()) === 'no-storage', 'tool: no access to the guide\'s storage or page');
    await tpage.evaluate(() => { const r = document.querySelector('input[name="theme"][value="dark"]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); });
    await tpage.waitForTimeout(200);
    check((await frame.locator('#s').textContent()) === 'dark/large', 'tool: a theme change in the menu reaches the tool');
    await tctx.close();
  }

  // ----- Install -----
  {
    const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const dpage = await desktop.newPage();
    await dpage.goto(base);
    await saved(dpage);
    check(await dpage.locator('#install').isHidden(), 'download icon is hidden on desktop');
    check((await dpage.locator('.tabbar').isHidden()) && (await dpage.locator('.bar-links a').count()) === 3, 'desktop: header links instead of the bottom bar');
    await dpage.goto(base + 'first-aid/burns/');
    const pos = await dpage.evaluate(() => ({ bar: document.querySelector('.bar-in').getBoundingClientRect().bottom, search: document.getElementById('q').getBoundingClientRect().top }));
    check((await dpage.locator('#q').isVisible()) && (await dpage.locator('#search-toggle').isHidden()) && pos.search > pos.bar, 'desktop: search bar below the header on every page, no search icon', JSON.stringify(pos));
    await dpage.goto(base);
    const perRow = await dpage.evaluate(() => {
      const rows = {};
      for (const li of document.querySelectorAll('.entries > li:not(.row-break)')) {
        const top = Math.round(li.getBoundingClientRect().top);
        rows[top] = (rows[top] || 0) + 1;
      }
      return Object.values(rows);
    });
    check(perRow.slice(0, -1).every((n) => n >= 3), 'desktop: at least 3 entries per row except the last', perRow.join(' '));
    const cdp = await desktop.newCDPSession(dpage);
    const installabilityErrors = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors
      // Some Chromium builds treat test windows as incognito, where no site can be installed
      .filter((e) => e.errorId !== 'in-incognito');
    check(installabilityErrors.length === 0, 'no installability errors', JSON.stringify(installabilityErrors));
    const manifest = await cdp.send('Page.getAppManifest');
    check(manifest.errors.length === 0 && /"short_name": "FOG"/.test(manifest.data), 'manifest is valid');
    await desktop.close();

    const phone = await browser.newContext({ ...devices['Pixel 7'] });
    const ppage = await phone.newPage();
    await ppage.addInitScript(() => {
      const real = window.matchMedia.bind(window);
      window.matchMedia = (q) => (q.includes('display-mode: standalone') ? { matches: true, addEventListener() {} } : real(q));
    });
    await ppage.goto(base);
    check(await ppage.locator('#install').isHidden(), 'download icon is hidden inside the installed app');
    await phone.close();
  }

  // ----- My location -----
  {
    const allowed = await browser.newContext({ ...devices['Pixel 7'], geolocation: { latitude: -34.9285, longitude: 138.6007, accuracy: 12 }, permissions: ['geolocation'] });
    const p = await allowed.newPage();
    await p.goto(base + 'my-location/');
    await p.click('#locate');
    await p.waitForSelector('#loc-result:not([hidden])');
    const shown = { coords: await p.locator('#loc-coords').textContent(), acc: await p.locator('#loc-acc').textContent() };
    check(shown.coords === '-34.92850, 138.60070' && /about 12 m/.test(shown.acc), 'location: shows GPS coordinates and accuracy', JSON.stringify(shown));
    await allowed.close();
    const denied = await browser.newContext({ ...devices['Pixel 7'] });
    const d = await denied.newPage();
    await d.goto(base + 'my-location/');
    await d.click('#locate');
    await d.waitForSelector('#loc-error:not([hidden])', { timeout: 30000 });
    check(/turned off|not available|GPS fix/.test(await d.locator('#loc-error').textContent()), 'location: a plain message when location is not allowed');
    await denied.close();
  }

  // ----- Update -----
  {
    const context = await browser.newContext({ ...devices['Pixel 7'] });
    const page = await context.newPage();
    await page.goto(base);
    await saved(page);
    await page.goto(base + 'first-aid/burns/');
    const before = await page.locator('.prose').textContent();
    const word = before.match(/[A-Z][a-z]{5,}/)[0];
    await context.close();

    // Same device comes back later: keep storage by reusing a persistent profile
    const profile = path.join(work, 'profile');
    const persistent = await chromium.launchPersistentContext(profile, { ...devices['Pixel 7'], ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
    const p2 = persistent.pages()[0] || (await persistent.newPage());
    await p2.goto(base);
    await saved(p2);
    await p2.goto(base + 'first-aid/burns/');

    await editDocx(path.join(content, '02 First Aid/11 Burns/Burns.docx'), word, 'Zebracrossing');
    build();

    // The server changes a file while the update is downloading: the update must be abandoned, not mixed
    const burnsFile = path.join(dist, 'first-aid/burns/index.html');
    const goodBurns = fs.readFileSync(burnsFile);
    fs.appendFileSync(burnsFile, '<!-- changed during download -->');
    await p2.goto(base + 'first-aid/burns/');
    await p2.waitForTimeout(6000);
    const midState = { updated: /has been updated/.test(await p2.locator('#toast').textContent()), text: await p2.locator('.prose').textContent() };
    check(!midState.updated && !midState.text.includes('Zebracrossing'), 'update: a file that changes during download leaves the saved copy unchanged', JSON.stringify({ updated: midState.updated }));
    fs.writeFileSync(burnsFile, goodBurns);
    log = [];
    await p2.goto(base + 'first-aid/burns/'); // reopen while online
    await p2.waitForFunction(() => /has been updated/.test(document.getElementById('toast').textContent), null, { timeout: 30000 });
    check(true, 'update: the user is told the guide has been updated');
    check((await p2.locator('.prose').textContent()).includes('Zebracrossing'), 'update: the new text appears');
    const fetched = [...new Set(log.map((l) => l.slice(4)))].filter((u) => u !== '/sw.js');
    check(fetched.length > 0 && fetched.length <= 4 && fetched.includes('/first-aid/burns/'), 'update: only changed files are downloaded', fetched.join(' '));
    await persistent.setOffline(true);
    await p2.goto(base);
    await p2.goto(base + 'first-aid/burns/');
    check((await p2.locator('.prose').textContent()).includes('Zebracrossing'), 'update: the new text stays available offline');
    await p2.goto(base);
    await openSearch(p2);
    await p2.fill('#q', 'zebracrossing');
    await p2.waitForFunction(() => document.querySelectorAll('.result').length > 0);
    check(true, 'update: offline search finds the new text');
    await persistent.close();
  }

  await browser.close();
  server.kill();
  fs.rmSync(work, { recursive: true, force: true });
  console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
  process.exit(failures ? 1 : 0);
})().catch((error) => {
  console.error(error);
  server?.kill();
  linkServer?.kill();
  process.exit(1);
});
