document.addEventListener('DOMContentLoaded', () => {
    const tg = window.Telegram.WebApp;
    tg.ready();
    tg.expand();

    // DOM-элементы
    const screens = { main: document.getElementById('main-screen'), edit: document.getElementById('edit-screen') };
    const habitsListEl = document.getElementById('habits-list');
    const fab = document.getElementById('fab-add-habit');
    const emptyStateEl = document.getElementById('empty-state');
    
    // Элементы экрана редактирования
    const editScreen = document.getElementById('edit-screen');
    const editScreenTitle = document.getElementById('edit-screen-title');
    const editForm = document.getElementById('edit-form');
    const habitNameInput = document.getElementById('habit-name-input');
    const editBackBtn = document.getElementById('edit-back-btn');
    const saveBtn = document.getElementById('save-btn');
    const deleteHabitBtn = document.getElementById('delete-habit-btn');

    // Состояние приложения
    let state = {
        habits: [],
        expandedHabitId: null, // ID раскрытой привычки
        editingHabitId: null,  // ID редактируемой привычки
    };
    
    // Функции данных
    function saveState() { localStorage.setItem('finalHabitTrackerState', JSON.stringify(state)); }
    function loadState() {
        const saved = localStorage.getItem('finalHabitTrackerState');
        if (saved) state = JSON.parse(saved);
    }
    
    // Навигация между экранами
    function navigateTo(screenName) {
        Object.values(screens).forEach(s => s.classList.remove('active'));
        screens[screenName].classList.add('active');
        tg.BackButton.isVisible = (screenName !== 'main');
    }
    
    // Главная функция отрисовки
    function render() {
        habitsListEl.innerHTML = '';
        if (state.habits.length === 0) {
            emptyStateEl.classList.remove('hidden');
        } else {
            emptyStateEl.classList.add('hidden');
            state.habits.forEach(habit => {
                const isDone = habit.completions.includes(getTodayDateString());
                const isExpanded = habit.id === state.expandedHabitId;
                
                const card = document.createElement('div');
                card.className = `habit-card ${isExpanded ? 'expanded' : ''}`;
                card.dataset.id = habit.id;
                
                // Рассчитываем статистику для деталей
                const stats = isExpanded ? calculateStreak(habit.completions) : { current: 0, best: 0 };
                
                card.innerHTML = `
                    <div class="habit-card-main">
                        <div class="habit-card-checkbox ${isDone ? 'done' : ''}" data-action="toggle"></div>
                        <div class="habit-card-name" data-action="expand">${habit.name}</div>
                    </div>
                    <div class="habit-card-details">
                        <div class="details-stats">
                            <div class="stat-item">
                                <span class="stat-value">${stats.current}</span>
                                <span class="stat-label">Текущая серия</span>
                            </div>
                            <div class="stat-item">
                                <span class="stat-value">${stats.best}</span>
                                <span class="stat-label">Лучшая серия</span>
                            </div>
                             <div class="stat-item">
                                <span class="stat-value" data-action="edit">Изм.</span>
                                <span class="stat-label">Настройки</span>
                            </div>
                        </div>
                        <div class="calendar-view">${isExpanded ? renderCalendar(habit.completions) : ''}</div>
                    </div>
                `;
                habitsListEl.appendChild(card);
            });
        }
    }
    
    // Обработчики событий
    habitsListEl.addEventListener('click', e => {
        const habitId = parseInt(e.target.closest('.habit-card').dataset.id);
        const action = e.target.dataset.action;

        if (action === 'toggle') {
            toggleHabitCompletion(habitId);
        } else if (action === 'expand') {
            toggleHabitExpansion(habitId);
        } else if (action === 'edit') {
            openEditScreen(habitId);
        }
    });

    fab.addEventListener('click', () => openEditScreen(null));
    editBackBtn.addEventListener('click', () => navigateTo('main'));
    tg.onEvent('backButtonClicked', () => navigateTo('main'));

    saveBtn.addEventListener('click', () => {
        const name = habitNameInput.value.trim();
        if(!name) return;
        
        if (state.editingHabitId) {
            const habit = state.habits.find(h => h.id === state.editingHabitId);
            habit.name = name;
        } else {
            state.habits.push({ id: Date.now(), name, completions: [] });
        }
        
        saveState();
        navigateTo('main');
        render();
    });
    
    deleteHabitBtn.addEventListener('click', () => {
         tg.showConfirm("Вы уверены, что хотите удалить эту привычку?", (ok) => {
            if(ok) {
                state.habits = state.habits.filter(h => h.id !== state.editingHabitId);
                saveState();
                navigateTo('main');
                render();
            }
        });
    });

    // Основные функции логики
    function toggleHabitCompletion(habitId) {
        const habit = state.habits.find(h => h.id === habitId);
        const today = getTodayDateString();
        const completionIndex = habit.completions.indexOf(today);

        if (completionIndex > -1) habit.completions.splice(completionIndex, 1);
        else habit.completions.push(today);
        
        tg.HapticFeedback.impactOccurred('light');
        saveState();
        render();
    }
    
    function toggleHabitExpansion(habitId) {
        state.expandedHabitId = state.expandedHabitId === habitId ? null : habitId;
        render();
    }

    function openEditScreen(habitId) {
        state.editingHabitId = habitId;
        if (habitId) {
            const habit = state.habits.find(h => h.id === habitId);
            editScreenTitle.textContent = "Изменить";
            habitNameInput.value = habit.name;
            deleteHabitBtn.classList.remove('hidden');
        } else {
            editScreenTitle.textContent = "Новая привычка";
            habitNameInput.value = "";
            deleteHabitBtn.classList.add('hidden');
        }
        navigateTo('edit');
    }

    // Вспомогательные функции
    function renderCalendar(completions) {
        let calendarHtml = '';
        for(let i = 0; i < 35; i++) {
            const isCompleted = Math.random() > 0.5; // Заглушка
            calendarHtml += `<div class="day-cell ${isCompleted ? 'completed' : ''}"></div>`;
        }
        return calendarHtml;
    }

    function getTodayDateString() { return new Date().toISOString().split('T')[0]; }

    function calculateStreak(dates) {
        if (!dates || dates.length === 0) return { current: 0, best: 0 };
        const sortedDates = [...new Set(dates)].map(d => new Date(d)).sort((a, b) => a - b);
        if (sortedDates.length === 0) return { current: 0, best: 0 };

        let bestStreak = 0;
        let currentStreak = 0;
        let tempStreak = 1;

        for (let i = 1; i < sortedDates.length; i++) {
            const diff = (sortedDates[i] - sortedDates[i-1]) / (1000 * 60 * 60 * 24);
            if (diff === 1) {
                tempStreak++;
            } else {
                bestStreak = Math.max(bestStreak, tempStreak);
                tempStreak = 1;
            }
        }
        bestStreak = Math.max(bestStreak, tempStreak);
        
        const today = new Date(getTodayDateString());
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const lastCompletionDate = sortedDates[sortedDates.length - 1];

        if (lastCompletionDate.getTime() === today.getTime() || lastCompletionDate.getTime() === yesterday.getTime()) {
             currentStreak = tempStreak;
        } else {
            currentStreak = 0;
        }
        
        return { current: currentStreak, best: bestStreak };
    }

    // Первый запуск
    loadState();
    render();
});