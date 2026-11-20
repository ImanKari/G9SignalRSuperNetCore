<div dir="rtl">

# G9SignalRSuperNetCore

کتابخانه‌ای برای ساختن هاب‌ها و کلاینت‌های **SignalR** با تایپ کامل، سازگار با NativeAOT و MAUI، برای **.NET**،
**TypeScript** (مرورگر و Node) و **Lynx** (اندروید، iOS، ویندوز و مک). شش بسته با **یک نسخه** منتشر می‌شوند:

| بسته | کار |
|---|---|
| `G9SignalRSuperNetCore.Server` | پایهٔ هاب‌ها، JWT، نشست کاربر، ویژگی‌های سیاست (محدودیت نرخ، محدودیت اتصال، نقش و مجوز، تله‌متری)، انتقال فایل قابل ادامه؛ مولد کد کلاینت داخل همین بسته است |
| `G9SignalRSuperNetCore.Client` | کلاینت تایپ‌شده، اتصال دوبارهٔ هوشمند، سنجش کیفیت اتصال، آپلود و دانلود قابل ادامه (net10.0 و netstandard2.1 برای Unity) |
| `….Server.MessagePack` / `….Client.MessagePack` | پروتکل باینری اختیاری کنار JSON |
| `@g9tm/signalr-supernetcore-client` | دوقلوی TypeScript کلاینت .NET |
| `@g9tm/signalr-supernetcore-lynx` | لایهٔ Lynx: WebSocket باینری و دسترسی فایل بومی، انتخاب خودکار مسیر انتقال |

## از کجا شروع کنم؟

- **استفاده در پروژه:** [README.md](README.md) (نصب، نمونه‌ها، همهٔ امکانات، راهنمای مهاجرت بین نسخه‌ها).
- **تاریخچهٔ نسخه‌ها:** [CHANGELOG.md](CHANGELOG.md).
- **میزبانی روی IIS، nginx، load balancer و نکته‌های TLS روی گوشی:** [`.agents/skills/g9-signalr/references/hosting.md`](.agents/skills/g9-signalr/references/hosting.md).
- **عیب‌یابی سریع (نشانه → علت → راه‌حل):** [`.agents/skills/g9-signalr/references/troubleshooting.md`](.agents/skills/g9-signalr/references/troubleshooting.md).

## برای نگه‌دارنده‌ها و ایجنت‌ها

دانش نگه‌داری به‌صورت Agent Skill در [`.agents/skills/g9-signalr/`](.agents/skills/g9-signalr/SKILL.md) است (به انگلیسی)
و نقطهٔ ورود همهٔ ایجنت‌ها [AGENTS.md](AGENTS.md) است. قانون اصلی: **هر تغییر در همهٔ سمت‌ها با هم** — .NET، TypeScript
و ماژول بومی Lynx (اندروید، iOS، Lynxtron). پیش از هر کامیت `node scripts/skills.mjs` اجرا می‌شود.

مجوز: MIT.

</div>
