(function () {
  'use strict';

  const trigger = document.getElementById('qrAccessHubTrigger');
  const modal = document.getElementById('qrAccessHubModal');
  if (!trigger || !modal) return;

  const fechar = () => {
    modal.hidden = true;
    document.body.classList.remove('qr-access-hub-open');
  };

  const abrir = () => {
    modal.hidden = false;
    document.body.classList.add('qr-access-hub-open');
    const primeiro = modal.querySelector('.qr-access-hub-option');
    if (primeiro) setTimeout(() => primeiro.focus(), 0);
  };

  trigger.addEventListener('click', abrir);
  modal.addEventListener('click', (event) => {
    if (event.target.closest('[data-qr-hub-close]')) fechar();
  });

  // Os botões internos continuam usando os IDs já esperados pelos fluxos existentes.
  modal.querySelectorAll('#qrLoginTrigger, #mobileAccessTrigger').forEach((button) => {
    button.addEventListener('click', fechar);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !modal.hidden) fechar();
  });
})();
