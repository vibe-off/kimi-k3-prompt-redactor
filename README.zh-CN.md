# prompt-redactor

**[English](README.md) | [简体中文](README.zh-CN.md)**

在把文本粘贴给 LLM 之前，先擦除其中的密钥与个人隐私数据 —— 之后还能把模型回复里的占位符一键还原成你的真实值。灵感来自
[simonw 的工具站](https://tools.simonwillison.net/)：单个 HTML 文件、无构建步骤、零依赖，所有数据都不离开你的电脑。

**在线试用：** <https://vibe-off.github.io/kimi-k3-prompt-redactor/>

## 使用方法

直接用浏览器打开 `index.html`（双击即可），或使用上面的在线地址。无需服务器 —— 工具完全离线运行。

1. **「脱敏」标签页** —— 粘贴你的 prompt。检测到的敏感信息会被替换成
   `[OPENAI_KEY_1]` 之类的占位符，并列在下方供你核对。想保留某项就取消勾选，
   然后复制脱敏后的文本。
2. 把脱敏后的文本发给你想用的任何模型。
3. **「还原回复」标签页** —— 粘贴模型的回复。占位符会根据当前标签页内存中的
   映射表，替换回你的原始值。

界面支持 **English 和 简体中文** —— 使用页面右上角的 EN / 中文 开关。
语言选择、检测设置和自定义字符串都会保存在 `localStorage` 中。

## 能检测什么

- API 密钥与令牌：OpenAI、Anthropic、GitHub、GitLab、Hugging Face、AWS、
  Google、Slack、Stripe、SendGrid、npm、PyPI、Twilio、Telegram、JWT、Bearer 令牌
- `key=value` / `"key": "value"` 形式的机密（`password`、`api_key`、
  `AWS_SECRET_ACCESS_KEY` 等）；`changeme`、`${VAR}` 之类的占位值会被跳过
- URL 中内嵌的凭据（`postgres://user:pass@host`）
- `-----BEGIN … PRIVATE KEY-----` 私钥块
- 电子邮箱地址、信用卡号（Luhn 校验）、IPv4 地址
- 电话号码（默认关闭 —— 可能误报）
- 无法识别类型的高熵字符串（熵扫描 —— 可兜住未知格式的令牌；可能误报，请核对列表）
- 自定义字符串（内部项目名、主机名等）

检测基于启发式规则，宁可误报也不漏报。**用于真正敏感的材料前，请先人工检查输出。**

## 测试

```
node test-redactor.js
```

测试会从 HTML 文件中提取核心引擎和 i18n 词典并执行断言（令牌格式、kv 对、
Luhn 校验、熵扫描、幂等性、还原回环、中英文 key 一致性）。

## 说明

- 占位符 → 原始值的映射只存在于标签页内存中。关闭标签页即销毁，
  没有可泄漏的东西，也无需清理。
- 检测设置、自定义字符串和界面语言保存在 `localStorage`。
- 完全离线运行 —— 文件中没有任何网络请求。
