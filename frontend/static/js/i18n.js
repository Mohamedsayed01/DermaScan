/* Bilingual UI (English and Arabic).
 * English text in the templates is the source. Each English string is also the key in DICT,
 * so pages still read correctly without JavaScript. Server messages are translated by their exact text.
 * The language is kept per browser (localStorage, guarded with try/catch) and defaults to the browser language.
 * Loaded in <head> without defer so the direction is set before the page is painted.
 */
(() => {
  "use strict";

  const STORAGE_KEY = "dermascan-lang";
  const TITLE_KEY = document.title;

  // English text -> Arabic text. Keys must match the template and script strings exactly.
  const DICT = {
    // ---- Shared layout ----
    "Skip to content": "تخطَّ إلى المحتوى",
    "DermaScan home": "الصفحة الرئيسية لـ DermaScan",
    "Open menu": "فتح القائمة",
    "Close menu": "إغلاق القائمة",
    "Main": "القائمة الرئيسية",
    "Home": "الرئيسية",
    "How It Works": "كيف يعمل",
    "About": "عن الموقع",
    "My Profile": "حسابي",
    "Analyze Your Skin": "افحص بشرتك",
    "Analyze your skin": "افحص بشرتك",
    "Log out": "تسجيل الخروج",
    "Log in": "تسجيل الدخول",
    "Create account": "إنشاء حساب",
    "Create free account": "أنشئ حسابًا مجانيًا",
    "Switch language": "تغيير اللغة",
    "An AI skin screening assistant that gives a clear, private first impression. It never replaces a dermatologist.":
      "مساعد ذكي لفحص البشرة يقدّم انطباعًا أوليًا واضحًا وخاصًا، ولا يُغني أبدًا عن طبيب الجلدية.",
    "Explore": "استكشف",
    "Important": "مهم",
    "For screening purposes only": "لأغراض الفحص فقط",
    "Ask AI": "اسأل الذكاء الاصطناعي",
    "Open the skin health assistant": "فتح مساعد صحة البشرة",
    "DermaScan Assistant": "مساعد DermaScan",
    "Skin health questions only": "أسئلة صحة البشرة فقط",
    "Close the assistant": "إغلاق المساعد",
    "Hello. I can answer general questions about skin health and explain how DermaScan works. What would you like to know?":
      "مرحبًا. يمكنني الإجابة عن الأسئلة العامة حول صحة البشرة، وشرح طريقة عمل DermaScan. ما الذي تود معرفته؟",
    "Your question": "سؤالك",
    "Ask about skin health…": "اسأل عن صحة البشرة…",
    "Send message": "إرسال الرسالة",
    "Sign in to chat with the DermaScan Assistant.": "سجّل الدخول للتحدث مع مساعد DermaScan.",
    "General information only. Not a diagnosis. Consult a doctor for medical advice.":
      "معلومات عامة فقط، وليست تشخيصًا. استشر طبيبًا للحصول على نصيحة طبية.",
    "Assistant is typing": "المساعد يكتب…",
    "Network error. Please check your connection and try again.": "خطأ في الشبكة. تحقق من اتصالك وحاول مرة أخرى.",
    "Something went wrong. Please try again.": "حدث خطأ ما. يرجى المحاولة مرة أخرى.",
    "Please sign in to continue.": "يرجى تسجيل الدخول للمتابعة.",
    "The assistant is not available right now.": "المساعد غير متاح حاليًا.",
    "Your session has expired. Please refresh the page and try again.": "انتهت صلاحية جلستك. يرجى تحديث الصفحة والمحاولة مرة أخرى.",
    "DermaScan is an AI screening assistant. It is not a medical diagnostic tool and does not replace a qualified dermatologist. Consult a doctor about any skin concern.":
      "DermaScan مساعد ذكي لفحص البشرة. وهو ليس أداة تشخيص طبي، ولا يُغني عن طبيب جلدية مؤهل. استشر طبيبًا بشأن أي مشكلة جلدية.",
    "Medical disclaimer": "إخلاء المسؤولية الطبية",
    "Medical limitations": "القيود الطبية",
    "Remember": "تذكَّر",
    "Pages": "الصفحات",
    "History pages": "صفحات السجل",
    "Model confidence": "ثقة النموذج",
    "DermaScan · AI Skin Screening": "DermaScan · فحص البشرة بالذكاء الاصطناعي",
    "About · DermaScan": "عن الموقع · DermaScan",
    "How It Works · DermaScan": "كيف يعمل · DermaScan",
    "Log in · DermaScan": "تسجيل الدخول · DermaScan",
    "Create account · DermaScan": "إنشاء حساب · DermaScan",
    "My Profile · DermaScan": "حسابي · DermaScan",
    "Analyze Your Skin · DermaScan": "افحص بشرتك · DermaScan",

    // ---- Home ----
    "AI skin screening": "فحص البشرة بالذكاء الاصطناعي",
    'Clarity about your skin, <span class="accent">in a few seconds.</span>':
      'وضوح عن بشرتك، <span class="accent">في ثوانٍ قليلة.</span>',
    "Upload a photo of the area you are concerned about. DermaScan gives you a clear first impression, an honest confidence level, and general guidance on what to do next.":
      "ارفع صورة للمنطقة التي تقلقك. يمنحك DermaScan انطباعًا أوليًا واضحًا، ومستوى ثقة صريحًا، وإرشادات عامة حول الخطوة التالية.",
    "See how it works": "تعرّف على طريقة العمل",
    "Images are never stored": "لا يتم حفظ الصور أبدًا",
    "Honest about uncertainty": "صراحة تامة بشأن حدود الدقة",
    "Points you to a doctor": "يوجّهك إلى الطبيب",
    "Image received": "تم استلام الصورة",
    "Quality checked": "تم فحص الجودة",
    "Analyzing": "جارٍ التحليل",
    "Guidance ready": "الإرشادات جاهزة",
    "Processed in memory": "تتم المعالجة في الذاكرة فقط",
    "Why DermaScan": "لماذا DermaScan",
    "Built for clarity, not guesswork": "مصمَّم للوضوح، لا للتخمين",
    "A calm, focused tool that tells you what it sees, how sure it is, and what to do next.":
      "أداة هادئة ومركّزة تخبرك بما تراه، ومدى يقينها، وما الذي ينبغي فعله بعد ذلك.",
    "Results in seconds": "نتائج في ثوانٍ",
    "Upload a photo from any modern browser or phone. Analysis runs immediately, with no installation and no waiting list.":
      "ارفع صورة من أي متصفح أو هاتف حديث. يبدأ التحليل فورًا دون أي تثبيت أو قوائم انتظار.",
    "Confidence you can read": "ثقة يمكنك فهمها",
    "Every result shows how certain the model is. Low-confidence answers are flagged instead of presented as fact.":
      "تُظهر كل نتيجة مدى يقين النموذج. وتُوسَم النتائج منخفضة الثقة بوضوح بدلًا من عرضها كحقيقة.",
    "Private by design": "الخصوصية في صميم التصميم",
    "Photos are processed in memory and never saved. Your history is yours to view or delete at any time.":
      "تُعالج الصور في الذاكرة ولا تُحفظ أبدًا. سجلّك ملك لك، تستطيع عرضه أو حذفه في أي وقت.",
    "General guidance, always with a next step": "إرشادات عامة، ودائمًا مع خطوة تالية واضحة",
    "Each result comes with simple, non-prescriptive lifestyle advice and a clear reminder to consult a qualified dermatologist for anything that concerns you.":
      "تأتي كل نتيجة مع نصائح بسيطة لنمط الحياة غير علاجية، وتذكير واضح باستشارة طبيب جلدية مؤهل في أي أمر يقلقك.",
    "The process": "خطوات العمل",
    "From photo to guidance in three steps": "من الصورة إلى الإرشاد في ثلاث خطوات",
    "No medical knowledge needed. Just a clear photo and a moment.": "لا تحتاج إلى أي معرفة طبية، فقط صورة واضحة ودقيقة من الوقت.",
    "Upload a photo": "ارفع صورة",
    "Choose a clear, well-lit JPEG or PNG of the area, up to 5 MB.": "اختر صورة JPEG أو PNG واضحة ومضاءة جيدًا للمنطقة، بحجم يصل إلى 5 ميغابايت.",
    "We analyze it": "نحللها",
    "The image is checked and analyzed in memory. Nothing is written to disk.": "تُفحص الصورة وتُحلَّل في الذاكرة. ولا يُكتب أي شيء على القرص.",
    "Review your result": "راجع نتيجتك",
    "See the finding, how confident the model is, and general guidance for next steps.": "اطّلع على الملاحظة، ومدى ثقة النموذج، والإرشادات العامة للخطوات التالية.",
    "About skin changes": "عن تغيّرات البشرة",
    "Noticing a change is the first step": "ملاحظة التغيير هي الخطوة الأولى",
    "Skin changes are common, and many of them are harmless. But some look similar to one another, and appearance alone is rarely enough to be sure what is happening.":
      "تغيرات البشرة شائعة، وكثير منها غير ضار. لكن بعضها يشبه بعضه الآخر، ونادرًا ما يكفي المظهر وحده للجزم بما يحدث.",
    "DermaScan is designed to help you organise that first observation. It gives you a clear starting point for a conversation with a doctor, not a conclusion.":
      "صُمم DermaScan لمساعدتك على تنظيم هذه الملاحظة الأولى. فهو يمنحك نقطة بداية واضحة لحديث مع الطبيب، وليس استنتاجًا نهائيًا.",
    "Learn about DermaScan": "تعرّف على DermaScan",
    "Observe": "لاحظ",
    "Take a clear, well-lit photo of the area in question.": "التقط صورة واضحة ومضاءة جيدًا للمنطقة المعنية.",
    "Screen": "افحص",
    "Get a first impression and a confidence level.": "احصل على انطباع أولي ومستوى ثقة.",
    "Consult": "استشر",
    "Bring the result to a qualified doctor who can examine you.": "اعرض النتيجة على طبيب مؤهل يستطيع فحصك.",
    "Questions": "الأسئلة الشائعة",
    "Frequently asked": "أسئلة متكررة",
    "Is DermaScan a diagnosis?": "هل DermaScan تشخيص طبي؟",
    "No. DermaScan is a screening assistant. It offers a first impression and general guidance, but it cannot diagnose a condition. Only a qualified doctor can examine you and make a diagnosis.":
      "لا. DermaScan مساعد للفحص الأولي، يقدّم انطباعًا أوليًا وإرشادات عامة، لكنه لا يستطيع تشخيص أي حالة. الطبيب المؤهل وحده يستطيع فحصك وتشخيص حالتك.",
    "Do you store my photos?": "هل تحفظون صوري؟",
    "No. Photos are analyzed in memory and never saved. Only the result, its confidence, and basic details such as image size are kept in your history, and you can delete them at any time.":
      "لا. تُحلَّل الصور في الذاكرة ولا تُحفظ أبدًا. ولا يُحفظ في سجلك سوى النتيجة ومستوى الثقة وبعض التفاصيل الأساسية مثل أبعاد الصورة، ويمكنك حذفها في أي وقت.",
    "Do I need an account?": "هل أحتاج إلى حساب؟",
    "Yes, a free account is required to analyze an image. It lets you keep a private history of your results and manage your profile.":
      "نعم، يلزم حساب مجاني لتحليل أي صورة. وهو يتيح لك الاحتفاظ بسجل خاص لنتائجك وإدارة ملفك الشخصي.",
    "What if the result is uncertain?": "ماذا لو كانت النتيجة غير مؤكدة؟",
    "When the model is not confident enough, DermaScan says so and does not present a conclusion. Try a clearer photo, and consult a doctor if the change concerns you.":
      "عندما لا يكون النموذج واثقًا بما يكفي، يوضح DermaScan ذلك ولا يقدّم استنتاجًا. جرّب صورة أوضح، واستشر طبيبًا إذا كان التغيير يقلقك.",
    "Can DermaScan replace a visit to the doctor?": "هل يمكن أن يحل DermaScan محل زيارة الطبيب؟",
    "No. Always seek professional medical advice for any skin concern, especially if it changes, spreads, bleeds, or causes pain or discomfort.":
      "لا. اطلب دائمًا المشورة الطبية المتخصصة لأي مشكلة جلدية، خاصة إذا تغيّرت أو انتشرت أو نزفت أو سببت ألمًا أو انزعاجًا.",
    "Get started": "ابدأ الآن",
    "Start with a clear photo": "ابدأ بصورة واضحة",
    "Create a free account and get a first impression of your skin in under a minute.":
      "أنشئ حسابًا مجانيًا واحصل على انطباع أولي عن بشرتك في أقل من دقيقة.",

    // ---- About ----
    "About DermaScan": "عن DermaScan",
    "Technology that helps you<br>understand your skin.": "تقنية تساعدك<br>على فهم بشرتك.",
    "DermaScan is a web-based screening assistant. It turns a photo of your skin into a clear first impression, an honest confidence level, and general guidance, in a way that respects your privacy.":
      "DermaScan مساعد فحص يعمل عبر الإنترنت. يحوّل صورة بشرتك إلى انطباع أولي واضح، ومستوى ثقة صريح، وإرشادات عامة، مع احترام كامل لخصوصيتك.",
    "Our mission": "رسالتنا",
    "Make a first look at skin changes simple, clear and private, so people know when and how to seek professional care.":
      "نجعل الفحص الأولي لتغيرات البشرة بسيطًا وواضحًا وخاصًا، حتى يعرف الناس متى وكيف يطلبون الرعاية المتخصصة.",
    "Our principle": "مبدؤنا",
    "Be honest about what a screening tool can and cannot do. Uncertainty is shown, never hidden.":
      "أن نكون صريحين بشأن ما تستطيع أداة الفحص فعله وما لا تستطيعه. تُعرض حالة عدم اليقين ولا تُخفى أبدًا.",
    "Our promise": "وعدنا",
    "Photos are never stored. Accounts and history stay under your control, and you can delete them at any time.":
      "لا تُحفظ الصور أبدًا. وتبقى الحسابات والسجلات تحت سيطرتك، ويمكنك حذفها في أي وقت.",
    "How it works": "كيف يعمل",
    "A simple pipeline, designed with care": "مسار بسيط صُمم بعناية",
    "Every photo goes through the same steps. Each one is there to protect the quality of the result and your privacy.":
      "تمر كل صورة بالخطوات نفسها. وكل خطوة موجودة لحماية جودة النتيجة وخصوصيتك.",
    "<strong>Validation.</strong> The file type, size and content are checked on the server.":
      "<strong>التحقق.</strong> يتم فحص نوع الملف وحجمه ومحتواه على الخادم.",
    "<strong>In-memory processing.</strong> The image is prepared for analysis without being written to disk.":
      "<strong>المعالجة في الذاكرة.</strong> تُجهَّز الصورة للتحليل دون كتابتها على القرص.",
    "<strong>Analysis.</strong> A trained model estimates what the image most resembles.":
      "<strong>التحليل.</strong> يقدّر نموذج مدرَّب الحالة الأقرب إلى الصورة.",
    "<strong>Confidence check.</strong> Results below our reliability threshold are flagged as uncertain.":
      "<strong>فحص الثقة.</strong> النتائج التي تقل عن حد الموثوقية لدينا تُوسم بأنها غير مؤكدة.",
    "<strong>Guidance.</strong> You receive general, non-prescriptive advice and a reminder to consult a doctor.":
      "<strong>الإرشاد.</strong> تتلقى نصائح عامة غير علاجية وتذكيرًا باستشارة الطبيب.",
    "What we cover": "ما الذي نغطيه",
    "A focused scope, on purpose": "نطاق مركّز عن قصد",
    "DermaScan supports a limited set of common skin appearances. That focus keeps results more meaningful, and it makes our limits easy to explain.":
      "يدعم DermaScan مجموعة محدودة من المظاهر الجلدية الشائعة. هذا التركيز يجعل النتائج أكثر دلالة، ويجعل حدودنا سهلة الشرح.",
    "Clear photos": "صور واضحة",
    "JPEG and PNG images up to 5 MB, checked by content rather than by file name.": "صور JPEG وPNG حتى 5 ميغابايت، تُفحص بمحتواها لا باسم الملف.",
    "Private accounts": "حسابات خاصة",
    "Secure sign-in, a personal profile, and a history you can review or erase.": "تسجيل دخول آمن، وملف شخصي، وسجل يمكنك مراجعته أو مسحه.",
    "Guidance, not treatment": "إرشاد، لا علاج",
    "We share general lifestyle advice only. We never prescribe medication, propose treatment plans, or promise results.":
      "نقدّم نصائح عامة لنمط الحياة فقط. لا نصف أدوية، ولا نقترح خطط علاج، ولا نعد بنتائج.",
    "DermaScan is not a medical device and does not diagnose disease.": "DermaScan ليس جهازًا طبيًا ولا يشخّص الأمراض.",
    "Results depend on photo quality, lighting and framing, and can be wrong.": "تعتمد النتائج على جودة الصورة والإضاءة وزاوية التقاط، ويمكن أن تكون خاطئة.",
    "It only covers the scope it was built for. Other concerns need a professional assessment.":
      "يغطي نطاقه المحدد فقط. وأي مخاوف أخرى تحتاج إلى تقييم متخصص.",
    "It is not a substitute for a consultation with a qualified dermatologist or doctor.":
      "وهو لا يُغني عن استشارة طبيب جلدية أو طبيب مؤهل.",
    "Try it": "جرّبه",
    "See for yourself": "جرّبه بنفسك",
    "Create a free account and screen your first photo in under a minute.": "أنشئ حسابًا مجانيًا وافحص صورتك الأولى في أقل من دقيقة.",

    // ---- How it works ----
    "From a photo to a clear<br>first impression.": "من صورة إلى انطباع أولي<br>واضح.",
    "Here is exactly what happens when you upload an image, what the result means, and how we protect your privacy along the way.":
      "إليك ما يحدث بالضبط عند رفع صورة، ومعنى النتيجة، وكيف نحمي خصوصيتك في كل خطوة.",
    "1. Upload": "1. الرفع",
    "Drag and drop a JPEG or PNG, or browse your files. Images up to 5 MB are accepted, and the file type is checked from the file's content, not its name.":
      "اسحب صورة JPEG أو PNG وأفلتها، أو تصفح ملفاتك. تُقبل الصور حتى 5 ميغابايت، ويُتحقق من نوع الملف من محتواه لا من اسمه.",
    "2. Checks": "2. الفحوصات",
    "The server confirms the file is a real, readable image. Anything else is rejected with a clear message before analysis begins.":
      "يتأكد الخادم من أن الملف صورة حقيقية وقابلة للقراءة. وأي ملف آخر يُرفض برسالة واضحة قبل بدء التحليل.",
    "3. Analysis": "3. التحليل",
    "The image is prepared in memory and passed to a trained model, which estimates what the photo most resembles. Nothing is written to disk.":
      "تُجهَّز الصورة في الذاكرة وتُمرَّر إلى نموذج مدرَّب يقدّر الحالة الأقرب إلى الصورة. ولا يُكتب شيء على القرص.",
    "4. Confidence": "4. الثقة",
    "Confidence is the model's certainty in its top answer. Results below our reliability threshold are shown as uncertain, with no conclusion.":
      "الثقة هي مدى يقين النموذج في أعلى إجابة لديه. النتائج التي تقل عن حد الموثوقية لدينا تُعرض على أنها غير مؤكدة دون استنتاج.",
    "Confidence": "الثقة",
    "What you see": "ما ستراه",
    "At or above {pct}%": "{pct}% أو أعلى",
    "Below {pct}%": "أقل من {pct}%",
    "A preliminary result, with general guidance.": "نتيجة أولية مع إرشادات عامة.",
    "An uncertain result. We recommend a clearer photo or a doctor's opinion.": "نتيجة غير مؤكدة. ننصح بصورة أوضح أو برأي طبيب.",
    "5. Guidance": "5. الإرشاد",
    "You receive general lifestyle advice. Recommendations never include prescriptions, treatment plans or guaranteed outcomes, and always point you back to a qualified doctor.":
      "تتلقى نصائح عامة لنمط الحياة. التوصيات لا تتضمن أبدًا وصفات أو خطط علاج أو نتائج مضمونة، وتعيدك دائمًا إلى طبيب مؤهل.",
    "Your privacy": "خصوصيتك",
    "What happens to your photo": "ماذا يحدث لصورتك",
    "We designed the pipeline so your image is only used for the analysis itself.": "صممنا المسار بحيث لا تُستخدم صورتك إلا للتحليل نفسه.",
    "Stage": "المرحلة",
    "Stored?": "هل تُحفظ؟",
    "Notes": "ملاحظات",
    "Your photo": "صورتك",
    "Never": "أبدًا",
    "Processed in memory and discarded after the analysis.": "تُعالج في الذاكرة وتُحذف بعد التحليل.",
    "Result and confidence": "النتيجة ومستوى الثقة",
    "Yes, in your history": "نعم، في سجلك",
    "You can review or delete them from your profile.": "يمكنك مراجعتهما أو حذفهما من ملفك الشخصي.",
    "Basic image details": "تفاصيل الصورة الأساسية",
    "Width, height and file size only. No image content.": "الأبعاد وحجم الملف فقط، دون محتوى الصورة.",
    "Account details": "بيانات الحساب",
    "Yes": "نعم",
    "Name and email, used to sign you in. Deleted with your account.": "الاسم والبريد الإلكتروني، ويُستخدمان لتسجيل دخولك. ويُحذفان مع حسابك.",
    "DermaScan gives a first impression, not a diagnosis. If a skin change worries you, or it changes, spreads, bleeds or hurts, see a doctor.":
      "يقدّم DermaScan انطباعًا أوليًا لا تشخيصًا. إذا أقلقك تغيّر في بشرتك، أو تغيّر أو انتشر أو نزف أو آلم، فراجع الطبيب.",
    "Screen your first photo": "افحص صورتك الأولى",
    "It takes less than a minute. You will need a free account to get started.": "لا يستغرق أقل من دقيقة. وستحتاج إلى حساب مجاني للبدء.",

    // ---- Analyze ----
    "Skin analysis": "تحليل البشرة",
    "Upload a clear, well-lit photo of the affected area. You will get a preliminary screening result, not a diagnosis.":
      "ارفع صورة واضحة ومضاءة جيدًا للمنطقة المصابة. ستحصل على نتيجة فحص أولية، وليس تشخيصًا.",
    "1. Choose an image": "1. اختر صورة",
    "Upload a skin image. Drag and drop or press Enter to browse.": "ارفع صورة للبشرة. اسحبها وأفلتها أو اضغط Enter للتصفح.",
    "Drag and drop your image here": "اسحب صورتك وأفلتها هنا",
    "JPEG or PNG, up to {mb} MB": "JPEG أو PNG، بحجم يصل إلى {mb} ميغابايت",
    "Browse files": "تصفح الملفات",
    "Use camera": "استخدم الكاميرا",
    "Name": "الاسم",
    "Size": "الحجم",
    "Type": "النوع",
    "Dimensions": "الأبعاد",
    "Replace": "استبدال",
    "Remove": "إزالة",
    "Analyze image": "حلّل الصورة",
    "Your image is processed in memory and is never stored.": "تُعالج صورتك في الذاكرة ولا تُحفظ أبدًا.",
    "Preview of the selected skin image": "معاينة صورة البشرة المختارة",
    "Preview of {name}": "معاينة {name}",
    "Reading…": "جارٍ القراءة…",
    "2. Your result": "2. نتيجتك",
    "Your result will appear here once you analyze an image.": "ستظهر نتيجتك هنا بعد تحليل صورة.",
    "Analyzing your image…": "جارٍ تحليل صورتك…",
    "Preliminary result": "نتيجة أولية",
    "Confidence level": "مستوى الثقة",
    "General lifestyle recommendations": "توصيات عامة لنمط الحياة",
    "Learn about limitations": "تعرّف على القيود",
    "New analysis": "تحليل جديد",
    "Uncertain result": "نتيجة غير مؤكدة",
    "We can't give a reliable result": "لا نستطيع تقديم نتيجة موثوقة",
    "The model's confidence is": "ثقة النموذج هي",
    "below our {pct}% reliability threshold. The image may be unclear or may not show a supported condition.":
      "وهي أقل من حد الموثوقية لدينا البالغ {pct}%. قد تكون الصورة غير واضحة، أو لا تُظهر حالة مدعومة.",
    "Please consult a qualified dermatologist about any skin change that concerns you.":
      "يرجى استشارة طبيب جلدية مؤهل بشأن أي تغيّر في بشرتك يقلقك.",
    "Try another image": "جرّب صورة أخرى",
    "Try again": "حاول مرة أخرى",
    "Sign in": "تسجيل الدخول",
    "Choose another image": "اختر صورة أخرى",
    "Take a photo": "التقط صورة",
    "Close camera": "إغلاق الكاميرا",
    "Camera preview": "معاينة الكاميرا",
    "Hold the camera steady, close to the skin, in good light.": "أمسك الكاميرا بثبات، قريبة من الجلد، وفي إضاءة جيدة.",
    "Cancel": "إلغاء",
    "Capture": "التقاط",
    "Starting camera…": "جارٍ تشغيل الكاميرا…",
    "Please upload one image at a time.": "يرجى رفع صورة واحدة في كل مرة.",
    "Only JPEG and PNG images are supported.": "لا يُدعم سوى صور JPEG وPNG.",
    "This file is empty. Please choose another image.": "هذا الملف فارغ. يرجى اختيار صورة أخرى.",
    "This file is larger than {max} MB. Please choose a smaller image.": "حجم هذا الملف أكبر من {max} ميغابايت. يرجى اختيار صورة أصغر.",
    "This file is larger than {max} MB.": "حجم هذا الملف أكبر من {max} ميغابايت.",
    "The analysis service is not available right now. Please try again later.": "خدمة التحليل غير متاحة حاليًا. يرجى المحاولة لاحقًا.",
    "We could not read this image. Please try another file.": "تعذّر قراءة هذه الصورة. يرجى اختيار ملف آخر.",
    "The analysis took too long. Please try again.": "استغرق التحليل وقتًا طويلًا. يرجى المحاولة مرة أخرى.",
    "We could not reach the server. Check your connection and try again.": "تعذّر الوصول إلى الخادم. تحقق من اتصالك وحاول مرة أخرى.",
    "Please sign in to analyze an image.": "يرجى تسجيل الدخول لتحليل صورة.",
    "The camera needs a secure connection (https) and a supported browser. You can upload a photo instead.":
      "تحتاج الكاميرا إلى اتصال آمن (https) ومتصفح مدعوم. يمكنك رفع صورة بدلًا من ذلك.",
    "Camera access was blocked. Allow camera access in your browser settings, then try again.":
      "تم حظر الوصول إلى الكاميرا. اسمح بالوصول إليها من إعدادات متصفحك ثم حاول مرة أخرى.",
    "No camera was found on this device. You can upload a photo instead.":
      "لم يتم العثور على كاميرا في هذا الجهاز. يمكنك رفع صورة بدلًا من ذلك.",
    "The camera is being used by another app. Close it and try again.": "الكاميرا قيد الاستخدام في تطبيق آخر. أغلقه وحاول مرة أخرى.",
    "We could not start the camera. You can upload a photo instead.": "تعذّر تشغيل الكاميرا. يمكنك رفع صورة بدلًا من ذلك.",
    "The camera is not ready yet. Please wait a moment.": "الكاميرا غير جاهزة بعد. يرجى الانتظار لحظة.",
    "We could not take the photo. Please try again.": "تعذّر التقاط الصورة. يرجى المحاولة مرة أخرى.",
    "Please choose an image to analyze.": "يرجى اختيار صورة للتحليل.",
    "The selected file is empty.": "الملف المختار فارغ.",
    "File is larger than 5 MB.": "حجم الملف أكبر من 5 ميغابايت.",
    "Only JPEG and PNG images are accepted.": "تُقبل صور JPEG وPNG فقط.",
    "The image dimensions are too large to process.": "أبعاد الصورة كبيرة جدًا للمعالجة.",
    "We could not read this image. Please upload a valid JPEG or PNG.": "تعذّر قراءة هذه الصورة. يرجى رفع صورة JPEG أو PNG صالحة.",
    "The analysis model is not connected yet. Please try again later.": "نموذج التحليل غير متصل بعد. يرجى المحاولة لاحقًا.",
    "Analysis failed. Please try again.": "فشل التحليل. يرجى المحاولة مرة أخرى.",
    "We can't assess this photo.": "لا نستطيع تقييم هذه الصورة.",
    "Try a clear, well-lit photo of the skin area.": "جرّب صورة واضحة ومضاءة جيدًا للمنطقة الجلدية.",
    "The model is not confident enough to give a reliable result for this image. The photo may be unclear, or it may not show one of the supported conditions. Try another photo, and consult a qualified dermatologist if the skin change concerns you.":
      "النموذج غير واثق بما يكفي لإعطاء نتيجة موثوقة لهذه الصورة. قد تكون الصورة غير واضحة، أو لا تُظهر إحدى الحالات المدعومة. جرّب صورة أخرى، واستشر طبيب جلدية مؤهلًا إذا كان التغيير يقلقك.",
    "Rejected": "مرفوض",

    // ---- Login / sign up ----
    "Please log in to analyze a skin image.": "يرجى تسجيل الدخول لتحليل صورة للبشرة.",
    "Welcome back": "مرحبًا بعودتك",
    "Log in to analyze images and view your history.": "سجّل الدخول لتحليل الصور ومراجعة سجلك.",
    "Email": "البريد الإلكتروني",
    "Password": "كلمة المرور",
    "New to DermaScan?": "جديد على DermaScan؟",
    "Create an account": "أنشئ حسابًا",
    "Create your account": "أنشئ حسابك",
    "Sign up to analyze images and keep a private history of your results.": "سجّل لتحليل الصور والاحتفاظ بسجل خاص لنتائجك.",
    "Full name": "الاسم الكامل",
    "Confirm password": "تأكيد كلمة المرور",
    "At least 8 characters, with one letter and one number.": "8 أحرف على الأقل، تتضمن حرفًا ورقمًا واحدًا.",
    "I understand DermaScan is a screening assistant, not a medical diagnosis, and that I should consult a dermatologist for any skin concern.":
      "أفهم أن DermaScan مساعد فحص وليس تشخيصًا طبيًا، وأنه يجب عليّ استشارة طبيب جلدية بشأن أي مشكلة جلدية.",
    "Already have an account?": "لديك حساب بالفعل؟",
    "Logging in…": "جارٍ تسجيل الدخول…",
    "Creating account…": "جارٍ إنشاء الحساب…",
    "The passwords do not match.": "كلمتا المرور غير متطابقتين.",
    "Please confirm the screening notice to continue.": "يرجى تأكيد إشعار الفحص للمتابعة.",
    "Full name must be between 2 and 80 characters.": "يجب أن يتراوح الاسم الكامل بين 2 و80 حرفًا.",
    "Enter a valid email address.": "أدخل عنوان بريد إلكتروني صالحًا.",
    "Password must be at least 8 characters.": "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.",
    "Password must be at most 128 characters.": "يجب ألا تتجاوز كلمة المرور 128 حرفًا.",
    "Password must include at least one letter and one number.": "يجب أن تتضمن كلمة المرور حرفًا واحدًا ورقمًا واحدًا على الأقل.",
    "Please confirm that you understand DermaScan is a screening tool, not a diagnosis.":
      "يرجى تأكيد أنك تفهم أن DermaScan أداة فحص وليست تشخيصًا.",
    "An account with this email already exists.": "يوجد حساب بهذا البريد الإلكتروني بالفعل.",
    "Incorrect email or password.": "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    "Too many failed attempts. Please wait 15 minutes and try again.": "محاولات فاشلة كثيرة. يرجى الانتظار 15 دقيقة والمحاولة مرة أخرى.",
    "Send the form data as JSON.": "أرسل بيانات النموذج بصيغة JSON.",
    "Please sign in to continue": "يرجى تسجيل الدخول للمتابعة",

    // ---- Profile ----
    "Loading…": "جارٍ التحميل…",
    "Could not load your profile": "تعذّر تحميل ملفك الشخصي",
    "Summary": "الملخص",
    "Member since": "عضو منذ",
    "Last log in": "آخر تسجيل دخول",
    "Total analyses": "إجمالي التحليلات",
    "Confident results": "النتائج الواضحة",
    "Uncertain results": "النتائج غير المؤكدة",
    "Most frequent": "الأكثر تكرارًا",
    "Average confidence": "متوسط الثقة",
    "Prediction history": "سجل التحليلات",
    "Clear history": "مسح السجل",
    "Date": "التاريخ",
    "Result": "النتيجة",
    "Image": "الصورة",
    "Actions": "الإجراءات",
    "No analyses yet.": "لا توجد تحليلات بعد.",
    "Analyze your first image": "حلّل صورتك الأولى",
    "Previous": "السابق",
    "Next": "التالي",
    "Page {page} of {pages}": "الصفحة {page} من {pages}",
    "0 analyses": "لا توجد تحليلات",
    "1 analysis": "تحليل واحد",
    "2 analyses": "تحليلان",
    "{n} analyses": "{n} تحليلًا",
    "{n} analyses (3–10)": "{n} تحليلات",
    "Uncertain": "غير مؤكد",
    "Could not load your history.": "تعذّر تحميل سجلك.",
    "Delete this record from your history?": "هل تريد حذف هذا السجل من تاريخك؟",
    "Delete this record from {date}": "حذف هذا السجل بتاريخ {date}",
    "Could not delete this record.": "تعذّر حذف هذا السجل.",
    "Delete your entire prediction history? This cannot be undone.": "هل تريد حذف سجل التحليلات بالكامل؟ لا يمكن التراجع عن ذلك.",
    "Could not clear your history.": "تعذّر مسح سجلك.",
    "Personal details": "البيانات الشخصية",
    "Save name": "حفظ الاسم",
    "Cannot be changed here.": "لا يمكن تغيير البريد الإلكتروني هنا.",
    "Email cannot be changed here.": "لا يمكن تغيير البريد الإلكتروني هنا.",
    "Your name has been updated.": "تم تحديث اسمك.",
    "Could not save your name.": "تعذّر حفظ اسمك.",
    "Change password": "تغيير كلمة المرور",
    "Current password": "كلمة المرور الحالية",
    "New password": "كلمة المرور الجديدة",
    "Confirm new password": "تأكيد كلمة المرور الجديدة",
    "Update password": "تحديث كلمة المرور",
    "The new passwords do not match.": "كلمتا المرور الجديدتان غير متطابقتين.",
    "Your password has been updated.": "تم تحديث كلمة المرور.",
    "Could not update your password.": "تعذّر تحديث كلمة المرور.",
    "The new password must be different from the current one.": "يجب أن تختلف كلمة المرور الجديدة عن الحالية.",
    "Your current password is incorrect.": "كلمة المرور الحالية غير صحيحة.",
    "Your password is incorrect.": "كلمة المرور غير صحيحة.",
    "Delete account": "حذف الحساب",
    "This permanently deletes your account and all of your prediction history. It cannot be undone.":
      "سيؤدي هذا إلى حذف حسابك وكل سجل تحليلاتك نهائيًا. ولا يمكن التراجع عن ذلك.",
    "Confirm with your password": "أكّد بكلمة المرور",
    "Delete my account": "احذف حسابي",
    "Permanently delete your account and all of your history?": "هل تريد حذف حسابك وكل سجلك نهائيًا؟",
    "Could not delete your account.": "تعذّر حذف حسابك.",
    "This record was not found.": "لم يتم العثور على هذا السجل.",
    "Not available": "غير متاح",
    "Result unavailable": "النتيجة غير متاحة",

    // ---- Assistant ----
    "You are sending messages too quickly. Please wait a few minutes and try again.":
      "ترسل رسائل بسرعة كبيرة. يرجى الانتظار بضع دقائق والمحاولة مرة أخرى.",
    "You are sending messages too quickly. Please wait a few minutes.": "ترسل رسائل بسرعة كبيرة. يرجى الانتظار بضع دقائق.",
    "Please sign in to chat with the assistant.": "يرجى تسجيل الدخول للتحدث مع المساعد.",
    "The assistant is not configured yet.": "المساعد غير مُعدّ بعد.",
    "Send the message as JSON.": "أرسل الرسالة بصيغة JSON.",
    "Please type a question.": "يرجى كتابة سؤال.",
    "Please keep your message under 1000 characters.": "يرجى ألا تتجاوز رسالتك 1000 حرف.",
    "The assistant is busy right now. Please try again in a minute.": "المساعد مشغول حاليًا. يرجى المحاولة بعد دقيقة.",
    "The assistant is unavailable right now. Please try again later.": "المساعد غير متاح حاليًا. يرجى المحاولة لاحقًا.",
    "I could not answer that. Please try rephrasing your question.": "تعذّر عليّ الإجابة. يرجى إعادة صياغة سؤالك.",
    "Assistant": "المساعد",
    "Sign in to continue": "سجّل الدخول للمتابعة",
  };

  // Fallbacks by error code, used when the server message has no translation
  const CODES = {
    auth_required: "يرجى تسجيل الدخول للمتابعة.",
    csrf_failed: "انتهت صلاحية جلستك. يرجى تحديث الصفحة والمحاولة مرة أخرى.",
    rate_limited: "ترسل رسائل بسرعة كبيرة. يرجى الانتظار بضع دقائق.",
    model_not_ready: "نموذج التحليل غير متصل بعد. يرجى المحاولة لاحقًا.",
    inference_failed: "فشل التحليل. يرجى المحاولة مرة أخرى.",
    invalid_request: "طلب غير صالح. يرجى المحاولة مرة أخرى.",
    not_found: "لم يتم العثور على هذا السجل.",
  };

  let lang = detectLanguage();

  function has(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  }

  function detectLanguage() {
    let saved = null;
    try {
      saved = window.localStorage.getItem(STORAGE_KEY);
    } catch (_) {
      saved = null;
    }
    if (saved === "ar" || saved === "en") return saved;
    return (navigator.language || "").toLowerCase().startsWith("ar") ? "ar" : "en";
  }

  function applyDocumentLanguage() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }

  function format(text, args) {
    if (!args) return text;
    return text.replace(/\{(\w+)\}/g, (match, key) => (has(args, key) ? String(args[key]) : match));
  }

  // Translate a key. English returns the key itself, which is the English text.
  function t(key, args) {
    const value = lang === "ar" && has(DICT, key) ? DICT[key] : key;
    return format(value, args);
  }

  // Server error text: translated by exact message, then by code, then by the fallback key
  function serverText(payload, fallbackKey) {
    const error = (payload && payload.error) || {};
    const message = error.message || "";
    if (lang !== "ar") return message || t(fallbackKey);
    if (message && has(DICT, message)) return DICT[message];
    if (error.code && has(CODES, error.code)) return CODES[error.code];
    return t(fallbackKey);
  }

  function argsOf(el) {
    const raw = el.getAttribute("data-i18n-args");
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }

  function translateElement(el) {
    const args = argsOf(el);
    if (el.hasAttribute("data-i18n")) {
      el.textContent = t(el.getAttribute("data-i18n"), args);
    }
    if (el.hasAttribute("data-i18n-html")) {
      el.innerHTML = t(el.getAttribute("data-i18n-html"), args); // dictionary text only, never user input
    }
    Array.from(el.attributes).forEach((attr) => {
      if (!attr.name.startsWith("data-i18n-")) return;
      if (attr.name === "data-i18n-args" || attr.name === "data-i18n-html") return;
      const target = attr.name.slice("data-i18n-".length);
      el.setAttribute(target, t(attr.value, args));
    });
  }

  function apply(root) {
    const scope = root || document;
    scope.querySelectorAll("*").forEach(translateElement);
    document.title = t(TITLE_KEY);
    updateToggles();
  }

  function updateToggles() {
    document.querySelectorAll("[data-lang-toggle]").forEach((button) => {
      button.textContent = lang === "ar" ? "English" : "العربية";
      button.setAttribute("aria-label", t("Switch language"));
      button.setAttribute("lang", lang === "ar" ? "en" : "ar");
    });
  }

  function setLanguage(next) {
    if (next !== "ar" && next !== "en") return;
    lang = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch (_) {
      // Storage is blocked: the choice lasts for this page only
    }
    applyDocumentLanguage();
    apply();
    document.dispatchEvent(new CustomEvent("dermascan:languagechange", { detail: { lang: next } }));
  }

  applyDocumentLanguage();

  document.addEventListener("DOMContentLoaded", () => {
    apply();
    document.querySelectorAll("[data-lang-toggle]").forEach((button) => {
      button.addEventListener("click", () => setLanguage(lang === "ar" ? "en" : "ar"));
    });
  });

  window.DermaScan = Object.assign(window.DermaScan || {}, {
    t,
    serverText,
    lang: () => lang,
    isArabic: () => lang === "ar",
    // Latin digits in Arabic dates keep numbers easy to compare
    locale: () => (lang === "ar" ? "ar-u-nu-latn" : "en-US"),
    setLanguage,
  });
})();
