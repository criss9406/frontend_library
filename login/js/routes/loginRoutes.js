const LoginRoutes = (() => {
    'use strict';

    const state = {
        theme: 'light',
        rememberMe: false,
        isLoggingIn: false,
        savedEmail: '',
    };

    let DOM = {};

    /* ============================================================
       UTILIDADES
       ============================================================ */
    function escapeHTML(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    /* ============================================================
       SISTEMA DE TOAST NOTIFICATIONS
       ============================================================ */
    function showToast(type, message, duration = 3500) {
        const icons = {
            success: 'fa-circle-check',
            error: 'fa-circle-xmark',
            warning: 'fa-triangle-exclamation',
            info: 'fa-circle-info',
        };

        const toast = document.createElement('div');
        toast.className = `toast toast--${type}`;
        toast.setAttribute('role', 'alert');
        toast.innerHTML = `
            <i class="fa-solid ${icons[type] || icons.info} toast__icon" aria-hidden="true"></i>
            <span class="toast__content">${escapeHTML(message)}</span>
            <button class="toast__close" aria-label="Cerrar notificación">
                <i class="fa-solid fa-xmark"></i>
            </button>
        `;

        DOM.toastContainer.appendChild(toast);

        const autoCloseTimer = setTimeout(() => removeToast(toast), duration);

        toast.querySelector('.toast__close').addEventListener('click', () => {
            clearTimeout(autoCloseTimer);
            removeToast(toast);
        });

        const toasts = DOM.toastContainer.querySelectorAll('.toast');
        if (toasts.length > 4) removeToast(toasts[0]);
    }

    function removeToast(toast) {
        if (!toast || toast.classList.contains('toast--exiting')) return;
        toast.classList.add('toast--exiting');
        toast.addEventListener('animationend', () => {
            if (toast.parentNode) toast.remove();
        }, { once: true });
    }

    /* ============================================================
       GESTIÓN DE TEMA
       ============================================================ */
    function applyTheme() {
        document.documentElement.setAttribute('data-theme', state.theme);
        if (state.theme === 'dark') {
            DOM.themeIcon.className = 'fa-solid fa-sun';
            DOM.themeToggle.setAttribute('aria-label', 'Cambiar a tema claro');
            DOM.themeToggle.title = 'Cambiar a tema claro';
        } else {
            DOM.themeIcon.className = 'fa-solid fa-moon';
            DOM.themeToggle.setAttribute('aria-label', 'Cambiar a tema oscuro');
            DOM.themeToggle.title = 'Cambiar a tema oscuro';
        }
        LoginService.saveTheme(state.theme);
    }

    function toggleTheme() {
        state.theme = state.theme === 'light' ? 'dark' : 'light';
        applyTheme();
        showToast('info', `Tema ${state.theme === 'dark' ? 'oscuro' : 'claro'} activado`);
    }

    /* ============================================================
       ESTADO DE CARGA
       ============================================================ */
    function setLoadingState(isLoading) {
        state.isLoggingIn = isLoading;
        DOM.loginButton.classList.toggle('btn--loading', isLoading);
        DOM.loginButton.disabled = isLoading;
        DOM.emailInput.disabled = isLoading;
        DOM.passwordInput.disabled = isLoading;
        DOM.rememberCheckbox.disabled = isLoading;
        DOM.togglePasswordBtn.disabled = isLoading;
    }

    /* ============================================================
       VALIDACIÓN Y ERRORES DE CAMPOS
       ============================================================ */
    function clearFieldErrors() {
        DOM.emailGroup.classList.remove('form-group--error');
        DOM.passwordGroup.classList.remove('form-group--error');
    }

    function showFieldError(group, errorSpan, message) {
        group.classList.add('form-group--error');
        errorSpan.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> ${escapeHTML(message)}`;
    }

    function validateAndShowErrors() {
        clearFieldErrors();
        const email = DOM.emailInput.value.trim();
        const password = DOM.passwordInput.value.trim();
        const errors = LoginService.validateForm(email, password);

        if (errors.email) showFieldError(DOM.emailGroup, DOM.emailError, errors.email);
        if (errors.password) showFieldError(DOM.passwordGroup, DOM.passwordError, errors.password);

        if (Object.keys(errors).length > 0) {
            const firstError = document.querySelector('.form-group--error .form-input');
            if (firstError) firstError.focus();
            return false;
        }
        return true;
    }

    /* ============================================================
       MANEJO DEL LOGIN
       ============================================================ */
    async function submitLogin(e) {
        e.preventDefault();
        if (!validateAndShowErrors()) return;

        const email = DOM.emailInput.value.trim();
        const password = DOM.passwordInput.value.trim();
        state.rememberMe = DOM.rememberCheckbox.checked;

        setLoadingState(true);
        try {
            const result = await LoginService.authenticateUser(email, password);
            LoginService.saveEmailPreference(state.rememberMe, email);
            showToast('success', `¡Bienvenido, ${result.user.displayName}! Serás redirigido al dashboard...`);
            setTimeout(() => showToast('info', 'Redirigiendo al panel de control...'), 1500);
        } catch (error) {
            showToast('error', error.message || 'Error al iniciar sesión');
            DOM.loginForm.style.animation = 'shakeError 0.5s ease';
            setTimeout(() => { DOM.loginForm.style.animation = ''; }, 500);
            DOM.emailInput.focus();
            DOM.emailInput.select();
        } finally {
            setLoadingState(false);
        }
    }

    /* ============================================================
       CACHE DE REFERENCIAS AL DOM
       ============================================================ */
    function cacheDOMRefs() {
        DOM = {
            themeToggle: document.getElementById('themeToggle'),
            themeIcon: document.getElementById('themeIcon'),
            loginForm: document.getElementById('loginForm'),
            emailInput: document.getElementById('emailInput'),
            passwordInput: document.getElementById('passwordInput'),
            emailGroup: document.getElementById('emailGroup'),
            passwordGroup: document.getElementById('passwordGroup'),
            emailError: document.getElementById('emailError'),
            passwordError: document.getElementById('passwordError'),
            rememberCheckbox: document.getElementById('rememberCheckbox'),
            loginButton: document.getElementById('loginButton'),
            togglePasswordBtn: document.getElementById('togglePasswordBtn'),
            togglePasswordIcon: document.getElementById('togglePasswordIcon'),
            forgotPasswordLink: document.getElementById('forgotPasswordLink'),
            registerLink: document.getElementById('registerLink'),
            toastContainer: document.getElementById('toastContainer'),
            socialButtons: document.querySelectorAll('.btn:not(.btn-primary)'),
        };
    }

    /* ============================================================
       EVENT LISTENERS
       ============================================================ */
    function setupEventListeners() {
        DOM.themeToggle.addEventListener('click', toggleTheme);

        DOM.togglePasswordBtn.addEventListener('click', () => {
            const isPassword = DOM.passwordInput.type === 'password';
            DOM.passwordInput.type = isPassword ? 'text' : 'password';
            DOM.togglePasswordIcon.className = isPassword ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
            DOM.togglePasswordBtn.setAttribute('aria-label', isPassword ? 'Ocultar contraseña' : 'Mostrar contraseña');
        });

        DOM.loginForm.addEventListener('submit', submitLogin);

        DOM.emailInput.addEventListener('input', () => {
            if (DOM.emailGroup.classList.contains('form-group--error')) {
                const email = DOM.emailInput.value.trim();
                if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                    DOM.emailGroup.classList.remove('form-group--error');
                }
            }
        });

        DOM.passwordInput.addEventListener('input', () => {
            if (DOM.passwordGroup.classList.contains('form-group--error')) {
                if (DOM.passwordInput.value.trim().length >= 4) {
                    DOM.passwordGroup.classList.remove('form-group--error');
                }
            }
        });

        DOM.emailInput.addEventListener('focus', () => DOM.emailGroup.classList.remove('form-group--error'));
        DOM.passwordInput.addEventListener('focus', () => DOM.passwordGroup.classList.remove('form-group--error'));

        DOM.forgotPasswordLink.addEventListener('click', (e) => {
            e.preventDefault();
            showToast('warning', 'Funcionalidad de recuperación de contraseña en desarrollo.');
        });

        DOM.registerLink.addEventListener('click', (e) => {
            e.preventDefault();
            showToast('info', 'Página de registro en construcción. Usa admin@demo.com / demo1234');
        });

        DOM.socialButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const provider = btn.getAttribute('aria-label') || 'Social';
                showToast('info', `Inicio de sesión con ${provider.replace('Iniciar sesión con ', '')} no disponible en esta demo.`);
            });
        });
    }

    /* ============================================================
       CARGA DE VISTA (fetch del template)
       ============================================================ */
    async function loadLoginView() {
        const prefs = LoginService.loadPreferences();
        state.theme = prefs.theme;
        state.rememberMe = prefs.rememberMe;
        state.savedEmail = prefs.savedEmail;

        document.documentElement.setAttribute('data-theme', state.theme);

        // Cachear los elementos permanentes del DOM (fuera del template)
        DOM.themeToggle = document.getElementById('themeToggle');
        DOM.themeIcon = document.getElementById('themeIcon');
        DOM.toastContainer = document.getElementById('toastContainer');

        const mainContent = document.getElementById('mainContent');
        const response = await fetch('templates/login-form.html');
        const html = await response.text();
        mainContent.innerHTML = html;

        cacheDOMRefs();
        applyTheme();

        if (state.rememberMe && state.savedEmail) {
            DOM.emailInput.value = state.savedEmail;
            DOM.rememberCheckbox.checked = true;
        }

        setupEventListeners();

        if (!state.savedEmail) {
            DOM.emailInput.focus();
        } else {
            DOM.passwordInput.focus();
        }

        console.log('🔐 Login inicializado | Credenciales demo: admin@demo.com / demo1234');
        console.log('💡 Tema actual:', state.theme, '| Recordarme:', state.rememberMe);
    }

    return { loadLoginView };
})();
