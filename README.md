# prompt-redactor

**[English](README.md) | [简体中文](README.zh-CN.md)**

Scrub secrets and personal data from text before pasting it into an LLM — then
rehydrate the model's reply with your real values. Inspired by
[simonw's tools](https://tools.simonwillison.net/): one HTML file, no build
step, no dependencies, nothing leaves your machine.

**Try it:** <https://vibe-off.github.io/kimi-k3-prompt-redactor/>

## Use

Open `index.html` in any browser (double-click it), or use the hosted page
above. No server needed — the tool runs fully offline.

1. **Sanitize tab** — paste your prompt. Detected secrets are replaced with
   placeholders like `[OPENAI_KEY_1]` and listed for review. Uncheck anything
   you want to keep, then copy the sanitized text.
2. Send the sanitized text to whatever model you like.
3. **Restore tab** — paste the model's reply. Placeholders are swapped back to
   your original values using the mapping held in the tab's memory.

The UI speaks **English and 简体中文** — use the EN / 中文 switch in the
header. Your choice is remembered (along with detection settings and custom
strings) in `localStorage`.

## What it catches

- API keys & tokens: OpenAI, Anthropic, GitHub, GitLab, Hugging Face, AWS,
  Google, Slack, Stripe, SendGrid, npm, PyPI, Twilio, Telegram, JWTs, Bearer tokens
- Secrets in `key=value` / `"key": "value"` pairs (`password`, `api_key`,
  `AWS_SECRET_ACCESS_KEY`, …), with placeholder values like `changeme` or
  `${VAR}` left alone
- Credentials embedded in URLs (`postgres://user:pass@host`)
- `-----BEGIN … PRIVATE KEY-----` blocks
- Email addresses, Luhn-validated credit card numbers, IPv4 addresses
- Phone numbers (off by default — may over-match)
- Unrecognized high-entropy strings (entropy scan — catches unknown token
  formats; may over-match, review the list)
- Your own custom strings (internal project names, hostnames, …)

Detection is heuristic and deliberately favors over-redaction. **Review the
output before trusting it with truly sensitive material.**

## Tests

```
node test-redactor.js
```

Extracts the core engine and the i18n dictionaries from the HTML file and runs
assertions against them (token formats, kv pairs, Luhn, entropy, idempotence,
restore roundtrip, en/zh key parity).

## Notes

- The placeholder → original mapping lives only in the tab's memory. Closing
  the tab forgets it; there is nothing to leak and nothing to clean up.
- Detection settings, custom strings and UI language persist in
  `localStorage`.
- Runs fully offline — there are no network calls in the file.
