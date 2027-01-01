# Create a Khmer cartoon with story skills and actor photos

## Try the three-scene story

1. On **Home**, click **New story…** and select **Golden village**.
2. Set **Story skill** to **Kindness on the road** and **Video skill** to **Three-scene journey**.
3. Enter `នាឡិកា` for **Story object** and `នាឡិកាដែលបាត់` for **Story title**. Try 18 seconds. Leave the separate scene prompt and dialogue empty for this example.
4. Choose **Prepare offline sample**. Review the six Khmer lines and the plan for the village, market and lake. The pictures identify the sets. Use **Preview selected shot** later to check the actual cast and framing.
5. Choose **Apply and add actor pictures**. Pick a **Cast member** before choosing their photo. To keep the sample characters, choose **Apply reviewed story** instead.
6. Follow the instructions below to add photos, check a shot, add recorded speech and save a complete video.

## Use a picture to make an actor

In **Production → Cast**, choose a person and open **Actor picture · Local AI**. Use a JPEG, PNG or WebP up to 12 MB with one upright, clearly visible face. A head-and-shoulders crop with even lighting works best. You need permission to use the picture.

The bundled BlazeFace model detects facial landmarks on your device. Lotus Studio estimates eye spacing and face shape and samples skin, hair and clothing colours. Compare the picture with the cartoon sketch. Click the colour swatches to correct lighting or background colours. Enter the picture creator and permission, then choose **Apply cartoon to all shots**. The change affects every appearance of that cast member. Repeat for the other actor.

Adjust **Eye spacing** and **Character appearance** for details such as a bob, bun or moustache. Open **Render → Preview selected shot** for the Blender result. The sketch is a quick colour and proportion guide. The animated actor uses a stylized Blender rig. The app does not reconstruct an exact 3D face. A failed photo detection leaves the current character unchanged.

Use **Save As…** to preserve your character settings. The JSON includes the palette, proportions and credits. The original photo stays out of the project, the media folder and the combined prompt. To reuse the actors later, open the saved story, click **Story…**, choose a cartoon template and check **Reuse actors from this project**. It copies the named A and B cartoon roles into the new draft. Save it under a different name.

## Build your own prefixes

A prefix supplies the opening lines or video directions before the contents of the other fields. Choose a built-in skill, then select **Edit active prefix**. Or select **Write a prefix** to start blank. Enter a unique name and choose **Save prefix** to keep a copy under **My prefixes** on this device. Select **Use template** or **Clear** to stop applying a prefix.

- **Story skill** supplies dialogue before any additional lines in **Dialogue script**. Use `{topic}` to insert the **Story object**. Market mix-up, Village mystery and Kindness on the road are editable six-line openings.
- **Video skill** adds scene and editing instructions before the **Scene prompt**. Golden village comedy uses group shots, close-ups and listener reactions. Speaker close-ups uses alternating speakers. Quiet two-shot keeps both actors in frame. Festival on the lake moves the story to the boat. Three-scene journey divides at least three lines across three sets. Leave single-location keywords out of a journey.

The video picker also includes **Night market punchline**, **Café phone reveal**, **Village walking talk**, **Lantern close-ups**, **Fruit stall mix-up**, **Lake slow reveal**, **Village wide view** and **Market calm exchange**. A short description appears when you select each skill. These settings use the existing locations, camera moves and actor reactions. They work with any compatible cartoon story. If you add a scene prompt, avoid choosing a second setting or camera type that conflicts with the skill.
- The app understands `comic cuts` or `កំប្លែង`, `journey` or `ដំណើរ`, and `shot reverse shot` or `សន្ទនា`. Add a camera or movement keyword to override that part of the chosen editing pattern. Check **Matched directions** before applying.
- To get more dialogue from another writing model, open **Prompt for an external text model**. Edit the instructions, select **Combined prompt** and copy it manually. Review any private text before sharing. Paste only the new lines into **Dialogue script**. The built-in skills use templates and keywords. No online model or API key is required.

Try this story prefix with the object `កន្ត្រក` and the video prefix `golden village, comic cuts`.

```text
A [surprised,point]: នេះជា{topic}របស់អ្នកណា?
B [happy,wave]: ខ្ញុំស្គាល់ម្ចាស់វា!
```


## Try an included story

1. Choose **Home → New story…**. Pick **Lantern lake** for a landscape boat scene, **Neon market** for a portrait market comedy or **Directed café conversation** for a conversation at a table.
2. Set **Duration in seconds** to 9 for a first test. Leave the two optional fields empty for the built-in dialogue and camera cuts.
3. Click **Prepare offline sample**. Check the captions and duration below the form, then choose **Apply reviewed story**.
4. In **Scenes**, select a shot. Edit its caption or duration in **Inspector**. **Play** previews the timing and subtitles. **Save As…** keeps the editable project.
5. Check **Settings → Tool setup**. For video you need Blender, FFmpeg and FFprobe. Close Settings and open **Production → Render**.
6. Choose **Landscape HD** for the lake or **Portrait HD** for the market. Click **Preview selected shot** for a quick, smaller render of the current shot. This includes its caption, voice and overlapping layers.
7. For the entire story, click **Render MP4**. Wait for **Verified**, play the result and choose **Save MP4…**. Check the job title before saving. A single-shot preview saves only that shot.

The village, lake and night market use 30 frames per second. The café and daytime market use 24. The **Centered scene** preset places a wide scene inside a vertical 720×1280 video with black margins. **Portrait HD** fills that vertical frame.

## Direct a new story

In **New story…**, choose a cartoon template. In **Scene prompt**, try `boat, wide, surprised listener` or `ផ្សារយប់ ប្លង់ទូលាយ ភ្ញាក់ផ្អើល`. A setting in this field overrides the selected template. Use one choice per row. Leave a row out to keep the template's variation.

| Direction | English examples | Khmer examples |
| --- | --- | --- |
| Setting | village, boat, night market, café, fruit stall | ភូមិ, ទូក, ផ្សារយប់, កាហ្វេ, ផ្សារព្រឹក |
| Camera | wide, medium, close | ប្លង់ទូលាយ, ប្លង់មធ្យម, ប្លង់ជិត |
| Motion | push in, track, static | ពង្រីក, តាមដាន, នៅនឹង |
| Listener expression | surprised, happy, angry | ភ្ញាក់ផ្អើល, សប្បាយ, ខឹង |
| Listener gesture | wave, point | គ្រវីដៃ, ចង្អុល |
| Props | phone, table | ទូរស័ព្ទ, តុអាហារ |

The app matches keywords offline. Check **Matched directions** before applying. Other words are ignored. If nothing matches or two settings conflict, revise the prompt and prepare again. The separate **Prompt for an external text model** box lets you edit instructions to copy elsewhere. Lotus Studio sends no prompt to a provider.

Paste your own dialogue into **Dialogue script**, one caption per line. For example,

```text
A [happy,talk]: យប់នេះខ្ញុំប៉ាវមី!
B [surprised,point]: ចុះកាបូបលុយនៅឯណា?
A [surprised,talk]: អូ! ខ្ញុំភ្លេចនៅផ្ទះ!
```

A is ដារ៉ា and B is សុភា. Plain lines use the template's speakers. Directions in brackets control the speaker. Use an expression from `neutral`, `happy`, `surprised`, `angry` and an action from `idle`, `talk`, `wave`, `point`, `walk`. Use up to 60 lines. The app divides the duration between lines using their lengths. Edit individual durations after applying.

In **Production → Cast**, select a character and change their action, expression, pose, position, size or facing angle. Camera focus, movement, environment and props are per shot. Character appearance and clothing are shared across shots.

## Add speech

Without imported audio, the examples render silently. In **Production → Voice**, import a recorded PCM WAV for each shot. Use recordings you have permission to use. Accept a longer shot duration if needed. The speaking character's mouth follows the recording volume. Automatic voice generation and phoneme alignment are unavailable. Save the project again and copy the sibling `media` folder with it when moving to another computer.

## Artwork and compatibility

The two night backgrounds were generated for Lotus Studio using OpenAI image generation. The cartoon characters, sets and props use original Blender geometry. The scene cards use local renders. No artwork or audio was taken from the reference videos.

Use Lotus Studio 0.6.0 or newer for these scenes. Existing version 1 and 2 files can be opened without rewriting them. Use **Save As…** to keep a separate copy when adding new shot directions.
