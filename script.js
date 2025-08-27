document.addEventListener('DOMContentLoaded', () => {
    // State
    let analyticsChartInstance = null;
    let sessionAnalytics = { 'Multiple Choice': 0, 'Short Answer': 0, 'True/False': 0 };
    let lastGeneratedQuestions = [];
    
    // Elements
    const sidebar = document.getElementById('sidebar');
    const menuToggle = document.getElementById('menu-toggle');
    const navLinks = document.querySelectorAll('.nav-link');
    const pageContents = document.querySelectorAll('.page-content');
    const numQuestionsSlider = document.getElementById('numQuestions');
    const numQuestionsValue = document.getElementById('numQuestionsValue');
    const generateBtn = document.getElementById('generateBtn');
    const generateBtnText = document.getElementById('generateBtnText');
    const generateBtnSpinner = document.getElementById('generateBtnSpinner');
    const questionDisplayContainer = document.getElementById('question-display-container');
    const questionDisplay = document.getElementById('question-display');
    const questionDisplayPlaceholder = document.getElementById('question-display-placeholder');
    const questionDisplayPrintable = document.getElementById('question-display-printable');
    const saveSettingsBtn = document.getElementById('saveSettingsBtn');
    const usernameInput = document.getElementById('username');
    const languageSelect = document.getElementById('language');

    // --- MOCK BACKEND API ---
    const mockApi = {
        generateQuestions: (params) => {
            return new Promise(resolve => {
                setTimeout(() => {
                    const { count, type } = params;
                    const questions = [];
                    for (let i = 0; i < count; i++) {
                        if (type === 'Multiple Choice') {
                            questions.push({
                                type: 'Multiple Choice',
                                text: `This is mock MCQ question #${i+1} about '${params.topic}'. What is the correct option?`,
                                options: [ { text: 'Option A', correct: false }, { text: 'Option B (Correct)', correct: true }, { text: 'Option C', correct: false } ]
                            });
                        } else if (type === 'Short Answer') {
                            questions.push({ type: 'Short Answer', text: `This is mock Short Answer question #${i+1}. Explain '${params.topic}'.` });
                        } else {
                            questions.push({ type: 'True/False', text: `This is mock T/F question #${i+1}. Is it true that '${params.topic}' is important?`, correct: Math.random() > 0.5 });
                        }
                    }
                    resolve(questions);
                }, 1500);
            });
        }
    };

    // Sidebar Toggle
    menuToggle.addEventListener('click', () => sidebar.classList.toggle('-translate-x-full'));

    // Navigation
    function navigateTo(hash) {
        pageContents.forEach(page => page.classList.add('hidden'));
        navLinks.forEach(link => link.classList.remove('bg-slate-700'));
        const activePage = document.querySelector(hash);
        const activeLink = document.querySelector(`.nav-link[href="${hash}"]`);
        if (activePage) activePage.classList.remove('hidden');
        if (activeLink) activeLink.classList.add('bg-slate-700');
        if (hash === '#analytics') renderAnalyticsChart();
        if (window.innerWidth < 768) sidebar.classList.add('-translate-x-full');
    }

    navLinks.forEach(link => {
        link.addEventListener('click', e => {
            e.preventDefault();
            const hash = e.currentTarget.getAttribute('href');
            navigateTo(hash);
            window.location.hash = hash;
        });
    });
    
    // Initial Page Load
    navigateTo(window.location.hash || '#dashboard');
    loadSettings();

    // Form interactions
    numQuestionsSlider.addEventListener('input', e => numQuestionsValue.textContent = e.target.value);

    // Question Generation
    generateBtn.addEventListener('click', async () => {
        generateBtn.disabled = true;
        generateBtnText.textContent = 'Generating...';
        generateBtnSpinner.classList.remove('hidden');
        questionDisplayPlaceholder.classList.add('hidden');
        questionDisplay.innerHTML = '';

        const params = {
            topic: document.getElementById('topic').value || 'a random topic',
            type: document.getElementById('questionType').value,
            difficulty: document.getElementById('difficulty').value,
            count: document.getElementById('numQuestions').value
        };

        const questions = await mockApi.generateQuestions(params);
        lastGeneratedQuestions = questions;
        renderQuestions(questions);
        updateSessionAnalytics(questions);

        generateBtn.disabled = false;
        generateBtnText.textContent = 'Generate';
        generateBtnSpinner.classList.add('hidden');
    });

    function renderQuestions(questions) {
        questionDisplay.innerHTML = '';
        
        const header = document.createElement('div');
        header.className = 'flex justify-between items-center mb-4';
        header.innerHTML = `
            <h3 class="text-xl font-semibold text-white">Generated Questions</h3>
            <div class="flex gap-2">
                <button id="exportPdfBtn" class="bg-slate-700 hover:bg-slate-600 text-slate-300 text-sm font-bold py-2 px-4 rounded-lg transition">Export PDF</button>
                <button id="exportTxtBtn" class="bg-slate-700 hover:bg-slate-600 text-slate-300 text-sm font-bold py-2 px-4 rounded-lg transition">Export TXT</button>
            </div>
        `;
        questionDisplay.appendChild(header);

        document.getElementById('exportPdfBtn').addEventListener('click', exportToPdf);
        document.getElementById('exportTxtBtn').addEventListener('click', exportToTxt);

        questions.forEach((q, index) => {
            const card = document.createElement('div');
            card.className = 'bg-slate-800 p-6 rounded-lg shadow-lg';
            let content = `<h4 class="font-bold text-lg text-white mb-4">Q${index + 1}: ${q.text}</h4>`;
            if (q.type === 'Multiple Choice') {
                content += '<div class="space-y-2">';
                q.options.forEach(opt => {
                    const style = opt.correct ? 'bg-green-500/20 border-green-500 text-green-300' : 'bg-slate-700/50 border-slate-600 text-slate-300';
                    content += `<div class="p-3 rounded-md border ${style}">${opt.text}</div>`;
                });
                content += '</div>';
            } else if (q.type === 'Short Answer') {
                content += `<div class="p-3 rounded-md border border-slate-600 bg-slate-700/50 text-slate-400 italic">Answer space...</div>`;
            } else if (q.type === 'True/False') {
                const answerText = q.correct ? 'True' : 'False';
                const style = q.correct ? 'bg-green-500/20 border-green-500 text-green-300' : 'bg-red-500/20 border-red-500 text-red-300';
                content += `<div class="p-3 rounded-md border ${style} font-bold">${answerText}</div>`;
            }
            card.innerHTML = content;
            questionDisplay.appendChild(card);
        });
    }

    // Analytics
    function updateSessionAnalytics(questions) {
        questions.forEach(q => {
            if (sessionAnalytics.hasOwnProperty(q.type)) {
                sessionAnalytics[q.type]++;
            }
        });
        if (document.getElementById('analytics').classList.contains('hidden') === false) {
            renderAnalyticsChart();
        }
    }

    function renderAnalyticsChart() {
        if (analyticsChartInstance) analyticsChartInstance.destroy();
        const ctx = document.getElementById('analyticsChart').getContext('2d');
        analyticsChartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: Object.keys(sessionAnalytics),
                datasets: [{
                    label: '# of Questions Generated',
                    data: Object.values(sessionAnalytics),
                    backgroundColor: ['rgba(34, 211, 238, 0.5)', 'rgba(139, 92, 246, 0.5)', 'rgba(236, 72, 153, 0.5)'],
                    borderColor: ['rgba(34, 211, 238, 1)', 'rgba(139, 92, 246, 1)', 'rgba(236, 72, 153, 1)'],
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true, maintainAspectRatio: false,
                scales: {
                    y: { beginAtZero: true, ticks: { color: '#94a3b8', stepSize: 1 }, grid: { color: '#334155' } },
                    x: { ticks: { color: '#94a3b8' }, grid: { color: '#334155' } }
                },
                plugins: { legend: { display: false } }
            }
        });
    }

    // Settings
    saveSettingsBtn.addEventListener('click', () => {
        const settings = {
            username: usernameInput.value,
            language: languageSelect.value
        };
        localStorage.setItem('autoQuestSettings', JSON.stringify(settings));
        alert('Settings saved!');
    });

    function loadSettings() {
        const settings = JSON.parse(localStorage.getItem('autoQuestSettings'));
        if (settings) {
            usernameInput.value = settings.username || '';
            languageSelect.value = settings.language || 'English';
        }
    }

    // Export Functions
    function exportToPdf() {
        const printableContent = generatePrintableContent();
        questionDisplayPrintable.innerHTML = printableContent;
        questionDisplayPrintable.classList.remove('hidden');
        window.print();
        questionDisplayPrintable.classList.add('hidden');
    }

    function exportToTxt() {
        let content = "AutoQuest Generated Questions\n============================\n\n";
        lastGeneratedQuestions.forEach((q, i) => {
            content += `Q${i+1}: ${q.text}\n`;
            if (q.type === 'Multiple Choice') {
                q.options.forEach(opt => {
                    content += `  - ${opt.text} ${opt.correct ? '(Correct)' : ''}\n`;
                });
            } else if (q.type === 'True/False') {
                content += `  Answer: ${q.correct ? 'True' : 'False'}\n`;
            }
            content += "\n";
        });
        const blob = new Blob([content], { type: 'text/plain' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'AutoQuest_Questions.txt';
        a.click();
        URL.revokeObjectURL(a.href);
    }

    function generatePrintableContent() {
        let html = `<div class="p-8 bg-white text-black">
                        <h1 class="text-2xl font-bold mb-6">AutoQuest Generated Questions</h1>`;
        lastGeneratedQuestions.forEach((q, i) => {
            html += `<div class="mb-4 break-inside-avoid">
                        <p class="font-bold">Q${i+1}: ${q.text}</p>`;
            if (q.type === 'Multiple Choice') {
                html += '<ul class="list-disc pl-5">';
                q.options.forEach(opt => {
                    html += `<li>${opt.text} ${opt.correct ? '<b>(Correct)</b>' : ''}</li>`;
                });
                html += '</ul>';
            } else if (q.type === 'True/False') {
                html += `<p><b>Answer:</b> ${q.correct ? 'True' : 'False'}</p>`;
            }
            html += `</div>`;
        });
        html += `</div>`;
        return html;
    }
});
