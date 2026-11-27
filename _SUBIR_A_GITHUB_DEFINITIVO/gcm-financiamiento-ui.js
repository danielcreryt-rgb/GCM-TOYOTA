/**
 * GCM AUTOMOTORS — Controlador de Interfaz para Cotizador Compacto y Completo
 * Archivo: gcm-financiamiento-ui.js
 *
 * Conecta el motor matemático único (GCMFinance) con:
 * 1. detalle.html (Cotizador compacto en la ficha del vehículo)
 * 2. financiamiento.html (Simulador financiero completo con desglose y tabla de amortización)
 */

(function (window) {
  'use strict';

  const fmt = (val, decimals = true) =>
    window.GCMFinance ? window.GCMFinance.formatCurrency(val, decimals) : `$${Number(val || 0).toLocaleString('es-MX')} MXN`;

  /**
   * Actualiza el relleno visual de un input[type="range"] con el naranja de GCM.
   * @param {HTMLInputElement} slider
   */
  function updateSliderTrack(slider) {
    if (!slider) return;
    const min = Number(slider.min) || 0;
    const max = Number(slider.max) || 100;
    const val = Number(slider.value) || 0;
    const pct = Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100));
    slider.style.background = `linear-gradient(to right, #FF5722 0%, #FF5722 ${pct}%, #E4E4E7 ${pct}%, #E4E4E7 100%)`;
  }

  /* ==========================================================================
   * A) COTIZADOR COMPACTO — detalle.html
   * ========================================================================== */

  /**
   * Inicializa el cotizador compacto dentro de detalle.html para el automóvil cargado desde Firestore.
   * @param {Object} car - Documento del vehículo obtenido de Firebase Firestore
   */
  function initCompactCalculator(car) {
    if (!window.GCMFinance || !car) return;

    const state = {
      bank: 'bbva',
      downPaymentPct: 20,
      term: 48
    };

    // Referencias DOM del cotizador compacto
    const priceEl = document.getElementById('gcm-compact-price');
    const bankBtns = document.querySelectorAll('[data-gcm-compact-bank]');
    const rateEl = document.getElementById('gcm-compact-rate');
    const scotiaRateEl = document.getElementById('gcm-compact-scotia-rate');
    const bankNameEl = document.getElementById('gcm-compact-bank-label');
    const bankLogoEl = document.getElementById('gcm-compact-bank-logo');
    const lifeNoteEl = document.getElementById('gcm-compact-life-note');
    const engPctEl = document.getElementById('gcm-compact-eng-pct');
    const engMoneyEl = document.getElementById('gcm-compact-eng-money');
    const engSlider = document.getElementById('gcm-compact-eng-slider');
    const pctChips = document.querySelectorAll('[data-gcm-compact-pct]');
    const termBtns = document.querySelectorAll('[data-gcm-compact-term]');
    const monthlyEl = document.getElementById('gcm-compact-monthly');
    const fullQuoteLink = document.getElementById('gcm-compact-full-link');
    const waQuoteLink = document.getElementById('gcm-compact-wa-link');
    const disclaimerEl = document.getElementById('gcm-compact-disclaimer');

    if (!monthlyEl) return;

    function renderCompact() {
      const result = window.GCMFinance.calculate({
        vehicle: car,
        vehiclePrice: car.price,
        brand: car.brand,
        model: car.model,
        year: car.year,
        vehicleId: car.id,
        bank: state.bank,
        downPaymentPct: state.downPaymentPct,
        term: state.term,
        includeWarranty: false
      });

      // 1. Precio del automóvil obtenido de Firebase
      if (priceEl) {
        priceEl.textContent = `${fmt(result.vehicle.price, false)} MXN`;
      }

      // 2. Estado visual de botones de banco
      bankBtns.forEach((btn) => {
        const bId = btn.getAttribute('data-gcm-compact-bank');
        btn.classList.toggle('active', bId === state.bank);
      });

      // 3. Tasa anual correspondiente (Scotiabank baja al 11.00% con >= 40% de enganche)
      if (rateEl) {
        rateEl.textContent = `${result.bank.annualRate.toFixed(2)}%`;
      }
      if (scotiaRateEl) {
        scotiaRateEl.textContent = state.downPaymentPct >= 40 ? '11.00%' : '13.99%';
      }
      if (bankNameEl) {
        bankNameEl.textContent = result.bank.name;
      }
      if (bankLogoEl) {
        bankLogoEl.src = state.bank === 'scotiabank' ? 'scotiabank.png' : 'bbva.png';
        bankLogoEl.alt = result.bank.name;
      }
      if (lifeNoteEl) {
        lifeNoteEl.textContent = `${fmt(result.resumen.seguroVida, false)} MXN`;
      }

      // 4. Enganche ajustable (1% a 80%)
      if (engPctEl) {
        engPctEl.textContent = `${result.downPayment.percentage}%`;
      }
      if (engMoneyEl) {
        engMoneyEl.textContent = `${fmt(result.downPayment.amount, false)} MXN`;
      }
      if (engSlider) {
        engSlider.value = String(state.downPaymentPct);
        updateSliderTrack(engSlider);
      }
      pctChips.forEach((chip) => {
        const chipVal = Number(chip.getAttribute('data-gcm-compact-pct'));
        chip.classList.toggle('active', chipVal === state.downPaymentPct);
      });

      // 5. Plazo seleccionado (12, 18, 24, 36, 48 o 60 meses)
      termBtns.forEach((btn) => {
        const tVal = Number(btn.getAttribute('data-gcm-compact-term'));
        btn.classList.toggle('active', tVal === state.term);
      });

      // 6. Mensualidad estimada destacada (sin seguro de auto agregado)
      if (monthlyEl) {
        monthlyEl.innerHTML = `${fmt(result.resumen.primeraMensualidad, true)} <span class="text-sm font-bold text-zinc-400">MXN / mes</span>`;
      }

      // 7. Botón «Ver cotización completa» con transmisión de parámetros (ID, banco, enganche, plazo)
      const targetUrl = window.GCMFinance.buildFullQuoteUrl({
        carId: car.id,
        bank: state.bank,
        downPaymentPct: state.downPaymentPct,
        term: state.term,
        includeWarranty: false
      });
      if (fullQuoteLink) {
        fullQuoteLink.href = targetUrl;
      }

      // Enlace opcional de WhatsApp con contexto de la simulación rápida
      if (waQuoteLink) {
        const msg =
          `Hola GCM Automotors, me interesa cotizar el ${result.vehicle.displayName} ` +
          `(${fmt(result.vehicle.price, false)} MXN) con ${result.bank.name} ` +
          `(${result.downPayment.percentage}% de enganche a ${result.term} meses, mensualidad estimada sin seguro de auto de ${fmt(result.resumen.primeraMensualidad, true)}).`;
        waQuoteLink.href = `https://wa.me/5216181019601?text=${encodeURIComponent(msg)}`;
      }

      if (disclaimerEl) {
        disclaimerEl.textContent = result.disclaimer;
      }
    }

    // Eventos de banco
    bankBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const selectedBank = btn.getAttribute('data-gcm-compact-bank');
        if (selectedBank === 'bbva' || selectedBank === 'scotiabank') {
          state.bank = selectedBank;
          renderCompact();
        }
      });
    });

    // Evento de slider de enganche
    if (engSlider) {
      engSlider.addEventListener('input', (e) => {
        state.downPaymentPct = Number(e.target.value);
        renderCompact();
      });
    }

    // Chips rápidos de enganche
    pctChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const val = Number(chip.getAttribute('data-gcm-compact-pct'));
        if (Number.isFinite(val)) {
          state.downPaymentPct = val;
          renderCompact();
        }
      });
    });

    // Botones de plazo
    termBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.getAttribute('data-gcm-compact-term'));
        if (window.GCMFinance.CONFIG.allowedTerms.includes(val)) {
          state.term = val;
          renderCompact();
        }
      });
    });

    renderCompact();
  }

  /* ==========================================================================
   * B) COTIZADOR COMPLETO — financiamiento.html
   * ========================================================================== */

  /**
   * Inicializa el simulador financiero completo en financiamiento.html.
   * @param {Object} options
   * @param {Object} [options.db] - Instancia de Firebase Firestore
   */
  async function initFullCalculator(options = {}) {
    if (!window.GCMFinance) return;

    const db = options.db || (window.firebase && window.firebase.apps.length ? window.firebase.firestore() : null);
    const urlParams = window.GCMFinance.parseUrlParams();

    const state = {
      mode: urlParams.carId ? 'vehicle' : 'manual', // 'vehicle' (desde ficha/catálogo) o 'manual'
      carId: urlParams.carId || null,
      vehicleDoc: null,
      inventoryList: [],
      manualPrice: 350000,
      manualBrand: '',
      manualYear: new Date().getFullYear() - 2,
      bank: urlParams.bank || 'bbva',
      downPaymentPct: urlParams.downPaymentPct || 20,
      term: urlParams.term || 48,
      includeWarranty: urlParams.bank === 'scotiabank' ? Boolean(urlParams.includeWarranty) : false,
      tableFilterYear: 'all', // 'all' o 1..5
      isTableExpanded: false,
      loadError: null
    };

    // Referencias DOM en financiamiento.html
    const els = {
      vehicleBanner: document.getElementById('gcm-full-vehicle-banner'),
      vehicleImg: document.getElementById('gcm-full-vehicle-img'),
      vehicleTitle: document.getElementById('gcm-full-vehicle-title'),
      vehicleSub: document.getElementById('gcm-full-vehicle-sub'),
      vehicleBackLink: document.getElementById('gcm-full-back-to-car'),
      switchToManualBtn: document.getElementById('gcm-full-switch-manual'),

      inventorySelect: document.getElementById('gcm-full-car-select'),
      manualInputsWrap: document.getElementById('gcm-full-manual-wrap'),
      manualPriceInput: document.getElementById('gcm-full-price-input'),
      manualBrandSelect: document.getElementById('gcm-full-brand-select'),
      manualYearSelect: document.getElementById('gcm-full-year-select'),
      statusAlert: document.getElementById('gcm-full-status-alert'),
      statusAlertText: document.getElementById('gcm-full-status-text'),

      bankBtns: document.querySelectorAll('[data-gcm-full-bank]'),
      scotiaCardRate: document.getElementById('gcm-full-scotia-card-rate'),
      warrantyBox: document.getElementById('gcm-full-warranty-box'),
      warrantyCheck: document.getElementById('gcm-full-warranty-check'),
      warrantyPriceLabel: document.getElementById('gcm-full-warranty-price'),

      engPctLabel: document.getElementById('gcm-full-eng-pct'),
      engMoneyLabel: document.getElementById('gcm-full-eng-money'),
      engSlider: document.getElementById('gcm-full-eng-slider'),
      engInputPct: document.getElementById('gcm-full-eng-input'),
      engChips: document.querySelectorAll('[data-gcm-full-pct]'),

      termBtns: document.querySelectorAll('[data-gcm-full-term]'),

      // Resultados principales (Hero Card derecha)
      resFirstMonthly: document.getElementById('gcm-res-first-monthly'),
      resLastMonthly: document.getElementById('gcm-res-last-monthly'),
      resBankBadge: document.getElementById('gcm-res-bank-badge'),
      resRate: document.getElementById('gcm-res-rate'),
      resTerm: document.getElementById('gcm-res-term'),
      resInitialOut: document.getElementById('gcm-res-initial-out'),
      resInitialOutSub: document.getElementById('gcm-res-initial-out-sub'),
      resFinancedAmount: document.getElementById('gcm-res-financed-amount'),
      resFinancedSub: document.getElementById('gcm-res-financed-sub'),
      resOpeningTitle: document.getElementById('gcm-res-opening-title'),
      resGrandTotal: document.getElementById('gcm-res-grand-total'),
      resOpeningSub: document.getElementById('gcm-res-opening-sub'),

      // Resumen visual de la cotización ("Tu Plan de un Vistazo")
      bdVehiclePrice: document.getElementById('gcm-bd-vehicle-price'),
      bdDownPayment: document.getElementById('gcm-bd-down-payment'),
      bdDownPaymentPct: document.getElementById('gcm-bd-down-payment-pct'),
      bdFinancedPct: document.getElementById('gcm-bd-financed-pct'),
      bdVisualBar: document.getElementById('gcm-bd-visual-bar'),
      bdVehicleCapital: document.getElementById('gcm-bd-vehicle-capital'),
      bdWarrantyCard: document.getElementById('gcm-bd-warranty-card'),
      bdWarranty: document.getElementById('gcm-bd-warranty'),
      bdWarrantySub: document.getElementById('gcm-bd-warranty-sub'),
      bdLifeTitle: document.getElementById('gcm-bd-life-title'),
      bdLifeInsurance: document.getElementById('gcm-bd-life-insurance'),
      bdLifeLabel: document.getElementById('gcm-bd-life-label'),
      bdAdminCard: document.getElementById('gcm-bd-admin-card'),
      bdAdminFee: document.getElementById('gcm-bd-admin-fee'),
      bdAdminSub: document.getElementById('gcm-bd-admin-sub'),
      bdInitialFinanced: document.getElementById('gcm-bd-initial-financed'),
      bdFinancedFormula: document.getElementById('gcm-bd-financed-formula'),

      bdBlockBTitle: document.getElementById('gcm-bd-block-b-title'),
      bdOpeningCommLabel: document.getElementById('gcm-bd-opening-comm-label'),
      bdOpeningCommission: document.getElementById('gcm-bd-opening-commission'),
      bdScotiaFirstChargeRow: document.getElementById('gcm-bd-scotia-first-charge-row'),
      bdScotiaFirstCharge: document.getElementById('gcm-bd-scotia-first-charge'),
      bdFirstCapital: document.getElementById('gcm-bd-first-capital'),
      bdFirstInterest: document.getElementById('gcm-bd-first-interest'),
      bdFirstVat: document.getElementById('gcm-bd-first-vat'),
      bdTermSummary: document.getElementById('gcm-bd-term-summary'),
      bdFirstMonthly: document.getElementById('gcm-bd-first-monthly'),

      // Comparativa rápida BBVA vs Scotiabank
      cmpBbvaMonthly: document.getElementById('gcm-cmp-bbva-monthly'),
      cmpBbvaTotal: document.getElementById('gcm-cmp-bbva-total'),
      cmpScotiaRate: document.getElementById('gcm-cmp-scotia-rate'),
      cmpScotiaMonthly: document.getElementById('gcm-cmp-scotia-monthly'),
      cmpScotiaTotal: document.getElementById('gcm-cmp-scotia-total'),

      // Desplegable de "Tu Plan de un Vistazo" (Cerrado por defecto)
      togglePlanHeader: document.getElementById('gcm-toggle-plan-header'),
      togglePlanBtn: document.getElementById('gcm-toggle-plan-btn'),
      togglePlanLabel: document.getElementById('gcm-toggle-plan-label'),
      togglePlanIcon: document.getElementById('gcm-toggle-plan-icon'),
      planSectionBody: document.getElementById('gcm-plan-body-container'),

      // Tabla de amortización
      toggleTableBtn: document.getElementById('gcm-toggle-amort-btn'),
      toggleTableLabel: document.getElementById('gcm-toggle-amort-label'),
      toggleTableIcon: document.getElementById('gcm-toggle-amort-icon'),
      amortSectionBody: document.getElementById('gcm-amort-body-container'),
      amortYearTabs: document.getElementById('gcm-amort-year-tabs'),
      amortTbody: document.getElementById('gcm-amort-tbody'),
      amortFootCapital: document.getElementById('gcm-amort-foot-capital'),
      amortFootRenewals: document.getElementById('gcm-amort-foot-renewals'),
      amortFootInterest: document.getElementById('gcm-amort-foot-interest'),
      amortFootVat: document.getElementById('gcm-amort-foot-vat'),
      amortFootTotal: document.getElementById('gcm-amort-foot-total'),
      amortFootBalance: document.getElementById('gcm-amort-foot-balance'),

      // CTA WhatsApp, PDF y Disclaimer
      pdfBtn: document.getElementById('gcm-full-pdf-btn'),
      amortPdfBtn: document.getElementById('gcm-amort-pdf-btn'),
      waApplyBtn: document.getElementById('gcm-full-wa-btn'),
      disclaimerText: document.getElementById('gcm-full-disclaimer')
    };

    if (!els.resFirstMonthly) return;

    // Poblar selector de años para modo manual
    if (els.manualYearSelect) {
      const currentYr = new Date().getFullYear();
      let yrHtml = '';
      for (let y = currentYr + 1; y >= 2012; y--) {
        const selected = y === state.manualYear ? 'selected' : '';
        yrHtml += `<option value="${y}" ${selected}>Modelo ${y}</option>`;
      }
      els.manualYearSelect.innerHTML = yrHtml;
    }

    // 1. Cargar inventario y/o vehículo específico desde Firebase Firestore
    await loadFirestoreData(db, state, els);

    // 2. Configurar listeners de interfaz
    bindFullCalculatorEvents(state, els);

    // 3. Render inicial
    renderFullCalculator(state, els);
  }

  /**
   * Recupera el vehículo por ID (si viene de detalle.html) y la lista de inventario activo desde Firestore.
   */
  async function loadFirestoreData(db, state, els) {
    if (!db) {
      if (state.carId) {
        state.mode = 'manual';
        state.loadError =
          'No fue posible conectar con el inventario en este momento. Se activó el modo de simulación manual.';
      }
      return;
    }

    try {
      // Si viene un ID en la URL, recuperar primero el documento auténtico del vehículo
      if (state.carId) {
        const docSnap = await db.collection('inventory').doc(state.carId).get();
        if (docSnap.exists) {
          const data = docSnap.data();
          data.id = docSnap.id;
          state.vehicleDoc = data;
          state.mode = 'vehicle';
          state.manualPrice = Number(data.price) || 350000;
          state.loadError = null;
        } else {
          state.mode = 'manual';
          state.loadError =
            'El vehículo solicitado ya no se encuentra disponible en el inventario. Puedes seleccionar otro auto del catálogo o realizar una simulación manual.';
        }
      }

      // Cargar catálogo de vehículos activos para el selector rápido
      const snap = await db.collection('inventory').where('isActive', '==', true).get();
      const cars = [];
      snap.forEach((doc) => {
        const c = doc.data();
        c.id = doc.id;
        if (c && Number(c.price) > 0) {
          cars.push(c);
        }
      });

      // Ordenar alfabéticamente por marca y modelo
      cars.sort((a, b) =>
        `${a.brand || ''} ${a.model || ''}`.localeCompare(`${b.brand || ''} ${b.model || ''}`, 'es')
      );
      state.inventoryList = cars;

      // Poblar el <select> de vehículos
      if (els.inventorySelect) {
        const optionsHtml = [
          `<option value="__manual__" ${state.mode === 'manual' ? 'selected' : ''}>Simulación Libre (Ingresar precio manualmente)</option>`,
          ...cars.map((c) => {
            const isSelected = state.mode === 'vehicle' && state.vehicleDoc && state.vehicleDoc.id === c.id;
            const label = `${c.brand || ''} ${c.model || ''} ${c.year || ''} — ${fmt(c.price, false)} MXN`;
            return `<option value="${c.id}" ${isSelected ? 'selected' : ''}>${label}</option>`;
          })
        ].join('');
        els.inventorySelect.innerHTML = optionsHtml;
      }
    } catch (err) {
      console.error('Error al consultar Firebase en financiamiento:', err);
      state.mode = 'manual';
      if (state.carId) {
        state.loadError =
          'Se perdió la conexión con el inventario al recuperar el vehículo. Se activó el modo de simulación manual.';
      }
    }
  }

  /**
   * Vincula todos los controles interactivos del cotizador completo.
   */
  function bindFullCalculatorEvents(state, els) {
    // Selector de vehículo del inventario vs modo manual
    if (els.inventorySelect) {
      els.inventorySelect.addEventListener('change', (e) => {
        const val = e.target.value;
        state.loadError = null;
        if (val === '__manual__') {
          state.mode = 'manual';
          state.vehicleDoc = null;
          state.carId = null;
        } else {
          const found = state.inventoryList.find((c) => c.id === val);
          if (found) {
            state.mode = 'vehicle';
            state.vehicleDoc = found;
            state.carId = found.id;
            state.manualPrice = Number(found.price) || 350000;
          }
        }
        renderFullCalculator(state, els);
      });
    }

    // Botón para cambiar de vehículo fijo a simulación manual
    if (els.switchToManualBtn) {
      els.switchToManualBtn.addEventListener('click', () => {
        if (state.vehicleDoc && state.vehicleDoc.price) {
          state.manualPrice = Number(state.vehicleDoc.price);
          state.manualBrand = state.vehicleDoc.brand || '';
          state.manualYear = Number(state.vehicleDoc.year) || new Date().getFullYear() - 2;
        }
        state.mode = 'manual';
        state.vehicleDoc = null;
        state.carId = null;
        if (els.inventorySelect) {
          els.inventorySelect.value = '__manual__';
        }
        renderFullCalculator(state, els);
      });
    }

    // Inputs de modo manual (Precio, Marca, Año)
    if (els.manualPriceInput) {
      els.manualPriceInput.addEventListener('input', (e) => {
        const raw = String(e.target.value).replace(/[^0-9.]/g, '');
        const num = Number(raw);
        state.manualPrice = Number.isFinite(num) && num >= 0 ? num : 0;
        if (state.mode === 'manual') {
          renderFullCalculator(state, els, { skipPriceInputUpdate: true });
        }
      });
      els.manualPriceInput.addEventListener('blur', () => {
        if (state.manualPrice < 50000) state.manualPrice = 50000;
        renderFullCalculator(state, els);
      });
    }

    if (els.manualBrandSelect) {
      els.manualBrandSelect.addEventListener('change', (e) => {
        state.manualBrand = e.target.value;
        renderFullCalculator(state, els);
      });
    }

    if (els.manualYearSelect) {
      els.manualYearSelect.addEventListener('change', (e) => {
        state.manualYear = Number(e.target.value);
        renderFullCalculator(state, els);
      });
    }

    // Selección de banco (BBVA o Scotiabank)
    els.bankBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const bId = btn.getAttribute('data-gcm-full-bank');
        if (bId === 'bbva' || bId === 'scotiabank') {
          state.bank = bId;
          // La Garantía Extendida en Scotiabank es opcional (no viene seleccionada por defecto)
          if (bId !== 'scotiabank') {
            state.includeWarranty = false;
            if (els.warrantyCheck) els.warrantyCheck.checked = false;
          }
          renderFullCalculator(state, els);
        }
      });
    });

    // Checkbox de Garantía Extendida Scotiabank
    if (els.warrantyCheck) {
      els.warrantyCheck.addEventListener('change', (e) => {
        if (state.bank === 'scotiabank') {
          state.includeWarranty = Boolean(e.target.checked);
        } else {
          state.includeWarranty = false;
          e.target.checked = false;
        }
        renderFullCalculator(state, els);
      });
    }

    // Slider de enganche
    if (els.engSlider) {
      els.engSlider.addEventListener('input', (e) => {
        state.downPaymentPct = Number(e.target.value);
        renderFullCalculator(state, els);
      });
    }

    // Input numérico exacto de % de enganche (20% a 80% de 1 en 1)
    if (els.engInputPct) {
      els.engInputPct.addEventListener('input', (e) => {
        const val = Number(e.target.value);
        if (Number.isFinite(val) && val >= 20 && val <= 80) {
          state.downPaymentPct = Math.round(val);
          renderFullCalculator(state, els, { skipPctInputUpdate: true });
        }
      });
      els.engInputPct.addEventListener('blur', (e) => {
        let val = Math.round(Number(e.target.value));
        if (!Number.isFinite(val) || val < 20) val = 20;
        if (val > 80) val = 80;
        state.downPaymentPct = val;
        renderFullCalculator(state, els);
      });
    }

    // Chips rápidos de enganche
    els.engChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const pct = Number(chip.getAttribute('data-gcm-full-pct'));
        if (Number.isFinite(pct) && pct >= 20 && pct <= 80) {
          state.downPaymentPct = pct;
          renderFullCalculator(state, els);
        }
      });
    });

    // Botones de plazo (12, 18, 24, 36, 48, 60)
    els.termBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = Number(btn.getAttribute('data-gcm-full-term'));
        if (window.GCMFinance.CONFIG.allowedTerms.includes(t)) {
          state.term = t;
          state.tableFilterYear = 'all';
          renderFullCalculator(state, els);
        }
      });
    });

    // Botones de descarga de simulación en PDF (1 clic)
    [els.pdfBtn, els.amortPdfBtn].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener('click', () => downloadSimulationPdf(btn));
    });

    // Botón/cabecera para plegar/desplegar "Tu Plan de un Vistazo" (cerrado por defecto)
    if (els.planSectionBody) {
      const togglePlanFn = () => {
        state.isPlanExpanded = !state.isPlanExpanded;
        els.planSectionBody.classList.toggle('hidden', !state.isPlanExpanded);
        if (els.togglePlanLabel) {
          els.togglePlanLabel.textContent = state.isPlanExpanded ? 'Ocultar desglose' : 'Ver desglose';
        }
        if (els.togglePlanIcon) {
          els.togglePlanIcon.textContent = state.isPlanExpanded ? 'expand_less' : 'expand_more';
        }
      };
      if (els.togglePlanHeader) {
        els.togglePlanHeader.addEventListener('click', togglePlanFn);
      } else if (els.togglePlanBtn) {
        els.togglePlanBtn.addEventListener('click', togglePlanFn);
      }
    }

    // Botón para plegar/desplegar la tabla de mensualidades
    if (els.toggleTableBtn && els.amortSectionBody) {
      els.toggleTableBtn.addEventListener('click', () => {
        state.isTableExpanded = !state.isTableExpanded;
        els.amortSectionBody.classList.toggle('hidden', !state.isTableExpanded);
        if (els.toggleTableLabel) {
          els.toggleTableLabel.textContent = state.isTableExpanded
            ? 'Ocultar tabla de mensualidades'
            : 'Ver tabla de mensualidades';
        }
        if (els.toggleTableIcon) {
          els.toggleTableIcon.textContent = state.isTableExpanded ? 'expand_less' : 'expand_more';
        }
      });
    }
  }

  /**
   * Renderiza todos los paneles, resumen visual, comparativa y tabla de mensualidades en financiamiento.html.
   */
  function renderFullCalculator(state, els, flags = {}) {
    // Mostrar/ocultar alerta de estado si hubo error con un ID de vehículo
    if (els.statusAlert && els.statusAlertText) {
      if (state.loadError) {
        els.statusAlert.classList.remove('hidden');
        els.statusAlertText.textContent = state.loadError;
      } else {
        els.statusAlert.classList.add('hidden');
      }
    }

    // Resolver datos del vehículo según el modo ('vehicle' de Firestore vs 'manual')
    const isVehicleMode = state.mode === 'vehicle' && state.vehicleDoc;
    const activePrice = isVehicleMode ? Number(state.vehicleDoc.price) : Number(state.manualPrice);
    const activeBrand = isVehicleMode ? state.vehicleDoc.brand : state.manualBrand;
    const activeModel = isVehicleMode ? state.vehicleDoc.model : 'Simulación Manual';
    const activeYear = isVehicleMode ? Number(state.vehicleDoc.year) : Number(state.manualYear);

    // Banner del vehículo seleccionado vs controles manuales
    if (els.vehicleBanner) {
      els.vehicleBanner.classList.toggle('hidden', !isVehicleMode);
      if (isVehicleMode) {
        const car = state.vehicleDoc;
        const imgUrl = (car.images && car.images[0]) || car.imageMain || 'portada_financiamiento.jpeg';
        if (els.vehicleImg) els.vehicleImg.src = imgUrl;
        if (els.vehicleTitle) {
          els.vehicleTitle.textContent = `${car.brand || ''} ${car.model || ''} ${car.year || ''}`.trim();
        }
        if (els.vehicleSub) {
          els.vehicleSub.textContent = `Precio de referencia en inventario: ${fmt(car.price, false)} MXN`;
        }
        if (els.vehicleBackLink) {
          els.vehicleBackLink.href = `detalle.html?id=${encodeURIComponent(car.id)}`;
        }
      }
    }

    if (els.manualInputsWrap) {
      els.manualInputsWrap.classList.toggle('hidden', isVehicleMode);
      if (!isVehicleMode && !flags.skipPriceInputUpdate && els.manualPriceInput) {
        els.manualPriceInput.value = activePrice > 0 ? String(activePrice) : '';
      }
    }

    // Ejecutar el motor matemático principal para la selección actual
    const isScotiaActive = state.bank === 'scotiabank';
    if (els.warrantyBox) {
      els.warrantyBox.classList.toggle('hidden', !isScotiaActive);
    }
    if (els.warrantyCheck) {
      els.warrantyCheck.checked = isScotiaActive && Boolean(state.includeWarranty);
    }

    const calcInput = {
      vehicle: isVehicleMode ? state.vehicleDoc : null,
      vehicleId: isVehicleMode ? state.vehicleDoc.id : null,
      vehiclePrice: activePrice,
      brand: activeBrand,
      model: activeModel,
      year: activeYear,
      bank: state.bank,
      downPaymentPct: state.downPaymentPct,
      term: state.term,
      includeWarranty: isScotiaActive && Boolean(state.includeWarranty)
    };

    const result = window.GCMFinance.calculate(calcInput);

    // Ejecutar cálculo espejo para comparativa rápida entre BBVA y Scotiabank bajo los mismos parámetros
    const bbvaComp = window.GCMFinance.calculate({
      ...calcInput,
      bank: 'bbva',
      includeWarranty: false
    });
    const scotiaComp = window.GCMFinance.calculate({
      ...calcInput,
      bank: 'scotiabank',
      includeWarranty: Boolean(state.includeWarranty)
    });

    // Actualizar tarjetas de banco y tasa dinámica de Scotiabank (11% con >= 40% de enganche)
    els.bankBtns.forEach((btn) => {
      const bId = btn.getAttribute('data-gcm-full-bank');
      btn.classList.toggle('active', bId === state.bank);
    });
    const scotiaDynamicRateText = `${scotiaComp.bank.annualRate.toFixed(2)}%`;
    if (els.scotiaCardRate) {
      els.scotiaCardRate.textContent = scotiaDynamicRateText;
    }
    if (els.cmpScotiaRate) {
      els.cmpScotiaRate.textContent = scotiaDynamicRateText;
    }

    // Actualizar controles de enganche (20% a 80% de 1 en 1)
    if (els.engPctLabel) els.engPctLabel.textContent = `${result.downPayment.percentage}%`;
    if (els.engMoneyLabel) els.engMoneyLabel.textContent = `${fmt(result.downPayment.amount, true)} MXN`;
    if (els.engSlider) {
      const clampedSlider = Math.max(
        Number(els.engSlider.min) || 20,
        Math.min(Number(els.engSlider.max) || 80, result.downPayment.percentage)
      );
      els.engSlider.value = String(clampedSlider);
      updateSliderTrack(els.engSlider);
    }
    if (els.engInputPct && !flags.skipPctInputUpdate) {
      els.engInputPct.value = String(result.downPayment.percentage);
    }
    els.engChips.forEach((chip) => {
      const chipPct = Number(chip.getAttribute('data-gcm-full-pct'));
      chip.classList.toggle('active', chipPct === result.downPayment.percentage);
    });

    // Actualizar botones de plazo
    els.termBtns.forEach((btn) => {
      const tVal = Number(btn.getAttribute('data-gcm-full-term'));
      btn.classList.toggle('active', tVal === state.term);
    });

    // Actualizar Hero Card de resultados principales
    const r = result.resumen;
    const isScotia = result.bank.id === 'scotiabank';
    const firstMonthRow = result.schedule[0] || { principal: 0, interest: 0, vatOnInterest: 0, totalPayment: r.primeraMensualidad };

    if (els.resFirstMonthly) {
      els.resFirstMonthly.innerHTML = `${fmt(r.primeraMensualidad, true)} <span class="text-base font-semibold text-zinc-400">MXN / mes</span>`;
    }
    if (els.resBankBadge) {
      els.resBankBadge.textContent = `${result.bank.name} · Tasa Anual ${result.bank.annualRate.toFixed(2)}%`;
    }
    if (els.resRate) {
      els.resRate.textContent = `${result.bank.annualRate.toFixed(2)}% Anual (${result.bank.name})`;
    }
    if (els.resTerm) {
      els.resTerm.textContent = `${result.term} Meses`;
    }
    if (els.resInitialOut) {
      els.resInitialOut.textContent = `${fmt(r.enganche, true)} MXN`;
    }
    if (els.resInitialOutSub) {
      els.resInitialOutSub.textContent = `${r.porcentajeEnganche}% del valor del auto`;
    }
    if (els.resFinancedAmount) {
      els.resFinancedAmount.textContent = `${fmt(r.montoFinanciado, true)} MXN`;
    }
    if (els.resFinancedSub) {
      els.resFinancedSub.textContent = isScotia
        ? r.garantiaExtendida > 0
          ? 'Capital + Garantía $9,860 + Vida $1,700 + Admin $696'
          : 'Capital + Vida $1,700 + Admin $696'
        : 'Capital del auto + Seguro de vida ($5,000)';
    }
    if (els.resOpeningTitle) {
      els.resOpeningTitle.textContent = isScotia
        ? 'Comisión por Apertura · 2.5% + IVA'
        : 'Comisión por Apertura · 3% + IVA';
    }
    if (els.resGrandTotal) {
      els.resGrandTotal.textContent = `${fmt(r.aperturaTotal, true)} MXN`;
    }
    if (els.resOpeningSub) {
      els.resOpeningSub.textContent = isScotia
        ? `Primer pago (apertura + int. + IVA): ${fmt(r.primerCobroSeparado, true)}`
        : `Comisión ${fmt(r.comisionApertura, true)} + IVA ${fmt(r.ivaApertura, true)}`;
    }

    // Actualizar Resumen Visual ("Tu Plan de un Vistazo")
    if (els.bdVehiclePrice) els.bdVehiclePrice.textContent = fmt(r.precioVehiculo, true);
    if (els.bdDownPayment) els.bdDownPayment.textContent = fmt(r.enganche, true);
    if (els.bdDownPaymentPct) els.bdDownPaymentPct.textContent = `(${r.porcentajeEnganche}%)`;
    if (els.bdFinancedPct) els.bdFinancedPct.textContent = `(${Math.max(0, 100 - r.porcentajeEnganche)}%)`;
    if (els.bdVisualBar) els.bdVisualBar.style.width = `${r.porcentajeEnganche}%`;

    // 1. Conceptos incluidos en el Monto a Financiar
    if (els.bdVehicleCapital) els.bdVehicleCapital.textContent = fmt(r.capitalVehiculo, true);

    if (els.bdWarrantyCard) {
      els.bdWarrantyCard.classList.toggle('opacity-50', !isScotia || !r.garantiaExtendida);
    }
    if (els.bdWarranty) {
      els.bdWarranty.textContent = isScotia
        ? r.garantiaExtendida > 0
          ? fmt(r.garantiaExtendida, true)
          : '$0.00 (Opcional)'
        : 'No aplica';
    }
    if (els.bdWarrantySub) {
      els.bdWarrantySub.textContent = isScotia
        ? r.garantiaExtendida > 0
          ? '24 meses o 40,000 km'
          : 'Desactivada'
        : 'Exclusivo Scotiabank';
    }

    if (els.bdLifeTitle) {
      els.bdLifeTitle.textContent = isScotia ? 'Vida con Desempleo' : 'Seguro de Vida';
    }
    if (els.bdLifeInsurance) els.bdLifeInsurance.textContent = fmt(r.seguroVida, true);
    if (els.bdLifeLabel) {
      els.bdLifeLabel.textContent = isScotia ? 'Anual · Scotiabank' : 'Cargo único · BBVA';
    }

    if (els.bdAdminCard) {
      els.bdAdminCard.classList.toggle('opacity-50', !isScotia);
    }
    const adminAmount = Number(r.costoAdministracion ?? r.administracion ?? 696);
    if (els.bdAdminFee) {
      els.bdAdminFee.textContent = isScotia ? fmt(adminAmount, true) : 'No aplica';
    }
    if (els.bdAdminSub) {
      els.bdAdminSub.textContent = isScotia ? 'Anual · Scotiabank' : 'Sin cargo en BBVA';
    }

    if (els.bdInitialFinanced) els.bdInitialFinanced.textContent = fmt(r.montoFinanciado, true);
    if (els.bdFinancedFormula) {
      els.bdFinancedFormula.textContent = isScotia
        ? r.garantiaExtendida > 0
          ? `Capital (${fmt(r.capitalVehiculo, true)}) + Garantía ($9,860.00) + Vida ($1,700.00) + Admin ($696.00)`
          : `Capital (${fmt(r.capitalVehiculo, true)}) + Vida ($1,700.00) + Admin ($696.00)`
        : `Capital (${fmt(r.capitalVehiculo, true)}) + Seguro de vida ($5,000.00)`;
    }

    // 2. Apertura, Primer Pago e Integración de la Mensualidad Estimada
    if (els.bdOpeningCommLabel) {
      els.bdOpeningCommLabel.textContent = `Comisión por apertura · ${result.bank.openingFeePct}% + IVA`;
    }
    if (els.bdOpeningCommission) {
      els.bdOpeningCommission.textContent = fmt(r.aperturaTotal, true);
    }
    if (els.bdScotiaFirstChargeRow) {
      els.bdScotiaFirstChargeRow.classList.toggle('hidden', !isScotia);
    }
    if (els.bdScotiaFirstCharge) {
      els.bdScotiaFirstCharge.textContent = fmt(r.primerCobroSeparado, true);
    }

    const firstVatAmount = Number(firstMonthRow.interestVat ?? firstMonthRow.vatOnInterest ?? 0);
    if (els.bdFirstCapital) {
      els.bdFirstCapital.textContent = fmt(firstMonthRow.principal, true);
    }
    if (els.bdFirstInterest) {
      els.bdFirstInterest.textContent = fmt(firstMonthRow.interest, true);
    }
    if (els.bdFirstVat) {
      els.bdFirstVat.textContent = fmt(firstVatAmount, true);
    }

    if (els.bdTermSummary) els.bdTermSummary.textContent = `${result.term} meses`;
    if (els.bdFirstMonthly) els.bdFirstMonthly.textContent = `${fmt(r.primeraMensualidad, true)} / mes`;

    // Actualizar Comparativa rápida BBVA vs Scotiabank
    if (els.cmpBbvaMonthly) els.cmpBbvaMonthly.textContent = `${fmt(bbvaComp.resumen.primeraMensualidad, true)} / mes`;
    if (els.cmpBbvaTotal) els.cmpBbvaTotal.textContent = 'Apertura 3% + IVA · Vida $5,000';
    if (els.cmpScotiaMonthly) els.cmpScotiaMonthly.textContent = `${fmt(scotiaComp.resumen.primeraMensualidad, true)} / mes`;
    if (els.cmpScotiaTotal) {
      els.cmpScotiaTotal.textContent = state.includeWarranty
        ? 'Garantía $9,860 · Vida $1,700 · Admin $696'
        : 'Apertura 2.5% · Vida $1,700 · Admin $696';
    }

    // Renderizar Tabla General de Mensualidades
    renderAmortizationTable(result, state, els);

    // Actualizar botón de WhatsApp y leyenda legal
    if (els.waApplyBtn) {
      const carLabel = isVehicleMode
        ? `${state.vehicleDoc.brand || ''} ${state.vehicleDoc.model || ''} ${state.vehicleDoc.year || ''}`.trim()
        : `Vehículo de ${fmt(r.precioVehiculo, false)} MXN`;
      const waText =
        `Hola GCM Automotors, realicé una cotización informativa en su sitio web:\n` +
        `• Vehículo: ${carLabel} (${fmt(r.precioVehiculo, false)} MXN)\n` +
        `• Financiera: ${result.bank.name} (Tasa ${result.bank.annualRate.toFixed(2)}%)\n` +
        `• Enganche: ${r.porcentajeEnganche}% (${fmt(r.enganche, true)})\n` +
        `• Capital del auto después del enganche: ${fmt(r.capitalVehiculo, true)}\n` +
        (isScotia ? `• Garantía Extendida (24m o 40,000 km): ${fmt(r.garantiaExtendida, true)}\n` : '') +
        `• ${isScotia ? 'Vida con desempleo (anual)' : 'Seguro de vida'}: ${fmt(r.seguroVida, true)}\n` +
        (isScotia ? `• Administración (anual): ${fmt(adminAmount, true)}\n` : '') +
        `• Monto total a financiar: ${fmt(r.montoFinanciado, true)}\n` +
        `• Comisión por apertura (${result.bank.openingFeePct}% + IVA): ${fmt(r.aperturaTotal, true)}\n` +
        (isScotia ? `• Primer pago (apertura + intereses + IVA): ${fmt(r.primerCobroSeparado, true)}\n` : '') +
        `• Plazo: ${result.term} meses\n` +
        `• Mensualidad Estimada (sin seguro de auto): ${fmt(r.primeraMensualidad, true)}\n` +
        `¿Me pueden brindar asesoría sobre las opciones de financiamiento?`;
      els.waApplyBtn.href = `https://wa.me/5216181019601?text=${encodeURIComponent(waText)}`;
    }

    if (els.disclaimerText) {
      els.disclaimerText.textContent = result.disclaimer;
    }

    // Exponer última simulación en window para inspección y pruebas
    window.__lastGCMFinanceResult = result;
  }

  /**
   * Genera las pestañas por año y las filas sencillas de la tabla de mensualidades (sin columnas de intereses ni sumatorias totales).
   */
  function renderAmortizationTable(result, state, els) {
    if (!els.amortTbody) return;

    const totalYears = Math.ceil(result.term / 12);

    // Pestañas de filtro por año (Todos, Año 1, Año 2...)
    if (els.amortYearTabs) {
      const tabs = [
        { id: 'all', label: `Todos (${result.term} meses)` }
      ];
      for (let y = 1; y <= totalYears; y++) {
        const startM = (y - 1) * 12 + 1;
        const endM = Math.min(y * 12, result.term);
        tabs.push({ id: String(y), label: `Año ${y} (Mes ${startM}-${endM})` });
      }

      els.amortYearTabs.innerHTML = tabs
        .map((t) => {
          const active = String(state.tableFilterYear) === t.id;
          return `<button type="button" data-amort-year="${t.id}" class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            active
              ? 'bg-zinc-900 text-white shadow-sm'
              : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
          }">${t.label}</button>`;
        })
        .join('');

      els.amortYearTabs.querySelectorAll('[data-amort-year]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.tableFilterYear = btn.getAttribute('data-amort-year');
          renderAmortizationTable(result, state, els);
        });
      });
    }

    // Filtrar filas según pestaña seleccionada
    const rows = result.schedule.filter((row) => {
      if (state.tableFilterYear === 'all') return true;
      const yr = Math.ceil(row.month / 12);
      return String(yr) === String(state.tableFilterYear);
    });

    els.amortTbody.innerHTML = rows
      .map((row) => {
        const isLast = row.month === result.term;
        const rowClass = isLast ? 'gcm-final-row' : '';

        return `
          <tr class="${rowClass}">
            <td class="font-bold text-zinc-900">
              <div class="flex items-center gap-1.5">
                <span>Mes ${row.month}</span>
                ${
                  isLast
                    ? '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase">Liquidación</span>'
                    : ''
                }
              </div>
            </td>
            <td class="text-right font-medium text-zinc-800">${fmt(row.initialBalance, true)}</td>
            <td class="text-right font-semibold text-zinc-800">${fmt(row.principal, true)}</td>
            <td class="text-right font-extrabold text-zinc-900 bg-zinc-50/70">${fmt(row.totalPayment, true)}</td>
            <td class="text-right font-bold ${isLast ? 'text-emerald-700' : 'text-zinc-800'}">${fmt(row.endingBalance, true)}</td>
          </tr>
        `;
      })
      .join('');
  }

  /**
   * Carga una imagen local (ej. logogcm.jpeg, logoanca.png) y la convierte a DataURL para jsPDF.
   * @param {string} src
   * @returns {Promise<{dataUrl: string, width: number, height: number} | null>}
   */
  function loadImageAsDataUrl(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
          resolve({
            dataUrl: canvas.toDataURL('image/jpeg', 0.92),
            width: canvas.width,
            height: canvas.height
          });
        } catch (err) {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  /**
   * Genera y descarga el PDF de la cotización actual con:
   * - Logo oficial de GCM Automotors más grande (`logogcm.jpeg`)
   * - Resumen general limpio y amigable (sin totales acumulados ni intereses totales que asusten al cliente)
   * - Aclaración explícita de "Mensualidad estimada sin seguro agregado"
   * - Tabla general simplificada ubicada en la parte inferior del documento
   */
  async function downloadSimulationPdf(triggerBtn) {
    const result = window.__lastGCMFinanceResult;
    if (!result || !result.isValid) {
      alert('Selecciona un vehículo o ingresa un precio válido para generar el PDF.');
      return;
    }
    if (!window.jspdf || !window.jspdf.jsPDF) {
      alert('No se pudo cargar el generador de PDF. Verifica tu conexión e intenta de nuevo.');
      return;
    }

    const originalHtml = triggerBtn ? triggerBtn.innerHTML : '';
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.innerHTML =
        '<span class="material-symbols-outlined text-base animate-spin">progress_activity</span> Generando PDF...';
    }

    try {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const margin = 14;
      const contentW = pageW - margin * 2;

      const [gcmLogo, ancaLogo] = await Promise.all([
        loadImageAsDataUrl('logogcm.jpeg'),
        loadImageAsDataUrl('logoanca.png')
      ]);

      const r = result.resumen;
      const now = new Date();
      const issuedDate = now.toLocaleDateString('es-MX', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
      const issuedTime = now.toLocaleTimeString('es-MX', {
        hour: '2-digit',
        minute: '2-digit'
      });

      // --- 1. Barra superior naranja corporativa y encabezado blanco con logo GCM MÁS GRANDE ---
      doc.setFillColor(255, 87, 34); // #FF5722
      doc.rect(0, 0, pageW, 3.5, 'F');

      doc.setFillColor(255, 255, 255);
      doc.rect(0, 3.5, pageW, 35, 'F');

      if (gcmLogo && gcmLogo.dataUrl) {
        const logoH = 30;
        const logoW = Math.min(72, logoH * (gcmLogo.width / gcmLogo.height));
        doc.addImage(gcmLogo.dataUrl, 'JPEG', margin, 5.5, logoW, logoH);
      } else {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(18);
        doc.setTextColor(255, 87, 34);
        doc.text('//', margin, 20);
        doc.setTextColor(24, 24, 27);
        doc.text('GCM AUTOMOTORS', margin + 8, 20);
      }

      const rightTextX = ancaLogo ? pageW - margin - 20 : pageW - margin;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(176, 47, 0); // #B02F00
      doc.text('COTIZACIÓN INFORMATIVA DE FINANCIAMIENTO', rightTextX, 13, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(82, 82, 91);
      doc.text(`Emitida: ${issuedDate} · ${issuedTime}`, rightTextX, 18.5, { align: 'right' });
      doc.text('Laureano Roncal 207, Zona Centro, Durango, Dgo.', rightTextX, 23, { align: 'right' });
      doc.text('WhatsApp y Atención: (618) 101 9601 · Socio Oficial ANCA', rightTextX, 27.5, { align: 'right' });

      if (ancaLogo && ancaLogo.dataUrl) {
        const ancaH = 15;
        const ancaW = Math.min(18, ancaH * (ancaLogo.width / ancaLogo.height));
        doc.addImage(ancaLogo.dataUrl, 'JPEG', pageW - margin - ancaW, 11.5, ancaW, ancaH);
      }

      doc.setDrawColor(228, 228, 231);
      doc.setLineWidth(0.4);
      doc.line(margin, 39, pageW - margin, 39);

      // --- 2. Tarjeta ejecutiva oscura (#18181B) con resumen general sencillo ---
      const cardY = 43;
      const cardH = 35;
      doc.setFillColor(24, 24, 27); // #18181B
      doc.roundedRect(margin, cardY, contentW, cardH, 3, 3, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(255, 87, 34);
      doc.text(
        `${result.bank.name.toUpperCase()} · TASA ANUAL ${result.bank.annualRate.toFixed(2)}% · PLAZO ${result.term} MESES · SIN SEGURO DE AUTO`,
        margin + 5,
        cardY + 7
      );

      doc.setFontSize(12.5);
      doc.setTextColor(255, 255, 255);
      doc.text(
        `${result.vehicle.displayName}  (${fmt(r.precioVehiculo, false)} MXN)`,
        margin + 5,
        cardY + 14
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(212, 212, 216);
      doc.text(
        `Incluye seguro de vida (${fmt(r.seguroVida, false)} MXN). Mensualidad estimada sin seguro de auto agregado.`,
        margin + 5,
        cardY + 19.5
      );

      // 4 métricas generales dentro de la tarjeta (sin totales acumulados)
      const isScotiaPdf = result.bank.id === 'scotiabank';
      const firstRowPdf = result.schedule[0] || { principal: 0, interest: 0, interestVat: 0, vatOnInterest: 0 };
      const firstRowVatPdf = Number(firstRowPdf.interestVat ?? firstRowPdf.vatOnInterest ?? 0);
      const adminAmountPdf = Number(r.costoAdministracion ?? r.administracion ?? 696);
      const colW = (contentW - 10) / 4;
      const metrics = [
        { label: 'MENSUALIDAD EST. (SIN SEG. AUTO)', val: `${fmt(r.primeraMensualidad, true)}`, highlight: true },
        { label: `ENGANCHE (${r.porcentajeEnganche}%)`, val: `${fmt(r.enganche, true)}`, highlight: false },
        { label: 'MONTO TOTAL A FINANCIAR', val: `${fmt(r.montoFinanciado, true)}`, highlight: false },
        {
          label: `APERTURA (${result.bank.openingFeePct}% + IVA)`,
          val: `${fmt(r.aperturaTotal, true)}`,
          highlight: false
        }
      ];

      metrics.forEach((m, idx) => {
        const mx = margin + 5 + idx * colW;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.3);
        doc.setTextColor(161, 161, 170);
        doc.text(m.label, mx, cardY + 26);

        doc.setFontSize(9.5);
        doc.setTextColor(m.highlight ? 255 : 255, m.highlight ? 87 : 255, m.highlight ? 34 : 255);
        doc.text(m.val, mx, cardY + 31.2);
      });

      // --- 3. Resumen General Sencillo con todos los conceptos reales del monto a financiar y 1er pago ---
      const summaryRows = isScotiaPdf
        ? [
            [
              'Capital del auto después del enganche',
              fmt(r.capitalVehiculo, true),
              `Comisión por apertura · ${result.bank.openingFeePct}% + IVA`,
              fmt(r.aperturaTotal, true)
            ],
            [
              'Garantía Extendida · 24 meses o 40,000 km',
              fmt(r.garantiaExtendida, true),
              'Primer pago · apertura + intereses + IVA',
              fmt(r.primerCobroSeparado, true)
            ],
            [
              'Vida con desempleo · anual',
              fmt(r.seguroVida, true),
              'Capital del primer pago',
              fmt(firstRowPdf.principal, true)
            ],
            [
              'Administración · anual',
              fmt(adminAmountPdf, true),
              'Intereses del 1er pago + IVA (16%)',
              `${fmt(firstRowPdf.interest, true)} + ${fmt(firstRowVatPdf, true)}`
            ],
            [
              'Monto total a financiar',
              fmt(r.montoFinanciado, true),
              'Mensualidad estimada (sin seguro de auto)',
              fmt(r.primeraMensualidad, true)
            ]
          ]
        : [
            [
              'Capital del auto después del enganche',
              fmt(r.capitalVehiculo, true),
              `Comisión por apertura · ${result.bank.openingFeePct}% + IVA`,
              fmt(r.aperturaTotal, true)
            ],
            [
              'Seguro de vida · cargo único (BBVA)',
              fmt(r.seguroVida, true),
              'Capital del primer pago',
              fmt(firstRowPdf.principal, true)
            ],
            [
              'Plazo seleccionado',
              `${result.term} meses (${result.bank.annualRate.toFixed(2)}% anual)`,
              'Intereses del 1er pago + IVA (16%)',
              `${fmt(firstRowPdf.interest, true)} + ${fmt(firstRowVatPdf, true)}`
            ],
            [
              'Monto total a financiar',
              fmt(r.montoFinanciado, true),
              'Mensualidad estimada (sin seguro de auto)',
              fmt(r.primeraMensualidad, true)
            ]
          ];

      doc.autoTable({
        startY: cardY + cardH + 6,
        margin: { left: margin, right: margin },
        head: [[
          { content: 'Resumen del Monto a Financiar', colSpan: 2 },
          { content: 'Condiciones Generales del Plan', colSpan: 2 }
        ]],
        body: summaryRows,
        theme: 'grid',
        styles: {
          fontSize: 8,
          cellPadding: 2.6,
          textColor: [39, 39, 42],
          lineColor: [228, 228, 231],
          lineWidth: 0.2
        },
        headStyles: {
          fillColor: [244, 244, 246],
          textColor: [176, 47, 0],
          fontStyle: 'bold',
          fontSize: 8.2
        },
        columnStyles: {
          0: { cellWidth: contentW * 0.28 },
          1: { cellWidth: contentW * 0.22, halign: 'right', fontStyle: 'bold' },
          2: { cellWidth: contentW * 0.28 },
          3: { cellWidth: contentW * 0.22, halign: 'right', fontStyle: 'bold' }
        },
        didParseCell: (data) => {
          if (data.section === 'body' && data.row.index === summaryRows.length - 1) {
            data.cell.styles.fillColor = [255, 247, 237];
            data.cell.styles.textColor = [176, 47, 0];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      });

      // Cuadro informativo de beneficios y nota de seguro antes de mandar la tabla hacia abajo
      const boxY = doc.lastAutoTable.finalY + 5;
      doc.setFillColor(250, 250, 250);
      doc.setDrawColor(228, 228, 231);
      doc.roundedRect(margin, boxY, contentW, 18, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(176, 47, 0);
      doc.text('NOTAS IMPORTANTES DE TU COTIZACIÓN:', margin + 4, boxY + 5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(63, 63, 70);
      doc.text(
        '• Incluye seguro de vida ($5,000 en BBVA / $1,700 en Scotiabank). Mensualidad SIN seguro de auto agregado.',
        margin + 4,
        boxY + 9.5
      );
      doc.text(
        '• Promoción Especial GCM: Con el 75% de enganche obtienes 3 Meses Sin Intereses (*Aplica restricciones).',
        margin + 4,
        boxY + 13.5
      );
      doc.text(
        '• Beneficio Scotiabank: A partir del 40% de enganche, la tasa anual baja al 11.00%.',
        margin + 4,
        boxY + 17
      );

      // --- 4. Tabla General de Mensualidades Estimadas (ubicada en la parte inferior y simplificada) ---
      const tableHeaderY = boxY + 26;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(24, 24, 27);
      doc.text(
        `Tabla General de Mensualidades Estimadas (${result.term} meses · Sin seguro de auto)`,
        margin,
        tableHeaderY
      );

      const scheduleBody = result.schedule.map((row) => [
        `Mes ${row.month}`,
        fmt(row.initialBalance, true),
        fmt(row.principal, true),
        fmt(row.totalPayment, true),
        fmt(row.endingBalance, true)
      ]);

      doc.autoTable({
        startY: tableHeaderY + 3,
        margin: { left: margin, right: margin, bottom: 20 },
        head: [[
          'No. Mes',
          'Saldo Inicial',
          'Abono a Capital',
          'Mensualidad Estimada (Sin seguro)',
          'Saldo Restante'
        ]],
        body: scheduleBody,
        theme: 'striped',
        styles: {
          fontSize: 7.4,
          cellPadding: 1.9,
          halign: 'right',
          textColor: [39, 39, 42]
        },
        headStyles: {
          fillColor: [24, 24, 27],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          halign: 'right'
        },
        columnStyles: {
          0: { halign: 'left', fontStyle: 'bold' },
          3: { fontStyle: 'bold', textColor: [176, 47, 0] }
        },
        didParseCell: (data) => {
          if (data.section === 'head' && data.column.index === 0) {
            data.cell.styles.halign = 'left';
          }
          if (data.section === 'body') {
            const rowMeta = result.schedule[data.row.index];
            if (rowMeta && rowMeta.month === result.term) {
              data.cell.styles.fillColor = [236, 253, 245];
            }
          }
        }
      });

      // --- 5. Marca de agua diagonal "INFORMATIVO" y pie de página legal en todas las páginas ---
      const totalPages = doc.internal.getNumberOfPages();
      for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p);

        if (typeof doc.saveGraphicsState === 'function' && typeof doc.GState === 'function') {
          doc.saveGraphicsState();
          doc.setGState(new doc.GState({ opacity: 0.08 }));
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(44);
        doc.setTextColor(176, 47, 0);
        doc.text('INFORMATIVO', pageW / 2, pageH / 2 + 12, {
          align: 'center',
          angle: 42
        });
        doc.setFontSize(14);
        doc.text('COTIZACIÓN SIN SEGURO AGREGADO', pageW / 2 + 14, pageH / 2 + 24, {
          align: 'center',
          angle: 42
        });
        if (typeof doc.restoreGraphicsState === 'function' && typeof doc.GState === 'function') {
          doc.restoreGraphicsState();
        }

        doc.setDrawColor(228, 228, 231);
        doc.setLineWidth(0.3);
        doc.line(margin, pageH - 14, pageW - margin, pageH - 14);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.6);
        doc.setTextColor(113, 113, 122);
        const legalLines = doc.splitTextToSize(
          'Simulación informativa de carácter ilustrativo (no es una cotización real ni definitiva). La mensualidad mostrada es estimada SIN seguro agregado. El otorgamiento del crédito, tasa, comisiones y mensualidad final dependen directamente de la institución financiera.',
          contentW - 22
        );
        doc.text(legalLines, margin, pageH - 10);
        doc.setFont('helvetica', 'bold');
        doc.text(`Pág. ${p} / ${totalPages}`, pageW - margin, pageH - 8, { align: 'right' });
      }

      const safeVehicle = (result.vehicle.displayName || 'Vehiculo')
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const fileName = `Cotizacion-GCM-${safeVehicle}-${result.bank.name}-${result.term}m.pdf`;
      doc.save(fileName);
    } catch (err) {
      console.error('Error generando PDF de simulación GCM:', err);
      alert('Ocurrió un error al generar el PDF. Intenta de nuevo.');
    } finally {
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.innerHTML = originalHtml;
      }
    }
  }

  window.GCMFinanceUI = {
    initCompactCalculator,
    initFullCalculator,
    updateSliderTrack,
    downloadSimulationPdf
  };
})(window);
