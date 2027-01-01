import { useState } from 'react';

export const storySkills = [
  { name: 'Market mix-up', text: `A [happy,wave]: ថ្ងៃនេះខ្ញុំមកទិញ{topic}!
B [surprised,point]: ចុះកាបូបលុយនៅឯណា?
A [happy,talk]: ខ្ញុំដាក់វានៅកន្លែងសុវត្ថិភាព។
B [surprised,talk]: នៅទីណា?
A [surprised,talk]: នៅផ្ទះ!
B [happy,wave]: អ៊ីចឹងយើងមកមើល{topic}សិនចុះ!` },
  { name: 'Village mystery', text: `A [surprised,point]: មានសំឡេងអ្វីនៅក្បែរ{topic}?
B [neutral,talk]: យើងទៅមើលទាំងអស់គ្នា។
A [surprised,talk]: វាកំពុងរើ!
B [happy,point]: នោះជាកូនឆ្មាតើ!
A [happy,wave]: មកនេះកូនឆ្មា!
B [happy,talk]: តោះ ជួយវារកផ្ទះវិញ។` },
  { name: 'Kindness on the road', text: `A [surprised,point]: ខ្ញុំរើសបាន{topic}។
B [neutral,talk]: ប្រហែលមានអ្នកកំពុងរកវា។
A [happy,talk]: យើងសួរអ្នកលក់នៅផ្សារសិន។
B [happy,point]: គាត់ថាម្ចាស់វាទៅមាត់បឹង។
A [happy,wave]: លោកពូ! នេះជា{topic}របស់ពូឬ?
B [happy,talk]: គាត់សប្បាយចិត្តណាស់ដែលបានវាមកវិញ។` },
];

export const videoSkills = [
  { name: 'Golden village comedy', text: 'golden village, comic cuts', summary: 'A village scene with changing shots and comic reactions.' },
  { name: 'Three-scene journey', text: 'journey', summary: 'Move from village to night market to lake. Use at least three lines.' },
  { name: 'Speaker close-ups', text: 'shot reverse shot', summary: 'Alternate close views of the speaking characters.' },
  { name: 'Quiet two-shot', text: 'medium, static, happy listener', summary: 'Keep both friends together in steady medium shots.' },
  { name: 'Festival on the lake', text: 'boat, comic cuts, wave', summary: 'Stage a lively boat conversation with waving reactions.' },
  { name: 'Night market punchline', text: 'night market, comic cuts, surprised listener', summary: 'Cut between market views with a surprised reaction.' },
  { name: 'Café phone reveal', text: 'café, phone, shot reverse shot', summary: 'Put a phone on the café table and cut between speakers.' },
  { name: 'Village walking talk', text: 'village, track, wave', summary: 'Track across a village scene as the listener waves.' },
  { name: 'Lantern close-ups', text: 'boat, shot reverse shot', summary: 'Bring each speaker closer on the festival boat.' },
  { name: 'Fruit stall mix-up', text: 'fruit stall, comic cuts, angry listener', summary: 'Play a daytime market joke with an angry reaction.' },
  { name: 'Lake slow reveal', text: 'lake, push in, surprised listener', summary: 'Move the camera inward toward a surprised listener.' },
  { name: 'Village wide view', text: 'village, wide, static', summary: 'Show both actors and the village in every shot.' },
  { name: 'Market calm exchange', text: 'night market, medium, static, happy listener', summary: 'Keep a steady two-person night market conversation.' },
];

type Entry = { name: string; text: string };
export const blankSkill: Entry = { name: '', text: '' };

export function SkillPicker({ kind, value, disabled, update }: {
  kind: 'Story' | 'Video'; value: Entry; disabled: boolean; update(next: Entry): void;
}) {
  const story = kind === 'Story';
  const defaults = story ? storySkills : videoSkills;
  const limit = story ? 6000 : 400;
  const key = 'lotus-prefixes-' + kind;
  const [custom, setCustom] = useState<Entry[]>(() => {
    try {
      const list: unknown = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(list) ? list.filter(item => item && typeof item.name === 'string' &&
        item.name.trim() && item.name.length <= 48 && typeof item.text === 'string' && item.text.length <= limit &&
        !defaults.some(d => d.name === item.name)).slice(0, 30) : [];
    } catch { return []; }
  });
  const [name, setName] = useState('');
  const [notice, setNotice] = useState('');
  const choices = [...defaults, ...custom];
  const summary = !story && value.name ? videoSkills.find(item => item.name === value.name)?.summary : undefined;
  const isCustom = custom.some(item => item.name === value.name);
  function store(next: Entry[], active: Entry) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setCustom(next);
      setName('');
      setNotice(active.name ? 'Saved on this device.' : 'Removed from this device.');
      update(active);
    } catch { setNotice('Could not save to this device.'); }
  }
  return <div className="skill-picker">
    <label>{kind} skill
      <select aria-label={kind + " skill"} disabled={disabled} value={value.name} onChange={event => {
        update(choices.find(item => item.name === event.target.value) ?? blankSkill);
        setName('');
        setNotice('');
      }}>
        <option value="">Use template</option>
        <optgroup label="Built-in">{defaults.map(entry => <option key={entry.name}>{entry.name}</option>)}</optgroup>
        {custom.length > 0 && <optgroup label="My prefixes">{custom.map(entry => <option key={entry.name}>{entry.name}</option>)}</optgroup>}
      </select>
    </label>
    {summary && <p className="skill-summary">{summary}</p>}
    <details>
      <summary>{value.text ? 'Edit active prefix' : 'Write a prefix'}</summary>
      <p>{story ? 'These lines play before your dialogue. Use {topic} for the story object.' :
        'These keywords come before the scene prompt. Try comic cuts, journey or shot reverse shot.'}</p>
      <label>{kind} prefix<textarea disabled={disabled} value={value.text} maxLength={limit} onChange={event => {
        update({ ...value, text: event.target.value });
        setNotice('');
      }} /></label>
      <label>Save {kind.toLowerCase()} prefix as<input maxLength={48} disabled={disabled} value={name} onChange={event => setName(event.target.value)} /></label>
      <div className="skill-actions">
        <button disabled={disabled || !name.trim() || !value.text.trim() || custom.length >= 30 || choices.some(item => item.name === name.trim())}
          onClick={() => {
            const entry = { name: name.trim(), text: value.text };
            store([...custom, entry], entry);
          }}>Save prefix</button>
        {isCustom && <button disabled={disabled} onClick={() => store(custom.filter(item => item.name !== value.name), blankSkill)}>Delete saved prefix</button>}
        {value.text && <button disabled={disabled} onClick={() => update(blankSkill)}>Clear</button>}
      </div>
      {notice && <p role="status">{notice}</p>}
    </details>
  </div>;
}
