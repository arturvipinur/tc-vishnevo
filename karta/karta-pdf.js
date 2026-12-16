/* Ленивая выгрузка PDF сохранённых помещений (jsPDF + PT Sans). */
(function () {
  'use strict';
  var loading = null;

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function loadLibs() {
    if (loading) return loading;
    loading = Promise.all([
      loadScript('vendor/jspdf.umd.min.js'),
      fetch('vendor/PTSans-Regular.ttf').then(function (r) { return r.arrayBuffer(); }),
      fetch('vendor/PTSans-Bold.ttf').then(function (r) { return r.arrayBuffer(); })
    ]).then(function (parts) {
      var bufToB64 = function (buf) {
        var bytes = new Uint8Array(buf);
        var bin = '';
        for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return btoa(bin);
      };
      window.__kartaPdfFonts = {
        regular: bufToB64(parts[1]),
        bold: bufToB64(parts[2])
      };
    });
    return loading;
  }

  function todayRu() {
    try {
      return new Date().toLocaleDateString('ru-RU', { timeZone: 'Europe/Moscow' });
    } catch (e) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  window.kartaDownloadSavedPdf = function (rows) {
    if (!rows || !rows.length) return Promise.reject(new Error('empty'));
    return loadLibs().then(function () {
      var jsPDF = window.jspdf.jsPDF;
      var doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      doc.addFileToVFS('PTSans-Regular.ttf', window.__kartaPdfFonts.regular);
      doc.addFileToVFS('PTSans-Bold.ttf', window.__kartaPdfFonts.bold);
      doc.addFont('PTSans-Regular.ttf', 'PTSans', 'normal');
      doc.addFont('PTSans-Bold.ttf', 'PTSans', 'bold');
      doc.setFont('PTSans', 'bold');
      doc.setFontSize(16);
      doc.text('ТЦ Вишнёвый — сохранённые помещения', 14, 18);
      doc.setFont('PTSans', 'normal');
      doc.setFontSize(10);
      doc.text('Дата: ' + todayRu() + ' (МСК)', 14, 26);
      doc.text('Телефон: 8 (4012) 00-00-00 · mail@почта.рф', 14, 32);

      var head = ['Номер', 'Площадь', 'Статус', 'Вход', 'Цена / ставка'];
      var colW = [28, 32, 36, 36, 48];
      var x0 = 14;
      var y = 42;
      doc.setFont('PTSans', 'bold');
      var x = x0;
      head.forEach(function (h, i) {
        doc.text(h, x, y);
        x += colW[i];
      });
      doc.setFont('PTSans', 'normal');
      y += 7;
      rows.forEach(function (row) {
        x = x0;
        row.forEach(function (cell, i) {
          doc.text(String(cell), x, y);
          x += colW[i];
        });
        y += 6;
        if (y > 190) {
          doc.addPage();
          y = 20;
        }
      });
      doc.save('vishnevo-saved-rooms.pdf');
    });
  };
})();