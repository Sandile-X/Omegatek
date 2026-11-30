/**
 * ui.js — shared UI bindings (newsletter signup).
 * Customer accounts and the online store were removed in the 2026 overhaul.
 */
import { subscribeNewsletter } from './api.js';

export function bindNewsletterForm(options = {}) {
    const {
        formSelector = '#newsletterForm',
        emailSelector = '#newsletterEmail',
        messageSelector = '#newsletterMessage',
        submitSelector = 'input[type="submit"], button[type="submit"]',
        loadingLabel = 'Subscribing...',
        idleLabel = null
    } = options;

    const newsletterForm = document.querySelector(formSelector);
    if (!newsletterForm || newsletterForm.dataset.bound === 'true') {
        return;
    }

    newsletterForm.dataset.bound = 'true';
    newsletterForm.addEventListener('submit', async (event) => {
        event.preventDefault();

        const emailInput = document.querySelector(emailSelector);
        const message = document.querySelector(messageSelector);
        const submitButton = newsletterForm.querySelector(submitSelector);

        if (!emailInput || !message || !submitButton) {
            return;
        }

        const defaultIdleLabel = idleLabel || (submitButton.tagName === 'BUTTON'
            ? submitButton.textContent.trim()
            : submitButton.value);

        submitButton.disabled = true;
        if (submitButton.tagName === 'BUTTON') {
            submitButton.textContent = loadingLabel;
        } else {
            submitButton.value = loadingLabel;
        }

        try {
            const result = await subscribeNewsletter({ email: emailInput.value, name: '' });
            message.style.display = 'block';

            if (result.success) {
                message.style.color = '#28a745';
                message.textContent = result.message;
                newsletterForm.reset();
            } else {
                message.style.color = '#dc3545';
                message.textContent = result.message;
            }
        } catch {
            message.style.display = 'block';
            message.style.color = '#dc3545';
            message.textContent = 'Server error. Please try again later.';
        } finally {
            submitButton.disabled = false;
            if (submitButton.tagName === 'BUTTON') {
                submitButton.textContent = defaultIdleLabel;
            } else {
                submitButton.value = defaultIdleLabel;
            }
            setTimeout(() => {
                message.style.display = 'none';
            }, 5000);
        }
    });
}
