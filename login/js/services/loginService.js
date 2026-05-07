const LoginService = (() => {
    'use strict';

    function isValidEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }

    function validateForm(email, password) {
        const errors = {};
        if (!email) {
            errors.email = 'El correo electrónico es obligatorio';
        } else if (!isValidEmail(email)) {
            errors.email = 'Ingresa un correo electrónico válido';
        }
        if (!password) {
            errors.password = 'La contraseña es obligatoria';
        } else if (password.length < 4) {
            errors.password = 'La contraseña debe tener al menos 4 caracteres';
        }
        return errors;
    }

    function authenticateUser(email, password) {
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

    function loadPreferences() {
        const prefs = { theme: 'light', rememberMe: false, savedEmail: '' };
        try {
            const savedTheme = localStorage.getItem('app-theme');
            if (savedTheme === 'dark' || savedTheme === 'light') prefs.theme = savedTheme;
            if (localStorage.getItem('app-remember-me') === 'true') {
                prefs.rememberMe = true;
                prefs.savedEmail = localStorage.getItem('app-saved-email') || '';
            }
        } catch (e) { /* localStorage no disponible */ }
        return prefs;
    }

    function saveTheme(theme) {
        try { localStorage.setItem('app-theme', theme); } catch (e) {}
    }

    function saveEmailPreference(rememberMe, email) {
        try {
            localStorage.setItem('app-remember-me', rememberMe ? 'true' : 'false');
            if (rememberMe && email) {
                localStorage.setItem('app-saved-email', email);
            } else {
                localStorage.removeItem('app-saved-email');
            }
        } catch (e) {}
    }

    return { validateForm, authenticateUser, loadPreferences, saveTheme, saveEmailPreference };
})();
