# الدليل الشامل لربط Firebase وحماية الموقع وإنشاء حساب المالك (من الصفر بالتفصيل)

هذا الدليل مكتوب خطوة بخطوة كأنك لم تتعامل مع Firebase أو لوحات التحكم من قبل إطلاقاً. باتباع هذه الخطوات ستحصل على:
- نشر المقالات الجديدة فوراً مثل فيسبوك (عنوان، ملخص، صورة، مقال منسق، معادلات، وروابط فيسبوك/لينكدإن/يوتيوب/PDF مضمنة) **دون كتابة سطر HTML واحد**.
- إضافة وتعديل الكورسات والكوبونات والندوات.
- تعديل أي جزء في سيرتك الذاتية وبياناتك وخبراتك وروابط التواصل مباشرة من المتصفح أو الهاتف.
- العمل على GitHub Pages أو أي دومين مخصص مجاناً بالكامل (**خطة Spark المجانية بدون بطاقة بنكية**).
- أعلى مستوى أمان وحماية للبيانات بحيث يظهر `firebaseConfig` في الكود للزوار **بلا أي خطورة** بينما الإدارة والكتابة مقفولة عليك وحدك.

---

## أولاً: سؤال مهم — لماذا وجود بيانات `firebaseConfig` في GitHub Pages آمن 100%؟

قد يقلقك أن مستودع GitHub عام (Public) وأن ملف [`src/firebase-config.js`](src/firebase-config.js) يرى الزوار محتواه مثل `apiKey` و `projectId`.
**الحقيقة التقنية الرسمية من Google:**
1. قيم `apiKey` و `projectId` و `appId` في Firebase **ليست مفاتيح سرية (Not Secret Keys)** ولا تعطي أي صلاحية إدارة أو تعديل؛ وظيفتها فقط إخبار متصفح الزائر بأي مشروع يتصل لقراءة المقالات.
2. **الحماية الحقيقية تعمل على خوادم Google نفسها** ولا يستطيع أي هاكر تجاوزها من المتصفح، وتتكون من **4 طبقات دفاعية مترابطة**:
   - **الطبقة 1 — Firebase Authentication:** لا يستطيع أحد تسجيل الدخول إلا بالبريد الإلكتروني وكلمة المرور التي تنشئها أنت داخل لوحة Firebase. (ونحن لم نضع بريدك أو الـ UID داخل ملفات الموقع العامة نهائياً!).
   - **الطبقة 2 — Firestore Security Rules (قواعد القفل بـ User UID):** تمنع الكتابة أو التعديل أو الحذف لأي شخص في العالم ما عدا معرّف المستخدم الخاص بك وحدك (`request.auth.uid == "UID_الخاص_بك"`).
   - **الطبقة 3 — Firebase App Check (reCAPTCHA v3):** تتأكد أن طلبات قاعدة البيانات تأتي من موقعك الرسمي فقط وتمنع السكربتات الآلية (Bots).
   - **الطبقة 4 — Google Cloud API Key Restrictions:** تقيد الـ `apiKey` نفسه بحيث ترفض Google استخدامه لو سرقه أحد وحاول تشغيله على موقع آخر غير دومينك!

---

## الخطوة 1: إنشاء مشروع Firebase جديد (مجاناً)

1. افتح متصفحك واذهب إلى: [Firebase Console](https://console.firebase.google.com/)
2. سجل الدخول بحساب **Google / Gmail** الذي تريد أن يكون مالكاً للمشروع.
3. اضغط على زر **Create a project** (أو **Add project**).
4. في خانة **Project name** اكتب اسماً واضحاً مثل:
   `mks-tech-portfolio`
5. اضغط **Continue**.
6. في خطوة **Google Analytics**: يمكنك إغلاق الزر (**Disable Google Analytics** — أسرع وأكثر خصوصية) أو تركه مفتوحاً، ثم اضغط **Create project**.
7. انتظر ~20 ثانية حتى يظهر **"Your new project is ready"** ثم اضغط **Continue**.

---

## الخطوة 2: تفعيل تسجيل الدخول وإنشاء حساب المالك + نسخ الـ User UID

1. من القائمة اليسرى داخل مشروعك، افتح **Build** ← اضغط **Authentication**.
2. اضغط زر **Get started**.
3. ستفتح لك صفحة **Sign-in method**؛ من قائمة **Native providers** اضغط على **Email/Password**:
   - فعّل الزر الأول **Enable** فقط (اترك الخيار الثاني *Email link (passwordless)* مغلقاً).
   - اضغط **Save**.
4. انتقل من الشريط العلوي لنفس القسم إلى تبويب **Users**، ثم اضغط **Add user**:
   - **Email:** اكتب البريد الإلكتروني الذي ستدخل به أنت كمدير فقط (مثال: بريدك الشخصي السري للإدارة).
   - **Password:** اختر كلمة مرور قوية جداً (12+ حرفاً وأرقاماً ورموزاً — ولا تستخدمها في أي موقع آخر).
   - اضغط **Add user**.
5. **مهم جداً — انسخ `User UID` الآن:**
   - بعد حفظ المستخدم سيظهر سطر واحد في جدول **Users** وفي نهايته عمود **User UID** (كود عشوائي طويل يشبه `xK9mP2vQ...`).
   - مرّر الماوس عليه واضغط أيقونة النسخ (**Copy UID**)، واحفظه في مفكرة (Notepad) مؤقتاً لأننا سنضعه في الخطوة 3 ليكون هو القفل الحديدي لقاعدة البيانات (دون كتابته داخل كود الموقع!).
6. انتقل الآن إلى تبويب **Settings** (داخل قسم Authentication) ← اختر **Authorized domains**:
   - اضغط **Add domain** وأضف دوميناتك واحداً تلو الآخر:
     - `mostafa-khalid208.github.io` (دومين GitHub Pages الخاص بك)
     - `localhost` (موجود غالباً افتراضياً — إذا لم تجده أضفه لتجربة Live Server)
     - `127.0.0.1` (للتشغيل المحلي على Live Server)
     - وأي **دومين مخصص** تشتريه مستقبلاً مثل `mostafakhalid.com`.

---

## الخطوة 3: إنشاء قاعدة البيانات Firestore ووضع قواعد الحماية الصارمة

1. من القائمة اليسرى، افتح **Build** ← اضغط **Firestore Database**.
2. اضغط زر **Create database**.
3. اختر أقرب موقع جغرافي لسيرفرات Google من مصر/الشرق الأوسط:
   - مثلاً: **`eur3 (europe-west)`** ثم اضغط **Next**.
4. اختر وضع التشغيل الآمن: **`Start in production mode`** ثم اضغط **Create** (انتظر دقيقة واحدة حتى تكتمل التهيئة).
5. من الأعلى افتح تبويب **Rules**.
6. احذف كل المكتوب داخله، والصق الكود التالي كاملاً، **مع استبدال كلمة `YOUR_OWNER_UID` فقط** بكود الـ **User UID** الذي نسخته في الخطوة 2 (اترك علامتي التنصيص `"..."` حوله):

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isOwner() {
      return request.auth != null && request.auth.uid == "YOUR_OWNER_UID";
    }

    match /site/{docId} {
      allow read: if true;
      allow create, update, delete: if isOwner();
    }

    match /articles/{articleId} {
      allow read: if true;
      allow create, update: if isOwner()
                            && (request.resource.data.keys().hasAll(['id', 'title']) || request.resource.data._deleted == true);
      allow delete: if isOwner();
    }

    match /teachings/{teachingId} {
      allow read: if true;
      allow create, update: if isOwner()
                            && (request.resource.data.keys().hasAll(['id', 'title']) || request.resource.data._deleted == true);
      allow delete: if isOwner();
    }

    // رفض أي مسار أو مجموعة أخرى لأي شخص في العالم
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

7. اضغط زر **Publish** لحفظ وتفعيل القواعد فوراً.
> **ملاحظة أمنية:** حتى لو حاول أي شخص في الإنترنت استدعاء Firestore بالكود من متصفحه لإضافة أو حذف مقال أو تعديل الـ CV، سترفض خوادم Google الطلب فوراً برسالة `PERMISSION_DENIED` لأنه لا يملك الجلسة الموقّعة للـ `UID` الخاص بك.

---

## الخطوة 4: استخراج بيانات التطبيق (`firebaseConfig`) ووضعها في الموقع

1. من أعلى القائمة اليسرى في Firebase اضغط أيقونة الترس ⚙️ بجانب **Project Overview** ← اختر **Project settings**.
2. انزل لأسفل حتى قسم **Your apps** واضغط على أيقونة الويب **`</>`** (Add Web App).
3. في **App nickname** اكتب: `MKS Web` (اترك *Firebase Hosting* غير محدد) ثم اضغط **Register app**.
4. سيظهر لك صندوق كود يحتوي على `const firebaseConfig = { ... };` بالشكل الآتي:
```javascript
const firebaseConfig = {
  apiKey: "AIzaSy...",
  authDomain: "mks-tech-portfolio.firebaseapp.com",
  projectId: "mks-tech-portfolio",
  storageBucket: "mks-tech-portfolio.firebasestorage.app",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef..."
};
```
5. اضغط **Continue to console**.
6. افتح الآن الملف [`src/firebase-config.js`](src/firebase-config.js) داخل مشروعك وضع تلك القيم الست مكان الفراغات داخل `DEFAULT_FIREBASE_CONFIG`:
   - لا تضع أي إيميل أو كلمة مرور أو UID داخل هذا الملف!
   - أو بالطريقة السهلة من واجهة الموقع:
     1. افتح لوحة المالك السرية في متصفحك (المشروحة في الخطوة 7 بالأسفل).
     2. افتح قسم **إعدادات ربط Firebase** والصق كود `firebaseConfig` بالكامل داخل مربع الاستخراج التلقائي فتتعبأ الخانات وحدها.
     3. اضغط **حفظ والاتصال بـ Firebase** للتجربة الفورية، أو **تحميل ملف firebase-config.js** وانسخ الملف فوق [`src/firebase-config.js`](src/firebase-config.js) وارفعه لـ GitHub ليعمل تلقائياً لكل زوار الموقع على كل الأجهزة!

---

## الخطوة 5: تفعيل App Check + reCAPTCHA v3 (لمنع إساءة الاستخدام والبوتات)

هذه الخطوة مجانية وتحمي مشروعك من هجمات استهلاك الحصة (Quota abuse):

1. افتح صفحة إنشاء مفتاح Google المجاني: [Google reCAPTCHA Admin](https://www.google.com/recaptcha/admin/create)
2. املأ البيانات كالتالي:
   - **Label:** `MKS Portfolio App Check`
   - **reCAPTCHA type:** اختر **Score based (v3)**
   - **Domains:** أضف الدومينات كل واحد في سطر:
     - `mostafa-khalid208.github.io`
     - `localhost`
     - `127.0.0.1`
     - وأي دومين مخصص تملكه.
   - اضغط **Submit**.
3. ستظهر لك **قائمتان مهمتان — فرّق بينهما بدقة شديدة:**
   - **1) `SITE KEY` (المفتاح العام):**
     - انسخه وضعه في حقل `"recaptchaSiteKey": "المفتاح_هنا"` داخل [`src/firebase-config.js`](src/firebase-config.js) (آمن تماماً وضعه في GitHub).
   - **2) `SECRET KEY` (المفتاح السري — لا تضعه في الموقع أبداً!):**
     - ارجع إلى **Firebase Console** ← **Build** ← **App Check** ← **Get started**.
     - افتح تبويب **Apps** ← اضغط على تطبيق الويب **`MKS Web`**.
     - اضغط **reCAPTCHA** واختر **reCAPTCHA v3** ← الصق **Secret Key** داخل الخانة المطلوبة ← اضغط **Save**.
4. داخل **App Check** ← تبويب **APIs** يمكنك تفعيل **Enforce** لاحقاً لـ *Cloud Firestore* و *Authentication* بعد التأكد أن الموقع يعمل بدون أخطاء.

---

## الخطوة 6: تقييد مفتاح `apiKey` من Google Cloud (حماية قصوى لمنع السرقة)

لضمان ألا يستطيع أي شخص نسخ الـ `apiKey` الخاص بك وتشغيله في موقعه:
1. افتح: [Google Cloud APIs & Services — Credentials](https://console.cloud.google.com/apis/credentials) (تأكد من اختيار مشروعك `mks-tech-portfolio` من أعلى الشاشة).
2. ستجد مفتاحاً اسمه **Browser key (auto created by Firebase)** — اضغط على اسمه للتعديل.
3. تحت قسم **Set an application restriction** اختر **Websites** ثم أضف تحت **Website restrictions** ← **Add**:
   - `https://mostafa-khalid208.github.io/*`
   - `http://127.0.0.1:5500/*` (لتشغيل Live Server)
   - `http://localhost:5500/*`
   - وإذا اشتريت دوميناً مخصصاً أضف `https://yourdomain.com/*`.
4. تحت قسم **API restrictions** يُفضّل اختيار **Restrict key** وتحديد واجهات Firebase الضرورية فقط:
   - *Cloud Firestore API*
   - *Identity Toolkit API*
   - *Token Service API*
   - *Firebase Installations API*
   - *Firebase App Check API* (إن وجدت)
5. اضغط **Save** (يستغرق التفعيل من دقيقة إلى 5 دقائق على سيرفرات Google).

---

## الخطوة 7: كيف تفتح لوحة المالك السرية (`/studio`) وأنت وحدك الذي تعرفها؟

لتعظيم الخصوصية والأمان، **أُزيل أي زر أو رابط ظاهر للوحة التحكم** من شريط التنقل (Navbar) والقائمة الجانبية والفوتر، وتم إخفاؤها عن محركات البحث بوسم `noindex, nofollow` وملف [`robots.txt`](robots.txt).

تستطيع أنت فقط فتح الاستوديو بـ **3 طرق خفية وسريعة**:
1. **من لوحة المفاتيح مباشرة (كمبيوتر):** اضغط **`Ctrl + Shift + L`** من أي صفحة داخل الموقع.
2. **بالضغط المتتالي السريع (موبايل أو كمبيوتر):** اضغط **5 ضغطات سريعة** على شعار **`MKS.Tech`** في الأعلى، **أو 5 ضغطات سريعة** على عبارة الحقوق **`© MKS.Tech`** في أسفل الصفحة.
3. **بالرابط المباشر في المتصفح:** أضف `/studio` في نهاية رابط الموقع:
   - على GitHub Pages: `https://mostafa-khalid208.github.io/My-CV-Communications-Electronics-Engineer/studio`
   - على Live Server: `http://127.0.0.1:5500/studio/`

### مزايا الحماية الإضافية داخل لوحة المالك:
- **حماية ضد التخمين (Brute-Force Protection):** عند إدخال كلمة مرور خاطئة 5 مرات يُقفل الدخول تلقائياً لمدة 60 ثانية.
- **خروج تلقائي عند ترك الجلسة (Idle Auto-Logout):** إذا تركت اللوحة مفتوحة بلا تفاعل لمدة 30 دقيقة يتم تسجيل خروجك تلقائياً.
- **حماية التوكنات في `sessionStorage`:** إذا استخدمت توكن GitHub أو مفتاح ImgBB، فإنه يُحفظ افتراضياً في ذاكرة الجلسة المؤقتة ويمسح تلقائياً بمجرد إغلاق التبويب (إلا إذا اخترت بنفسك خيار التذكّر على جهازك الشخصي الموثوق).

---

## الخطوة 8 (اختيارية): معاينة الصور عند مشاركة المقالات الجديدة على واتساب وفيسبوك

- جميع المقالات الـ 406 والدورات/الكوبونات الـ 40 القديمة لها صفحات HTML ثابتة وجاهزة بالفعل ليقرأها بوت فيسبوك وواتساب عند المشاركة.
- عند كتابة مقال جديد من الاستوديو:
  - يُنشر **فوراً** في Firestore ويظهر على رابط احترافي نظيف مثل `/articles/407` بمجرد الضغط على **"نشر الآن على الموقع"**.
  - وإذا أردت أيضاً توليد صفحة معاينة ثابتة (Open Graph) ليظهر العنوان والصورة على واتساب وفيسبوك:
    1. افتح GitHub ← **Settings** ← **Developer settings** ← **Personal access tokens** ← **Fine-grained tokens**.
    2. اضغط **Generate new token** واجعله على **هذا المستودع فقط (Only select repositories)** واختر صلاحية واحدة فقط: `Contents: Read and write`.
    3. افتح تبويب **إعدادات Firebase و GitHub OG** داخل لوحة `/studio` وضع التوكن هناك (ولا تقم برفعه في الكود أبداً).
    4. بعد نشر المقال اضغط زر **"نشر + توليد صفحة OG على GitHub"**.
