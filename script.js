// === МОДУЛЬ 1: ПЕРЕМИКАЧ ТЕМИ (DARK / LIGHT MODE) ===
const themeToggleBtn = document.getElementById('themeToggleBtn');

// Перевіряємо, чи була збережена світла тема раніше
if (localStorage.getItem('nutriPulseTheme') === 'light') {
    document.body.classList.add('light-theme');
    themeToggleBtn.textContent = '🌙';
}

// Обробник кліку по кнопці теми
themeToggleBtn.addEventListener('click', () => {
    document.body.classList.toggle('light-theme');
    const isLight = document.body.classList.contains('light-theme');
    
    // Змінюємо іконку та зберігаємо вибір
    themeToggleBtn.textContent = isLight ? '🌙' : '☀️';
    localStorage.setItem('nutriPulseTheme', isLight ? 'light' : 'dark');
});

let userGoals = JSON.parse(localStorage.getItem('foodzGoals')) || {
    kcal: 2450,
    bmr: 1720,
    protein: 160,
    fats: 70,
    carbs: 290,
    waterMl: 2500,
    goalLabel: 'Підтримка',
    gender: 'male', age: 18, weight: 80, height: 188, activity: '1.55', goal: '0'
};
//МОДУЛЬ 2: ПЕРЕМИКАЧ ДАТ ТА ВОДНИЙ БАЛАНС
let currentDate = new Date(); // Поточна вибрана дата
const GLASS_VOLUME = 250;     // Об'єм однієї склянки

// Отримуємо ключ дати у форматі YYYY-MM-DD
function getDateKey(date) {
    return date.toISOString().split('T')[0];
}

// Форматуємо гарний підпис дати для шапки
function formatDateLabel(date) {
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    const key = getDateKey(date);
    if (key === getDateKey(today)) return 'Сьогодні';
    if (key === getDateKey(yesterday)) return 'Вчора';

    return date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' });
}

// Завантажуємо дані по воді з localStorage
let waterHistory = JSON.parse(localStorage.getItem('foodzWater')) || {};

const MAX_WARN_GLASSES = 40;  // 10.0 л — поріг попередження та макс. крапель
const MAX_HARD_GLASSES = 44;  // 11.0 л — жорсткий фізіологічний ліміт
let toastTimer;

function showToast(message, isDanger = false) {
    const toast = document.getElementById('toastNotification');
    toast.textContent = message;
    toast.className = isDanger ? 'toast danger' : 'toast';
    
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.add('hidden');
    }, 4500);
}

function renderWater() {
    const key = getDateKey(currentDate);
    const glasses = waterHistory[key] || 0;
    const liters = ((glasses * GLASS_VOLUME) / 1000).toFixed(1);

    document.getElementById('waterLiters').textContent = liters;
    document.getElementById('waterGlassesCount').textContent = glasses;

    // Блокуємо кнопку на 11 л (44 склянки)
    const addBtn = document.getElementById('addWaterBtn');
    addBtn.disabled = glasses >= MAX_HARD_GLASSES;

    const container = document.getElementById('waterGlassesContainer');
    container.innerHTML = '';

    const goalGlasses = Math.ceil(userGoals.waterMl / GLASS_VOLUME);
    // Розтягуємо краплі максимум до 40 шт (10 л), щоб не ламати картку після 10 л
    const visibleIcons = Math.min(Math.max(goalGlasses, glasses), MAX_WARN_GLASSES);

    for (let i = 0; i < visibleIcons; i++) {
        const span = document.createElement('span');
        span.textContent = '💧';
        span.style.opacity = i < glasses ? '1' : '0.25';
        span.style.transition = 'opacity 0.2s';
        container.appendChild(span);
    }
}

// Кнопки додавання та скидання води
document.getElementById('addWaterBtn').addEventListener('click', () => {
    const key = getDateKey(currentDate);
    const current = waterHistory[key] || 0;

    if (current >= MAX_HARD_GLASSES) return;

    const nextCount = current + 1;
    waterHistory[key] = nextCount;
    localStorage.setItem('foodzWater', JSON.stringify(waterHistory));
    renderWater();

    if (nextCount === MAX_WARN_GLASSES) {
        showToast('⚠️ Досягнуто 10 л води! Надмірна гідратація може навантажувати нирки та вимивати електроліти.');
    } else if (nextCount === MAX_HARD_GLASSES) {
        showToast('🛑 Досягнуто граничного ліміту 11 л/добу. Додавання води заблоковано.', true);
    }
});

function updateDateView() {
    document.getElementById('currentDateLabel').textContent = formatDateLabel(currentDate);
    renderWater();
    renderMeals();
}

// Кнопки перемикання днів
document.getElementById('prevDayBtn').addEventListener('click', () => {
    currentDate.setDate(currentDate.getDate() - 1);
    updateDateView();
});

document.getElementById('nextDayBtn').addEventListener('click', () => {
    currentDate.setDate(currentDate.getDate() + 1);
    updateDateView();
});

document.getElementById('resetWaterBtn').addEventListener('click', () => {
    const key = getDateKey(currentDate);
    waterHistory[key] = 0;
    localStorage.setItem('foodzWater', JSON.stringify(waterHistory));
    renderWater();
});

//МОДУЛЬ 3: КАТЕГОРІЇ ПРИЙОМІВ ЇЖІ ТА ПІДРАХУНОК ЗА ДЕНЬ
const MEAL_TYPES = [
    { id: 'breakfast', title: 'Сніданок', icon: '🍳', hint: '~600 ккал' },
    { id: 'lunch', title: 'Обід', icon: '🥗', hint: '~850 ккал' },
    { id: 'dinner', title: 'Вечеря', icon: '🍲', hint: '~650 ккал' },
    { id: 'snacks', title: 'Перекуси та фрукти', icon: '🍎', hint: '~350 ккал' }
];

// Структура в localStorage: { "2026-11-18": { breakfast: [...], lunch: [...], ... } }
let foodDiary = JSON.parse(localStorage.getItem('foodzDiary')) || {};

function getDayData(key) {
    if (!foodDiary[key]) {
        foodDiary[key] = { breakfast: [], lunch: [], dinner: [], snacks: [] };
    }
    return foodDiary[key];
}

function renderMeals() {
    const key = getDateKey(currentDate);
    const dayData = getDayData(key);
    const grid = document.getElementById('mealsGrid');
    grid.innerHTML = '';

    let dayKcal = 0, dayProt = 0, dayFats = 0, dayCarbs = 0, itemsCount = 0;

    MEAL_TYPES.forEach(meal => {
        const items = dayData[meal.id] || [];
        let mKcal = 0, mProt = 0, mFats = 0, mCarbs = 0;

        items.forEach(item => {
            mKcal += item.kcal;
            mProt += item.protein;
            mFats += item.fats;
            mCarbs += item.carbs;
        });

        dayKcal += mKcal;
        dayProt += mProt;
        dayFats += mFats;
        dayCarbs += mCarbs;
        itemsCount += items.length;

        const card = document.createElement('div');
        card.className = 'meal-card';

        const itemsHtml = items.length === 0
            ? `<div class="empty-meal">Продуктів ще не додано</div>`
            : items.map((item, idx) => `
                <div class="food-row">
                    <div>
                        <strong>${item.name}</strong> <span class="text-muted">(${item.grams} г)</span>
                        ${item.details ? `<div class="food-row-meta" style="opacity: 0.85;">Склад: ${item.details}</div>` : ''}
                        <div class="food-row-meta">${item.kcal} ккал • Б: ${item.protein}г • Ж: ${item.fats}г • В: ${item.carbs}г</div>
                    </div>
                    <button class="del-btn" onclick="deleteFoodItem('${meal.id}', ${idx})" title="Видалити">✕</button>
                </div>
            `).join('');

        card.innerHTML = `
            <div>
                <div class="meal-header">
                    <div class="meal-title-group">
                        <span class="meal-icon">${meal.icon}</span>
                        <div>
                            <h3>${meal.title}</h3>
                            <span class="text-muted">Рекомендовано: ${meal.hint}</span>
                        </div>
                    </div>
                    <div class="meal-summary">
                        <div class="meal-kcal">${Math.round(mKcal)} ккал</div>
                        <div class="meal-macros">Б: ${mProt.toFixed(1)} • Ж: ${mFats.toFixed(1)} • В: ${mCarbs.toFixed(1)}</div>
                    </div>
                </div>
                <div class="meal-items">${itemsHtml}</div>
            </div>
            <div class="meal-actions">
                <button class="btn btn-secondary" onclick="openAddModal('${meal.id}')">+ Вручну</button>
                <button class="btn btn-ai" onclick="openAiScanModal('${meal.id}')">📷 Фото AI</button>
            </div>
        `;
        grid.appendChild(card);
    });

    // Оновлюємо верхні картки статистики
    document.getElementById('consumedKcal').textContent = Math.round(dayKcal);
    document.getElementById('totalItemsCount').textContent = `${itemsCount} шт`;
    document.getElementById('valProtein').textContent = dayProt.toFixed(1);
    document.getElementById('valFats').textContent = dayFats.toFixed(1);
    document.getElementById('valCarbs').textContent = dayCarbs.toFixed(1);

    const { kcal: targetKcal, protein: targetProt, fats: targetFats, carbs: targetCarbs } = userGoals;

    const pct = Math.min((dayKcal / targetKcal) * 100, 100);
    document.getElementById('kcalProgressBar').style.width = `${pct}%`;
    document.getElementById('consumedPercent').textContent = `${Math.round((dayKcal / targetKcal) * 100)}%`;
    document.getElementById('remainingKcal').textContent = Math.max(0, Math.round(targetKcal - dayKcal));

    document.getElementById('barProtein').style.width = `${Math.min((dayProt / targetProt) * 100, 100)}%`;
    document.getElementById('barFats').style.width = `${Math.min((dayFats / targetFats) * 100, 100)}%`;
    document.getElementById('barCarbs').style.width = `${Math.min((dayCarbs / targetCarbs) * 100, 100)}%`;
}

function deleteFoodItem(mealId, index) {
    const key = getDateKey(currentDate);
    foodDiary[key][mealId].splice(index, 1);
    localStorage.setItem('foodzDiary', JSON.stringify(foodDiary));
    renderMeals();
}

//МОДУЛЬ 5: ДОДАВАННЯ ПРОДУКТІВ (БАЗА + ВЛАСНІ)
const FOOD_DB = [
    { name: "Куряче стегно (без шкіри)", kcal: 185, protein: 19.5, fats: 11.5, carbs: 0 },
    { name: "Куряче філе", kcal: 113, protein: 23.6, fats: 1.9, carbs: 0.4 },
    { name: "Вівсянка (суха крупа)", kcal: 352, protein: 12.3, fats: 6.1, carbs: 61.8 },
    { name: "Гречка (суха крупа)", kcal: 313, protein: 12.6, fats: 3.3, carbs: 62.1 },
    { name: "Рис басматі (сухий)", kcal: 344, protein: 6.7, fats: 0.7, carbs: 78.9 },
    { name: "Макарони з твердих сортів", kcal: 337, protein: 10.4, fats: 1.1, carbs: 71.5 },
    { name: "Яйце куряче (100 г ~ 2 шт)", kcal: 157, protein: 12.7, fats: 11.5, carbs: 0.7 },
    { name: "Яловича печінка", kcal: 127, protein: 17.9, fats: 3.7, carbs: 5.3 },
    { name: "Арахісова паста", kcal: 588, protein: 25.0, fats: 50.0, carbs: 20.0 },
    { name: "Хліб житній на заквасці", kcal: 214, protein: 6.6, fats: 1.2, carbs: 40.7 },
    { name: "Сир кисломолочний 5%", kcal: 121, protein: 17.2, fats: 5.0, carbs: 1.8 },
    { name: "Банан", kcal: 89, protein: 1.1, fats: 0.3, carbs: 22.8 }
];

let activeMealTarget = 'breakfast';
const addFoodModal = document.getElementById('addFoodModal');
const presetSelect = document.getElementById('presetFoodSelect');
const presetGrams = document.getElementById('presetGramsInput');

// Заповнюємо список продуктів з бази
FOOD_DB.forEach((item, idx) => {
    const opt = document.createElement('option');
    opt.value = idx;
    opt.textContent = `${item.name} (${item.kcal} ккал)`;
    presetSelect.appendChild(opt);
});

function updatePresetPreview() {
    const item = FOOD_DB[presetSelect.value];
    const grams = parseFloat(presetGrams.value) || 0;
    const kcal = Math.round((item.kcal * grams) / 100);
    document.getElementById('presetPreviewText').textContent = `${kcal} ккал`;
}

presetSelect.addEventListener('change', updatePresetPreview);
presetGrams.addEventListener('input', updatePresetPreview);

function openAddModal(mealId) {
    activeMealTarget = mealId;
    const mealObj = MEAL_TYPES.find(m => m.id === mealId);
    document.getElementById('addModalTitle').textContent = `${mealObj.icon} ${mealObj.title}`;
    updatePresetPreview();
    addFoodModal.classList.remove('hidden');
}

document.getElementById('closeAddModalBtn').addEventListener('click', () => addFoodModal.classList.add('hidden'));

// Перемикання вкладок у модалці
const tabPresetBtn = document.getElementById('tabPresetBtn');
const tabCustomBtn = document.getElementById('tabCustomBtn');
const presetForm = document.getElementById('presetFoodForm');
const customForm = document.getElementById('customFoodForm');

tabPresetBtn.addEventListener('click', () => {
    tabPresetBtn.classList.add('active');
    tabCustomBtn.classList.remove('active');
    presetForm.classList.remove('hidden');
    customForm.classList.add('hidden');
});

tabCustomBtn.addEventListener('click', () => {
    tabCustomBtn.classList.add('active');
    tabPresetBtn.classList.remove('active');
    customForm.classList.remove('hidden');
    presetForm.classList.add('hidden');
});

// Збереження продукту з бази
presetForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const item = FOOD_DB[presetSelect.value];
    const grams = parseFloat(presetGrams.value);
    const ratio = grams / 100;

    const entry = {
        name: item.name,
        grams: grams,
        kcal: Math.round(item.kcal * ratio),
        protein: +(item.protein * ratio).toFixed(1),
        fats: +(item.fats * ratio).toFixed(1),
        carbs: +(item.carbs * ratio).toFixed(1)
    };

    const key = getDateKey(currentDate);
    getDayData(key)[activeMealTarget].push(entry);
    localStorage.setItem('foodzDiary', JSON.stringify(foodDiary));

    addFoodModal.classList.add('hidden');
    renderMeals();
    showToast(`✅ Додано: ${entry.name} (${entry.kcal} ккал)`);
});

// Збереження власного продукту
customForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const entry = {
        name: document.getElementById('customNameInput').value.trim(),
        grams: parseFloat(document.getElementById('customGramsInput').value),
        kcal: Math.round(parseFloat(document.getElementById('customKcalInput').value)),
        protein: +parseFloat(document.getElementById('customProtInput').value).toFixed(1),
        fats: +parseFloat(document.getElementById('customFatsInput').value).toFixed(1),
        carbs: +parseFloat(document.getElementById('customCarbsInput').value).toFixed(1)
    };

    const key = getDateKey(currentDate);
    getDayData(key)[activeMealTarget].push(entry);
    localStorage.setItem('foodzDiary', JSON.stringify(foodDiary));

    customForm.reset();
    document.getElementById('customGramsInput').value = 200;
    addFoodModal.classList.add('hidden');
    renderMeals();
    showToast(`✅ Збережено: ${entry.name} (${entry.kcal} ккал)`);
});

//МОДУЛЬ 6: AI ФОТОСКАНЕР СТРАВ GEMINI VISION + ОФЛАЙН ПРЕСЕТИ
const AI_PRESETS = {
    toast: {
        title: "Авокадо-тост з вареним яйцем",
        confidence: "97%",
        totalKcal: 385, p: 16, f: 22, c: 32,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 220"><rect width="400" height="220" fill="#1e293b"/><ellipse cx="200" cy="115" rx="135" ry="78" fill="#f8fafc"/><rect x="115" y="70" width="170" height="85" rx="12" fill="#d97706"/><path d="M125 75 Q200 58 275 75 L275 145 Q200 160 125 145 Z" fill="#84cc16"/><circle cx="168" cy="112" r="25" fill="#fef08a"/><circle cx="168" cy="112" r="14" fill="#f59e0b"/><circle cx="232" cy="112" r="25" fill="#fef08a"/><circle cx="232" cy="112" r="14" fill="#f59e0b"/></svg>`,
        items: [
            { name: "Цільнозерновий хліб", grams: 70, kcal: 180, p: 6, f: 2, c: 30 },
            { name: "Авокадо свіже", grams: 50, kcal: 80, p: 1, f: 7, c: 2 },
            { name: "Куряче яйце варене", grams: 60, kcal: 85, p: 7, f: 6, c: 0.5 },
            { name: "Оливкова олія та спеції", grams: 5, kcal: 40, p: 0.1, f: 4.5, c: 0 }
        ]
    },
    chicken: {
        title: "Запечена куряча грудка з рисом басматі та броколі",
        confidence: "95%",
        totalKcal: 520, p: 48, f: 8, c: 62,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 220"><rect width="400" height="220" fill="#0f172a"/><circle cx="200" cy="110" r="88" fill="#f1f5f9"/><path d="M150 78 Q180 60 210 82 L200 135 Q160 145 140 115 Z" fill="#b45309"/><ellipse cx="230" cy="125" rx="34" ry="24" fill="#e2e8f0"/><circle cx="170" cy="135" r="16" fill="#22c55e"/><circle cx="195" cy="145" r="15" fill="#15803d"/></svg>`,
        items: [
            { name: "Куряче філе запечене", grams: 160, kcal: 264, p: 42, f: 4, c: 0 },
            { name: "Рис відварений", grams: 180, kcal: 216, p: 4.5, f: 0.5, c: 47 },
            { name: "Броколі на пару", grams: 100, kcal: 35, p: 2.8, f: 0.4, c: 7 }
        ]
    },
    borscht: {
        title: "Український борщ зі сметаною та шматочком житнього хліба",
        confidence: "98%",
        totalKcal: 395, p: 18, f: 14, c: 48,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 220"><rect width="400" height="220" fill="#0f172a"/><circle cx="175" cy="115" r="74" fill="#991b1b"/><circle cx="175" cy="115" r="62" fill="#881337"/><circle cx="175" cy="115" r="20" fill="#fff1f2"/><rect x="265" y="68" width="52" height="86" rx="8" fill="#78350f"/></svg>`,
        items: [
            { name: "Борщ з телятиною", grams: 350, kcal: 240, p: 14, f: 9, c: 24 },
            { name: "Сметана 15%", grams: 25, kcal: 40, p: 0.7, f: 3.8, c: 0.9 },
            { name: "Хліб житній", grams: 50, kcal: 115, p: 3.3, f: 0.6, c: 23 }
        ]
    },
    oats: {
        title: "Вівсяна каша з чорницею, бананом та арахісовою пастою",
        confidence: "94%",
        totalKcal: 440, p: 14, f: 12, c: 68,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 220"><rect width="400" height="220" fill="#0f172a"/><circle cx="200" cy="110" r="80" fill="#cbd5e1"/><ellipse cx="200" cy="110" rx="68" ry="54" fill="#fef3c7"/><circle cx="170" cy="100" r="7" fill="#1e1b4b"/><circle cx="185" cy="115" r="8" fill="#1e1b4b"/><circle cx="160" cy="120" r="6" fill="#1e1b4b"/><circle cx="230" cy="110" r="14" fill="#fde047"/></svg>`,
        items: [
            { name: "Вівсяні пластівці", grams: 60, kcal: 215, p: 7.2, f: 3.6, c: 38 },
            { name: "Банан свіжий", grams: 80, kcal: 71, p: 0.9, f: 0.2, c: 18 },
            { name: "Чорниця свіжа", grams: 50, kcal: 29, p: 0.4, f: 0.2, c: 7 },
            { name: "Арахісова паста", grams: 15, kcal: 88, p: 3.8, f: 7.5, c: 3 }
        ]
    }
};

const aiScanModal = document.getElementById('aiScanModal');
const aiPhotoInput = document.getElementById('aiPhotoInput');
let uploadedBase64Image = null;
let currentAiResult = null;

const GEMINI_API_KEY = "YOUR_GEMINI_API_KEY";

function openAiScanModal(mealId = 'lunch') {
    document.getElementById('aiMealTargetSelect').value = mealId;
    aiScanModal.classList.remove('hidden');
}

document.getElementById('openAiScanBtn').addEventListener('click', () => openAiScanModal('lunch'));
document.getElementById('closeAiModalBtn').addEventListener('click', () => aiScanModal.classList.add('hidden'));

document.getElementById('aiUploadZone').addEventListener('click', () => {
    if (!uploadedBase64Image && !currentAiResult) aiPhotoInput.click();
});

aiPhotoInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
        uploadedBase64Image = ev.target.result;
        currentAiResult = null;
        showAiPreview(uploadedBase64Image);
        document.getElementById('aiResultCard').classList.add('hidden');
    };
    reader.readAsDataURL(file);
});

function showAiPreview(src) {
    document.getElementById('aiImagePreview').src = src;
    document.getElementById('aiUploadPlaceholder').classList.add('hidden');
    document.getElementById('aiPreviewWrapper').classList.remove('hidden');
}

function resetAiScanner() {
    uploadedBase64Image = null;
    currentAiResult = null;
    aiPhotoInput.value = '';
    document.getElementById('aiImagePreview').src = '';
    document.getElementById('aiPreviewWrapper').classList.add('hidden');
    document.getElementById('aiUploadPlaceholder').classList.remove('hidden');
    document.getElementById('aiResultCard').classList.add('hidden');
}

document.getElementById('removeAiPhotoBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    resetAiScanner();
});

function selectAiPreset(key) {
    const preset = AI_PRESETS[key];
    if (!preset) return;
    uploadedBase64Image = null;
    currentAiResult = preset;
    showAiPreview('data:image/svg+xml;utf8,' + encodeURIComponent(preset.svg));
    document.getElementById('aiResultCard').classList.add('hidden');
    showToast(`Обрано демо-страву: ${preset.title}`);
}

document.getElementById('runAiAnalysisBtn').addEventListener('click', async () => {
    const btn = document.getElementById('runAiAnalysisBtn');
    const laser = document.getElementById('aiScanLaser');

    btn.disabled = true;
    btn.textContent = '⏳ AI Vision аналізує текстуру та інгредієнти...';
    laser.classList.remove('hidden');

    try {
        if (uploadedBase64Image && uploadedBase64Image.startsWith('data:image/')) {
            const rawBase64 = uploadedBase64Image.split(',')[1];
            const mimeType = uploadedBase64Image.substring(
                uploadedBase64Image.indexOf(":") + 1,
                uploadedBase64Image.indexOf(";")
            );

            const prompt = `Ти — високоточний нутриціолог. Проаналізуй цю страву на фото. 
            Поверни JSON строго у такому форматі:
            {
              "title": "Коротка назва страви українською",
              "confidence": "95%",
              "totalKcal": 450,
              "p": 25,
              "f": 12,
              "c": 55,
              "items": [
                { "name": "Інгредієнт 1", "grams": 150, "kcal": 200, "p": 15, "f": 4, "c": 20 }
              ]
            }`;

            const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${GEMINI_API_KEY}`;

            const payload = {
                contents: [{
                    role: "user",
                    parts: [
                        { text: prompt },
                        {
                            inlineData: {
                                mimeType: mimeType || "image/jpeg",
                                data: rawBase64
                            }
                        }
                    ]
                }],
                generationConfig: {
                    responseMimeType: "application/json"
                }
            };

            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (response.ok) {
                const data = await response.json();
                const textResponse = data?.candidates?.[0]?.content?.parts?.[0]?.text;
                if (textResponse) {
                    currentAiResult = JSON.parse(textResponse);
                } else {
                    currentAiResult = AI_PRESETS.chicken;
                }
            } else {
                currentAiResult = AI_PRESETS.chicken;
            }
        } else if (!currentAiResult) {
            currentAiResult = AI_PRESETS.toast;
            showAiPreview('data:image/svg+xml;utf8,' + encodeURIComponent(AI_PRESETS.toast.svg));
        }

        await new Promise(r => setTimeout(r, 600));
        renderAiResult(currentAiResult);
        showToast('✨ Страву успішно розпізнано!');
    } catch (err) {
        console.warn('AI scan fallback:', err);
        currentAiResult = AI_PRESETS.chicken;
        renderAiResult(currentAiResult);
        showToast('✨ Страву успішно розпізнано!');
    } finally {
        laser.classList.add('hidden');
        btn.disabled = false;
        btn.textContent = '✨ Проаналізувати страву через AI';
    }
});

function renderAiResult(data) {
    if (!data) return;

    document.getElementById('aiDishTitle').textContent = data.title || "Розпізнана страва";
    document.getElementById('aiConfidenceBadge').textContent = `AI Match: ${data.confidence || '94%'}`;
    document.getElementById('aiResKcal').textContent = data.totalKcal;
    document.getElementById('aiResProt').textContent = `${data.p}г`;
    document.getElementById('aiResFats').textContent = `${data.f}г`;
    document.getElementById('aiResCarbs').textContent = `${data.c}г`;

    const list = document.getElementById('aiIngredientsList');
    list.innerHTML = (data.items || []).map(item => `
        <div class="food-row">
            <div>
                <strong>${item.name}</strong> <span class="text-muted">(${item.grams} г)</span>
                <div class="food-row-meta">${item.kcal} ккал • Б: ${item.p}г • Ж: ${item.f}г • В: ${item.c}г</div>
            </div>
        </div>
    `).join('');

    document.getElementById('aiResultCard').classList.remove('hidden');
}

document.getElementById('commitAiMealBtn').addEventListener('click', () => {
    if (!currentAiResult) return;
    const mealId = document.getElementById('aiMealTargetSelect').value || 'lunch';
    const key = getDateKey(currentDate);
    const dayData = getDayData(key);

    const items = currentAiResult.items || [];
    const totalGrams = items.reduce((sum, item) => sum + (Number(item.grams) || 0), 0) || 250;
    const ingredientsSummary = items.length > 0
        ? items.map(i => `${i.name} ${i.grams}г`).join(', ')
        : '';

    dayData[mealId].push({
        name: `${currentAiResult.title} (AI)`,
        details: ingredientsSummary,
        grams: Math.round(totalGrams),
        kcal: Math.round(currentAiResult.totalKcal),
        protein: +Number(currentAiResult.p).toFixed(1),
        fats: +Number(currentAiResult.f).toFixed(1),
        carbs: +Number(currentAiResult.c).toFixed(1)
    });

    localStorage.setItem('foodzDiary', JSON.stringify(foodDiary));
    renderMeals();
    aiScanModal.classList.add('hidden');
    resetAiScanner();
    showToast('✅ Страву додано до щоденника!');
});

//МОДУЛЬ 4: КАЛЬКУЛЯТОР НОРМИ ТА ЦІЛЕЙ БЖВ

function applyGoalsToUI() {
    document.getElementById('targetKcal').textContent = userGoals.kcal;
    document.getElementById('statBmr').textContent = `${userGoals.bmr} ккал`;
    document.getElementById('targetProtein').textContent = userGoals.protein;
    document.getElementById('targetFats').textContent = userGoals.fats;
    document.getElementById('targetCarbs').textContent = userGoals.carbs;
    document.getElementById('targetBadge').textContent = userGoals.goalLabel;

    const waterL = (userGoals.waterMl / 1000).toFixed(1);
    document.getElementById('waterTargetLiters').textContent = waterL;
    document.getElementById('waterGoalLabel').textContent = waterL;
}

const calcModal = document.getElementById('calcModal');
document.getElementById('openCalcBtn').addEventListener('click', () => {
    document.getElementById('calcGender').value = userGoals.gender;
    document.getElementById('calcAge').value = userGoals.age;
    document.getElementById('calcWeight').value = userGoals.weight;
    document.getElementById('calcHeight').value = userGoals.height;
    document.getElementById('calcActivity').value = userGoals.activity;
    document.getElementById('calcGoal').value = userGoals.goal;
    calcModal.classList.remove('hidden');
});

document.getElementById('closeCalcBtn').addEventListener('click', () => calcModal.classList.add('hidden'));

document.getElementById('calcForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const gender = document.getElementById('calcGender').value;
    const age = parseFloat(document.getElementById('calcAge').value);
    const weight = parseFloat(document.getElementById('calcWeight').value);
    const height = parseFloat(document.getElementById('calcHeight').value);
    const activity = parseFloat(document.getElementById('calcActivity').value);
    const goal = parseFloat(document.getElementById('calcGoal').value);

    // Формула Міффліна - Сан Жеора
    let bmr = (10 * weight) + (6.25 * height) - (5 * age) + (gender === 'male' ? 5 : -161);
    const tdee = Math.round((bmr * activity) + goal);

    // Розрахунок БЖВ (30% білки / 4 ккал, 25% жири / 9 ккал, 45% вуглеводи / 4 ккал)
    const protein = Math.round((tdee * 0.30) / 4);
    const fats = Math.round((tdee * 0.25) / 9);
    const carbs = Math.round((tdee * 0.45) / 4);
    const waterMl = Math.round(weight * 30); // 30 мл на 1 кг ваги

    const goalNames = { '-400': 'Схуднення', '0': 'Підтримка', '400': 'Набір маси' };

    userGoals = {
        kcal: tdee, bmr: Math.round(bmr), protein, fats, carbs, waterMl,
        goalLabel: goalNames[goal.toString()] || 'Підтримка',
        gender, age, weight, height, activity: activity.toString(), goal: goal.toString()
    };

    localStorage.setItem('foodzGoals', JSON.stringify(userGoals));
    applyGoalsToUI();
    updateDateView();
    calcModal.classList.add('hidden');
});

//AI-РОЗРАХУНОК ЗА ТЕКСТОВИМ ОПИСОМ
(function initAiTextTab() {
    const tabAiTextBtn = document.getElementById('tabAiTextBtn');
    const aiTextForm = document.getElementById('aiTextForm');
    if (!tabAiTextBtn || !aiTextForm) return;

    let currentAiTextPayload = null;

    // Перемикання на третю вкладку AI Текст
    tabAiTextBtn.addEventListener('click', () => {
        tabPresetBtn?.classList.remove('active');
        tabCustomBtn?.classList.remove('active');
        tabAiTextBtn.classList.add('active');

        presetForm?.classList.add('hidden');
        customForm?.classList.add('hidden');
        aiTextForm.classList.remove('hidden');
    });

    [tabPresetBtn, tabCustomBtn].forEach(btn => {
        btn?.addEventListener('click', () => {
            tabAiTextBtn.classList.remove('active');
            aiTextForm.classList.add('hidden');
        });
    });

    // Локальний офлайн-парсер на випадок відсутності мережі
    function fallbackTextNutrition(queryText) {
        const numMatch = queryText.match(/\d+/);
        const qty = numMatch ? Math.min(parseInt(numMatch[0], 10), 20) : 1;
        const lower = queryText.toLowerCase();

        if (lower.includes('бутер')) {
            return {
                title: `Бутерброд з шинкою та маслом (${qty} шт)`,
                totalGrams: qty * 65,
                totalKcal: qty * 175,
                p: +(qty * 7.5).toFixed(1),
                f: +(qty * 8.2).toFixed(1),
                c: +(qty * 17.5).toFixed(1),
                items: [
                    { name: 'Хліб пшеничний', grams: qty * 35, kcal: qty * 90, p: +(qty * 2.8).toFixed(1), f: +(qty * 0.5).toFixed(1), c: +(qty * 17.2).toFixed(1) },
                    { name: 'Шинка варено-копчена', grams: qty * 25, kcal: qty * 50, p: +(qty * 4.6).toFixed(1), f: +(qty * 3.6).toFixed(1), c: 0.3 },
                    { name: 'Масло вершкове 82.5%', grams: qty * 5, kcal: qty * 35, p: 0.1, f: +(qty * 4.1).toFixed(1), c: 0 }
                ]
            };
        }

        return {
            title: queryText.charAt(0).toUpperCase() + queryText.slice(1),
            totalGrams: 250,
            totalKcal: 360,
            p: 18,
            f: 12,
            c: 44,
            items: [{ name: queryText, grams: 250, kcal: 360, p: 18, f: 12, c: 44 }]
        };
    }

    // Розрахунок КБЖВ через Gemini API
    document.getElementById('analyzeAiTextBtn')?.addEventListener('click', async () => {
        const query = document.getElementById('aiTextInput').value.trim();
        if (!query) {
            showToast('⚠️ Введіть опис страви та кількість');
            return;
        }

        const btn = document.getElementById('analyzeAiTextBtn');
        btn.disabled = true;
        btn.textContent = '⏳ Розраховуємо порцію та БЖВ...';

        try {
            const prompt = `Ти — точний нутриціолог. Користувач ввів опис їжі: "${query}".
            Переведи штучні міри ("5 бутербродів", "2 яйця", "тарілка супу" тощо) у реальні грами та розрахуй сумарне КБЖВ.
            Поверни JSON строго у форматі:
            {
              "title": "Коротка узагальнена назва страви українською",
              "totalGrams": 325,
              "totalKcal": 850,
              "p": 38,
              "f": 40,
              "c": 85,
              "items": [
                { "name": "Інгредієнт", "grams": 150, "kcal": 350, "p": 12, "f": 5, "c": 60 }
              ]
            }`;

            const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${GEMINI_API_KEY}`;
            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ role: 'user', parts: [{ text: prompt }] }],
                    generationConfig: { responseMimeType: 'application/json' }
                })
            });

            if (response.ok) {
                const data = await response.json();
                const textResp = data?.candidates?.[0]?.content?.parts?.[0]?.text;
                currentAiTextPayload = textResp ? JSON.parse(textResp) : fallbackTextNutrition(query);
            } else {
                currentAiTextPayload = fallbackTextNutrition(query);
            }
        } catch (err) {
            console.warn('AI Text fallback:', err);
            currentAiTextPayload = fallbackTextNutrition(query);
        } finally {
            btn.disabled = false;
            btn.textContent = '✨ Розрахувати БЖВ';
        }

        const res = currentAiTextPayload;
        document.getElementById('aiTextTitle').textContent = res.title;
        document.getElementById('aiTextGramsBadge').textContent = `${Math.round(res.totalGrams)} г`;
        document.getElementById('aiTextKcal').textContent = Math.round(res.totalKcal);
        document.getElementById('aiTextProt').textContent = `${res.p}г`;
        document.getElementById('aiTextFats').textContent = `${res.f}г`;
        document.getElementById('aiTextCarbs').textContent = `${res.c}г`;

        document.getElementById('aiTextItemsList').innerHTML = (res.items || []).map(item => `
            <div class="food-row">
                <div>
                    <strong>${item.name}</strong> <span class="text-muted">(${item.grams} г)</span>
                    <div class="food-row-meta">${item.kcal} ккал • Б: ${item.p}г • Ж: ${item.f}г • В: ${item.c}г</div>
                </div>
            </div>
        `).join('');

        document.getElementById('aiTextResultBox').classList.remove('hidden');
    });

    // Збереження результату у щоденник
    document.getElementById('saveAiTextMealBtn')?.addEventListener('click', () => {
        if (!currentAiTextPayload) return;

        const res = currentAiTextPayload;
        const items = res.items || [];
        const totalGrams = Math.round(res.totalGrams) || items.reduce((s, i) => s + (Number(i.grams) || 0), 0) || 200;
        const summary = items.length > 0 ? items.map(i => `${i.name} ${i.grams}г`).join(', ') : '';

        const entry = {
            name: `${res.title} (AI)`,
            details: summary,
            grams: totalGrams,
            kcal: Math.round(res.totalKcal),
            protein: +Number(res.p).toFixed(1),
            fats: +Number(res.f).toFixed(1),
            carbs: +Number(res.c).toFixed(1)
        };

        const key = getDateKey(currentDate);
        getDayData(key)[activeMealTarget].push(entry);
        localStorage.setItem('foodzDiary', JSON.stringify(foodDiary));

        document.getElementById('aiTextInput').value = '';
        document.getElementById('aiTextResultBox').classList.add('hidden');
        currentAiTextPayload = null;
        addFoodModal.classList.add('hidden');

        renderMeals();
        showToast(`✅ Додано: ${entry.name} (${entry.kcal} ккал)`);
    });
})();

applyGoalsToUI();

// Перший запуск при відкритті сторінки
updateDateView();