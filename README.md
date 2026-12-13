# الكرم | AL KARAM — متجر أقمصة

## النشر (من الهاتف أو الحاسوب)
1. ارفع محتوى هذا المجلد إلى مستودع GitHub.
2. في Vercel: Add New → Project → اختر المستودع. Framework Preset = Other، واترك Build Command فارغاً.
3. في Vercel → Storage / Integrations اربط قاعدة Neon (تضيف DATABASE_URL تلقائياً)، أو أضفه يدوياً.
4. في Settings → Environment Variables أضف:
   - ADMIN_PASSWORD = كلمة مرور لوحة التحكم (قوية)
   - AUTH_SECRET = أي نص عشوائي طويل
   - CLOUDINARY_CLOUD_NAME و CLOUDINARY_API_KEY و CLOUDINARY_API_SECRET
5. اضغط Redeploy.
6. افتح /admin ← سجّل الدخول ← الإعدادات ← "تهيئة قاعدة البيانات" (مرة واحدة فقط، تنشئ الجداول والأصناف الثلاثة كمسودات).
7. أضف الصور والأسعار لكل منتج ثم فعّل "ظاهر في المتجر".
