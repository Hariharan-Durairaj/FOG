// Writes the "Home page" Word documents.  Usage: node make-home-page.mjs <out dir> [--test]
import fs from 'node:fs';
import path from 'node:path';
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType } from 'docx';

const out = process.argv[2];
const test = process.argv.includes('--test');
fs.mkdirSync(out, { recursive: true });
const note = (text) => new Paragraph({ children: [new TextRun({ text: `Editor note: ${text}`, italics: true, color: '666666' })] });
const p = (...runs) => new Paragraph({ children: runs.map((r) => (typeof r === 'string' ? new TextRun(r) : new TextRun(r))) });
const bullet = (text) => new Paragraph({ children: [new TextRun(text)], bullet: { level: 0 } });
const write = async (name, children) => {
  const doc = new Document({ creator: 'Demo', sections: [{ children }] });
  fs.writeFileSync(path.join(out, name), await Packer.toBuffer(doc));
};
const cell = (text, bold) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text, bold })] })] });
const row = (cells, bold) => new TableRow({ children: cells.map((c) => cell(c, bold)) });

// Key contacts: a table with the columns Name, Number, Note. The first row is a heading.
// Organisation numbers are dummies from the ACMA fictitious ranges (08 5550 xxxx, 1300 975 707);
// 000 and national public lines are real.
const contacts = [
  ['Emergency', '000', 'Police, fire, ambulance'],
  ['Storm and flood help line', '1300 975 707', 'Demo number'],
  ['South Region Duty Officer', '5550 1002', 'south.duty@example.org'],
  ['North Region Duty Officer', '5550 1001', 'north.duty@example.org'],
  ['RPA Duty Officer', '5550 1009', 'rpa.duty@example.org'],
  ['Police Assistance Line', '131 444', 'Non-urgent police help'],
  ['Poisons Information', '13 11 26', ''],
];
await write('Key contacts.docx', [
  note('Shown on the home page as tap-to-call numbers. Keep the three columns: Name, Number, Note. Numbers can include spaces. Local 8-digit numbers get the 08 area code automatically.'),
  new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [row(['Name', 'Number', 'Note'], true), ...contacts.map((c) => row(c))] }),
]);

// Quick access: one page title per line. Use "Section › Page" when two pages share a title.
const quick = test
  ? ['Primary Assessment – DRSABCD', 'Hyperthermia', "Head Injuries / Raccoon Eyes / Battle’s Sign", 'First Aid › Resources', 'Resources', 'No such page']
  : ['Primary Assessment - DRSABCD', 'Hyperthermia', 'Hydration', 'Fallen Conductors', 'Bushfire Safety'];
await write('Quick access.docx', [
  note('Shown on the home page as buttons. Write one page title per line, exactly as it appears in the app. If two pages share a title (for example Resources), write "Section › Page", such as "First Aid › Resources".'),
  ...quick.map(bullet),
]);

// Heat safety card. Wording taken from the Hydration and Hyperthermia pages.
await write('Heat safety.docx', [
  note('Seasonal card shown at the top of the home page. Wording is from the Hydration and Hyperthermia pages. To remove the card, delete this file or start its name with an underscore.'),
  p({ text: 'Heat stroke is life-threatening. Call 000 and cool the person rapidly with water and fanning.', bold: true, color: 'C00000' }),
  p('Dehydration reduces strength, concentration and tolerance to heat.'),
  bullet('Start each shift well hydrated.'),
  bullet('Drink small amounts often, before you feel thirsty.'),
  bullet('Add electrolyte drinks during long periods of heavy sweating.'),
  bullet('Heat exhaustion (heavy sweating, pale skin, headache, nausea, cramps): rest in shade, cool down, sips of water.'),
]);
console.log('written to', out);
