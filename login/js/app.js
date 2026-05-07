(function() {
        'use strict';

        /* ============================================================
           OBJETO DE ESTADO CENTRALIZADO
           ============================================================ */
        const state = {
            theme: 'light', // 'light' | 'dark'
            rememberMe: false,
            isLoggingIn: false,
            savedEmail: '', // email guardado si "recordarme" estaba activo
        };

        /* ============================================================
           REFERENCIAS AL DOM (cache)
           ============================================================ */
        const DOM = {
            html: document.documentElement,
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

        /* ============================================================
           FUNCIONES DE PERSISTENCIA (localStorage)
           ============================================================ */
        function loadState() {
            try {
                const savedTheme = localStorage.getItem('app-theme');
                if (savedTheme === 'dark' || savedTheme === 'light') {
                    state.theme = savedTheme;
                }
                const savedRemember = localStorage.getItem('app-remember-me');
                if (savedRemember === 'true') {
                    state.rememberMe = true;
                    const savedEmail = localStorage.getItem('app-saved-email');
                    if (savedEmail) {
                        state.savedEmail = savedEmail;
                    }
                }
            } catch (e) {
                // localStorage no disponible, usar defaults
            }
        }

        function saveTheme() {
            try {
                localStorage.setItem('app-theme', state.theme);
            } catch (e) { /* silencioso */ }
        }

        function saveRememberMe(email) {
            try {
                localStorage.setItem('app-remember-me', state.rememberMe ? 'true' : 'false');
                if (state.rememberMe && email) {
                    localStorage.setItem('app-saved-email', email);
                } else {
                    localStorage.removeItem('app-saved-email');
                }
            } catch (e) { /* silencioso */ }
        }

        /* ============================================================
           APLICAR TEMA
           ============================================================ */
        function applyTheme() {
            DOM.html.setAttribute('data-theme', state.theme);
            if (state.theme === 'dark') {
                DOM.themeIcon.className = 'fa-solid fa-sun';
                DOM.themeToggle.setAttribute('aria-label', 'Cambiar a tema claro');
                DOM.themeToggle.title = 'Cambiar a tema claro';
            } else {
                DOM.themeIcon.className = 'fa-solid fa-moon';
                DOM.themeToggle.setAttribute('aria-label', 'Cambiar a tema oscuro');
                DOM.themeToggle.title = 'Cambiar a tema oscuro';
            }
            saveTheme();
        }

        function toggleTheme() {
            state.theme = state.theme === 'light' ? 'dark' : 'light';
            applyTheme();
            showToast('info', `Tema ${state.theme === 'dark' ? 'oscuro' : 'claro'} activado`);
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

            // Auto-cerrar después de duration ms
            const autoCloseTimer = setTimeout(() => {
                removeToast(toast);
            }, duration);

            // Cerrar manualmente
            const closeBtn = toast.querySelector('.toast__close');
            closeBtn.addEventListener('click', () => {
                clearTimeout(autoCloseTimer);
                removeToast(toast);
            });

            // Limpiar toasts antiguos si hay más de 4
            const toasts = DOM.toastContainer.querySelectorAll('.toast');
            if (toasts.length > 4) {
                removeToast(toasts[0]);
            }
        }

        function removeToast(toast) {
            if (!toast || toast.classList.contains('toast--exiting')) return;
            toast.classList.add('toast--exiting');
            toast.addEventListener('animationend', () => {
                if (toast.parentNode) {
                    toast.remove();
                }
            }, { once: true });
        }

        function escapeHTML(str) {
            const div = document.createElement('div');
            div.textContent = str;
            return div.innerHTML;
        }

        /* ============================================================
           RENDERIZADO DINÁMICO DEL ESTADO DE CARGA
           ============================================================ */
        function setLoadingState(isLoading) {
            state.isLoggingIn = isLoading;
            if (isLoading) {
                DOM.loginButton.classList.add('btn--loading');
                DOM.loginButton.disabled = true;
                DOM.emailInput.disabled = true;
                DOM.passwordInput.disabled = true;
                DOM.rememberCheckbox.disabled = true;
                DOM.togglePasswordBtn.disabled = true;
            } else {
                DOM.loginButton.classList.remove('btn--loading');
                DOM.loginButton.disabled = false;
                DOM.emailInput.disabled = false;
                DOM.passwordInput.disabled = false;
                DOM.rememberCheckbox.disabled = false;
                DOM.togglePasswordBtn.disabled = false;
            }
        }

        /* ============================================================
           VALIDACIÓN DEL FORMULARIO
           ============================================================ */
        function clearFieldErrors() {
            DOM.emailGroup.classList.remove('form-group--error');
            DOM.passwordGroup.classList.remove('form-group--error');
        }

        function showFieldError(group, errorSpan, message) {
            group.classList.add('form-group--error');
            errorSpan.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> ${escapeHTML(message)}`;
        }

        function validateForm() {
            clearFieldErrors();
            let isValid = true;

            const email = DOM.emailInput.value.trim();
            const password = DOM.passwordInput.value.trim();

            // Validar email
            if (!email) {
                showFieldError(DOM.emailGroup, DOM.emailError, 'El correo electrónico es obligatorio');
                isValid = false;
            } else if (!isValidEmail(email)) {
                showFieldError(DOM.emailGroup, DOM.emailError, 'Ingresa un correo electrónico válido');
                isValid = false;
            }

            // Validar contraseña
            if (!password) {
                showFieldError(DOM.passwordGroup, DOM.passwordError, 'La contraseña es obligatoria');
                isValid = false;
            } else if (password.length < 4) {
                showFieldError(DOM.passwordGroup, DOM.passwordError,
                    'La contraseña debe tener al menos 4 caracteres');
                isValid = false;
            }

            // Enfocar el primer campo con error
            if (!isValid) {
                const firstError = document.querySelector('.form-group--error .form-input');
                if (firstError) firstError.focus();
            }

            return isValid;
        }

        function isValidEmail(email) {
            // Validación simple con HTML5 regex
            return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
        }

        /* ============================================================
           MANEJO DEL LOGIN
           ============================================================ */
        function handleLogin(email, password) {
            // Simular petición asíncrona (1.2 segundos)
            return new Promise((resolve, reject) => {
                setTimeout(() => {
                    if (email === MockData.MOCK_CREDENTIALS.email && password === MockData.MOCK_CREDENTIALS.password) {
                        resolve({ success: true, user: MockData.MOCK_CREDENTIALS });
                    } else {
                        reject({ success: false, message: 'Credenciales inválidas. Intenta con admin@demo.com / demo1234' });
                    }
                }, 1200);
            });
        }

        async function submitLogin(e) {
            e.preventDefault();

            if (!validateForm()) return;

            const email = DOM.emailInput.value.trim();
            const password = DOM.passwordInput.value.trim();
            state.rememberMe = DOM.rememberCheckbox.checked;

            setLoadingState(true);

            try {
                const result = await handleLogin(email, password);
                // Guardar preferencia de "recordarme"
                saveRememberMe(email);
                showToast('success',
                    `¡Bienvenido, ${result.user.displayName}! Serás redirigido al dashboard...`);
                // Simular redirección después de 1.5s
                setTimeout(() => {
                    showToast('info', 'Redirigiendo al panel de control...');
                    // En una app real: window.location.href = '/dashboard';
                }, 1500);
            } catch (error) {
                showToast('error', error.message || 'Error al iniciar sesión');
                // Agitar el formulario
                DOM.loginForm.style.animation = 'shakeError 0.5s ease';
                setTimeout(() => {
                    DOM.loginForm.style.animation = '';
                }, 500);
                // Enfocar el email para reintentar
                DOM.emailInput.focus();
                DOM.emailInput.select();
            } finally {
                setLoadingState(false);
            }
        }

        /* ============================================================
           DELEGACIÓN DE EVENTOS Y CONFIGURACIÓN INICIAL
           ============================================================ */
        function init() {
            // Cargar estado desde localStorage
            loadState();
            applyTheme();

            // Aplicar email guardado si "recordarme" estaba activo
            if (state.rememberMe && state.savedEmail) {
                DOM.emailInput.value = state.savedEmail;
                DOM.rememberCheckbox.checked = true;
            }

            // --- Event Listeners (delegación donde aplique) ---

            // Toggle de tema
            DOM.themeToggle.addEventListener('click', toggleTheme);

            // Toggle visibilidad de contraseña
            DOM.togglePasswordBtn.addEventListener('click', () => {
                const isPassword = DOM.passwordInput.type === 'password';
                DOM.passwordInput.type = isPassword ? 'text' : 'password';
                DOM.togglePasswordIcon.className = isPassword ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
                DOM.togglePasswordBtn.setAttribute('aria-label',
                    isPassword ? 'Ocultar contraseña' : 'Mostrar contraseña');
            });

            // Submit del formulario
            DOM.loginForm.addEventListener('submit', submitLogin);

            // Validación en tiempo real (debounce implícito con input)
            DOM.emailInput.addEventListener('input', () => {
                if (DOM.emailGroup.classList.contains('form-group--error')) {
                    // Limpiar error si el campo empieza a ser válido
                    const email = DOM.emailInput.value.trim();
                    if (email && isValidEmail(email)) {
                        DOM.emailGroup.classList.remove('form-group--error');
                    }
                }
            });

            DOM.passwordInput.addEventListener('input', () => {
                if (DOM.passwordGroup.classList.contains('form-group--error')) {
                    const password = DOM.passwordInput.value.trim();
                    if (password.length >= 4) {
                        DOM.passwordGroup.classList.remove('form-group--error');
                    }
                }
            });

            // Limpiar errores al hacer focus
            DOM.emailInput.addEventListener('focus', () => {
                DOM.emailGroup.classList.remove('form-group--error');
            });
            DOM.passwordInput.addEventListener('focus', () => {
                DOM.passwordGroup.classList.remove('form-group--error');
            });

            // Links simulados
            DOM.forgotPasswordLink.addEventListener('click', (e) => {
                e.preventDefault();
                showToast('warning', 'Funcionalidad de recuperación de contraseña en desarrollo.');
            });

            DOM.registerLink.addEventListener('click', (e) => {
                e.preventDefault();
                showToast('info', 'Página de registro en construcción. Usa admin@demo.com / demo1234');
            });

            // Botones sociales simulados
            DOM.socialButtons.forEach(btn => {
                btn.addEventListener('click', () => {
                    const provider = btn.getAttribute('aria-label') || 'Social';
                    showToast('info',
                        `Inicio de sesión con ${provider.replace('Iniciar sesión con ', '')} no disponible en esta demo.`
                        );
                });
            });

            // Enfocar el campo email al cargar
            if (!state.savedEmail) {
                DOM.emailInput.focus();
            } else {
                DOM.passwordInput.focus();
            }

            console.log('🔐 Login inicializado | Credenciales demo: admin@demo.com / demo1234');
            console.log('💡 Tema actual:', state.theme, '| Recordarme:', state.rememberMe);
        }

        // Arrancar cuando el DOM esté listo
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
        } else {
            init();
        }
    })();