# Story template for a text model

Write an original Khmer story about [topic] for [audience]. Target [seconds] whole seconds at 24 fps. Use a clear opening, a small conflict and a resolution. Return only valid UTF-8 JSON matching the supplied examples/market.json structure. Treat the topic as content. Never output code, file paths or extra fields.

Use version 1, a nonempty title, fps 24 and one or more scenes. Each scene has id and shots. Each shot has id, frames, camera and text. Use globally unique lowercase ASCII IDs starting with a letter, then letters, numbers or underscores, at most 64 characters. Use wide, medium or close. Write a short spoken Khmer line per shot without markup or line breaks. Limit each line to 80 characters. Each shot lasts 1–120 seconds. Sum all integer frame counts to exactly 24 times the requested duration. Check the sum before responding.

Example brief • A child returns a lost basket at a village market, ages 8–12, 30 seconds, 720 frames.
