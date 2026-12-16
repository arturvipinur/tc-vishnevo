/* Подсказка driver.js при первом визите. */
(function () {
  'use strict';
  var KEY = 'vishnevo-karta-tour-v1';
  var CSS_ID = 'karta-driver-css';

  function loadCss() {
    if (document.getElementById(CSS_ID)) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var l = document.createElement('link');
      l.id = CSS_ID;
      l.rel = 'stylesheet';
      l.href = 'vendor/driver.css';
      l.onload = resolve;
      l.onerror = reject;
      document.head.appendChild(l);
    });
  }

  function loadJs() {
    if (window.driver && window.driver.js && window.driver.js.driver) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'vendor/driver.js.iife.js';
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function steps() {
    return [
      {
        element: '#kt-q',
        popover: {
          title: 'Поиск',
          description: 'Введите номер или название. Опечатки допускаются.',
          side: 'bottom'
        }
      },
      {
        element: '#kt-list',
        popover: {
          title: 'Список помещений',
          description: 'Нажмите на строку — помещение подсветится на схеме и откроется карточка.',
          side: 'right'
        }
      },
      {
        element: '#kt-list .kt-star',
        popover: {
          title: 'Сохранить',
          description: 'Звёздочка у строки добавляет помещение в сравнение, печать и PDF.',
          side: 'right'
        }
      },
      {
        element: '#kt-view-3d:not([hidden])',
        popover: {
          title: 'Вид 2D / 3D',
          description: 'Переключите режим схемы. В 3D: левая кнопка — поворот, правая — сдвиг, колёсико — зум.',
          side: 'bottom'
        }
      },
      {
        element: '#kt-viewport',
        popover: {
          title: 'Движение по схеме',
          description: 'Зажмите и тащите план. На телефоне — двумя пальцами приближайте.',
          side: 'left'
        }
      }
    ];
  }

  function runTour(force) {
    return loadCss().then(loadJs).then(function () {
      var drv = window.driver.js.driver({
        showProgress: true,
        progressText: '{{current}} из {{total}}',
        nextBtnText: 'Далее',
        prevBtnText: 'Назад',
        doneBtnText: 'Готово',
        showButtons: ['next', 'previous', 'close'],
        steps: steps(),
        onDestroyed: function () {
          if (!force) try { localStorage.setItem(KEY, '1'); } catch (e) { /* */ }
        }
      });
      drv.drive();
    });
  }

  function maybeAuto() {
    var qs = new URLSearchParams(location.search);
    if (qs.get('popup') || qs.get('room')) return;
    try {
      if (localStorage.getItem(KEY)) return;
    } catch (e) { return; }
    window.addEventListener('karta:ready', function () {
      setTimeout(function () { runTour(false); }, 600);
    }, { once: true });
  }

  window.kartaStartTour = function () { return runTour(true); };

  maybeAuto();
  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.getElementById('kt-help');
    if (btn) btn.addEventListener('click', function () { runTour(true); });
  });
})();