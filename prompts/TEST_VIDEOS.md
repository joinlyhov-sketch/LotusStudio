# Make your first Lotus Studio cartoon

Use Lotus Studio 0.6.0 or later. Try **Two moons** first. It needs no account, actor photo or audio file.

1. Open **Home → New story…**. Select the story card listed in the example.
2. Keep **Story skill** and **Video skill** on **Use template**. If you see an active prefix, clear it. Enter the duration as a whole number.
3. Copy the Khmer title into **Story title**, the short directions into **Scene prompt** and all the lines in the box into **Dialogue script**. Keep each line separate. Leave the external text model and JSON sections closed.
4. Click **Prepare offline sample**. Check the scene plan, captions and duration. Click **Apply reviewed story**. Choose **Save As…** for an editable JSON copy.
5. Check **Settings → Tool setup** for Blender, FFmpeg and FFprobe. Select a line in **Scenes**, then open **Production → Render**. Choose the draft quality below. **Preview selected shot** is optional and shows just that line.
6. Click **Render MP4** for the entire story. Wait for **Verified** and play the result. Confirm the full duration before choosing **Save MP4…**. For a sharper copy, choose the HD setting and render the full story again.

The examples are silent with Khmer captions. The camera, actors and settings are built in. An object mentioned in a caption does not automatically appear in the scene.

## 01 · Two moons

- Story — Lantern lake · Landscape
- Duration in seconds — 6
- Story title — ព្រះចន្ទពីរ
- Scene prompt — boat, comic cuts
- Quality — Draft → Landscape HD
- Check — 1 scene, 3 shots. Both actors appear in the boat, the camera moves closer to B, then returns to both.

```text
A [surprised,point]: ម៉េចមានព្រះចន្ទពីរ?
B [happy,talk]: មួយទៀតជាស្រមោលក្នុងទឹក!
A [happy,wave]: សុំមួយយកទៅផ្ទះបានទេ?
```

## 02 · The noodle bill

- Story — Neon market · Portrait
- Duration in seconds — 10
- Story title — អ្នកណាប៉ាវមី?
- Scene prompt — ផ្សារយប់ កំប្លែង
- Quality — Portrait draft → Portrait HD
- Check — 1 scene, 4 shots. A vertical night market comedy with a close view of B on the second line.

```text
A [happy,wave]: យប់នេះខ្ញុំប៉ាវមី!
B [happy,talk]: អ៊ីចឹងខ្ញុំយកពីរចាន!
A [surprised,talk]: អូ! ខ្ញុំភ្លេចកាបូបលុយ!
B [angry,point]: អ៊ីចឹងអ្នកប៉ាវ ឬខ្ញុំប៉ាវ?
```

## 03 · Where is my phone?

- Story — Directed café conversation
- Duration in seconds — 12
- Story title — ទូរស័ព្ទខ្ញុំនៅឯណា?
- Scene prompt — café, phone, shot reverse shot
- Quality — Draft → Landscape HD
- Check — 1 scene, 4 shots. Look for a phone on the table in the wide opening, then close shots of each speaker.

```text
A [surprised,talk]: ខ្ញុំរកទូរស័ព្ទមិនឃើញទេ!
B [neutral,point]: មើលលើតុទៅ។
A [happy,talk]: អូ! ខ្ញុំរកវាកន្លះម៉ោងហើយ!
B [happy,wave]: លើកក្រោយសួរតុមុនសួរខ្ញុំ!
```

## 04 · Walking home

- Story — Golden village
- Duration in seconds — 10
- Story title — ផ្លូវទៅផ្ទះ
- Scene prompt — village, wide, track
- Quality — Draft → Landscape HD
- Check — 1 scene, 4 shots. The camera tracks the road, A walks in the opening shot and B waves at the end.

```text
A [happy,walk]: តោះ ដើរទៅផ្ទះជាមួយគ្នា!
B [surprised,point]: ចុះកង់របស់ឯងនៅឯណា?
A [surprised,talk]: អូ! ខ្ញុំជិះកង់មកតើ!
B [happy,wave]: តោះ ត្រឡប់ទៅយកកង់វិញ!
```

## 05 · A birthday surprise

- Story — Golden village
- Duration in seconds — 18
- Story title — កាដាថ្ងៃកំណើត
- Scene prompt — journey
- Quality — Draft → Landscape HD
- Check — 3 scenes, 6 shots. Lines 1–2 are in the village, 3–4 at the night market and 5–6 on the lake. Keep journey alone in Scene prompt.

```text
A [happy,wave]: ថ្ងៃនេះជាថ្ងៃកំណើតឯងមែនទេ?
B [surprised,talk]: ឯងនៅចាំផង?
A [happy,point]: មើលភ្លើងនៅផ្សារយប់នេះ!
B [happy,talk]: ស្អាតណាស់! តើយើងទៅណាទៀត?
A [happy,point]: ខ្ញុំនាំឯងមកជិះទូកមើលកាំជ្រួច!
B [happy,wave]: នេះជាកាដាដែលខ្ញុំពេញចិត្តបំផុត!
```

## Make your own reusable opening

Start a fresh **Golden village** story. Instead of pasting a complete script, open **Write a prefix** under **Story skill** and put these two lines in **Story prefix**. Keep the braces here.

```text
A [surprised,point]: នេះជា{topic}របស់អ្នកណា?
B [happy,talk]: ខ្ញុំស្គាល់ម្ចាស់វា!
```

Enter **Lost and found** in **Save story prefix as**, then click **Save prefix**. In **Story object**, enter `កាបូប` for a bag or `នាឡិកា` for a watch. Select **Golden village comedy** for **Video skill**, leave **Scene prompt** empty and set **Duration in seconds** to 10. Paste only these two new lines into **Dialogue script**.

```text
A [neutral,talk]: របស់អ្នកណា?
B [happy,point]: របស់ឯងហ្នឹងហើយ!
```

Choose **Prepare offline sample**. You should see four lines with the object inserted in line one. To save your own video prefix, switch **Video skill** to **Use template**, open its **Write a prefix**, enter `village, comic cuts`, give it a name and click **Save prefix**. Saved prefixes stay on this device.

## Add an actor picture or speech

- **Actor picture** — Choose **Apply and add actor pictures** at review or open **Production → Cast**. Select a cast member. Use the included illustrated test actor or an authorized front-facing photo. For the test picture enter `Lotus Studio` as creator and `Original illustrated test character` as permission. For a personal picture enter its actual credits. Check the colors and click **Apply cartoon to all shots**. Use **Render → Preview selected shot** to check the result.
- **Speech** — Record one PCM WAV per line. Read only the words after the colon. Select the line in **Scenes**, open **Production → Voice**, enter the creator and permission, then choose the file. Accept **Apply retime** if the take needs extra frames. Repeat for the other lines. Save the updated project and render again. Keep the JSON and its media folder together.

## Ask a writing AI for another script

This optional prompt goes in a writing assistant. Paste only its dialogue output into Lotus Studio. Use the settings for example 05. Keep both skills on **Use template**.

```text
Write an original six-line comedy in natural spoken Khmer for two friends, Dara (A) and Sophea (B). They are planning a surprise for a friend. Lines 1 and 2 take place on a village road at sunset. Lines 3 and 4 take place at a night market. Lines 5 and 6 take place on a boat under fireworks. End with a funny reveal that works through dialogue alone. Keep each line under 45 characters of spoken text. Alternate A and B. Start each line exactly like A [happy,talk]: or B [surprised,point]: followed by the Khmer caption. Choose one expression from neutral, happy, surprised, angry and one action from talk, point, wave. Return only the six lines, without numbers, headings, quotes, scene descriptions or code fences.
```

## Quick fixes

- **Extra or repeated lines** — Clear **Story prefix** before pasting a complete story.
- **Choose one setting** — Clear **Video prefix** and use one setting. For the three-location story, use only `journey`.
- **One short clip** — A selected-shot preview contains one line. Run **Render MP4** and wait for the new job to finish before saving.
- **No speech** — Dialogue creates captions and acting. Import recorded WAV audio for voices.
