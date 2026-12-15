import fs from 'node:fs/promises';
import path from 'node:path';
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType,
  ImageRun, LevelFormat, AlignmentType, ExternalHyperlink, ShadingType,
} from 'docx';
import { iconFile, treeDiagram, roofDiagram, gridDiagram, compassDiagram, sandbagDiagram, roofTermsDiagram } from './art.mjs';

const OUT = path.resolve(process.argv[2] || 'sample-content');
const TMP = path.resolve('art-tmp');

// ---------- writing helpers ----------
let listInstance = 0;
const runs = (parts) => (Array.isArray(parts) ? parts : [parts]).map((p) => new TextRun(p));
const h1 = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_1 });
const h2 = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_2 });
const p = (...parts) => new Paragraph({ children: runs(parts.flat()) });
const b = (text) => ({ text, bold: true });
const i = (text) => ({ text, italics: true });
const red = (text) => ({ text, bold: true, color: 'C00000' });
const hl = (text) => ({ text, highlight: 'yellow' });
const bullets = (items) => items.map((item) => new Paragraph({ children: runs(item), bullet: { level: 0 } }));
const steps = (items) => {
  const instance = ++listInstance;
  return items.map((item) => new Paragraph({ children: runs(item), numbering: { reference: 'steps', level: 0, instance } }));
};
const callout = (...parts) => new Paragraph({ style: 'IntenseQuote', children: runs(parts.flat()) });
const warning = (text) =>
  new Paragraph({ children: [new TextRun({ text, bold: true, color: 'C00000', shading: { type: ShadingType.CLEAR, fill: 'FDE8E8', color: 'auto' } })] });
const link = (text, url) => new Paragraph({ children: [new ExternalHyperlink({ link: url, children: [new TextRun({ text, style: 'Hyperlink' })] })] });
const cell = (content, { header = false, fill } = {}) =>
  new TableCell({
    children: [new Paragraph({ children: runs(header ? [{ text: content, bold: true }] : content) })],
    shading: header ? { type: ShadingType.CLEAR, fill: 'E7ECF2', color: 'auto' } : fill ? { type: ShadingType.CLEAR, fill, color: 'auto' } : undefined,
  });
const table = (head, rows, fills = []) =>
  new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: head.map((h) => cell(h, { header: true })) }),
      ...rows.map((r, ri) => new TableRow({ children: r.map((c, ci) => cell(c, { fill: ci === 0 ? fills[ri] : undefined })) })),
    ],
  });
const checklist = (items) => table(['Check', 'OK'], items.map((t) => [t, '☐']));
const image = async (file, width, height, alt) =>
  new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new ImageRun({ type: 'png', data: await fs.readFile(file), transformation: { width, height }, altText: { title: alt, description: alt, name: alt } })],
  });
const title = (text) => new Paragraph({ text, heading: HeadingLevel.TITLE });

async function writeDoc(rel, children) {
  const file = path.join(OUT, rel);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const doc = new Document({
    creator: 'Demo',
    title: path.basename(rel, '.docx'),
    styles: {
      default: { document: { run: { font: 'Calibri', size: 22 } } },
      paragraphStyles: [
        { id: 'IntenseQuote', name: 'Intense Quote', basedOn: 'Normal', run: { bold: true, color: '9A3412' }, paragraph: { indent: { left: 360 }, spacing: { before: 120, after: 120 } } },
      ],
    },
    numbering: {
      config: [{ reference: 'steps', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] }],
    },
    sections: [{ children: children.flat(2) }],
  });
  await fs.writeFile(file, await Packer.toBuffer(doc));
}
const copy = (from, to) => fs.copyFile(path.join(TMP, from), path.join(OUT, to));

// ---------- setup ----------
await fs.rm(OUT, { recursive: true, force: true });
await fs.mkdir(TMP, { recursive: true });
await treeDiagram(path.join(TMP, 'tree.png'));
await roofDiagram(path.join(TMP, 'roof.png'));
await gridDiagram(path.join(TMP, 'grid.png'));
await compassDiagram(path.join(TMP, 'compass.png'));
await sandbagDiagram(path.join(TMP, 'sandbag.png'));

const S = [
  ['01 Safety', 'shield-check'],
  ['02 First Aid', 'first-aid-kit'],
  ['03 Incident Management', 'hierarchy-2'],
  ['04 The 10 responsibilities of the Control Agency', 'list-numbers'],
  ['05 Briefings, Debriefings, Notifications & Media', 'speakerphone'],
  ['06 Electrical Safety, Emergency Power & Lighting', 'bolt'],
  ['07 Storm & Water Damage', 'cloud-storm'],
  ['08 Working Safely at Heights', 'ladder'],
  ['09 Chainsaw Operations', 'chainsaw'],
  ['10 Knots and Lashings', 'knot'],
  ['11 Casualty Handling', 'stretcher'],
  ['12 Road Crash Rescue', 'car-crash'],
  ['13 Marine Rescue Operations', 'lifebuoy'],
  ['14 Land Search', 'binoculars'],
  ['15 Map Reading & Navigation', 'map-2'],
  ['16 Operational Communications', 'radio'],
  ['17 Vehicles & Driving', 'truck'],
  ['18 Aircraft Safety', 'helicopter'],
  ['19 Urban Search & Rescue', 'home-search'],
  ['20 Traffic Management', 'traffic-cone'],
  ['21 Vertical Rescue', 'mountain'],
  ['22 Shoring', 'shoring'],
  ['23 Confined Space Rescue', 'confined'],
  ['24 Swiftwater Rescue', 'ripple'],
  ['25 Large Animal Rescue', 'horse'],
  ['26 Recruiting in the Field', 'users-plus'],
];
const F = Object.fromEntries(S.map(([name]) => [name.slice(0, 2), name]));
for (const [folder, icon] of S) {
  await fs.mkdir(path.join(OUT, folder), { recursive: true });
  await iconFile(icon, path.join(OUT, folder, 'icon.svg'));
}
const doc = (sec, rel, children) => writeDoc(`${F[sec]}/${rel}`, children);
const img = (from, sec, rel) => copy(from, `${F[sec]}/${rel}`);

// ----- one sub-folder per heading, each holding a document with the same name -----
const counters = {};
const sub = (sec, heading, children) => {
  counters[sec] = (counters[sec] || 0) + 1;
  return doc(sec, `${String(counters[sec]).padStart(2, '0')} ${heading}/${heading}.docx`, children);
};
const subImg = (sec, heading, from, name) => img(from, sec, `${String(counters[sec]).padStart(2, '0')} ${heading}/${name}`);
const res = (sec, intro, links) => sub(sec, 'Resources', [p(intro), ...links.map(([t, u]) => link(t, u))]);
const call000 = (text = 'Call Triple Zero (000).') => p(red(text));
const SES = ['SA State Emergency Service', 'https://www.ses.sa.gov.au/'];
const SWA = ['Safe Work Australia', 'https://www.safeworkaustralia.gov.au/'];
const BOM = ['Bureau of Meteorology', 'https://www.bom.gov.au/'];
await roofTermsDiagram(path.join(TMP, 'roofterms.png'));

// ======================= 01 Safety =======================
await sub('01', 'Fatigue', [
  p('Fatigue reduces judgement and reaction time. Team leaders must monitor members and rotate tasks.'),
  h1('Limits'),
  table(['Item', 'Guide'], [['Maximum shift', '12 hours including travel'], ['Break', 'At least 10 minutes every 2 hours'], ['Rest between shifts', 'At least 10 hours']]),
  h1('Warning signs'),
  bullets(['Yawning and heavy eyelids', 'Slow reactions or poor concentration', 'Irritability', 'Making small mistakes']),
  callout('Speak up if you or a team member shows signs of fatigue.'),
]);
await sub('01', 'Hydration', [
  p('Dehydration reduces strength, concentration and tolerance to heat.'),
  h1('Good practice'),
  bullets(['Start each shift well hydrated.', 'Drink small amounts often, before you feel thirsty.', 'Add electrolyte drinks during long periods of heavy sweating.', 'Limit caffeine and avoid alcohol before and during deployment.']),
  h1('Check your urine colour'),
  table(['Colour', 'Meaning'], [['Pale straw', 'Well hydrated'], ['Dark yellow', 'Drink more water now'], ['Amber or brown', 'Dehydrated. Stop, drink and tell your team leader']], ['FEF9C3', 'FDE047', 'D97706']),
]);
await sub('01', 'Bushfire Safety', [
  warning('Do not enter a fire ground unless tasked and authorised by the Control Agency.'),
  bullets(['Check the fire danger rating and current warnings before deploying.', 'Wear PPE suitable for the task, including eye protection and a P2 mask for smoke.', 'Carry water and know your escape routes.', 'Keep vehicles facing the exit route.', 'Leave early if wind, smoke or fire behaviour changes.']),
  h1('Fire danger ratings'),
  table(['Rating', 'What to do'], [
    [[b('Moderate')], 'Plan and prepare'], [[b('High')], 'Be ready to act'], [[b('Extreme')], 'Take action now to protect life and property'],
    [[{ text: 'Catastrophic', bold: true, color: 'FFFFFF' }], 'For your survival, leave bushfire risk areas'],
  ], ['B7E4A8', 'FFE066', 'F8A13F', 'B91C1C']),
]);
await sub('01', 'Asbestos', [
  p('Buildings constructed before 1990 may contain asbestos, especially in fibre cement sheeting, eaves, roofing and floor coverings.'),
  bullets(['Do not cut, drill, break or sweep the material.', 'Wet down broken material lightly to reduce dust.', 'Keep people away and report it to the team leader.', 'Cover with plastic sheeting only if directed and wearing the correct respirator.']),
  callout('Damaged material that may contain asbestos is left for licensed removalists.'),
]);
await sub('01', 'Stress Prevention & Management (SPAM)', [
  p('Emergency work can be stressful. Looking after your wellbeing and your team mates is part of operating safely.'),
  h1('Signs of stress'),
  bullets(['Trouble sleeping or nightmares', 'Irritability, anger or withdrawing from others', 'Difficulty concentrating', 'Increased use of alcohol or other substances']),
  h1('Support'),
  table(['Service', 'Contact'], [['Peer support', 'Ask your unit manager for your peer supporter'], ['Employee Assistance Program', 'Free, confidential counselling'], ['Lifeline', '13 11 14'], ['Beyond Blue', '1300 22 4636']]),
  callout('Reaching out is a sign of strength, not weakness.'),
]);

// ======================= 02 First Aid =======================
const fa = (name, children) => sub('02', name, children);
await fa('Primary Assessment - DRSABCD', [
  p('Follow the DRSABCD action plan for any unresponsive casualty.'),
  table(['', 'Action'], [
    [[b('D')], 'Danger: check for danger to you, bystanders and the casualty'],
    [[b('R')], 'Response: talk and touch. Is the casualty conscious?'],
    [[b('S')], 'Send for help: call Triple Zero (000)'],
    [[b('A')], 'Airway: open the mouth and check for foreign material'],
    [[b('B')], 'Breathing: look, listen and feel for normal breathing'],
    [[b('C')], 'CPR: 30 compressions to 2 breaths if not breathing normally'],
    [[b('D')], 'Defibrillation: attach an AED as soon as available and follow its prompts'],
  ]),
  callout('Continue CPR until the casualty responds, help arrives or it becomes unsafe.'),
]);
await fa('Secondary Assessment', [
  p('Once life-threatening problems are managed, find out what else is wrong.'),
  h1('History (SAMPLE)'),
  table(['', 'Ask about'], [[[b('S')], 'Signs and symptoms'], [[b('A')], 'Allergies'], [[b('M')], 'Medications'], [[b('P')], 'Past medical history'], [[b('L')], 'Last meal or drink'], [[b('E')], 'Events leading up to the incident']]),
  h1('Examination'),
  steps(['Explain what you are doing and get consent.', 'Check from head to toe for bleeding, swelling, deformity and pain.', 'Take and record vital signs.', 'Reassess regularly and record any changes.']),
]);
await fa('Vital Signs', [
  table(['Sign', 'Normal adult range'], [['Conscious state', 'Alert and oriented'], ['Breathing rate', '12 to 20 breaths per minute'], ['Pulse', '60 to 100 beats per minute'], ['Skin', 'Warm, dry, normal colour'], ['Capillary refill', 'Less than 2 seconds']]),
  h1('Conscious state (AVPU)'),
  table(['', 'Casualty is'], [[[b('A')], 'Alert'], [[b('V')], 'Responds to voice'], [[b('P')], 'Responds to pain'], [[b('U')], 'Unresponsive']]),
  p('Record the time of each set of observations. Repeat every 5 to 10 minutes.'),
]);
await fa('ISBAR', [
  p('Use ISBAR to hand over a casualty clearly to paramedics or another first aider.'),
  table(['', 'Heading', 'Include'], [
    [[b('I')], 'Identify', 'Yourself and the casualty'],
    [[b('S')], 'Situation', 'What happened and the main concern'],
    [[b('B')], 'Background', 'Relevant history, medications, allergies'],
    [[b('A')], 'Assessment', 'Vital signs, injuries found, treatment given'],
    [[b('R')], 'Recommendation', 'What you think is needed next'],
  ]),
]);
await fa('Abdominal Injuries - Exposed Organs', [
  call000(),
  steps(['Do not push organs back into the abdomen.', 'Cover with a moist, sterile dressing or plastic wrap.', 'Lay the casualty on their back with knees bent, if comfortable.', 'Give nothing by mouth.', 'Treat for shock and monitor.']),
]);
await fa('Amputation', [
  call000(),
  steps(['Control bleeding with firm direct pressure. Use a tourniquet if bleeding is life-threatening and you are trained.', 'Treat for shock.', 'Wrap the amputated part in gauze or a clean cloth.', 'Seal it in a plastic bag.', 'Place the bag in water with ice. Do not let the part touch ice directly.', 'Send the part with the casualty.']),
]);
await fa('Anaphylaxis ∕ Allergic Reactions', [
  warning('Anaphylaxis is life-threatening. Give adrenaline first.'),
  h1('Signs'),
  bullets(['Difficult or noisy breathing', 'Swelling of tongue or throat', 'Wheeze or persistent cough', 'Difficulty talking or hoarse voice', 'Dizziness or collapse', 'Pale and floppy (young children)']),
  h1('Action'),
  steps(['Lay the casualty flat. Do not let them stand or walk. If breathing is difficult, let them sit.', 'Give an adrenaline autoinjector into the outer mid-thigh.', 'Call Triple Zero (000).', 'Give a further adrenaline dose after 5 minutes if there is no response.', 'If unsure whether it is asthma or anaphylaxis, give adrenaline first, then asthma reliever.']),
  h1('Mild allergic reaction'),
  p('Swelling of lips, face or eyes, hives or welts. Stay with the casualty, watch for signs of anaphylaxis and follow their action plan.'),
]);
await fa('Asthma', [
  p("Follow the casualty's asthma action plan if they have one. Otherwise use the 4 x 4 x 4 method."),
  steps(['Sit the person upright and stay with them.', 'Give 4 separate puffs of a blue or grey reliever, through a spacer if available. 4 breaths after each puff.', 'Wait 4 minutes.', 'If there is no improvement, give 4 more puffs.', 'If still no improvement, call Triple Zero (000) and keep giving 4 puffs every 4 minutes.']),
  callout('Call 000 straight away if the person is not breathing, their asthma suddenly gets worse, or they are having a severe attack.'),
]);
await fa('Bleeding Control ∕ Trauma', [
  steps(['Wear gloves if available.', 'Apply firm direct pressure over the wound with a pad or your hand.', 'If blood soaks through, place another pad on top and keep pressing.', 'Apply a firm bandage to hold the pad in place.', 'For life-threatening bleeding from a limb, apply a tourniquet if trained and one is available.', 'Call Triple Zero (000).']),
  h1('Embedded objects'),
  p('Do not remove. Apply pressure around the object and pad it in place.'),
  callout('Note the time any tourniquet was applied and tell the paramedics.'),
]);
await fa('Bleeding Control - Internal', [
  p('Suspect internal bleeding after a heavy blow, fall or crush injury, even without visible blood.'),
  h1('Signs'),
  bullets(['Signs of shock: pale, cold, clammy skin and a fast, weak pulse', 'Pain, tenderness, swelling or bruising', 'Coughing or vomiting blood', 'Blood in urine or faeces']),
  h1('Action'),
  steps(['Call Triple Zero (000).', 'Lay the casualty down and keep them still.', 'Give nothing by mouth.', 'Keep them warm and monitor vital signs.']),
]);
await fa('Burns', [
  steps([['Cool the burn under ', b('cool running water for 20 minutes'), '.'], 'Remove jewellery and clothing from the area unless stuck to the skin.', 'Cover with a clean non-stick dressing or cling wrap.', 'Seek medical help for burns larger than a 20 cent coin, or to the face, hands, feet, genitals or airway.']),
  h1('Do not'),
  bullets(['Use ice, butter or creams.', 'Break blisters.']),
]);
await fa('Body Fluid Splash to Facial Orifice', [
  steps(['Eyes: rinse gently with clean water or saline for several minutes.', 'Mouth: spit out, then rinse with water and spit again.', 'Nose: blow gently, then rinse with water.', 'Report the exposure to your team leader immediately.', 'Seek medical assessment urgently. Some treatments work best within hours.']),
]);
await fa('Cardiovascular Emergency - Heart Attack', [
  h1('Signs'),
  bullets(['Pain, pressure or discomfort in the chest', 'Pain spreading to the arm, neck, jaw or back', 'Shortness of breath', 'Nausea, sweating or dizziness']),
  h1('Action'),
  steps(['Stop and rest. Sit the casualty in a comfortable position.', 'Call Triple Zero (000).', 'Give 300 mg of aspirin to chew, unless allergic or told not to by a doctor.', 'Help them take their own angina medication if prescribed.', 'Be ready to start CPR.']),
]);
await fa('Cardiovascular Emergency - Chronic Heart Failure', [
  p('People with heart failure may become suddenly short of breath, especially when lying down.'),
  steps(['Sit the casualty upright with legs down.', 'Help them take their own medication as prescribed.', 'Call Triple Zero (000) if breathing is severely affected or they have chest pain.', 'Monitor and be ready to start CPR.']),
]);
await fa('Cardiovascular Emergency - Sudden Cardiac Arrest', [
  warning('Unresponsive and not breathing normally: start CPR and use an AED.'),
  steps(['Call Triple Zero (000).', 'Start CPR: 30 compressions to 2 breaths.', 'Push hard and fast in the centre of the chest: one third of chest depth, 100 to 120 per minute.', 'Attach an AED as soon as it arrives and follow its prompts.', 'Do not stop until help arrives or the casualty responds.']),
]);
await fa('Cardiovascular Emergency - Angina', [
  steps(['Stop and rest.', 'Help them take their prescribed angina medication.', 'If not improved after 5 minutes, give another dose.', 'If symptoms last 10 minutes, are severe or get worse, call Triple Zero (000) and treat as a heart attack.']),
]);
await fa('Choking ∕ Airway Obstruction - Adult (Over 1-year-old)', [
  h1('Effective cough'),
  p('Encourage the casualty to keep coughing. Stay with them.'),
  h1('Ineffective cough'),
  steps(['Call Triple Zero (000).', 'Give up to 5 sharp back blows between the shoulder blades with the casualty leaning forward.', 'If unsuccessful, give up to 5 chest thrusts.', 'Keep alternating 5 back blows and 5 chest thrusts.', 'If the casualty becomes unresponsive, start CPR.']),
]);
await fa('Choking ∕ Airway Obstruction - Infant (Under 1-year-old)', [
  steps(['Call Triple Zero (000).', 'Place the infant face down along your forearm with the head lower than the body, supporting the head.', 'Give up to 5 back blows between the shoulder blades with the heel of your hand.', 'If unsuccessful, turn the infant onto their back and give up to 5 chest thrusts with two fingers on the lower half of the breastbone.', 'Keep alternating until the blockage clears.', 'If the infant becomes unresponsive, start CPR.']),
]);
await fa('Crush Injuries ∕ Crush Syndrome ∕ Entrapment', [
  call000(),
  steps(['Make sure the scene is safe.', 'Remove the crushing load as soon as it is safe to do so, however long the casualty has been trapped.', 'Control any bleeding.', 'Treat for shock and monitor closely.', 'Tell paramedics how long the casualty was trapped.']),
]);
await fa('Diabetes - Hypoglycaemia (Low blood sugar)', [
  h1('Signs'),
  bullets(['Shaky, sweaty and pale', 'Hungry, dizzy or confused', 'Irritable or unusual behaviour']),
  h1('If conscious and able to swallow'),
  steps(['Give fast-acting sugar, such as jellybeans, glucose tablets or a glass of non-diet soft drink.', 'Wait 10 to 15 minutes. Repeat if not improved.', 'When improved, give a longer-lasting carbohydrate such as a sandwich.']),
  h1('If drowsy or unconscious'),
  p('Place in the recovery position, give nothing by mouth and call Triple Zero (000).'),
  callout('If unsure whether blood sugar is high or low, give sugar.'),
]);
await fa('Diabetes - Hyperglycaemia (High blood sugar)', [
  h1('Signs'),
  bullets(['Thirst and passing a lot of urine', 'Tiredness and blurred vision', 'Nausea or vomiting', 'Fruity-smelling breath, drowsiness or confusion']),
  h1('Action'),
  steps(['Help the casualty follow their own diabetes plan.', 'Encourage sips of water if conscious.', 'Seek medical advice.', 'Call Triple Zero (000) if drowsy, confused or unconscious.']),
]);
await fa('Dislocation', [
  steps(['Do not try to put the joint back in place.', 'Support the limb in the most comfortable position.', 'Immobilise with padding, a sling or splint.', 'Apply a cold pack wrapped in cloth.', 'Check circulation beyond the injury.', 'Seek medical help. Call Triple Zero (000) if circulation is affected.']),
]);
await fa('Drowning (Near drowning)', [
  warning('Do not put yourself at risk. Reach or throw. Do not go.'),
  steps(['Remove the casualty from the water if safe.', 'Follow DRSABCD.', 'If unresponsive and breathing, place in the recovery position.', 'If not breathing normally, start CPR.', 'Keep the casualty warm.']),
  callout('Every casualty who has been rescued from drowning needs a medical assessment, even if they seem well.'),
]);
await fa('Electric Shock', [
  warning('Do not touch the casualty until the power is off.'),
  steps(['Switch off the power at the switchboard or unplug the appliance.', 'For high voltage, stay at least 8 metres away and wait for the network operator.', 'Call Triple Zero (000).', 'Follow DRSABCD.', 'Cool and cover any burns. Look for entry and exit burns.']),
]);
await fa('Envenomation ∕ Bites and Stings', [
  table(['Cause', 'First aid'], [
    ['Snake, funnel-web spider, blue-ringed octopus, cone shell', 'Call 000. Pressure immobilisation bandage over the bite and the whole limb. Keep the casualty still.'],
    ['Box jellyfish (tropical waters)', 'Call 000. Pour vinegar on the stings for 30 seconds. Be ready to start CPR.'],
    ['Bluebottle', 'Remove tentacles. Place the area in hot water, as hot as can be tolerated, for 20 minutes.'],
    ['Bee', 'Scrape the sting out sideways. Apply a cold pack. Watch for anaphylaxis.'],
    ['Red-back spider', 'Apply a cold pack. Seek medical help if pain is severe. Do not bandage.'],
  ]),
  callout('Do not wash a snake bite. Do not cut, suck or use a tourniquet.'),
]);
await fa('Eye Injuries', [
  table(['Injury', 'First aid'], [
    ['Loose particle', 'Ask the casualty to blink. Flush with clean water or saline.'],
    ['Embedded object', 'Do not remove. Pad around the object and cover. Call 000.'],
    ['Chemical', 'Flush with running water for at least 20 minutes. Call 000.'],
    ['Blow to the eye', 'Apply a cold pack. Seek medical help.'],
  ]),
]);
await fa('Fainting ∕ Temporary Loss of Consciousness', [
  steps(['Lay the casualty flat on their back.', 'Raise the legs if there is no injury.', 'Loosen tight clothing and give them fresh air.', 'They should recover within a minute.', 'If they do not respond, follow DRSABCD and call Triple Zero (000).']),
]);
await fa('Fractures', [
  steps(['Control any bleeding. Cover open wounds.', 'Do not try to straighten the limb.', 'Support and immobilise the joint above and below the fracture with a splint or sling.', 'Check circulation beyond the injury.', 'Apply a cold pack wrapped in cloth.', 'Call Triple Zero (000) for serious fractures.']),
]);
await fa('Flail Chest ∕ Fractured Ribs', [
  h1('Signs'),
  bullets(['Pain when breathing or coughing', 'Shallow, difficult breathing', 'Part of the chest moving in the opposite direction to the rest']),
  h1('Action'),
  steps(['Call Triple Zero (000).', 'Sit the casualty in the most comfortable position, usually half sitting, leaning towards the injured side.', 'Hold soft padding over the injured area.', 'Monitor breathing closely.']),
]);
await fa("Head Injuries ∕ Raccoon Eyes ∕ Battle's Sign", [
  call000(),
  h1('Signs of a serious head injury'),
  bullets(['Loss of consciousness, confusion or drowsiness', 'Vomiting or severe headache', ['Bruising around both eyes (', b('raccoon eyes'), ')'], ['Bruising behind the ear (', b("Battle's sign"), ')'], 'Clear fluid or blood from the nose or ears']),
  p(i('Raccoon eyes and Battle\'s sign can appear hours after the injury and suggest a fracture at the base of the skull.')),
  h1('Action'),
  steps(['Support the head and neck. Assume a spinal injury.', 'Do not block fluid draining from the ears. Cover loosely.', 'Monitor conscious state and breathing.', 'If unconscious and breathing, place in the recovery position with spinal care.']),
]);
await fa('Hyperthermia', [
  table(['', 'Heat exhaustion', 'Heat stroke'], [
    [[b('Signs')], 'Heavy sweating, pale skin, headache, nausea, cramps', 'Confusion, collapse, hot skin, may stop sweating'],
    [[b('Action')], 'Rest in shade, cool down, sips of water', [red('Call 000. '), { text: 'Cool rapidly with water and fanning.' }]],
  ]),
  callout('Heat stroke is life-threatening. Do not wait for symptoms to improve.'),
]);
await fa('Hypothermia', [
  h1('Signs'),
  bullets(['Shivering, which may stop as it gets worse', 'Pale, cold skin', 'Slurred speech and confusion']),
  h1('Action'),
  steps(['Move the casualty to shelter.', 'Remove wet clothing and replace with dry layers.', 'Wrap in blankets, including the head.', 'Give warm, sweet drinks if fully alert. No alcohol.', 'Handle gently and call Triple Zero (000) if severe.']),
]);
await fa('Needle Stick Injuries', [
  steps(['Wash the area with soap and running water. Do not scrub.', 'Apply a clean dressing.', 'Report to your team leader immediately.', 'Seek medical assessment urgently. Some treatments work best within hours.', 'If safe, place the needle in a sharps container.']),
  callout('Never recap a used needle.'),
]);
await fa('Pelvic Injuries', [
  call000(),
  steps(['Keep the casualty still. Do not roll or move them unless necessary.', 'Place padding between the knees and ankles.', 'Treat for shock. Keep them warm.', 'Monitor vital signs.']),
]);
await fa('Penetrating Chest Injuries', [
  call000(),
  steps(['Do not remove an embedded object. Pad around it.', 'Leave an open chest wound exposed, or cover with a dressing that is not sealed on all sides.', 'Sit the casualty in the most comfortable position, usually half sitting.', 'Monitor breathing closely and be ready to start CPR.']),
]);
await fa('Poisoning', [
  table(['Situation', 'Call'], [[[b('Unconscious, breathing difficulty, seizure')], [red('000')]], ['Conscious and well', 'Poisons Information Centre 13 11 26']]),
  steps(['Find out what was taken, how much and when.', 'Do not make the casualty vomit.', 'For chemicals on skin or eyes, flush with running water.', 'Keep the container to give to paramedics.']),
]);
await fa('Respiratory Arrest', [
  warning('A casualty who is unresponsive and not breathing normally needs CPR.'),
  steps(['Call Triple Zero (000).', 'Start CPR: 30 compressions to 2 breaths.', 'Attach an AED as soon as available.', 'Continue until the casualty breathes normally or help arrives.']),
]);
await fa('Seizures ∕ Epilepsy ∕ Febrile Convulsions', [
  h1('During the seizure'),
  bullets(['Protect the casualty from injury. Move objects away.', 'Do not restrain them or put anything in their mouth.', 'Time the seizure.']),
  h1('After the seizure'),
  bullets(['Place in the recovery position.', 'Stay with them until fully recovered.']),
  h1('Call Triple Zero (000) if'),
  bullets(['The seizure lasts more than 5 minutes, or another follows', 'It is their first seizure', 'They are injured, pregnant, diabetic or in water', 'They do not recover fully']),
  h1('Febrile convulsions (children)'),
  p('Remove excess clothing. Do not cool with cold water. Seek medical help.'),
]);
await fa('Shock', [
  p('Shock can follow any serious injury, bleeding, burns or illness.'),
  h1('Signs'),
  bullets(['Pale, cold, clammy skin', 'Fast, weak pulse', 'Fast breathing', 'Anxiety or confusion']),
  h1('Action'),
  steps(['Call Triple Zero (000).', 'Treat the cause, such as bleeding.', 'Lay the casualty down and keep them warm.', 'Do not give food or drink.', 'Monitor breathing and response.']),
]);
await fa('Spinal Injuries', [
  call000(),
  steps(['Tell the casualty not to move.', 'Support the head and neck in the position found.', 'If unconscious and breathing, place in the recovery position, keeping the head, neck and spine in line.', 'The airway always takes priority over a possible spinal injury.']),
]);
await fa('Sprains and Strains', [
  table(['', 'RICER'], [[[b('R')], 'Rest'], [[b('I')], 'Ice: cold pack for 15 to 20 minutes every 2 hours'], [[b('C')], 'Compression bandage'], [[b('E')], 'Elevation'], [[b('R')], 'Referral to a health professional']]),
  p('Avoid ', b('heat, alcohol, running and massage'), ' for the first 72 hours.'),
]);
await fa('Substance Misuse', [
  warning('Watch for needles, aggression and unpredictable behaviour.'),
  steps(['Follow DRSABCD.', 'If unconscious and breathing, place in the recovery position.', 'Call Triple Zero (000).', 'If an opioid overdose is suspected and naloxone is available, give it if trained.', 'Do not leave the casualty alone.', 'Keep any packaging or substances for paramedics.']),
]);
await fa('Stroke', [
  p('Think ', b('F.A.S.T.'), ' and act quickly.'),
  table(['', 'Check'], [[[b('F')], 'Face: has their mouth drooped?'], [[b('A')], 'Arms: can they lift both arms?'], [[b('S')], 'Speech: is it slurred? Do they understand you?'], [[b('T')], 'Time: call Triple Zero (000) immediately']]),
  bullets(['Note the time symptoms started.', 'Give nothing by mouth.', 'If unconscious and breathing, place in the recovery position.']),
]);
await fa('Unconscious Casualty', [
  steps(['Follow DRSABCD.', 'If breathing normally, place in the recovery position.', 'Call Triple Zero (000).', 'Monitor breathing continuously.', 'If breathing stops, start CPR.']),
]);
await fa('Resources', [
  link('ANZCOR guidelines', 'https://www.anzcor.org/'),
  link('healthdirect: 1800 022 222', 'https://www.healthdirect.gov.au/'),
  link('Poisons Information Centre: 13 11 26', 'https://www.healthdirect.gov.au/poisons-information-centre'),
  link('Heart Foundation', 'https://www.heartfoundation.org.au/'),
  link('Stroke Foundation', 'https://strokefoundation.org.au/'),
  link('National Asthma Council', 'https://www.nationalasthma.org.au/'),
  link('Allergy and anaphylaxis (ASCIA)', 'https://www.allergy.org.au/'),
]);


// ======================= 03 Incident Management =======================
await sub('03', 'Incident Controller', [
  p('The Incident Controller has overall responsibility for managing the incident.'),
  bullets(['Sets incident objectives and approves the incident action plan.', 'Establishes the incident management team.', 'Ensures the safety of everyone at the incident.', 'Liaises with other agencies and emergency management.', 'Ensures warnings and information reach the community.']),
]);
await sub('03', 'SES Commander', [
  p('Commands all SES resources at the incident and reports to the Incident Controller.'),
  bullets(['Allocates SES crews to tasks.', 'Ensures crews are briefed, equipped and relieved.', 'Monitors welfare and fatigue.', 'Keeps the Incident Controller informed of progress and resource needs.']),
]);
await sub('03', 'Safety Officer', [
  bullets(['Identifies hazards and advises on controls.', 'Monitors work practices and conditions.', 'Has authority to stop any unsafe activity.', 'Contributes to safety briefings and the incident action plan.']),
  callout('Everyone is responsible for safety. The Safety Officer does not replace your own judgement.'),
]);
await sub('03', 'Crew Leader', [
  bullets(['Leads a crew, usually up to five members.', 'Receives the task brief and briefs the crew.', 'Keeps track of all crew members at all times.', 'Applies safe work practices and the risk assessment.', 'Sends situation reports and requests resources.', 'Conducts a hot debrief at the end of the task.']),
]);
await sub('03', 'Sector Commander', [
  p('Manages crews working in a sector, a geographic or functional part of the incident.'),
  bullets(['Assigns tasks to crew leaders.', 'Maintains a manageable span of control.', 'Coordinates with neighbouring sectors.', 'Reports progress to the Division Commander or Operations Officer.']),
]);
await sub('03', 'Division Commander', [
  p('Manages a group of sectors when the incident is too large for direct control by the Operations Officer.'),
  bullets(['Implements the part of the incident action plan for the division.', 'Coordinates sector commanders.', 'Reports to the Operations Officer.']),
]);
await sub('03', 'Staging Area Manager', [
  p('Runs the staging area, where resources wait before being assigned.'),
  bullets(['Records the arrival and departure of all crews and vehicles.', 'Reports available resources to Operations.', 'Provides briefings, maps and supplies.', 'Arranges food, water, toilets and fuel.']),
]);
await sub('03', 'Operations Officer', [
  bullets(['Manages all operational activities.', 'Implements the operational part of the incident action plan.', 'Assigns resources to sectors and divisions.', 'Reports to the Incident Controller.']),
]);
await sub('03', 'Logistics Officer', [
  bullets(['Obtains and maintains supplies, equipment and facilities.', 'Arranges transport, catering and accommodation.', 'Supports communications equipment.', 'Tracks costs with the finance function.']),
]);
await sub('03', 'Planning Officer', [
  bullets(['Prepares the incident action plan.', 'Collects and analyses information about the incident.', 'Tracks resources and their status.', 'Produces maps and situation summaries.']),
]);
await sub('03', 'T-Cards', [
  p('T-cards track every crew and resource at an incident on a board.'),
  table(['Column', 'Shows'], [['Available', 'Resources ready to be tasked'], ['Assigned', 'Resources on a task, with location and time out'], ['Out of service', 'Resources resting, refuelling or repairing']]),
  p('Each card records the call sign, crew leader, crew members, task and times. Move the card whenever the status changes.'),
]);
await res('03', 'Further information on incident management:', [['Australasian Fire and Emergency Service Authorities Council (AIIMS)', 'https://www.afac.com.au/'], ['Australian Disaster Resilience Knowledge Hub', 'https://knowledge.aidr.org.au/'], SES]);

// ======================= 04 The 10 responsibilities of the Control Agency =======================
await doc('04', 'The 10 responsibilities of the Control Agency.docx', [
  p('The Control Agency is the agency that has primary responsibility for responding to a particular type of emergency.'),
  steps([
    'Take control of the response and appoint an Incident Controller.',
    'Establish an incident management structure suited to the incident.',
    'Assess the situation and set incident objectives.',
    'Develop and communicate an incident action plan.',
    'Warn and inform the community and media.',
    'Request and coordinate resources from support agencies.',
    'Ensure the safety of all personnel at the incident.',
    'Liaise with emergency management and recovery agencies.',
    'Keep accurate records of decisions and actions.',
    'Conduct debriefs and hand over to recovery.',
  ]),
]);

// ======================= 05 Briefings, Debriefings, Notifications & Media =======================
await sub('05', 'Briefings', [
  p('Use SMEACS to give a clear and complete briefing.'),
  table(['', 'Heading', 'Cover'], [
    [[b('S')], 'Situation', 'What has happened and what is expected to happen'], [[b('M')], 'Mission', 'What the team is to achieve'],
    [[b('E')], 'Execution', 'How the task will be done and who does what'], [[b('A')], 'Administration and logistics', 'Equipment, food, water, relief and transport'],
    [[b('C')], 'Command and communications', 'Who is in charge, call signs and channels'], [[b('S')], 'Safety', 'Hazards, controls and PPE'],
  ]),
  p('Finish by asking for questions.'),
]);
await sub('05', 'Debriefings', [
  h1('Hot debrief'),
  p('Held straight after the task by the crew leader. Keep it short.'),
  bullets(['What was planned?', 'What actually happened?', 'What went well?', 'What could be improved?', 'Is everyone okay?']),
  h1('Formal debrief'),
  p('Held later for larger or significant incidents. Findings are recorded and shared.'),
  callout('Debriefs are about learning, not blame.'),
]);
await sub('05', 'Notifications to Regional Duty Officer (RDO)', [
  p('Notify the Regional Duty Officer as soon as practical of:'),
  bullets(['Injury or illness of a member', 'Near misses and dangerous incidents', 'Vehicle accidents or damage to equipment', 'Media interest or requests for interview', 'Significant or unusual incidents', 'Requests for resources beyond the unit']),
  h1('Information to give'),
  steps(['Who you are and your unit', 'What happened, where and when', 'Who is involved and their condition', 'What has been done and what is needed']),
]);
await sub('05', 'Media', [
  bullets(['Be polite and professional.', 'Refer questions to the media or public information officer.', 'Only talk about your own role, if authorised.', 'Do not speculate about causes, damage or casualties.', 'Never release names or personal details.']),
  callout('Assume you are being filmed or photographed at all times.'),
]);
await sub('05', 'Media Interviews', [
  p('Only give interviews when authorised.'),
  steps(['Agree the topic and your role before the interview.', 'Prepare two or three key messages.', 'Speak clearly and keep answers short.', 'Stick to facts you know first hand.', 'If you cannot answer, say who can.']),
  bullets(['Wear correct uniform and PPE.', 'Check what is behind you on camera.']),
]);
await res('05', 'Further information:', [SES, ['Australian Disaster Resilience Knowledge Hub', 'https://knowledge.aidr.org.au/']]);

// ======================= 06 Electrical Safety, Emergency Power & Lighting =======================
await sub('06', 'Fallen Conductors', [
  warning('Treat all fallen powerlines as live.'),
  p('Stay at least ', b('8 metres'), ' away from fallen lines and anything touching them, including fences, vehicles, trees and water.'),
  steps(['Keep yourself and others back. Set up a cordon.', ['Report to the power network operator and to ', b('Triple Zero (000)'), ' if there is a risk to life.'], 'Wait for the network operator to make the area safe.']),
  h1('If a vehicle is in contact with a line'),
  bullets(['Tell occupants to stay inside the vehicle.', 'Do not approach or touch the vehicle.', 'Only leave if there is fire. Jump clear with feet together and shuffle away.']),
]);
await sub('06', 'Electrical Hazards', [
  warning('Do not enter if water may be in contact with wiring, power points or appliances.'),
  bullets(['Ask whether power has been switched off at the switchboard.', 'If in doubt, have power isolated by the network operator or a licensed electrician.', 'Do not touch switches or appliances with wet hands or while standing in water.', 'Report damaged meter boxes and switchboards.', 'Watch for damaged cables in storm debris.']),
]);
await sub('06', 'Generators', [
  warning('Never run a generator indoors or in an enclosed space. Exhaust fumes contain carbon monoxide.'),
  steps(['Place on firm, level ground outside, away from doors and windows.', 'Check fuel and oil levels.', 'Connect only equipment within the rated output.', 'Use leads with an RCD and keep connections dry.', 'Stop the generator and let it cool before refuelling.']),
]);
await sub('06', 'Power Leads', [
  checklist(['Test tag is current', 'No cuts, kinks or exposed wires', 'Plugs and sockets undamaged', 'Rated for the load', 'Fully unwound from the reel when in use']),
  bullets(['Keep connections off the ground and out of water.', 'Do not join leads together in long chains.', 'Run leads where they will not be driven over or tripped on.']),
]);
await sub('06', 'Lighting', [
  bullets(['Light the work area, not the eyes of workers or drivers.', 'Set up lights before dark where possible.', 'Secure light stands against wind.', 'Keep connections dry.', 'Use head torches for close work and moving around the site.']),
]);
await sub('06', 'Solar Power', [
  warning('Solar panels produce electricity whenever there is daylight, even when mains power is off.'),
  bullets(['Treat panels, cabling and inverters as live.', 'Do not walk on, cut or cover damaged panels.', 'Isolation must be done by a qualified person.', 'Home battery systems can store a large amount of energy and may catch fire if damaged.']),
]);
await sub('06', 'Testing a Power Board', [
  steps(['Check the test tag is current.', 'Inspect the board, lead and plug for damage.', 'Plug in and switch on.', 'Press the RCD test button. The RCD must trip and cut power.', 'Reset the RCD before use.']),
  callout('If the RCD does not trip, tag the board out of service.'),
]);
await res('06', 'Further information:', [['SA Power Networks', 'https://www.sapowernetworks.com.au/'], SWA]);

// ======================= 07 Storm & Water Damage =======================
await sub('07', 'Damage to Structures', [
  p('Assess from the outside before anyone enters a damaged building.'),
  h1('Signs of serious damage'),
  bullets(['Leaning or bulging walls', 'New or widening cracks', 'Sagging roof or ceilings', 'Displaced roof framing', 'Doors and windows that no longer close']),
  h1('Actions'),
  steps(['Keep people out of unsafe areas.', 'Isolate power and gas if needed.', 'Make the building weatherproof only if it is safe to do so.', 'Report structural concerns to the team leader.']),
  await image(path.join(TMP, 'roof.png'), 560, 355, 'Tarp laid over the ridge and tied off'),
]);
await sub('07', 'Roof Construction Terminology', [
  await image(path.join(TMP, 'roofterms.png'), 560, 355, 'House with ridge, gable, barge board, eave, fascia and gutter labelled'),
  table(['Term', 'Meaning'], [
    ['Ridge', 'The highest horizontal line where two roof slopes meet'], ['Hip', 'The sloping edge where two roof slopes meet on the outside'],
    ['Valley', 'The internal angle where two roof slopes meet'], ['Gable', 'The triangular wall at the end of a pitched roof'],
    ['Eave', 'The lower edge of the roof that overhangs the wall'], ['Fascia', 'The board along the eave that the gutter is fixed to'],
    ['Barge board', 'The board along the sloping edge of a gable'], ['Rafter', 'Sloping timber that supports the roof'],
    ['Purlin', 'Horizontal member across the rafters that supports the sheeting'], ['Batten', 'Timber or steel strip that tiles are fixed to'],
    ['Flashing', 'Sheet metal that seals joints against water'],
  ]),
]);
await sub('07', 'Sandbagging', [
  h1('Filling'),
  bullets(['Fill bags one half to two thirds full.', 'Fold the top under. Ties are not needed.', 'Work in pairs: one holds, one shovels.']),
  h1('Placing'),
  steps(['Clear the area of debris.', 'Lay the first row with the folded ends facing the water.', 'Overlap the bags by half, like brickwork.', 'Tamp each bag into place.']),
  p(red('Lifting: '), 'bend your knees and keep the bag close. Rotate jobs to avoid strain.'),
]);
await sub('07', 'Sandbag Wall Tables', [
  p('The base of a sandbag wall should be about three times as wide as its height.'),
  table(['Wall height', 'Base width'], [['0.3 m', '0.9 m'], ['0.6 m', '1.8 m'], ['0.9 m', '2.7 m']]),
  callout('Walls over 1 metre high need engineering advice.'),
]);
await subImg('07', 'Sandbag Wall Tables', 'sandbag.png', 'Sandbag wall.png');
await res('07', 'Further information:', [SES, BOM]);

// ======================= 08 Working Safely at Heights =======================
await sub('08', 'Ladders', [
  table(['Check', 'Requirement'], [['Rating', 'Industrial rated, suitable for the load'], ['Angle', '4 up for every 1 out'], ['Height', 'Extends at least 1 metre above the landing'], ['Footing', 'Firm, level base; secured or footed by a second person']]),
  bullets(['Maintain three points of contact.', 'Face the ladder when climbing.', 'Do not carry heavy loads up the ladder.', 'Never stand on the top two rungs.']),
]);
await sub('08', 'Roof Safety System', [
  p('Use a roof safety system whenever there is a risk of falling.'),
  steps(['Identify suitable anchors.', 'Inspect harnesses, lanyards and ropes.', 'Rig the system and have it checked by a second person.', 'Connect before moving into an area where you could fall.', 'Keep lines clear of sharp edges.']),
  bullets(['Walk on the nail lines or purlins, never between them.', 'Do not walk on fibre cement, skylights or brittle sheeting.', 'Have a plan to rescue a suspended person quickly.']),
  warning('Never work on a roof alone. A ground safety officer must be in place.'),
]);
await res('08', 'Further information:', [['Safe Work Australia: falls', 'https://www.safeworkaustralia.gov.au/safety-topic/hazards/falls'], SES]);

// ======================= 09 Chainsaw Operations =======================
await sub('09', 'Chainsaw Checks', [
  p('Only operators with a current chainsaw qualification may use a chainsaw.'),
  checklist(['Chain brake works', 'Chain is sharp and correctly tensioned', 'Chain catcher in place', 'Throttle lock works', 'Bar and chain oiling', 'Full chainsaw PPE worn']),
]);
await sub('09', 'Chainsaw Operation', [
  bullets(['Keep everyone not involved at least two tree lengths away when felling.', 'Plan an escape route at 45 degrees behind the line of fall.', 'Identify tension and compression in fallen timber before cutting.', 'Stand uphill of logs that could roll.', ['Stop and reassess if the job is ', hl('beyond your skills or equipment'), '.']]),
  await image(path.join(TMP, 'tree.png'), 560, 355, 'Felling exclusion zone of twice the tree height'),
]);
await res('09', 'Further information:', [SWA, SES]);

// ======================= 10 Knots and Lashings =======================
await sub('10', 'Anchors', [
  p('An anchor must hold well above the expected load.'),
  bullets(['Use large, healthy trees or solid structural members.', 'Attach low on trees and posts.', 'Protect slings from sharp edges and bark damage.', 'Keep the angle between anchor legs small.']),
  h1('Knots used with anchors'),
  table(['Knot', 'Use'], [['Figure eight on a bight', 'Strong loop for attachment'], ['Round turn and two half hitches', 'Tying off to an anchor under load'], ['Clove hitch', 'Quick attachment to a post or pole'], ['Bowline', 'Fixed loop at the end of a rope']]),
]);
await sub('10', 'Constructed Anchors', [
  p('Where no natural anchor is available, build one from pickets.'),
  steps(['Drive pickets at an angle, leaning away from the load.', 'Place further pickets behind the first, in line with the load.', 'Lash the head of each picket to the base of the one behind.', 'Tension the lashings.', 'Test the anchor before use.']),
]);
await res('10', 'Further information:', [SES]);

// ======================= 11 Casualty Handling =======================
await sub('11', 'Moving with Stretchers', [
  table(['Stretcher', 'Use'], [['Scoop stretcher', 'Lifting from the ground with minimal movement'], ['Basket stretcher', 'Rough terrain, vertical and confined space rescue'], ['Flexible stretcher', 'Narrow spaces and stairways']]),
  h1('Carrying'),
  bullets(['Use enough bearers for the load and terrain.', 'One person gives clear commands.', 'Carry feet first on level ground.', 'Keep the head uphill on slopes and stairs.', 'Keep the stretcher level.']),
  h1('Commands'),
  steps(['"Prepare to lift"', '"Lift"', '"Prepare to lower"', '"Lower"']),
]);
await res('11', 'Further information:', [['ANZCOR guidelines', 'https://www.anzcor.org/'], SES]);

// ======================= 12 Road Crash Rescue =======================
await sub('12', 'Site Hazards', [
  p('Hazards in the surrounding area:'),
  bullets(['Passing traffic', 'Powerlines and poles', 'Steep or unstable ground', 'Water, darkness and weather', 'Bystanders']),
]);
await sub('12', 'Staging', [
  bullets(['Approach with caution and look for hazards on arrival.', 'Park upwind and upslope where possible.', 'Position the rescue vehicle to protect the scene.', 'Keep a clear lane for ambulances.', 'Set out equipment in a tool staging area near the work area.']),
]);
await sub('12', 'Inner and Outer Circle', [
  table(['Circle', 'Purpose'], [['Inner circle', 'Walk close around each vehicle to check casualties, stability, airbags, fuel leaks and entrapment'], ['Outer circle', 'Walk a wider circle to look for ejected casualties, debris, other vehicles and hazards']]),
  p('Report the results of both circles to the crew leader before work starts.'),
]);
await sub('12', 'Stabilisation', [
  p('A vehicle must be stabilised before anyone works on or inside it.'),
  steps(['Chock the wheels.', 'Place step chocks or cribbing under the sills.', 'Make sure the vehicle is in park with the handbrake on, if safe to reach.', 'Turn off the ignition and move the key well away.', 'Check stability before starting any other task.']),
]);
await sub('12', 'Supplementary Restraint Systems (SRS)', [
  warning('Undeployed airbags can deploy without warning.'),
  bullets(['Look for airbag labels in the steering wheel, dash, seats, pillars and roof lining.', 'Keep out of the deployment path of undeployed airbags.', 'Peel back trim before cutting to locate inflators.', 'Do not cut through airbag inflators or seatbelt pretensioners.', 'Disconnecting the battery does not make airbags safe straight away.']),
]);
await sub('12', 'Scene Hazards', [
  p('Hazards from the vehicles themselves:'),
  bullets(['Fuel and fluid leaks', 'Fire', 'Batteries and high voltage systems', 'Sharp metal and broken glass', 'Hot engine and exhaust parts', 'Dangerous goods in the load']),
]);
await sub('12', 'Alternative Fuels', [
  table(['Fuel', 'Signs and hazards'], [
    ['LPG and CNG', 'Gas tanks and pressure relief valves. Risk of gas release and fire.'],
    ['Hybrid and electric', 'Orange high voltage cables. Battery fire and thermal runaway.'],
    ['Hydrogen', 'High pressure tanks. Hydrogen flames can be almost invisible.'],
  ]),
  callout('Identify the vehicle type early. Look for badges, labels and charging ports.'),
]);
await sub('12', 'Gaining Access', [
  steps(['Try before you pry: check whether doors and windows open normally.', 'Manage glass before breaking any window.', 'Create a first access point for a rescuer to reach the casualty.', 'Widen access as needed by removing doors or the roof.']),
]);
await sub('12', 'Extrication', [
  bullets(['Plan the extrication with the paramedics.', 'Keep the casualty informed and protected.', 'Create enough space to remove the casualty with minimal movement.', 'Maintain spinal alignment throughout.', 'Have a rapid extrication plan if the casualty deteriorates.']),
]);
await sub('12', 'Awareness꞉ Heavy Transport Vehicles', [
  bullets(['Large size and mass. Stabilise with heavy duty cribbing.', 'Air brake systems can release unexpectedly.', 'Check placards for dangerous goods.', 'Loads may shift or fall.', 'Large fuel tanks.', 'High cabs make access difficult.']),
]);
await sub('12', 'Awareness꞉ Buses and Coaches', [
  bullets(['Possibility of many casualties. Request resources early.', 'Use doors, emergency windows and roof hatches for access.', 'High floors require platforms or ladders.', 'Check for gas or electric drive systems.', 'Luggage holds may contain hazards.']),
]);
await res('12', 'Further information:', [SES, ['Australasian Fire and Emergency Service Authorities Council', 'https://www.afac.com.au/']]);

// ======================= 13 Marine Rescue Operations =======================
await sub('13', 'Rescue Boat Operations', [
  bullets(['Only qualified crew operate rescue boats.', 'The skipper is in charge of the vessel and crew.', 'Wear a lifejacket at all times on the water.', 'Keep a lookout and maintain radio contact.', 'Brief all crew on the task and emergency procedures.']),
]);
await sub('13', 'Responsibilities Of The Crew Member', [
  bullets(['Follow the directions of the skipper.', 'Wear correct PPE and a lifejacket.', 'Keep a lookout and report hazards.', 'Prepare and stow equipment.', 'Assist with launching, retrieval and recovery of people from the water.', 'Report any concerns about safety.']),
]);
await sub('13', 'Pre-departure Checklist', [
  checklist(['Weather and tides checked', 'Trip plan logged', 'Crew briefed', 'Fuel checked', 'Radio check completed', 'Lifejackets worn', 'Safety equipment on board', 'Navigation equipment working']),
]);
await sub('13', 'Pre-launch Checklist', [
  checklist(['Bungs in', 'Tie-down straps removed (winch strap stays on)', 'Engine trimmed up', 'Lines and fenders ready', 'Lights working', 'Crew in position']),
]);
await sub('13', 'BOM Weather Warnings', [
  table(['Warning', 'Wind speed'], [['Strong wind warning', '26 to 33 knots'], ['Gale warning', '34 to 47 knots'], ['Storm force wind warning', '48 to 63 knots'], ['Hurricane force wind warning', '64 knots or more']], ['FFF3C4', 'FDD9B5', 'F9C0C0', 'F3A5A5']),
  link('Marine warnings (Bureau of Meteorology)', 'https://www.bom.gov.au/'),
]);
await sub('13', 'Navigation Markers', [
  p('Australia uses the IALA Region A system.'),
  table(['Marker', 'Meaning'], [
    ['Port hand (red)', 'Keep on your port (left) side when entering harbour'], ['Starboard hand (green)', 'Keep on your starboard (right) side when entering harbour'],
    ['Cardinal (black and yellow)', 'Pass on the side named by the mark: north, south, east or west'], ['Isolated danger (black with red band)', 'Danger with safe water all around'],
    ['Safe water (red and white stripes)', 'Safe water all around'], ['Special mark (yellow)', 'Special areas such as swimming or speed zones'],
  ]),
]);
await sub('13', 'Boating Distress Signals', [
  bullets(['MAYDAY call on VHF channel 16 or 27 MHz channel 88', 'Red hand flare or parachute flare', 'Orange smoke (daytime)', 'EPIRB activation', 'Slowly raising and lowering both arms', 'Continuous sounding of a horn or whistle', 'SOS by light or sound']),
]);
await res('13', 'Further information:', [['Australian Maritime Safety Authority', 'https://www.amsa.gov.au/'], BOM]);

// ======================= 14 Land Search =======================
await sub('14', 'Equipment Checklist', [
  checklist(['Water and food', 'Map, compass and GPS', 'Radio and spare batteries', 'Torch or head torch', 'First aid kit', 'Whistle', 'Wet weather gear and warm layer', 'Notebook and pencil', 'Flagging tape', 'Sun protection']),
]);
await sub('14', 'Search Information Checklist', [
  checklist(['Name, age and description', 'Clothing and footwear', 'Point last seen and time', 'Medical conditions and medication', 'Experience and fitness', 'Equipment and phone', 'Likely destinations']),
]);
await sub('14', 'Hazards', [
  bullets(['Steep or unstable terrain', 'Heat, cold and storms', 'Water crossings', 'Mine shafts and old wells', 'Snakes and other wildlife', 'Fatigue and dehydration', 'Becoming separated from the team']),
]);
await sub('14', 'Action on Locating Missing People', [
  steps(['Stop the search line and call the find on the radio.', 'Give your location as a grid reference.', 'Assess the person and give first aid.', 'Do not move them unless necessary.', 'Keep them warm, fed and reassured.', 'Note the time and preserve evidence.']),
]);
await sub('14', 'Preserving Evidence', [
  bullets(['Do not touch or move items.', 'Mark the location with flagging tape.', 'Record the grid reference and time.', 'Photograph if directed.', 'Keep people away from the area.', 'Report to the search manager and police.']),
]);
await sub('14', 'Action if Searcher Becomes Lost', [
  table(['', 'STOP'], [[[b('S')], 'Stop moving'], [[b('T')], 'Think about where you came from'], [[b('O')], 'Observe your surroundings and landmarks'], [[b('P')], 'Plan your next step']]),
  bullets(['Try your radio or phone.', 'Blow three blasts on your whistle.', 'Stay where you are and make yourself visible.', 'Find shelter if needed.']),
]);
await sub('14', 'Missing Person Psychology', [
  p('Lost people tend to behave in predictable ways depending on their age and situation.'),
  table(['Person', 'Likely behaviour'], [
    ['Young children', 'May hide or not answer calls. Search small spaces.'], ['Person with dementia', 'Often travels in a straight line and may become stuck in vegetation.'],
    ['Hikers', 'Tend to follow tracks, drainage lines and ridges.'], ['Despondent person', 'May be found near a place of significance. Approach with care.'],
  ]),
]);

// ======================= 15 Map Reading & Navigation =======================
await sub('15', 'Topographic Map - Terrain Features', [
  table(['Feature', 'How it looks on the map'], [
    ['Hill', 'Closed contour rings getting smaller towards the top'], ['Ridge', 'Contours forming long U or V shapes pointing downhill'],
    ['Valley', 'Contours forming V shapes pointing uphill, often with a creek'], ['Spur', 'A small ridge running off higher ground'],
    ['Saddle', 'A low point between two hills'], ['Cliff', 'Contours merging together'],
  ]),
  p('Contour lines close together show steep ground. Lines far apart show gentle slopes.'),
]);
await sub('15', 'Navigation', [
  h1('Grid references'),
  p('A six-figure grid reference gives a location to within 100 metres. Read the easting first, then the northing.'),
  callout('Remember: along the corridor, then up the stairs.'),
  h1('Bearings'),
  await image(path.join(TMP, 'compass.png'), 380, 408, 'Compass rose showing a bearing of 045 degrees'),
  p('A bearing is measured in degrees clockwise from north.'),
]);
await subImg('15', 'Navigation', 'grid.png', 'Grid reference example.png');
await sub('15', 'Route Planning', [
  bullets(['Choose the safest route, not just the shortest.', 'Use tracks, ridges and handrails such as fences and creeks.', 'Note checkpoints and an escape route.', 'Allow for terrain, weather, daylight and fitness.']),
  p(b('Naismith\'s rule: '), 'allow 1 hour for every 5 km, plus 1 hour for every 600 m of climb.'),
]);
await sub('15', 'Direction Finding', [
  steps(['Hold the compass flat at chest height.', 'Point the direction-of-travel arrow at the object.', 'Turn the housing until the north needle sits inside the orienting arrow.', 'Read the bearing at the index line.']),
  p('To find a back bearing, add 180° if the bearing is less than 180°, or subtract 180° if it is more.'),
  p(i('Adjust for magnetic declination as shown on your map.')),
]);
await sub('15', 'Global Positioning System (GPS)', [
  table(['Format', 'Example'], [['Decimal degrees', '-34.9285, 138.6007'], ['Degrees, minutes, seconds', '34° 55′ 43″ S, 138° 36′ 03″ E'], ['MGA grid', 'Zone, easting, northing']]),
  bullets(['Confirm the format with the person receiving it.', 'Check the datum matches your map (GDA2020 in Australia).', 'Carry spare batteries and a map and compass as backup.']),
]);
await res('15', 'Further information:', [['Geoscience Australia', 'https://www.ga.gov.au/'], ['Intergovernmental Committee on Surveying and Mapping', 'https://www.icsm.gov.au/']]);

// ======================= 16 Operational Communications =======================
const phonetic = [['A', 'Alpha'], ['B', 'Bravo'], ['C', 'Charlie'], ['D', 'Delta'], ['E', 'Echo'], ['F', 'Foxtrot'], ['G', 'Golf'], ['H', 'Hotel'], ['I', 'India'], ['J', 'Juliett'], ['K', 'Kilo'], ['L', 'Lima'], ['M', 'Mike'], ['N', 'November'], ['O', 'Oscar'], ['P', 'Papa'], ['Q', 'Quebec'], ['R', 'Romeo'], ['S', 'Sierra'], ['T', 'Tango'], ['U', 'Uniform'], ['V', 'Victor'], ['W', 'Whiskey'], ['X', 'X-ray'], ['Y', 'Yankee'], ['Z', 'Zulu']];
await sub('16', 'Phonetic Alphabet and Figures', [
  table(['Letter', 'Word'], phonetic),
  h1('Figures'),
  table(['Figure', 'Say'], [['0', 'Zero'], ['1', 'Wun'], ['2', 'Too'], ['3', 'Tree'], ['4', 'Fower'], ['5', 'Fife'], ['6', 'Six'], ['7', 'Seven'], ['8', 'Ait'], ['9', 'Niner']]),
  p('Say each digit separately.'),
]);
await sub('16', 'Times (24-Hour Clock)', [
  table(['Time', 'Written', 'Spoken'], [['9:00 am', '0900', 'Zero nine hundred'], ['2:30 pm', '1430', 'Fourteen thirty'], ['Midnight', '0000', 'Zero hundred'], ['11:45 pm', '2345', 'Twenty-three forty-five']]),
]);
await sub('16', 'Map References', [
  bullets(['Say "grid reference", then the six figures in two groups of three.', 'Name the map sheet if more than one is in use.', 'Add a description of the location where possible.', 'Ask the receiver to read the reference back.']),
]);
await sub('16', 'Radio Checks and Readability', [
  table(['Scale', 'Readability'], [['5', 'Perfectly readable'], ['4', 'Readable'], ['3', 'Readable with difficulty'], ['2', 'Barely readable'], ['1', 'Unreadable']]),
  p('Example: "Base, this is Rescue 1, radio check, over." Reply: "Rescue 1, this is Base, readability five, over."'),
]);
await sub('16', 'Call Signs', [
  bullets(['Use call signs, not personal names, on the radio.', 'Call signs identify the unit, vehicle or role.', 'Use the call sign allocated for the incident.', 'Say the call sign of the station you are calling first, then your own.']),
]);
await res('16', 'Further information:', [SES]);

// ======================= 17 Vehicles & Driving =======================
await sub('17', 'Priority One Driving', [
  warning('Only drivers who are trained and authorised may drive under lights and sirens.'),
  bullets(['Exemptions from road rules apply only when it is reasonable and safe.', 'Slow down and be ready to stop at every intersection.', 'Make sure other road users have seen you.', 'Drive to the conditions.', 'You remain legally responsible for your driving.']),
]);
await res('17', 'Further information:', [['Department for Infrastructure and Transport', 'https://www.dit.sa.gov.au/'], SES]);

// ======================= 18 Aircraft Safety =======================
await sub('18', 'Working Around Helicopters', [
  warning('Never approach a helicopter until the pilot or crew signals you to.'),
  bullets(['Approach and leave from the front or side, in view of the pilot.', 'Never go near the tail rotor.', 'On a slope, approach and leave on the downhill side.', 'Carry tools and equipment horizontally, below waist height.', 'Secure hats and loose items. Wear eye protection.']),
]);
await sub('18', 'Working Around Fixed Wing Aircraft', [
  bullets(['Approach only when the engines and propellers have stopped and the crew signals you.', 'Never walk in front of or near propellers.', 'Keep clear of engine intakes and exhausts.', 'Follow crew directions at all times.']),
]);
await sub('18', 'Helicopter Landing Zones', [
  checklist(['Clear of powerlines, trees and wires', 'Firm, level surface', 'Loose items removed or secured', 'Dust dampened where possible', 'Bystanders kept well back', 'Wind direction indicated if requested by the crew']),
]);
await res('18', 'Further information:', [['Civil Aviation Safety Authority', 'https://www.casa.gov.au/']]);

// ======================= 19 Urban Search & Rescue =======================
await sub('19', 'USAR Hazards', [
  bullets(['Secondary collapse', 'Gas leaks and live electricity', 'Unstable floors, walls and stairs', 'Dust, asbestos and hazardous materials', 'Sharp debris and protruding reinforcing', 'Confined spaces']),
]);
await sub('19', 'Secondary Collapse Indicators', [
  warning('If you notice any of these, withdraw immediately and report.'),
  bullets(['New cracks or cracks getting wider', 'Walls leaning or bulging', 'Floors or roofs sagging', 'Falling dust or debris', 'Creaking or cracking sounds', 'Doors and windows jamming']),
]);
await sub('19', 'USAR Scene Management', [
  bullets(['Establish cordons and control access.', 'Keep track of everyone entering and leaving.', 'Appoint a safety officer and agree an evacuation signal.', 'Have the structure assessed before entry.', 'Rotate crews to manage fatigue.']),
]);
await sub('19', 'Hot, Warm and Cold Zones', [
  table(['Zone', 'Purpose'], [['Hot', 'The area of immediate danger. Only essential, trained personnel.'], ['Warm', 'Support and tool staging area next to the hot zone.'], ['Cold', 'Command, staging and rest. Safe area.']], ['F9C0C0', 'FFE7A3', 'C8F0CF']),
]);
await sub('19', 'USAR Marking Systems', [
  p('Marking systems record information on structures so that every team can read it.'),
  bullets(['Assessment markings show hazards and whether a structure is safe to enter.', 'Search markings show which team searched, when, and what was found.', 'Victim markings show where people are known or thought to be.', 'Use the marking system exactly as trained.']),
]);
await sub('19', 'Search and Rescue over Rubble', [
  bullets(['Move slowly and test every step.', 'Avoid standing over voids.', 'Call out, then stop and listen for a reply.', 'Reduce noise and vibration while listening.', 'Only trained USAR personnel enter voids or carry out rescues.']),
]);

// ======================= 20 Traffic Management =======================
await sub('20', 'Emergency Service Speed Zone', [
  p('In South Australia, drivers must slow to ', b('25 km/h'), ' when passing emergency service vehicles that are stopped with red or blue flashing lights.'),
  bullets(['Do not rely on drivers slowing down.', 'Work facing traffic and use a lookout.', 'Use signs and cones to warn drivers early.']),
]);
await sub('20', 'Traffic Management Considerations', [
  steps(['Follow the traffic management plan for the site.', 'Place advance warning signs first, well before the work area.', 'Set out cones to guide traffic around the work area.', 'Place a vehicle with warning lights to protect workers.', 'Remove signs and cones in the reverse order.']),
  bullets(['Wear high-visibility clothing at all times.', 'Never assume a driver has seen you.']),
]);
await res('20', 'Further information:', [['Department for Infrastructure and Transport', 'https://www.dit.sa.gov.au/']]);

// ======================= 21 Vertical Rescue =======================
await sub('21', 'Main Line', [
  p('The main line carries the load during a raise or lower.'),
  bullets(['Attach to a reliable anchor.', 'Control with a descent or hauling device.', 'Protect from edges and abrasion.', 'Keep the rope clean and inspected.']),
]);
await sub('21', 'Safety Line', [
  p('The safety line is an independent backup that holds the load if the main line fails.'),
  bullets(['Attach to a separate anchor.', 'Keep it attended at all times.', 'Keep slack to a minimum.']),
]);
await sub('21', 'Multiple Anchor - IYT', [
  p('Multiple anchor points can be combined to share the load.'),
  bullets(['Arrange anchors in line, as a load-sharing Y, or across, depending on the points available.', 'Keep the angle between anchor legs small, ideally less than 90°.', 'Never let the angle exceed 120°.', 'Check every anchor before loading.']),
]);
await sub('21', 'Redirection Angle', [
  p('A redirect changes the direction of a rope. The load on the redirect anchor depends on the angle between the rope legs.'),
  table(['Angle between rope legs', 'Force on the redirect'], [['0° (rope folds back)', '2 × load'], ['60°', '1.7 × load'], ['90°', '1.4 × load'], ['120°', '1 × load'], ['150°', '0.5 × load']]),
]);
await sub('21', 'Calls', [
  table(['Call', 'Meaning'], [['STOP', 'Everyone stops immediately'], ['Up slow', 'Raise slowly'], ['Down slow', 'Lower slowly'], ['Tension', 'Take in slack'], ['Slack', 'Give slack'], ['Rock', 'Something is falling']]),
  p('Any person may call STOP.'),
]);
await sub('21', 'Remote Stabilisation', [
  p('Control of a stretcher or casualty from a distance using tag lines, keeping rescuers out of the hazard area.'),
]);
await sub('21', 'Close Stabilisation', [
  p('A rescuer is attached alongside the stretcher to manage the casualty and keep the stretcher clear of obstacles during the raise or lower.'),
]);
await sub('21', 'Equipment Inspection', [
  checklist(['Ropes inspected and logged', 'Harnesses inspected', 'Helmets fitted', 'Carabiners locking correctly', 'Descenders and pulleys working', 'Edge protection available']),
  callout('Retire equipment that has been shock loaded or damaged.'),
]);
await res('21', 'Further information:', [SES]);

// ======================= 22 Shoring =======================
const shore = (heading, children) => sub('22', heading, [p(i('Only personnel trained in shoring install shores.')), ...children]);
await shore('Rakers', [p('A raking shore supports a leaning or damaged wall from the outside.'), bullets(['Parts: wall plate, raker and sole plate.', 'The raker usually sits at 45° to 60° to the ground.', 'The sole plate must sit on firm ground.'])]);
await shore('Vertical Shore', [p('A vertical shore supports a damaged floor or roof.'), bullets(['Parts: header, posts, sole plate and wedges.', 'Install from a safe area, working towards the damage.', 'Tighten wedges evenly.'])]);
await shore('Acrow Props', [p('Adjustable steel props used for vertical support.'), bullets(['Check the rated load.', 'Use the correct pin, not a substitute.', 'Do not extend beyond the marked limit.', 'Use head and base plates on timber.'])]);
await shore('Laced Post Shoring System', [p('Two or more vertical shores joined with diagonal lacing to form a stable unit for heavier loads.')]);
await shore('Horizontal Flying Raker Shore', [p('A raking shore that bears against the wall without a sole plate on the ground, used where ground support is not available.')]);
await shore('Horizontal Shore (Flying Shore)', [p('A horizontal strut between two parallel walls that supports both, without contact with the ground.')]);
await shore('Window & Door Shore No Entry Required', [p('A shore built outside and installed into a window or door opening to support the lintel, so no one has to enter the building.')]);
await shore('Shore Type and Usage', [table(['Shore', 'Used for'], [['Raker', 'Leaning or bulging walls'], ['Vertical', 'Floors and roofs'], ['Flying', 'Walls between two buildings'], ['Window and door', 'Openings with damaged lintels']])]);
await shore('Cribbing', [p('Cribbing is timber stacked in layers to support a load.'), bullets(['Alternate the direction of each layer.', 'Overlap the ends of each layer.', 'Keep the crib on firm, level ground.', 'Keep hands clear when the load is lowered.'])]);
await shore('Types of Cribs', [table(['Crib', 'Description'], [['Two by two', 'Two pieces per layer, the most common box crib'], ['Three by three', 'Three pieces per layer for heavier loads'], ['Solid crib', 'Layers filled completely for maximum load'], ['Triangle crib', 'Three-sided crib where space is limited']])]);
await shore('Nailing Patterns', [bullets(['Use the nail size and pattern taught for each type of joint.', 'Stagger nails to avoid splitting the timber.', 'Keep nails away from the ends and edges of timber.'])]);
await shore('Constructing a Debris Tunnel', [p('A debris tunnel gives protected access through rubble to a trapped person.'), bullets(['Support the roof and sides as you advance.', 'Remove debris by hand where possible.', 'Monitor for movement at all times.'])]);
await shore('Trench Rescue Definitions', [table(['Term', 'Meaning'], [['Trench', 'An excavation deeper than it is wide'], ['Lip', 'The top edge of the trench'], ['Spoil pile', 'Excavated soil placed beside the trench'], ['Sheeting', 'Panels placed against the trench walls'], ['Strut', 'Horizontal member pressing the sheeting against the walls'], ['Secondary collapse', 'Further collapse of the trench walls']])]);
await shore('Soil Characteristics', [bullets(['Cohesive soils such as clay hold together.', 'Granular soils such as sand and gravel run when disturbed.', 'Water weakens all soil.', 'Previously dug soil is always less stable.', 'Vibration from traffic and machinery increases collapse risk.'])]);
await shore('Soil Types', [table(['Type', 'Description'], [['A', 'Stable cohesive soil such as hard clay'], ['B', 'Medium stability, such as silt or previously dug soil'], ['C', 'Least stable: sand, gravel, wet or submerged soil']], ['C8F0CF', 'FFE7A3', 'F9C0C0'])]);
await shore('Trenches', [warning('Never enter an unprotected trench.'), bullets(['Keep people, vehicles and spoil well back from the lip.', 'Assume further collapse is likely.', 'Only trained trench rescue personnel enter the trench.'])]);
await res('22', 'Further information:', [SWA, SES]);

// ======================= 23 Confined Space Rescue =======================
await res('23', 'A confined space is enclosed or partly enclosed, not designed for people to work in, and may have a hazardous atmosphere. Never enter to rescue someone unless trained and equipped.', [['Safe Work Australia: confined spaces', 'https://www.safeworkaustralia.gov.au/safety-topic/hazards/confined-spaces'], SES]);

// ======================= 24 Swiftwater Rescue =======================
await sub('24', 'PPC & E', [
  p('Personal protective clothing and equipment for work near moving water:'),
  checklist(['Rescue lifejacket (PFD)', 'Water rescue helmet', 'Wetsuit or drysuit', 'Footwear that will not come off', 'Gloves', 'Knife', 'Whistle', 'Throw bag']),
]);
await sub('24', 'Incident Command', [
  bullets(['Appoint an incident controller and a safety officer.', 'Post upstream spotters to warn of debris.', 'Post downstream safety with throw bags.', 'Brief everyone on the plan and signals.', 'Have a backup plan before starting.']),
]);
await sub('24', 'Rescue Options', [
  p('Use the lowest risk option that will work.'),
  steps([[b('Talk'), ': guide the person to self-rescue'], [b('Reach'), ': use a pole or branch from the bank'], [b('Throw'), ': use a throw bag'], [b('Row'), ': use a boat, if trained'], [b('Go'), ': enter the water, technicians only']]),
]);
await sub('24', 'Bridge Rescues', [
  bullets(['Work from the upstream side of the bridge where possible.', 'Lower a line or flotation to the person.', 'Have downstream safety in place.', 'Keep rescuers out of the water.']),
]);
await sub('24', 'Storm Drains Rescue', [
  warning('Never enter a storm drain. Water at inlets creates strong suction.'),
  bullets(['Set up rescue points at outlets and openings downstream.', 'Use throw bags and reach tools from a safe position.']),
]);
await sub('24', 'Vehicles in Swiftwater', [
  bullets(['Vehicles can move or roll without warning.', 'Never stand downstream of a vehicle.', 'Tell occupants to stay with the vehicle, on the roof if safe.', 'Only trained technicians approach the vehicle.']),
]);
await sub('24', 'Helicopter Rescue', [
  bullets(['The aircrew directs the rescue.', 'Clear the area of loose items.', 'Keep ground crews and the public back from the rotor wash.', 'Agree communications with the aircrew.']),
]);
await sub('24', "Communication at Water's Edge", [
  table(['Whistle', 'Meaning'], [['1 blast', 'Stop or attention'], ['2 blasts', 'Look upstream'], ['3 blasts', 'Look downstream'], ['Repeated blasts', 'Emergency']]),
  table(['Hand signal', 'Meaning'], [['Hand on head', 'I am OK'], ['Arm waving', 'I need help'], ['Pointing', 'Go this way (point to safety, not to the hazard)']]),
]);
await sub('24', 'Accidental Fall In', [
  steps(['Float on your back, feet downstream and at the surface.', 'Use your feet to push off obstacles.', 'Angle your body to ferry towards the bank.', 'Never try to stand up in fast water.', 'Watch for strainers and swim aggressively away from them.']),
]);
await sub('24', 'The 15 Absolutes of Swiftwater Rescue', [
  steps([
    'Always wear a PFD near moving water.', 'Always wear a helmet.', 'Never stand up in fast moving water.', 'Never tie a rope to a person in the water without a quick-release system.',
    'Always have upstream spotters.', 'Always have downstream safety.', 'Always have a backup plan.', 'Use the lowest risk rescue option first.',
    'Never go beyond your training.', 'Never place yourself downstream of a vehicle or strainer.', 'Carry a knife and a whistle.', 'Never rely on a rope tied across the current.',
    'Keep communication simple and agreed.', 'Watch for changing water levels.', 'Account for every rescuer at all times.',
  ]),
]);
await res('24', 'Further information:', [SES, BOM]);

// ======================= 25 Large Animal Rescue =======================
const lar = (heading, children) => sub('25', heading, children);
await lar('Use The Vet', [p('Request a veterinarian early.'), bullets(['Only a vet can sedate an animal.', 'The vet assesses injuries and advises on technique.', 'Sedation makes the rescue safer for people and the animal.'])]);
await lar('The Hauling Team', [bullets(['A team leader gives all calls.', 'Haulers work together on agreed calls.', 'Haul smoothly, never in jerks.', 'A safety officer watches the animal and the team.'])]);
await lar('Forward Assist', [p('Helps a standing animal that will not or cannot move forward, using a strap around the hindquarters and a lead from the front.')]);
await lar('Forwards Drag On A Laying Horse', [p('Moves a horse lying down by hauling forward on rescue straps placed around the body. Never pull on the legs, neck or tail.')]);
await lar('Backwards Drag On A Laying Horse', [p('Moves a horse lying down backwards using rescue straps placed as trained. Protect the head throughout.')]);
await lar('Sideways Drag or Barrel Roll', [p('Moves a lying animal sideways by rolling or sliding it, using straps and a coordinated team.')]);
await lar('Hampshire Skid On A Laying Horse', [p('A technique for sliding a horse lying down, using a strap arrangement as taught in large animal rescue training.')]);
await lar('Rolling A Laying Horse Over', [p('Rolls a horse lying down onto its other side, using lines on the lower legs, with the head protected and controlled.'), callout('Only with vet advice, ideally after sedation.')]);
await lar('Using The Rescue Glide', [steps(['Place the glide next to the animal.', 'Roll or slide the animal onto the glide.', 'Secure the animal to the glide.', 'Haul the glide to a safe area.'])]);
await lar('Using The Eburn Lift', [p('A lifting system used to raise an animal vertically. Use only with the correct equipment, a trained team and the vet present.')]);
await lar('Contacts', [table(['Contact', 'When'], [['Local veterinarian', 'Every large animal rescue'], ['Owner or carer', 'To identify and calm the animal'], ['RSPCA South Australia', 'Animal welfare concerns'], ['Large animal rescue team', 'Complex or technical rescues']])]);
await lar('Role Of The Veterinarian On A Rescue Scene', [bullets(['Assesses the animal\'s condition and injuries.', 'Sedates the animal when needed.', 'Advises on the safest rescue technique.', 'Makes welfare decisions, including euthanasia.', 'Provides care after the rescue.'])]);
await res('25', 'Further information:', [['RSPCA South Australia', 'https://www.rspcasa.org.au/'], SES]);

// ======================= 26 Recruiting in the Field =======================
await res('26', 'Information for people interested in volunteering with SES:', [['Volunteer with SES', 'https://www.ses.sa.gov.au/'], SES]);

// Drafts are not published
await writeDoc('_Drafts/Notes.docx', [p('Draft notes. Not for publication.')]);

await fs.rm(TMP, { recursive: true, force: true });
console.log(`Sample content written to ${OUT}`);
