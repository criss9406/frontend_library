(function () {
    'use strict';

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => LoginRoutes.loadLoginView());
    } else {
        LoginRoutes.loadLoginView();
    }
})();
