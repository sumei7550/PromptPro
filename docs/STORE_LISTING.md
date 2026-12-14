# PromptPro 1.1.2 Chrome Web Store listing

## Recommended listing copy

### Title

PromptPro: AI Prompt Optimizer

### Short description

Improve prompts with AI and local fallback; reuse 66 bilingual templates across AI websites.

### Detailed description

Write clearer prompts. Get more useful AI responses.

PromptPro helps you improve prompts before sending them and reuse proven templates across the AI tools you already use. AI optimization sends your current prompt to the PromptPro API and DeepSeek; local optimization is available as a fallback.

KEY FEATURES

• One-click prompt enhancement directly on supported AI chat pages
• AI prompt optimization with local fallback and no PromptPro account
• 66 ready-to-use bilingual templates for writing, coding, marketing, research, analysis and creative work
• Search templates by task, keyword or category
• Insert templates into ChatGPT, Claude, Gemini, DeepSeek, Doubao, Perplexity and other supported AI platforms
• Custom templates, variables, optimization history and undo
• English and Simplified Chinese UI

SUPPORTED AI PLATFORMS

ChatGPT, Claude, Gemini, DeepSeek, Doubao, Perplexity, Copilot, Grok, Google AI Studio, Cursor, v0 and Lovable.

PRIVACY FIRST

PromptPro does not require an account. When you request AI optimization, the current prompt and minimum settings are sent to the PromptPro API and DeepSeek. Saved templates, settings and optimization history remain in Chrome storage on your device. When analytics is configured, controlled feature-use events are sent through the PromptPro API to Mixpanel; they do not contain prompts, template text, search terms or chat content. The extension does not use advertising or automatically submit AI messages.

HOW IT WORKS

1. Open a supported AI chat page.
2. Type a rough idea or choose a template from the extension popup.
3. Click Optimize or Insert Template.
4. Review the result, adjust it if needed, and send it yourself.

PromptPro never automatically submits messages on your behalf.

### Permission and data-use disclosure

- `storage`: Saves settings, custom templates, optimization history and usage counters locally. A legacy setting may be read from Chrome Sync once for migration; ongoing storage uses local Chrome storage.
- `scripting`: Used only after the user clicks Insert Template, as a one-time fallback to write the selected template into a supported page's input.
- `contextMenus`: Lets the user save explicitly selected text as a local template draft.
- Host permissions: Restrict content script and input handling to the supported AI sites listed above. The PromptPro API host is used for user-requested AI optimization and controlled analytics events. The extension does not read unrelated page content, navigate automatically, or submit messages.

PromptPro uses the current prompt for user-requested AI optimization through the PromptPro API and DeepSeek. It sends controlled feature-use event categories through the PromptPro API to Mixpanel when configured. It does not sell user data or use it for advertising. The full data flow is described in the English and Chinese privacy policies.

### ASO keyword coverage

Primary: AI prompt optimizer, prompt enhancer, prompt library, prompt templates, ChatGPT prompts.

Secondary: Claude prompts, Gemini prompts, DeepSeek prompts, prompt manager, prompt engineering, AI writing assistant, AI productivity, prompt generator, reusable prompts, local-first AI, bilingual prompts.

Use the primary terms in the title and first two lines. Use secondary terms naturally in the detailed description; do not add a keyword-stuffing block.

## Upload assets

- `store-assets/cws-screenshot-01-library.png` — 1280×800
- `store-assets/cws-screenshot-03-search.png` — 1280×800
- `store-assets/cws-screenshot-04-variables.png` — 1280×800
- `store-assets/cws-screenshot-05-assets.png` — 1280×800

Review screenshots against the live 1.1.2 UI before publication. Do not use `screenshot-03-privacy.png`, `cws-screenshot-02-optimize.png`, or the existing promotional images: they claim prompts are never uploaded or that optimization is always local. Chrome Web Store screenshots are uploaded in the Developer Dashboard; they are not part of the extension ZIP. Promotional images can be omitted until accurate replacements are ready.
