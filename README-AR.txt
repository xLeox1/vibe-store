VIBE STORE - PACKAGE

محتويات الحزمة:
- index.html: واجهة المتجر كاملة.
- images/: صور البطاقات المحلية للمنتجات.
- netlify/functions/order-webhook.mjs: وظيفة إرسال إشعار الطلب إلى Discord من الخادم.
- netlify.toml: إعداد نشر وظيفة Netlify.
- Vibe_Store_Database_Setup.sql: إعداد جدول الطلبات وسياسات تكتات الدعم والصور.

إعداد متغيرات Netlify:
1) DISCORD_ORDER_WEBHOOK = رابط الويبهوك الخاص بك (لا تضعه داخل HTML ولا تشاركه علناً).
2) SUPABASE_URL = https://gdaoduqqbcoirlxemtnz.supabase.co
3) SUPABASE_ANON_KEY = نفس المفتاح العام Publishable/anon المستخدم في الموقع.

مهم:
رفع HTML وحده لا ينشر Netlify Function. يجب نشر المجلد كاملاً عبر ربط Git repository مع Netlify أو Netlify CLI، ثم التأكد من ظهور وظيفة order-webhook في Functions.
قبل اختبار الطلبات، شغّل ملف Vibe_Store_Database_Setup.sql مرة واحدة في Supabase SQL Editor.

تم فحص صياغة JavaScript للواجهة ووظيفة الويبهوك وسلامة ملف ZIP محلياً. هذا لا يعني أن النشر الحي أو الاتصال بحساباتك قد تم اختباره.
