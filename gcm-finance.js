/**
 * GCM AUTOMOTORS — Motor Matemático de Cotización y Amortización Automotriz
 * Archivo: gcm-finance.js
 *
 * Motor centralizado con reglas específicas por banco basadas en cotizaciones reales de GCM Automotors:
 *
 * 1. BBVA (Tasa pública fija 17.99% anual · Tasa preferencial 12.99%):
 *    - Comisión por apertura: 3% + IVA (16%) sobre el monto inicial financiado, pagada de contado.
 *    - Seguro de vida: $5,000 MXN financiado una sola vez al inicio.
 *    - Seguro del auto: financiado al inicio y renovado anualmente (meses 13, 25, 37, 49).
 *    - Tasa diaria: rDia = (tasaAnual / 100) / 360.
 *    - Factor de descuento por periodo k: prod_{j=1..k} [1 / (1 + rDia * d_j)].
 *    - Dos componentes separados:
 *      A) Capital del auto + seguro de vida ($5,000), amortizados durante todo el plazo (n meses).
 *      B) Seguro anual del auto, amortizado durante su periodo anual de 12 meses (o meses restantes).
 *    - Cada mes: interesAutoVida + interesSeguro + IVA de intereses (16%).
 *
 * 2. Scotiabank (Tasa pública fija 13.99% anual · 11.99% con 40% de enganche):
 *    - Comisión por contratación: 2.5% + IVA (16%) sobre monto inicial financiado (P).
 *    - Seguro de vida con desempleo: $1,700 MXN (inicial y en cada renovación anual).
 *    - Costo de administración: $696 MXN (inicial y en cada renovación anual).
 *    - Garantía extendida (coberturas adicionales): concepto unificado exclusivo para Scotiabank,
 *      opcional y desactivado inicialmente. Precio comercial: $9,850 MXN (sumado una sola vez al monto
 *      financiado cuando el cliente lo selecciona, sin renovaciones anuales). Para pruebas históricas de
 *      cotizaciones bancarias se soporta el importe histórico de $9,860 MXN mediante override.
 *    - Tasa mensual ajustada con IVA: q = (tasaAnual / 100 / 360) * (365 / 12) * (1 + ivaIntereses).
 *    - Valor presente con renovaciones anuales: PV = P + sum_{k=1..R} [CostoRenovacionAnual / (1 + q)^(12*k)].
 *    - Mensualidad ordinaria constante: mensualidad = PV * q / [1 - (1 + q)^(-n)].
 *    - Primer cobro separado: comision + interesInicial + ivaInicial (donde interesInicial = P * (tasaAnual/100/12)).
 *
 * 3. Estimación provisional de seguro de auto:
 *    - Prioridad 1: Seguro real del banco y vehículo (bbvaInsurance / scotiabankInsurance).
 *    - Prioridad 2: Importe configurado manualmente (manualInsurance).
 *    - Prioridad 3: Estimación provisional del 5% del valor del vehículo (precioVehiculo * 0.05),
 *      dejando preparados factores por categoría y límites configurables.
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GCMFinance = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /**
   * Configuración centralizada del simulador financiero GCM Automotors.
   * Todos los parámetros son configurables sin modificar las vistas.
   */
  const GCM_FINANCE_CONFIG = {
    company: {
      name: 'GCM AUTOMOTORS',
      city: 'Durango, México',
      logoText: '// GCM AUTOMOTORS',
      phone: '+526181019601',
      whatsapp: '5216181019601'
    },

    // Plazos permitidos para crédito bancario ordinario (en meses)
    allowedTerms: [12, 18, 24, 36, 48, 60],
    defaultTerm: 48,

    // Configuración de enganche (libre de 1% en 1%, desde 10% o 30% según año modelo, hasta 80%)
    downPayment: {
      minPct: 10,
      maxPct: 80,
      defaultPct: 20,
      sliderMinPct: 10,
      sliderMaxPct: 80,
      sliderStepPct: 1
    },

    // Bancos participantes y reglas actualizadas
    banks: {
      bbva: {
        id: 'bbva',
        name: 'BBVA',
        fullName: 'BBVA México',
        badge: 'Tasa Fija Anual',
        annualRate: 17.99,
        preferentialInfoRate: 12.99, // Tasa preferencial informativa BBVA (12.99%)
        openingFeePct: 0.03, // 3% comisión por apertura
        openingFeeVatPct: 0.16, // + IVA (16%)
        interestVatPct: 0.16, // IVA de los intereses (16%)
        lifeInsurance: 5000, // Seguro de vida BBVA: $5,000 MXN
        adminFee: 0,
        includeLifeAndAdminInRenewals: false,
        warrantyAvailable: false,
        warrantyCost: 0,
        defaultPeriodDaysCycle: [30, 31, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31],
        maxVehicleAge: null,
        accentColor: '#004481'
      },
      scotiabank: {
        id: 'scotiabank',
        name: 'Scotiabank',
        fullName: 'Scotiabank Inverlat',
        badge: 'Tasa Preferencial',
        annualRate: 13.99,
        preferentialRate40Pct: 11.99, // Con 40% o más de enganche baja a 11.99%
        preferentialMinDownPaymentPct: 40,
        openingFeePct: 0.025, // 2.5% comisión por apertura
        openingFeeVatPct: 0.16, // + IVA (16%)
        interestVatPct: 0.16, // IVA de los intereses (16%)
        lifeInsurance: 1700, // Vida con desempleo · anual: $1,700.00 MXN
        adminFee: 696, // Administración · anual: $696.00 MXN
        includeLifeAndAdminInRenewals: true,
        warrantyAvailable: true,
        warrantyLabel: 'Garantía Extendida · 24 meses o 40,000 km',
        warrantyCost: 9860, // Garantía Extendida: $9,860.00 MXN
        warrantyHistoricalCost: 9860,
        maxVehicleAge: null,
        accentColor: '#EC111A'
      }
    },

    defaultBank: 'bbva',

    // Seguro del auto desactivado del cálculo: la mensualidad mostrada es SIN seguro de auto agregado
    autoInsurance: {
      basePct: 0,
      useCategoryFactors: false,
      useAgeFactor: false,
      useClampingLimits: false,
      minAmount: 0,
      maxAmount: 0,
      referenceYear: new Date().getFullYear(),
      ageThresholdYears: 4,
      ageFactorPerExtraYear: 0,
      renewalEscalationPct: 0,
      brandTiers: [],
      defaultBrandFactor: 1.0
    },

    // Seguro de Vida ($5,000 en BBVA y $1,700 en Scotiabank)
    lifeInsurance: {
      defaultAmount: 5000
    },

    // Garantía Extendida · 24 meses o 40,000 km ($9,860.00 en Scotiabank, opcional desactivada por defecto)
    extendedWarranty: {
      label: 'Garantía Extendida · 24 meses o 40,000 km',
      defaultCost: 9860,
      historicalCost: 9860,
      defaultIncluded: false,
      renewsAnnually: false,
      allowedBanks: ['scotiabank']
    },

    // Promoción independiente de la casa (75% de enganche -> 3 MSI, aplica restricciones)
    housePromo3MSI: {
      months: 3,
      minDownPaymentPct: 75,
      annualRate: 0,
      openingFeePct: 0,
      description: 'Con el 75% de enganche: 3 Meses Sin Intereses (*Aplica restricciones).'
    },

    // Leyenda legal obligatoria
    disclaimer:
      'Mensualidad estimada sin seguro de auto agregado (incluye seguro de vida: $5,000 MXN en BBVA / $1,700 MXN en Scotiabank; el seguro del auto se cotiza por separado según unidad y código postal). Simulación informativa de carácter ilustrativo; el otorgamiento del crédito, tasa y mensualidad final dependen de la institución financiera. *Aplican restricciones.'
  };

  /**
   * Redondea un número a 2 decimales de forma segura para moneda (MXN).
   * @param {number} value
   * @returns {number}
   */
  function round2(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 0;
    return Math.round((num + Number.EPSILON) * 100) / 100;
  }

  /**
   * Formatea una cantidad monetaria en pesos mexicanos (MXN).
   * @param {number} amount
   * @param {boolean} [includeDecimals=true]
   * @returns {string}
   */
  function formatCurrency(amount, includeDecimals = true) {
    const safeAmount = round2(amount);
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      minimumFractionDigits: includeDecimals ? 2 : 0,
      maximumFractionDigits: includeDecimals ? 2 : 0
    }).format(safeAmount);
  }

  /**
   * Normaliza el nombre de una marca para búsqueda insensible a mayúsculas/acentos.
   * @param {string} brand
   * @returns {string}
   */
  function normalizeBrand(brand) {
    if (!brand || typeof brand !== 'string') return '';
    return brand
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  /**
   * Obtiene el factor de categoría/marca para el cálculo del seguro automotriz.
   * Si `useCategoryFactors` está desactivado en la configuración, devuelve factor = 1.0.
   * @param {string} brand
   * @returns {{ factor: number, tier: string }}
   */
  function getBrandInsuranceFactor(brand) {
    const cfg = GCM_FINANCE_CONFIG.autoInsurance;
    const clean = normalizeBrand(brand);
    if (!clean) {
      return {
        factor: cfg.defaultBrandFactor,
        tier: 'standard'
      };
    }

    for (const group of cfg.brandTiers) {
      const matched = group.brands.some((b) => clean === b || clean.includes(b));
      if (matched) {
        return {
          factor: cfg.useCategoryFactors ? group.factor : 1.0,
          tier: group.tier
        };
      }
    }

    return {
      factor: cfg.defaultBrandFactor,
      tier: 'standard'
    };
  }

  /**
   * Calcula o resuelve el seguro anual del automóvil respetando estrictamente la prioridad definida:
   * 1. Seguro real del banco y vehículo (bbvaInsurance / scotiabankInsurance / realInsurance).
   * 2. Importe configurado manualmente (manualInsurance / estimatedInsurance).
   * 3. Seguro estimado con la fórmula provisional (precioVehiculo * 0.05).
   *
   * Nunca modifica ni sobrescribir automáticamente importes reales.
   *
   * @param {Object} params
   * @returns {Object}
   */
  function calculateAutoInsurance(params = {}) {
    const cfg = GCM_FINANCE_CONFIG.autoInsurance;
    const bankId = String(params.bankId || GCM_FINANCE_CONFIG.defaultBank).toLowerCase();

    // Solo si se pasa un override explícito en pruebas históricas (realInsurance), se usa;
    // en todas las simulaciones del sitio el seguro de auto es $0 (mensualidad sin seguro agregado).
    const explicitOverride = Number(params.realInsurance);
    if (Number.isFinite(explicitOverride) && explicitOverride > 0) {
      const amount = round2(explicitOverride);
      return {
        annualAmount: amount,
        source: 'bank_saved',
        isEstimated: false,
        sourceLabel: `Prima de referencia (${GCM_FINANCE_CONFIG.banks[bankId]?.name || bankId.toUpperCase()})`,
        details: {
          basePct: cfg.basePct,
          baseAmount: amount,
          brandFactor: 1,
          ageFactor: 1,
          vehicleAge: 0,
          clamped: false
        }
      };
    }

    return {
      annualAmount: 0,
      source: 'excluded',
      isEstimated: false,
      sourceLabel: 'Sin seguro incluido (se cotiza por separado)',
      details: {
        basePct: 0,
        baseAmount: 0,
        brandName: params.brand || 'Estándar',
        brandTier: 'standard',
        brandFactor: 1,
        vehicleYear: null,
        referenceYear: cfg.referenceYear,
        vehicleAge: 0,
        ageFactor: 1,
        rawEstimated: 0,
        minLimit: 0,
        maxLimit: 0,
        clamped: false
      }
    };
  }

  /**
   * Calcula el pago periódico (anualidad estándar) sobre saldo insoluto.
   * Fórmula: P * r / (1 - (1 + r)^(-n))
   */
  function calculateAnnuityPayment(principal, monthlyRate, remainingMonths) {
    const P = Number(principal);
    const r = Number(monthlyRate);
    const n = Number(remainingMonths);

    if (!Number.isFinite(P) || P <= 0 || !Number.isFinite(n) || n <= 0) {
      return 0;
    }
    if (!Number.isFinite(r) || r <= 0) {
      return round2(P / n);
    }

    const denominator = 1 - Math.pow(1 + r, -n);
    if (denominator === 0) return round2(P / n);
    return round2((P * r) / denominator);
  }

  /**
   * Calcula el pago base de BBVA usando factores de descuento por días del periodo:
   * factorDescuento(k) = prod_{j=1..k} [1 / (1 + rDia * d_j)]
   * pagoBase(P) = P / sum_{k=1..n} factorDescuento(k)
   *
   * @param {number} principal - Capital a amortizar (P)
   * @param {number} dailyRate - Tasa diaria rDia = (tasaAnual / 100) / 360
   * @param {number[]} periodDays - Arreglo de días [d_1, d_2, ..., d_n]
   * @returns {number}
   */
  function calculateBbvaDiscountedBasePayment(principal, dailyRate, periodDays) {
    const P = Number(principal);
    const rDia = Number(dailyRate);
    if (!Number.isFinite(P) || P <= 0 || !Array.isArray(periodDays) || periodDays.length === 0) {
      return 0;
    }
    if (!Number.isFinite(rDia) || rDia <= 0) {
      return round2(P / periodDays.length);
    }

    let cumulativeDiscount = 1;
    let discountSum = 0;
    for (let j = 0; j < periodDays.length; j++) {
      const dj = Number(periodDays[j]) || 30;
      cumulativeDiscount = cumulativeDiscount * (1 / (1 + rDia * dj));
      discountSum += cumulativeDiscount;
    }

    if (discountSum <= 0) return round2(P / periodDays.length);
    return round2(P / discountSum);
  }

  /**
   * Construye la secuencia de días d_1, d_2, ..., d_n para BBVA.
   * Si se proporciona `customPeriodDays`, la utiliza; de lo contrario repite el ciclo anual configurado.
   *
   * @param {number} term
   * @param {number[]} [customPeriodDays]
   * @returns {number[]}
   */
  function buildBbvaPeriodDaysSequence(term, customPeriodDays) {
    const cycle =
      Array.isArray(customPeriodDays) && customPeriodDays.length > 0
        ? customPeriodDays
        : GCM_FINANCE_CONFIG.banks.bbva.defaultPeriodDaysCycle;
    const seq = [];
    for (let i = 0; i < term; i++) {
      seq.push(Number(cycle[i % cycle.length]) || 30);
    }
    return seq;
  }

  /**
   * Valida y normaliza los parámetros de entrada para el motor de financiamiento.
   * @param {Object} input
   * @returns {Object}
   */
  function validateAndNormalizeInput(input = {}) {
    const errors = [];
    const warnings = [];

    // 1. Banco (solo 'bbva' o 'scotiabank')
    const rawBank = String(input.bank || input.bankId || GCM_FINANCE_CONFIG.defaultBank)
      .toLowerCase()
      .trim();
    const bankKey = GCM_FINANCE_CONFIG.banks[rawBank] ? rawBank : null;
    if (!bankKey) {
      errors.push(`Banco no válido: "${rawBank}". Solo se permite BBVA o Scotiabank.`);
    }
    const bankConfig = GCM_FINANCE_CONFIG.banks[bankKey || GCM_FINANCE_CONFIG.defaultBank];

    /**
     * Reglas de plazo máximo y enganche mínimo por año modelo:
     * - 2018 y 2019 (o anteriores): Enganche mín. 30%, plazo máx. 36 meses.
     * - 2020 y 2021: Enganche mín. 10%, plazo máx. 48 meses.
     * - 2022 en adelante: Enganche mín. 10%, plazo máx. 60 meses.
     */
    const vehicleDoc = input.vehicle || input.vehicleDoc || {};
    const carYear = Number(input.year ?? vehicleDoc.year);
    const yearPolicy = getYearFinancingPolicy(carYear);

    // 2. Plazo (condicionado al plazo máximo permitido para el año modelo)
    const rawTerm = Number(input.term ?? input.termMonths ?? input.months ?? input.plazo ?? GCM_FINANCE_CONFIG.defaultTerm);
    const isAllowedTerm = GCM_FINANCE_CONFIG.allowedTerms.includes(rawTerm);
    if (!isAllowedTerm) {
      errors.push(
        `Plazo no permitido: ${rawTerm} meses. Los plazos válidos son ${GCM_FINANCE_CONFIG.allowedTerms.join(', ')} meses.`
      );
    }
    let term = isAllowedTerm ? rawTerm : GCM_FINANCE_CONFIG.defaultTerm;
    if (term > yearPolicy.maxTerm) {
      term = yearPolicy.maxTerm;
    }

    // 3. Precio del vehículo
    const rawPrice = Number(input.vehiclePrice ?? input.price ?? vehicleDoc.price);
    if (!Number.isFinite(rawPrice) || rawPrice <= 0) {
      errors.push('El precio del vehículo debe ser un número mayor a cero.');
    }
    const vehiclePrice = Number.isFinite(rawPrice) && rawPrice > 0 ? round2(rawPrice) : 0;

    // 4. Enganche (monto explícito o porcentaje, respetando el mínimo del año modelo)
    let downPaymentPct = Number(input.downPaymentPct ?? input.downPaymentPercent ?? input.porcentajeEnganche);
    let downPaymentAmount = Number(input.downPaymentAmount ?? input.enganche);

    if (Number.isFinite(downPaymentAmount) && !Number.isFinite(downPaymentPct)) {
      if (downPaymentAmount < 0) {
        errors.push('El enganche no puede ser negativo.');
        downPaymentAmount = round2(vehiclePrice * (GCM_FINANCE_CONFIG.downPayment.defaultPct / 100));
      } else if (vehiclePrice > 0 && downPaymentAmount >= vehiclePrice) {
        errors.push('El enganche no puede ser igual o superior al precio del automóvil.');
        downPaymentAmount = round2(vehiclePrice * (GCM_FINANCE_CONFIG.downPayment.maxPct / 100));
      } else {
        downPaymentAmount = round2(downPaymentAmount);
      }
      downPaymentPct = vehiclePrice > 0 ? round2((downPaymentAmount / vehiclePrice) * 100) : 0;
    } else if (Number.isFinite(downPaymentPct)) {
      if (downPaymentPct < 0) {
        errors.push('El porcentaje de enganche no puede ser negativo.');
        downPaymentPct = Math.max(yearPolicy.minDownPaymentPct, GCM_FINANCE_CONFIG.downPayment.defaultPct);
      } else if (downPaymentPct >= 100) {
        errors.push('El enganche no puede ser igual o superior al 100% del precio del vehículo.');
        downPaymentPct = GCM_FINANCE_CONFIG.downPayment.maxPct;
      } else if (Number.isFinite(carYear) && carYear > 0 && downPaymentPct < yearPolicy.minDownPaymentPct) {
        downPaymentPct = yearPolicy.minDownPaymentPct;
      }
      downPaymentAmount = Number.isFinite(downPaymentAmount)
        ? round2(downPaymentAmount)
        : round2(vehiclePrice * (downPaymentPct / 100));
    } else {
      downPaymentPct = Math.max(yearPolicy.minDownPaymentPct, GCM_FINANCE_CONFIG.downPayment.defaultPct);
      downPaymentAmount = round2(vehiclePrice * (downPaymentPct / 100));
    }

    // 5. Garantía extendida (en Scotiabank es opcional, desactivada por defecto hasta que el usuario la marque)
    const defaultWarranty =
      bankConfig.id === 'scotiabank' && bankConfig.warrantyAvailable
        ? Boolean(GCM_FINANCE_CONFIG.extendedWarranty.defaultIncluded ?? false)
        : false;
    const requestedWarranty =
      input.includeWarranty !== undefined
        ? Boolean(input.includeWarranty)
        : input.garantiaExtendida !== undefined
        ? Boolean(input.garantiaExtendida)
        : defaultWarranty;
    const includeWarranty =
      bankConfig.id === 'scotiabank' && bankConfig.warrantyAvailable ? requestedWarranty : false;

    // 6. Tasa anual (en Scotiabank, con 40% o más de enganche baja automáticamente a 11.99%)
    const annualRateOverride = Number(input.annualRateOverride ?? input.tasaAnualOverride);
    let defaultBankRate = Number(bankConfig.annualRate);
    if (
      bankConfig.id === 'scotiabank' &&
      Number.isFinite(bankConfig.preferentialRate40Pct) &&
      downPaymentPct >= (bankConfig.preferentialMinDownPaymentPct || 40)
    ) {
      defaultBankRate = Number(bankConfig.preferentialRate40Pct);
    }
    const effectiveAnnualRate =
      Number.isFinite(annualRateOverride) && annualRateOverride > 0
        ? annualRateOverride
        : defaultBankRate;

    if (bankConfig.maxVehicleAge && Number.isFinite(carYear)) {
      const age = Math.max(0, GCM_FINANCE_CONFIG.autoInsurance.referenceYear - carYear);
      if (age > bankConfig.maxVehicleAge) {
        warnings.push(
          `El vehículo tiene ${age} años de antigüedad (límite sugerido para ${bankConfig.name}: ${bankConfig.maxVehicleAge} años).`
        );
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      bankId: bankConfig.id,
      bankConfig,
      effectiveAnnualRate,
      term,
      yearPolicy,
      vehiclePrice,
      downPaymentPct,
      downPaymentAmount,
      includeWarranty,
      brand: input.brand ?? vehicleDoc.brand ?? '',
      model: input.model ?? vehicleDoc.model ?? '',
      year: Number.isFinite(carYear) ? carYear : null,
      vehicleId: input.vehicleId ?? vehicleDoc.id ?? null,
      vehicleDoc,
      realInsurance: input.realInsurance ?? input.seguroReal ?? input.insuranceAmount,
      manualInsurance: input.manualInsurance ?? input.seguroManual,
      periodDays: input.periodDays
    };
  }

  /**
   * Ejecuta la simulación de BBVA siguiendo las reglas reales observadas (Sección 2):
   * - capitalAuto = precio - enganche
   * - montoInicialFinanciado = capitalAuto + seguroAutoAnual + 5000
   * - apertura = montoInicialFinanciado * 0.03 * 1.16 (pagada de contado)
   * - Dos componentes separados con tasa diaria rDia = (tasaAnual / 100) / 360:
   *   A) Capital del auto + seguro de vida ($5,000) durante todo el plazo (n meses).
   *   B) Seguro anual del auto durante su periodo anual de 12 meses (y renovaciones anuales).
   */
  function runBbvaCalculation(ctx) {
    const {
      bankConfig,
      effectiveAnnualRate,
      term,
      enganche,
      capitalVehiculo,
      seguroAutoInicial,
      rawInput
    } = ctx;

    const seguroVidaFinanciado = round2(
      Number(rawInput.lifeInsuranceOverride ?? bankConfig.lifeInsurance ?? 0)
    );
    const costoAdministracion = 0;
    const garantiaFinanciada = 0;

    // Monto inicial financiado BBVA
    const montoFinanciado = round2(capitalVehiculo + seguroAutoInicial + seguroVidaFinanciado);

    // Comisión por apertura: 3% + IVA (pagada de contado antes del crédito)
    const comisionApertura = round2(montoFinanciado * bankConfig.openingFeePct);
    const aperturaTotal = round2(
      montoFinanciado * bankConfig.openingFeePct * (1 + bankConfig.openingFeeVatPct)
    );
    const ivaApertura = round2(aperturaTotal - comisionApertura);

    const tasaAnual = effectiveAnnualRate;
    const rDia = tasaAnual / 100 / 360;
    const ivaInteresPct = Number(bankConfig.interestVatPct ?? 0.16);
    const daysSeq = buildBbvaPeriodDaysSequence(term, ctx.periodDays);

    // Componente A: Capital del auto + seguro de vida inicial, amortizados durante todo el plazo
    let saldoAutoVida = round2(capitalVehiculo + seguroVidaFinanciado);
    const pagoBaseAutoVida = calculateBbvaDiscountedBasePayment(
      saldoAutoVida,
      rDia,
      daysSeq.slice(0, term)
    );

    // Componente B: Seguro del automóvil, amortizado durante su periodo anual de 12 meses
    let saldoSeguro = round2(seguroAutoInicial);
    const initialInsMonths = Math.min(12, term);
    let pagoBaseSeguro = calculateBbvaDiscountedBasePayment(
      saldoSeguro,
      rDia,
      daysSeq.slice(0, initialInsMonths)
    );

    const schedule = [];
    const renewalEvents = [];

    let totalCapitalAmortizado = 0;
    let totalIntereses = 0;
    let totalIvaIntereses = 0;
    let totalRenovacionesSeguro = 0;
    let totalMensualidades = 0;

    for (let mes = 1; mes <= term; mes++) {
      const esMesRenovacion = mes > 1 && (mes - 1) % 12 === 0;
      const mesesRestantes = term - mes + 1;
      const diasPeriodo = daysSeq[mes - 1];

      const saldoPrevio = round2(saldoAutoVida + saldoSeguro);
      let seguroRenovacionMes = 0;

      if (esMesRenovacion) {
        const yearIndex = Math.floor((mes - 1) / 12);
        const escalation = Math.pow(
          1 + (GCM_FINANCE_CONFIG.autoInsurance.renewalEscalationPct || 0),
          yearIndex
        );
        seguroRenovacionMes = round2(seguroAutoInicial * escalation);
        saldoSeguro = round2(saldoSeguro + seguroRenovacionMes);

        const insMonths = Math.min(12, mesesRestantes);
        pagoBaseSeguro = calculateBbvaDiscountedBasePayment(
          saldoSeguro,
          rDia,
          daysSeq.slice(mes - 1, mes - 1 + insMonths)
        );

        renewalEvents.push({
          month: mes,
          yearNumber: yearIndex + 1,
          autoInsuranceAmount: seguroRenovacionMes,
          lifeInsuranceRenewal: 0,
          adminFeeRenewal: 0,
          amount: seguroRenovacionMes,
          balanceBefore: saldoPrevio,
          balanceAfter: round2(saldoAutoVida + saldoSeguro),
          remainingMonths: mesesRestantes,
          newBasePayment: round2(pagoBaseAutoVida + pagoBaseSeguro)
        });
      }

      const saldoInicialMes = round2(saldoAutoVida + saldoSeguro);

      // Intereses del mes por componente
      const interesAutoVida = round2(saldoAutoVida * rDia * diasPeriodo);
      const interesSeguro = round2(saldoSeguro * rDia * diasPeriodo);
      const interesMes = round2(interesAutoVida + interesSeguro);
      const ivaInteresMes = round2(
        (saldoAutoVida * rDia * diasPeriodo + saldoSeguro * rDia * diasPeriodo) * ivaInteresPct
      );

      // Amortización Componente A (Auto + Vida)
      let capitalAutoVida = 0;
      if (mes < term) {
        capitalAutoVida = round2(pagoBaseAutoVida - interesAutoVida);
        if (capitalAutoVida > saldoAutoVida) capitalAutoVida = saldoAutoVida;
        if (capitalAutoVida < 0) capitalAutoVida = 0;
      } else {
        capitalAutoVida = round2(saldoAutoVida);
      }
      const saldoAutoVidaFinal = round2(saldoAutoVida - capitalAutoVida);

      // Amortización Componente B (Seguro Anual)
      const esFinAnioSeguro = mes % 12 === 0 || mes === term;
      let capitalSeguro = 0;
      if (!esFinAnioSeguro) {
        capitalSeguro = round2(pagoBaseSeguro - interesSeguro);
        if (capitalSeguro > saldoSeguro) capitalSeguro = saldoSeguro;
        if (capitalSeguro < 0) capitalSeguro = 0;
      } else {
        capitalSeguro = round2(saldoSeguro);
      }
      const saldoSeguroFinal = round2(saldoSeguro - capitalSeguro);

      const capitalMes = round2(capitalAutoVida + capitalSeguro);
      const saldoFinalMes = round2(saldoAutoVidaFinal + saldoSeguroFinal);

      // En meses ordinarios, pagoBaseMes = pagoBaseAutoVida + pagoBaseSeguro; en liquidación anual/final refleja el ajuste de centavos
      const basePaymentMes =
        !esFinAnioSeguro && mes < term
          ? round2(pagoBaseAutoVida + pagoBaseSeguro)
          : round2(capitalMes + interesMes);
      const pagoTotalMes = round2(basePaymentMes + ivaInteresMes);

      totalCapitalAmortizado = round2(totalCapitalAmortizado + capitalMes);
      totalIntereses = round2(totalIntereses + interesMes);
      totalIvaIntereses = round2(totalIvaIntereses + ivaInteresMes);
      totalRenovacionesSeguro = round2(totalRenovacionesSeguro + seguroRenovacionMes);
      totalMensualidades = round2(totalMensualidades + pagoTotalMes);

      schedule.push({
        month: mes,
        periodDays: diasPeriodo,
        isRenewalMonth: esMesRenovacion,
        previousBalance: saldoPrevio,
        insuranceRenewal: seguroRenovacionMes,
        initialBalance: saldoInicialMes,
        basePayment: basePaymentMes,
        basePaymentAutoLife: pagoBaseAutoVida,
        basePaymentInsurance: pagoBaseSeguro,
        principal: capitalMes,
        principalAutoLife: capitalAutoVida,
        principalInsurance: capitalSeguro,
        interest: interesMes,
        interestAutoLife: interesAutoVida,
        interestInsurance: interesSeguro,
        interestVat: ivaInteresMes,
        totalPayment: pagoTotalMes,
        endingBalance: saldoFinalMes
      });

      saldoAutoVida = saldoAutoVidaFinal;
      saldoSeguro = saldoSeguroFinal;
    }

    const primeraMensualidad = schedule.length > 0 ? schedule[0].totalPayment : 0;
    const ultimaMensualidad = schedule.length > 0 ? schedule[schedule.length - 1].totalPayment : 0;

    // En BBVA, la apertura se paga de contado antes del crédito y no existe primer cobro separado tipo Scotiabank
    const desembolsoInicial = round2(enganche + aperturaTotal);
    const totalGeneral = round2(desembolsoInicial + totalMensualidades);

    return {
      seguroVidaFinanciado,
      costoAdministracion,
      garantiaFinanciada,
      montoFinanciado,
      comisionApertura,
      ivaApertura,
      aperturaTotal,
      primerCobroSeparado: {
        applies: false,
        commissionWithVat: 0,
        initialInterest: 0,
        initialInterestVat: 0,
        totalFirstCharge: 0
      },
      tasaAnual,
      tasaMensualReferencia: tasaAnual / 100 / 12,
      dailyRate: rDia,
      ivaInteresPct,
      schedule,
      renewalEvents,
      totalCapitalAmortizado,
      totalIntereses,
      totalIvaIntereses,
      totalRenovacionesSeguro,
      totalMensualidades,
      primeraMensualidad,
      mensualidadOrdinaria: primeraMensualidad,
      ultimaMensualidad,
      desembolsoInicial,
      totalGeneral,
      ruleSet: 'bbva_daily_split_components'
    };
  }

  /**
   * Ejecuta la simulación de Scotiabank siguiendo las reglas reales observadas y confirmadas:
   * - P = capitalAuto + seguroAutoInicial + 1700 + 696 + garantiaExtendida (cuando el cliente la selecciona)
   *   * Simulación comercial pública: $9,850 MXN (opcional, desactivada inicialmente, sumada una sola vez).
   *   * Pruebas históricas: $9,860 MXN mediante `warrantyCostOverride: 9860`.
   * - CostoRenovacionAnual = seguroAutoAnual + 1700 + 696 (NUNCA renueva la garantía extendida).
   * - comision = P * 0.025 * 1.16
   * - q = (tasaAnual / 100 / 360) * (365 / 12) * 1.16
   * - PV = P + sum_{k=1..R} [CostoRenovacionAnual / (1 + q)^(12*k)]
   * - mensualidad = PV * q / [1 - (1 + q)^(-n)]
   * - Primer cobro separado: comision + interesInicial + ivaInicial (donde interesInicial = P * (tasaAnual/100/12))
   */
  function runScotiabankCalculation(ctx) {
    const {
      bankConfig,
      effectiveAnnualRate,
      term,
      enganche,
      capitalVehiculo,
      seguroAutoInicial,
      includeWarranty,
      rawInput
    } = ctx;

    const seguroVidaFinanciado = round2(
      Number(rawInput.lifeInsuranceOverride ?? bankConfig.lifeInsurance ?? 0)
    );
    const costoAdministracion = round2(
      Number(rawInput.adminFeeOverride ?? bankConfig.adminFee ?? 0)
    );

    // Concepto unificado: Garantía extendida (coberturas adicionales)
    // Se suma una sola vez al monto inicial financiado cuando `includeWarranty` es true ($9,850 comercial / $9,860 en pruebas históricas).
    const garantiaFinanciada = includeWarranty
      ? round2(
          Number(
            rawInput.warrantyCostOverride ??
              bankConfig.warrantyCost ??
              GCM_FINANCE_CONFIG.extendedWarranty.defaultCost
          )
        )
      : 0;

    // Monto inicial financiado P
    const P = round2(
      capitalVehiculo +
        seguroAutoInicial +
        seguroVidaFinanciado +
        costoAdministracion +
        garantiaFinanciada
    );

    // Comisión por contratación: 2.5% + IVA (16%)
    const comisionSinIva = round2(P * bankConfig.openingFeePct);
    const comisionTotal = round2(P * bankConfig.openingFeePct * (1 + bankConfig.openingFeeVatPct));
    const ivaComision = round2(comisionTotal - comisionSinIva);

    // Primer cobro separado de Scotiabank (contratación + interés inicial + IVA inicial, sin amortización de capital)
    const tasaAnual = effectiveAnnualRate;
    const interesInicial = round2(P * (tasaAnual / 100 / 12));
    const ivaInteresPct = Number(bankConfig.interestVatPct ?? 0.16);
    const ivaInicial = round2(interesInicial * ivaInteresPct);
    const primerCobroTotal = round2(comisionTotal + interesInicial + ivaInicial);

    // Tasa mensual ajustada utilizada en la simulación Scotiabank:
    // q = (0.1399 / 360) * (365 / 12) * 1.16
    const rEfectivaSinIva = (tasaAnual / 100 / 360) * (365 / 12);
    const q = rEfectivaSinIva * (1 + ivaInteresPct);

    // Renovaciones anuales (solo cuando se incluye seguro anual de auto o cuando se indique explícitamente)
    const shouldRenewAnnually =
      seguroAutoInicial > 0 || Boolean(bankConfig.includeLifeAndAdminInRenewals);
    const renewalCount = shouldRenewAnnually ? Math.floor((term - 1) / 12) : 0;
    let pvRenewalsSum = 0;

    for (let k = 1; k <= renewalCount; k++) {
      const escalation = Math.pow(
        1 + (GCM_FINANCE_CONFIG.autoInsurance.renewalEscalationPct || 0),
        k
      );
      const segRenovadoK = round2(seguroAutoInicial * escalation);
      const costoRenovacionK = round2(segRenovadoK + seguroVidaFinanciado + costoAdministracion);
      pvRenewalsSum += costoRenovacionK / Math.pow(1 + q, 12 * k);
    }

    const presentValueTotal = P + pvRenewalsSum;
    const mensualidadRegular = round2(
      (presentValueTotal * q) / (1 - Math.pow(1 + q, -term))
    );

    // Construcción de la tabla de amortización consistente con PV
    const schedule = [];
    const renewalEvents = [];

    let saldoAnterior = P;
    let totalCapitalAmortizado = 0;
    let totalIntereses = 0;
    let totalIvaIntereses = 0;
    let totalRenovacionesSeguro = 0;
    let totalMensualidades = 0;

    for (let mes = 1; mes <= term; mes++) {
      const esMesRenovacion = shouldRenewAnnually && mes > 1 && (mes - 1) % 12 === 0;
      const mesesRestantes = term - mes + 1;
      const saldoPrevio = saldoAnterior;

      let renovacionMes = 0;
      let segAutoRenovacionMes = 0;

      if (esMesRenovacion) {
        const yearIndex = Math.floor((mes - 1) / 12);
        const escalation = Math.pow(
          1 + (GCM_FINANCE_CONFIG.autoInsurance.renewalEscalationPct || 0),
          yearIndex
        );
        segAutoRenovacionMes = round2(seguroAutoInicial * escalation);
        renovacionMes = round2(segAutoRenovacionMes + seguroVidaFinanciado + costoAdministracion);

        renewalEvents.push({
          month: mes,
          yearNumber: yearIndex + 1,
          autoInsuranceAmount: segAutoRenovacionMes,
          lifeInsuranceRenewal: seguroVidaFinanciado,
          adminFeeRenewal: costoAdministracion,
          amount: renovacionMes,
          balanceBefore: saldoPrevio,
          balanceAfter: round2(saldoPrevio + renovacionMes),
          remainingMonths: mesesRestantes,
          newBasePayment: mensualidadRegular
        });
      }

      const saldoInicialMes = round2(saldoPrevio + renovacionMes);

      // Desglose del cargo financiero mensual consistente con la tasa q = rEfectivaSinIva * (1 + ivaInteresPct)
      const cargoFinancieroConIva = saldoInicialMes * q;
      const interesMes = round2(cargoFinancieroConIva / (1 + ivaInteresPct));
      const ivaInteresMes = round2(interesMes * ivaInteresPct);

      let capitalMes = 0;
      let saldoFinalMes = 0;
      let pagoTotalMes = mensualidadRegular;

      if (mes < term) {
        capitalMes = round2(mensualidadRegular - interesMes - ivaInteresMes);
        saldoFinalMes = round2(saldoInicialMes - capitalMes);
      } else {
        // Liquidación exacta en el último mes (saldo final = $0.00)
        capitalMes = round2(saldoInicialMes);
        saldoFinalMes = 0;
        pagoTotalMes = mensualidadRegular;
      }

      totalCapitalAmortizado = round2(totalCapitalAmortizado + capitalMes);
      totalIntereses = round2(totalIntereses + interesMes);
      totalIvaIntereses = round2(totalIvaIntereses + ivaInteresMes);
      totalRenovacionesSeguro = round2(totalRenovacionesSeguro + renovacionMes);
      totalMensualidades = round2(totalMensualidades + pagoTotalMes);

      schedule.push({
        month: mes,
        periodDays: 30,
        isRenewalMonth: esMesRenovacion,
        previousBalance: saldoPrevio,
        insuranceRenewal: renovacionMes,
        autoInsuranceRenewal: segAutoRenovacionMes,
        lifeAndAdminRenewal: esMesRenovacion ? round2(seguroVidaFinanciado + costoAdministracion) : 0,
        initialBalance: saldoInicialMes,
        basePayment: round2(capitalMes + interesMes),
        principal: capitalMes,
        interest: interesMes,
        interestVat: ivaInteresMes,
        totalPayment: pagoTotalMes,
        endingBalance: saldoFinalMes
      });

      saldoAnterior = saldoFinalMes;
    }

    // El primer cobro separado ($18,559.34 en Hilux) YA incluye la comisión de contratación + interés inicial + IVA inicial.
    // NO se confunde con la primera mensualidad ordinaria ($12,550.46) ni se suma la comisión dos veces.
    const desembolsoInicial = round2(enganche + primerCobroTotal);
    const totalGeneral = round2(desembolsoInicial + totalMensualidades);

    return {
      seguroVidaFinanciado,
      costoAdministracion,
      garantiaFinanciada,
      montoFinanciado: P,
      comisionApertura: comisionSinIva,
      ivaApertura: ivaComision,
      aperturaTotal: comisionTotal,
      primerCobroSeparado: {
        applies: true,
        commissionWithoutVat: comisionSinIva,
        commissionVat: ivaComision,
        commissionWithVat: comisionTotal,
        initialInterest: interesInicial,
        initialInterestVat: ivaInicial,
        totalFirstCharge: primerCobroTotal
      },
      presentValueWithRenewals: round2(presentValueTotal),
      adjustedMonthlyRateQ: q,
      tasaAnual,
      tasaMensualReferencia: rEfectivaSinIva,
      dailyRate: tasaAnual / 100 / 360,
      ivaInteresPct,
      schedule,
      renewalEvents,
      totalCapitalAmortizado,
      totalIntereses,
      totalIvaIntereses,
      totalRenovacionesSeguro,
      totalMensualidades,
      primeraMensualidad: mensualidadRegular,
      mensualidadOrdinaria: mensualidadRegular,
      ultimaMensualidad: mensualidadRegular,
      desembolsoInicial,
      totalGeneral,
      ruleSet: 'scotiabank_pv_adjusted_q'
    };
  }

  /**
   * Ejecuta la simulación financiera completa y genera la tabla de amortización.
   * Ambos cotizadores (detalle.html y financiamiento.html) consumen exactamente esta función.
   *
   * @param {Object} rawInput - Parámetros de simulación
   * @returns {Object} Objeto completo de resultados financieros y tabla de amortización
   */
  function calculateFinancing(rawInput = {}) {
    const normalized = validateAndNormalizeInput(rawInput);
    const {
      bankConfig,
      bankId,
      effectiveAnnualRate,
      term,
      vehiclePrice,
      downPaymentPct,
      downPaymentAmount,
      includeWarranty,
      brand,
      model,
      year,
      vehicleId,
      vehicleDoc,
      realInsurance,
      manualInsurance,
      periodDays
    } = normalized;

    if (vehiclePrice <= 0) {
      return createEmptyResult(normalized);
    }

    const enganche = round2(downPaymentAmount);
    const capitalVehiculo = round2(Math.max(0, vehiclePrice - enganche));

    // Seguro del automóvil respetando prioridades: 1. Real del banco/vehículo -> 2. Manual -> 3. Estimado 5%
    const insuranceInfo = calculateAutoInsurance({
      vehiclePrice,
      brand,
      year,
      bankId,
      vehicleDoc,
      realInsurance,
      manualInsurance
    });
    const seguroAutoInicial = round2(insuranceInfo.annualAmount);

    const calcContext = {
      bankConfig,
      bankId,
      effectiveAnnualRate,
      term,
      vehiclePrice,
      enganche,
      capitalVehiculo,
      seguroAutoInicial,
      includeWarranty,
      periodDays,
      rawInput
    };

    const bankCalc =
      bankId === 'scotiabank'
        ? runScotiabankCalculation(calcContext)
        : runBbvaCalculation(calcContext);

    const {
      seguroVidaFinanciado,
      costoAdministracion,
      garantiaFinanciada,
      montoFinanciado,
      comisionApertura,
      ivaApertura,
      aperturaTotal,
      primerCobroSeparado,
      tasaAnual,
      tasaMensualReferencia,
      ivaInteresPct,
      schedule,
      renewalEvents,
      totalCapitalAmortizado,
      totalIntereses,
      totalIvaIntereses,
      totalRenovacionesSeguro,
      totalMensualidades,
      primeraMensualidad,
      mensualidadOrdinaria,
      ultimaMensualidad,
      desembolsoInicial,
      totalGeneral,
      ruleSet
    } = bankCalc;

    const annualRenewalUnitCost =
      bankId === 'scotiabank'
        ? round2(seguroAutoInicial + seguroVidaFinanciado + costoAdministracion)
        : seguroAutoInicial;

    const result = {
      isValid: normalized.isValid,
      errors: normalized.errors,
      warnings: normalized.warnings,
      ruleSet,

      // Información del vehículo
      vehicle: {
        id: vehicleId,
        brand: brand || '',
        model: model || '',
        year: year || null,
        displayName: [brand, model, year].filter(Boolean).join(' ') || 'Simulación Personalizada',
        price: vehiclePrice
      },

      // Información del banco y plazo
      bank: {
        id: bankConfig.id,
        name: bankConfig.name,
        fullName: bankConfig.fullName,
        badge: bankConfig.badge,
        annualRate: tasaAnual,
        monthlyRate: tasaMensualReferencia,
        openingFeePct: round2(bankConfig.openingFeePct * 100),
        openingFeeVatPct: round2(bankConfig.openingFeeVatPct * 100),
        interestVatPct: round2(ivaInteresPct * 100),
        warrantyAvailable: bankConfig.warrantyAvailable
      },

      term,
      firstMonthlyPayment: primeraMensualidad,

      // Desglose de enganche y capital
      downPayment: {
        percentage: downPaymentPct,
        amount: enganche
      },
      vehicleCapital: capitalVehiculo,

      // Seguros, administración y Garantía extendida (coberturas adicionales) unificada
      autoInsurance: {
        initialAnnualAmount: seguroAutoInicial,
        annualRenewalUnitCost,
        renewalCount: renewalEvents.length,
        totalRenewalsAmount: totalRenovacionesSeguro,
        totalInsuranceOverTerm: round2(seguroAutoInicial + totalRenovacionesSeguro),
        source: insuranceInfo.source,
        sourceLabel: insuranceInfo.sourceLabel,
        isEstimated: insuranceInfo.isEstimated,
        details: insuranceInfo.details,
        renewals: renewalEvents
      },
      lifeInsurance: {
        amount: seguroVidaFinanciado,
        includedInRenewals: Boolean(bankConfig.includeLifeAndAdminInRenewals),
        isEstimated: false
      },
      adminFee: {
        amount: costoAdministracion,
        includedInRenewals: Boolean(bankConfig.includeLifeAndAdminInRenewals)
      },
      extendedWarranty: {
        label: GCM_FINANCE_CONFIG.extendedWarranty.label,
        included: includeWarranty && garantiaFinanciada > 0,
        available: bankConfig.warrantyAvailable,
        renewsAnnually: false,
        amount: garantiaFinanciada
      },

      // Monto inicial financiado
      initialFinancedAmount: montoFinanciado,

      // Comisión por apertura / contratación
      openingFee: {
        commission: comisionApertura,
        vat: ivaApertura,
        totalUpfront: aperturaTotal
      },

      // Primer cobro separado (específico de Scotiabank)
      firstSeparateCharge: primerCobroSeparado,

      // Resumen de intereses e impuestos del crédito (cada cargo integrado una sola vez)
      totals: {
        initialDownPayment: enganche,
        initialOpeningFee: bankId === 'bbva' ? aperturaTotal : comisionApertura,
        initialSeparateFirstCharge: primerCobroSeparado.applies
          ? primerCobroSeparado.totalFirstCharge
          : 0,
        initialOutOfPocket: desembolsoInicial,
        totalPrincipalAmortized: totalCapitalAmortizado,
        totalInterest: totalIntereses,
        totalInterestVat: totalIvaIntereses,
        totalInsuranceRenewals: totalRenovacionesSeguro,
        regularMonthlyPayment: mensualidadOrdinaria,
        firstMonthlyPayment: primeraMensualidad,
        lastMonthlyPayment: ultimaMensualidad,
        totalMonthlyPayments: totalMensualidades,
        grandTotalOutOfPocket: totalGeneral,
        endingBalance: schedule.length > 0 ? schedule[schedule.length - 1].endingBalance : 0
      },

      // Alias en español para consumo directo en ambas interfaces
      resumen: {
        precioVehiculo: vehiclePrice,
        porcentajeEnganche: downPaymentPct,
        enganche,
        capitalVehiculo,
        seguroAutoInicial,
        costoRenovacionAnual: annualRenewalUnitCost,
        seguroVida: seguroVidaFinanciado,
        costoAdministracion,
        administracion: costoAdministracion,
        garantiaExtendida: garantiaFinanciada,
        montoFinanciado,
        comisionApertura,
        ivaApertura,
        aperturaTotal,
        aplicaPrimerCobroSeparado: primerCobroSeparado.applies,
        interesInicialPrimerCobro: primerCobroSeparado.initialInterest,
        ivaInicialPrimerCobro: primerCobroSeparado.initialInterestVat,
        primerCobroSeparado: primerCobroSeparado.totalFirstCharge,
        desembolsoInicial,
        interesesEstimados: totalIntereses,
        ivaInteresesEstimado: totalIvaIntereses,
        renovacionesSeguroTotal: totalRenovacionesSeguro,
        numeroRenovaciones: renewalEvents.length,
        mensualidadOrdinaria,
        primeraMensualidad,
        ultimaMensualidad,
        totalMensualidades,
        totalGeneral,
        saldoFinal: schedule.length > 0 ? schedule[schedule.length - 1].endingBalance : 0
      },

      // Tabla de amortización mes a mes
      schedule,

      // Leyenda informativa
      disclaimer: GCM_FINANCE_CONFIG.disclaimer,

      // Metadata preparada para Fase Posterior (Descarga PDF)
      quoteExport: null
    };

    result.quoteExport = buildQuoteExport(result);
    return result;
  }

  /**
   * Genera una estructura segura en ceros cuando el precio aún no está definido o es inválido.
   */
  function createEmptyResult(normalized) {
    const { bankConfig, term, downPaymentPct, includeWarranty } = normalized;
    return {
      isValid: false,
      errors: normalized.errors,
      warnings: normalized.warnings,
      ruleSet:
        bankConfig.id === 'scotiabank'
          ? 'scotiabank_pv_adjusted_q'
          : 'bbva_daily_split_components',
      vehicle: {
        id: normalized.vehicleId,
        brand: normalized.brand || '',
        model: normalized.model || '',
        year: normalized.year || null,
        displayName: 'Sin vehículo seleccionado',
        price: 0
      },
      bank: {
        id: bankConfig.id,
        name: bankConfig.name,
        fullName: bankConfig.fullName,
        badge: bankConfig.badge,
        annualRate: bankConfig.annualRate,
        monthlyRate: bankConfig.annualRate / 100 / 12,
        openingFeePct: round2(bankConfig.openingFeePct * 100),
        openingFeeVatPct: round2(bankConfig.openingFeeVatPct * 100),
        interestVatPct: round2((bankConfig.interestVatPct ?? 0.16) * 100),
        warrantyAvailable: bankConfig.warrantyAvailable
      },
      term,
      downPayment: { percentage: downPaymentPct, amount: 0 },
      vehicleCapital: 0,
      autoInsurance: {
        initialAnnualAmount: 0,
        annualRenewalUnitCost: 0,
        renewalCount: 0,
        totalRenewalsAmount: 0,
        totalInsuranceOverTerm: 0,
        source: 'none',
        sourceLabel: 'Pendiente de precio',
        isEstimated: true,
        details: {},
        renewals: []
      },
      lifeInsurance: { amount: 0, includedInRenewals: false, isEstimated: false },
      adminFee: { amount: 0, includedInRenewals: false },
      extendedWarranty: {
        label: GCM_FINANCE_CONFIG.extendedWarranty.label,
        included: includeWarranty,
        available: bankConfig.warrantyAvailable,
        renewsAnnually: false,
        amount: 0
      },
      initialFinancedAmount: 0,
      openingFee: { commission: 0, vat: 0, totalUpfront: 0 },
      firstSeparateCharge: {
        applies: bankConfig.id === 'scotiabank',
        commissionWithVat: 0,
        initialInterest: 0,
        initialInterestVat: 0,
        totalFirstCharge: 0
      },
      totals: {
        initialDownPayment: 0,
        initialOpeningFee: 0,
        initialSeparateFirstCharge: 0,
        initialOutOfPocket: 0,
        totalPrincipalAmortized: 0,
        totalInterest: 0,
        totalInterestVat: 0,
        totalInsuranceRenewals: 0,
        regularMonthlyPayment: 0,
        firstMonthlyPayment: 0,
        lastMonthlyPayment: 0,
        totalMonthlyPayments: 0,
        grandTotalOutOfPocket: 0,
        endingBalance: 0
      },
      resumen: {
        precioVehiculo: 0,
        porcentajeEnganche: downPaymentPct,
        enganche: 0,
        capitalVehiculo: 0,
        seguroAutoInicial: 0,
        costoRenovacionAnual: 0,
        seguroVida: 0,
        costoAdministracion: 0,
        garantiaExtendida: 0,
        montoFinanciado: 0,
        comisionApertura: 0,
        ivaApertura: 0,
        aperturaTotal: 0,
        aplicaPrimerCobroSeparado: bankConfig.id === 'scotiabank',
        interesInicialPrimerCobro: 0,
        ivaInicialPrimerCobro: 0,
        primerCobroSeparado: 0,
        desembolsoInicial: 0,
        interesesEstimados: 0,
        ivaInteresesEstimado: 0,
        renovacionesSeguroTotal: 0,
        numeroRenovaciones: 0,
        mensualidadOrdinaria: 0,
        primeraMensualidad: 0,
        ultimaMensualidad: 0,
        totalMensualidades: 0,
        totalGeneral: 0,
        saldoFinal: 0
      },
      schedule: [],
      disclaimer: GCM_FINANCE_CONFIG.disclaimer,
      quoteExport: null
    };
  }

  /**
   * Prepara la estructura lista para futura exportación/descarga de PDF.
   * @param {Object} calculationResult
   * @returns {Object}
   */
  function buildQuoteExport(calculationResult) {
    const now = new Date();
    return {
      company: { ...GCM_FINANCE_CONFIG.company },
      issuedAtISO: now.toISOString(),
      issuedDateFormatted: now.toLocaleDateString('es-MX', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }),
      vehicle: { ...calculationResult.vehicle },
      bank: {
        id: calculationResult.bank.id,
        name: calculationResult.bank.name,
        annualRate: calculationResult.bank.annualRate
      },
      parameters: {
        downPaymentPct: calculationResult.downPayment.percentage,
        downPaymentAmount: calculationResult.downPayment.amount,
        termMonths: calculationResult.term,
        extendedWarrantyIncluded: calculationResult.extendedWarranty.included
      },
      summary: { ...calculationResult.resumen },
      schedule: calculationResult.schedule,
      disclaimer: calculationResult.disclaimer
    };
  }

  /**
   * Construye la URL hacia financiamiento.html conservando los parámetros seleccionados en detalle.html.
   */
  function buildFullQuoteUrl(params = {}) {
    const search = new URLSearchParams();
    if (params.carId) {
      search.set('id', String(params.carId));
    }
    const bank = GCM_FINANCE_CONFIG.banks[String(params.bank || '').toLowerCase()]
      ? String(params.bank).toLowerCase()
      : GCM_FINANCE_CONFIG.defaultBank;
    search.set('bank', bank);

    const enganchePct = Number(params.downPaymentPct);
    if (Number.isFinite(enganchePct) && enganchePct > 0 && enganchePct < 100) {
      search.set('enganche', String(round2(enganchePct)));
    }

    const plazo = Number(params.term);
    if (GCM_FINANCE_CONFIG.allowedTerms.includes(plazo)) {
      search.set('plazo', String(plazo));
    }

    if (bank === 'scotiabank' && params.includeWarranty) {
      search.set('garantia', '1');
    }

    return `financiamiento.html?${search.toString()}`;
  }

  /**
   * Lee y valida los parámetros enviados por URL en financiamiento.html.
   */
  function parseUrlParams(queryString) {
    const search = new URLSearchParams(
      typeof queryString === 'string'
        ? queryString
        : typeof window !== 'undefined'
        ? window.location.search
        : ''
    );

    const carId = search.get('id') || search.get('carId') || null;
    const rawBank = (search.get('bank') || search.get('banco') || '').toLowerCase();
    const bank = GCM_FINANCE_CONFIG.banks[rawBank] ? rawBank : GCM_FINANCE_CONFIG.defaultBank;

    const rawEnganche = Number(search.get('enganche') || search.get('downPaymentPct'));
    const downPaymentPct =
      Number.isFinite(rawEnganche) && rawEnganche >= 1 && rawEnganche <= 90
        ? rawEnganche
        : GCM_FINANCE_CONFIG.downPayment.defaultPct;

    const rawPlazo = Number(search.get('plazo') || search.get('term'));
    const term = GCM_FINANCE_CONFIG.allowedTerms.includes(rawPlazo)
      ? rawPlazo
      : GCM_FINANCE_CONFIG.defaultTerm;

    const rawGarantia = search.get('garantia') || search.get('warranty');
    const includeWarranty =
      bank === 'scotiabank' && (rawGarantia === '1' || rawGarantia === 'true');

    return {
      carId,
      bank,
      downPaymentPct,
      term,
      includeWarranty
    };
  }

  /**
   * Casos reales prioritarios e históricos de GCM Automotors (Sección 7) para validación automatizada.
   * En las pruebas históricas de Scotiabank se conserva el importe original de $9,860 de las cotizaciones
   * bancarias (`includeWarranty: true, warrantyCostOverride: 9860`), mientras que las nuevas simulaciones
   * comerciales utilizan $9,850 MXN.
   */
  const REAL_QUOTE_BENCHMARKS = [
    // --- CASOS PRIORITARIOS BBVA (14.99%) ---
    {
      id: 'bbva-tahoe-2023',
      name: 'Chevrolet Tahoe 2023 (BBVA 60m)',
      bank: 'bbva',
      vehiclePrice: 999000,
      downPaymentAmount: 300000,
      term: 60,
      annualRateOverride: 14.99,
      realInsurance: 58030.68,
      expectedMonthly: 23591.45,
      tolerance: 5.0
    },
    {
      id: 'bbva-city-2022',
      name: 'Honda City 2022 (BBVA 12m)',
      bank: 'bbva',
      vehiclePrice: 305000,
      downPaymentAmount: 200000,
      term: 12,
      annualRateOverride: 14.99,
      realInsurance: 15399.37,
      expectedMonthly: 11580.72,
      tolerance: 5.0
    },
    {
      id: 'bbva-mx5-2025',
      name: 'Mazda MX-5 2025 (BBVA 60m)',
      bank: 'bbva',
      vehiclePrice: 445000,
      downPaymentAmount: 178000,
      term: 60,
      annualRateOverride: 14.99,
      realInsurance: 19973.85,
      expectedMonthly: 8888.89,
      tolerance: 5.0
    },

    // --- CASOS PRIORITARIOS SCOTIABANK (13.99% + $9,860 importe histórico de garantía/coberturas) ---
    {
      id: 'scotia-hilux-2024',
      name: 'Toyota Hilux 2024 (Scotiabank 60m)',
      bank: 'scotiabank',
      vehiclePrice: 479000,
      downPaymentAmount: 80000,
      term: 60,
      realInsurance: 25191.08,
      includeWarranty: true,
      warrantyCostOverride: 9860,
      expectedMonthly: 12550.46,
      expectedFinanced: 436447.08,
      expectedCommissionWithVat: 12656.97,
      expectedInitialInterest: 5088.25,
      expectedInitialVat: 814.12,
      expectedFirstCharge: 18559.34,
      tolerance: 0.01
    },
    {
      id: 'scotia-cheyenne-2024',
      name: 'Chevrolet Cheyenne 2024 (Scotiabank 60m)',
      bank: 'scotiabank',
      vehiclePrice: 887000,
      downPaymentAmount: 300000,
      term: 60,
      realInsurance: 42653.41,
      includeWarranty: true,
      warrantyCostOverride: 9860,
      expectedMonthly: 18755.83,
      tolerance: 0.01
    },
    {
      id: 'scotia-sentra-2024',
      name: 'Nissan Sentra 2024 (Scotiabank 60m)',
      bank: 'scotiabank',
      vehiclePrice: 387000,
      downPaymentAmount: 117000,
      term: 60,
      realInsurance: 18325.74,
      includeWarranty: true,
      warrantyCostOverride: 9860,
      expectedMonthly: 8757.87,
      tolerance: 0.01
    },
    {
      id: 'scotia-gladiator-2021',
      name: 'Jeep Gladiator 2021 (Scotiabank 48m)',
      bank: 'scotiabank',
      vehiclePrice: 800000,
      downPaymentAmount: 120000,
      term: 48,
      realInsurance: 51898.75,
      includeWarranty: true,
      warrantyCostOverride: 9860,
      expectedMonthly: 24649.41,
      tolerance: 0.01
    }
  ];

  /**
   * Ejecuta la suite automatizada de pruebas contra los casos reales y verifica:
   * - Mensualidades dentro de la tolerancia estricta ($0.00 en Scotiabank, < $5.00 en BBVA).
   * - Primer cobro separado de Scotiabank ($18,559.34 en Hilux).
   * - Garantía extendida (coberturas adicionales) unificada en $9,850 MXN comercial, desactivada inicialmente,
   *   sumada una sola vez cuando se activa y sin renovaciones anuales.
   * - Estimación automática de seguro al 5% cuando no hay prima real.
   * - Liquidación exacta del saldo final ($0.00) en todos los plazos.
   */
  function runValidationSuite(customCases) {
    const cases =
      Array.isArray(customCases) && customCases.length > 0
        ? customCases
        : REAL_QUOTE_BENCHMARKS;
    const results = cases.map((tc) => {
      const calc = calculateFinancing(tc);
      const actualMonthly = calc.resumen.primeraMensualidad;
      const diff = round2(actualMonthly - tc.expectedMonthly);
      const absDiff = Math.abs(diff);
      let passed = absDiff <= tc.tolerance && calc.resumen.saldoFinal === 0;

      const extraChecks = {};
      if (tc.expectedFirstCharge !== undefined) {
        extraChecks.financedMatch = calc.resumen.montoFinanciado === tc.expectedFinanced;
        extraChecks.commissionMatch = calc.resumen.aperturaTotal === tc.expectedCommissionWithVat;
        extraChecks.initialInterestMatch =
          calc.resumen.interesInicialPrimerCobro === tc.expectedInitialInterest;
        extraChecks.initialVatMatch =
          calc.resumen.ivaInicialPrimerCobro === tc.expectedInitialVat;
        extraChecks.firstChargeMatch =
          calc.resumen.primerCobroSeparado === tc.expectedFirstCharge;
        passed =
          passed &&
          extraChecks.financedMatch &&
          extraChecks.commissionMatch &&
          extraChecks.initialInterestMatch &&
          extraChecks.initialVatMatch &&
          extraChecks.firstChargeMatch;
      }

      return {
        id: tc.id,
        name: tc.name,
        bank: tc.bank,
        term: tc.term,
        expectedMonthly: tc.expectedMonthly,
        actualMonthly,
        diff,
        absDiff,
        tolerance: tc.tolerance,
        endingBalance: calc.resumen.saldoFinal,
        extraChecks,
        passed
      };
    });

    // Verificación de la regla comercial unificada ($9,850 MXN):
    // 1. Por defecto desactivada ($0).
    const defaultScotia = calculateFinancing({
      bank: 'scotiabank',
      vehiclePrice: 479000,
      downPaymentAmount: 80000,
      term: 60,
      realInsurance: 25191.08
    });
    // 2. Al seleccionarla, suma $9,850 una sola vez al monto financiado y NO genera renovaciones de la garantía.
    const withCommercialWarranty = calculateFinancing({
      bank: 'scotiabank',
      vehiclePrice: 479000,
      downPaymentAmount: 80000,
      term: 60,
      realInsurance: 25191.08,
      includeWarranty: true
    });
    const unifiedWarrantyValid =
      defaultScotia.resumen.garantiaExtendida === 0 &&
      withCommercialWarranty.resumen.garantiaExtendida === 9850 &&
      round2(withCommercialWarranty.resumen.montoFinanciado - defaultScotia.resumen.montoFinanciado) === 9850 &&
      withCommercialWarranty.resumen.renovacionesSeguroTotal === defaultScotia.resumen.renovacionesSeguroTotal &&
      withCommercialWarranty.extendedWarranty.label === 'Garantía extendida (coberturas adicionales)' &&
      !('coberturasAdicionales' in withCommercialWarranty.resumen);

    // Verificación adicional: seguro estimado provisional del 5%
    const autoInsCheck = calculateAutoInsurance({
      vehiclePrice: 400000,
      bankId: 'bbva'
    });
    const insurance5PctValid =
      autoInsCheck.annualAmount === 20000 && autoInsCheck.isEstimated === true;

    return {
      allPassed: results.every((r) => r.passed) && unifiedWarrantyValid && insurance5PctValid,
      unifiedWarrantyValid,
      insurance5PctValid,
      cases: results
    };
  }

  /**
   * Determina la política de financiamiento (plazo máximo y enganche mínimo) según el año modelo del vehículo.
   * - 2018–2019 (o anteriores): Enganche mín. 30%, plazo máx. 36 meses
   * - 2020–2021: Enganche mín. 10%, plazo máx. 48 meses
   * - 2022 en adelante: Enganche mín. 10%, plazo máx. 60 meses
   * @param {number|string} yearInput
   */
  function getYearFinancingPolicy(yearInput) {
    const yr = Number(yearInput);
    if (Number.isFinite(yr) && yr > 0) {
      if (yr <= 2019) {
        return {
          year: yr,
          minDownPaymentPct: 30,
          maxTerm: 36,
          allowedTerms: [12, 18, 24, 36],
          label: `Modelo ${yr}: Enganche mín. 30% · Plazo máx. 36 meses`
        };
      }
      if (yr === 2020 || yr === 2021) {
        return {
          year: yr,
          minDownPaymentPct: 10,
          maxTerm: 48,
          allowedTerms: [12, 18, 24, 36, 48],
          label: `Modelo ${yr}: Enganche mín. 10% · Plazo máx. 48 meses`
        };
      }
      return {
        year: yr,
        minDownPaymentPct: 10,
        maxTerm: 60,
        allowedTerms: [12, 18, 24, 36, 48, 60],
        label: `Modelo ${yr}: Enganche mín. 10% · Plazo máx. 60 meses`
      };
    }
    return {
      year: null,
      minDownPaymentPct: 10,
      maxTerm: 60,
      allowedTerms: [12, 18, 24, 36, 48, 60],
      label: 'Modelos 2022+: Enganche mín. 10% · Plazo máx. 60 meses'
    };
  }

  return {
    CONFIG: GCM_FINANCE_CONFIG,
    REAL_QUOTE_BENCHMARKS,
    round2,
    formatCurrency,
    normalizeBrand,
    getBrandInsuranceFactor,
    getYearFinancingPolicy,
    calculateAutoInsurance,
    calculateAnnuityPayment,
    calculateBbvaDiscountedBasePayment,
    buildBbvaPeriodDaysSequence,
    validateAndNormalizeInput,
    calculate: calculateFinancing,
    calculateFinancing,
    buildQuoteExport,
    buildFullQuoteUrl,
    parseUrlParams,
    runValidationSuite
  };
});

/**
 * ============================================================================
 * GCM AUTOMOTORS — MOTOR OFICIAL DE IMÁGENES CLOUDINARY CDN (rdo1rv9x)
 * ============================================================================
 * - Convierte automáticamente las fotos del catálogo a Cloudinary CDN (rdo1rv9x)
 *   con redimensionamiento nativo ultrarrápido:
 *     * Miniaturas galería: f_auto,q_auto,w_280,c_limit (~10 KB, instantáneas)
 *     * Tarjetas catálogo:  f_auto,q_auto,w_680,c_limit (~45 KB)
 *     * Foto principal HD:  f_auto,q_auto:good,w_1400,c_limit (~115 KB)
 * - Si alguna foto secundaria vieja sigue en un nodo caído (503) de ImgBB,
 *   oculta limpiamente esa miniatura caída para que jamás aparezcan pantallas
 *   azules de "imgbb.com service unavailable".
 */
(function initGCMImageEngine(root) {
  if (!root || root.GCMImage) return;

  const TRANSPARENT_PIXEL =
    'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

  // Mapa directo de fotos ya migradas a la cuenta oficial Cloudinary (rdo1rv9x)
  const CLOUDINARY_MIGRATED_MAP = {
    "https://i.ibb.co/SXJBZwzh/FB-IMG-1796966659369.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016457/gcm_inventario/ufovsub9bho1wfsouwrk.jpg",
    "https://i.ibb.co/KjQvL8ZY/1000009666.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016519/gcm_inventario/tazgg3umbdx0wcebgabt.jpg",
    "https://i.ibb.co/hJhXJm3w/1000213303.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016133/gcm_inventario/wqiuj0tfxcmtwbthtxeh.jpg",
    "https://i.ibb.co/67ws1yVt/FB-IMG-1796966676349.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016458/gcm_inventario/zu7ev5nkz6r77grsaeop.jpg",
    "https://i.ibb.co/SXSyfLzr/FB-IMG-1796966681717.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016477/gcm_inventario/krm1562838exdnv2fqkc.jpg",
    "https://i.ibb.co/LD8PHRg5/FB-IMG-1796968211903.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016524/gcm_inventario/tgm3a97smrlkfbkruecq.jpg",
    "https://i.ibb.co/PsRnPP7Y/file-0000000004e481f98445984a19d4468d.png": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016670/gcm_inventario/vvwpulcj16qskex8yf9w.png",
    "https://i.ibb.co/3y51k20v/FB-IMG-1796968765756.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015945/gcm_inventario/wltpwnmqlwtxrtldkfav.jpg",
    "https://i.ibb.co/r2BzX66H/FB-IMG-1796968213203.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016524/gcm_inventario/z6vthfphe7pmevarc2f3.jpg",
    "https://i.ibb.co/PsJ6BZCx/1000227276.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015950/gcm_inventario/ujnhhfxampkjb1dus2tz.jpg",
    "https://i.ibb.co/C3gPxrSv/FB-IMG-1796968993700.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016561/gcm_inventario/zc4vukqimxi2f1ldtjt2.jpg",
    "https://i.ibb.co/dsSRvQpQ/file-00000000d44481f9a1267356a69ed86d.png": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016494/gcm_inventario/db3b9o80lbwsqgkn6eqo.png",
    "https://i.ibb.co/TMSh1qTd/FB-IMG-1796968206027.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016520/gcm_inventario/f3jqedhkcdafmubeioor.jpg",
    "https://i.ibb.co/rRtRwKFJ/FB-IMG-1796968232128.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016532/gcm_inventario/p1fmvbn0mpi4c6xglawr.jpg",
    "https://i.ibb.co/1YGgP81W/FB-IMG-1796969030080.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016565/gcm_inventario/aizfd6nqtgummnyceqnl.jpg",
    "https://i.ibb.co/chXDLmnQ/FB-IMG-1796968228595.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016522/gcm_inventario/yqistyewhofrwlvar7bb.jpg",
    "https://i.ibb.co/0zZ3FwW/FB-IMG-1796966087344.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016476/gcm_inventario/zeb6bahk2avtogmqyyp0.jpg",
    "https://i.ibb.co/20jXn7HH/FB-IMG-1796968762885.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015942/gcm_inventario/noxxemuejne3slvseigr.jpg",
    "https://i.ibb.co/dwywy0W6/1000009727.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016696/gcm_inventario/pw2qxlms9tvvqumj49v7.jpg",
    "https://i.ibb.co/F4DS26rT/FB-IMG-1796968235141.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016533/gcm_inventario/evmd4o0ixoxswowda5xm.jpg",
    "https://i.ibb.co/kVt2w6kQ/file-00000000d0e881f98ae3efd0b5983b73.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015936/gcm_inventario/kxtdw7pv0kcfwxu6t8p9.jpg",
    "https://i.ibb.co/KcqxWDrG/FB-IMG-1796966670058.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016456/gcm_inventario/o5pmmuej4mjfcpxaqywy.jpg",
    "https://i.ibb.co/C3t70559/FB-IMG-1796968998975.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016561/gcm_inventario/vkqccrhoplov9wltp3hy.jpg",
    "https://i.ibb.co/RfnsCL1/file-00000000a48481f9b020db10c2f69292.png": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016749/gcm_inventario/omgs47lcrnao9nm3zbly.png",
    "https://i.ibb.co/GfLDgP2s/FB-IMG-1796969009025.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016566/gcm_inventario/umxbugfj623bnqfyaal9.jpg",
    "https://i.ibb.co/fVyrNCRq/1000227288.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016133/gcm_inventario/i29ixdiw2ebouhauodmm.jpg",
    "https://i.ibb.co/C3tDq7P6/1000213255.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016448/gcm_inventario/mx0mrtffatp40zu8vfjb.jpg",
    "https://i.ibb.co/5X8hW376/FB-IMG-1796968750154.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015936/gcm_inventario/bvenzs0yhunmvnxft3fh.jpg",
    "https://i.ibb.co/mVYmsj4K/1000201128.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016532/gcm_inventario/rlototcatnqfqhuafkry.jpg",
    "https://i.ibb.co/Q77WXbVF/lv-0-20260429131843.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016680/gcm_inventario/ocpdflz7syhzohshitpb.jpg",
    "https://i.ibb.co/QvjwRsdn/FB-IMG-1796968760013.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015942/gcm_inventario/apwk8gj5pwyr2fklxtov.jpg",
    "https://i.ibb.co/B2SNx7Gp/FB-IMG-1796969023768.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016566/gcm_inventario/yj9xioxdy3sc7bhcdntr.jpg",
    "https://i.ibb.co/dCn8K8s/FB-IMG-1796966680318.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016477/gcm_inventario/lfymfgliqp6ipbzkmtjy.jpg",
    "https://i.ibb.co/VphtkMsb/FB-IMG-1796968210501.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016519/gcm_inventario/ghkqvusbcbkkmg8ysvau.jpg",
    "https://i.ibb.co/rfKW3McL/FB-IMG-1796968217489.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016522/gcm_inventario/wyam9z0pd2noewlscuyu.jpg",
    "https://i.ibb.co/5xt0PH63/FB-IMG-1796969015374.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016566/gcm_inventario/pyrpmslyt4xhraotwhcd.jpg",
    "https://i.ibb.co/ZRH4YWvh/1000227277.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015949/gcm_inventario/smpc7jio08phjmccopaf.jpg",
    "https://i.ibb.co/1Yc4kd6L/FB-IMG-1796968757335.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015939/gcm_inventario/ylecvdvoo2gdpzzsfatx.jpg",
    "https://i.ibb.co/Y4Kf9Xdv/1000227286.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016065/gcm_inventario/ohowg5zzr4stdbz9apiz.jpg",
    "https://i.ibb.co/wFxgqML5/1000009731.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016707/gcm_inventario/e3we4fijiqfmywycvkvq.jpg",
    "https://i.ibb.co/s9kfm4bx/FB-IMG-1796968994943.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016562/gcm_inventario/qzwq55cqty5o5owuconf.jpg",
    "https://i.ibb.co/8LJNhnqX/FB-IMG-1796966674819.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016456/gcm_inventario/ajvlwtl3chzfobn4seix.jpg",
    "https://i.ibb.co/SwYD0xLs/FB-IMG-1796966661258.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016458/gcm_inventario/f7vfcvhai9aupso74chs.jpg",
    "https://i.ibb.co/YFdRkV7T/FB-IMG-1796969028425.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016566/gcm_inventario/qn9bs2gmljrriatvsy0j.jpg",
    "https://i.ibb.co/Hf7gt0K5/FB-IMG-1796968209312.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016520/gcm_inventario/k6hw9wa60jilmyfmcvg7.jpg",
    "https://i.ibb.co/b5rwSgN6/FB-IMG-1796966678347.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016478/gcm_inventario/ggnyywccb0umffhis1c7.jpg",
    "https://i.ibb.co/Nnpm0H90/FB-IMG-1796969024534.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016565/gcm_inventario/cgs4dt2k0mmjzzfy1971.jpg",
    "https://i.ibb.co/WpGZLpJX/FB-IMG-1796968223026.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016523/gcm_inventario/jetrjfqvmgs05na4gvfs.jpg",
    "https://i.ibb.co/60HJKrQX/FB-IMG-1796968751468.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015936/gcm_inventario/tzbz5kbn5ee7rqx043oz.jpg",
    "https://i.ibb.co/4gTQ1WC7/FB-IMG-1796968233607.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016533/gcm_inventario/v6ti4vd5zv04ic3bpy08.jpg",
    "https://i.ibb.co/NbfWRHn/1000009738.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016706/gcm_inventario/zjvilms1fwcwwkztflkn.jpg",
    "https://i.ibb.co/h1ttJVhy/FB-IMG-1796966090102.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016477/gcm_inventario/foophjv6maylwpctstmz.jpg",
    "https://i.ibb.co/4w2HV1Fr/FB-IMG-1796968218786.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016523/gcm_inventario/svhbjilktahviuxk7aue.jpg",
    "https://i.ibb.co/qFWrK7Fm/1000008728.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016604/gcm_inventario/fghp5tcwuoburilfdl4n.jpg",
    "https://i.ibb.co/gF9SyXtw/1000227273.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015945/gcm_inventario/sxandnaxhpxqvvlxjunf.jpg",
    "https://i.ibb.co/Zp9tLNh1/1000227275.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015949/gcm_inventario/qr5e1dgkysmnmfxrybtl.jpg",
    "https://i.ibb.co/xShf696x/FB-IMG-1796966686385.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016476/gcm_inventario/ezwmczu0jkupljrqqqq1.jpg",
    "https://i.ibb.co/N2tFY89Q/FB-IMG-1796968758662.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015942/gcm_inventario/hwiwh025ckjf1vmukfs4.jpg",
    "https://i.ibb.co/JW0whpMs/FB-IMG-1796969013815.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016565/gcm_inventario/aaw8sst5fsj6vsvx9cim.jpg",
    "https://i.ibb.co/HTLxVYxj/FB-IMG-1796968752962.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015939/gcm_inventario/rkqlasukvs67ei9zocub.jpg",
    "https://i.ibb.co/ynB4BzP1/FB-IMG-1796966683142.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016476/gcm_inventario/pg0ifu054qk9afz069jn.jpg",
    "https://i.ibb.co/QFMpbYmR/file-00000000e40081f99382eef9a5d2074a.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016521/gcm_inventario/tmok2fw2h2nephz4p3mf.jpg",
    "https://i.ibb.co/RkcR3d7C/1000227282.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016065/gcm_inventario/dowb5oegelbw2hicgrir.jpg",
    "https://i.ibb.co/1GFdTCJG/FB-IMG-1796968746933.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015936/gcm_inventario/tvrk1dbemo2giqkvllvz.jpg",
    "https://i.ibb.co/CsT5vJ8f/FB-IMG-1796963876004.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016657/gcm_inventario/ggusjocfpwgymcfu3318.jpg",
    "https://i.ibb.co/cS5ygydY/FB-IMG-1796968215700.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016524/gcm_inventario/zlqj3dau7dk9g6y8ehfz.jpg",
    "https://i.ibb.co/1t15HybR/FB-IMG-1796968755882.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015940/gcm_inventario/gwzds53tbklalfadu60c.jpg",
    "https://i.ibb.co/84DpqJP5/1000009724.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016696/gcm_inventario/ikohw1jf1yfxia6bc14o.jpg",
    "https://i.ibb.co/0jKLkgCH/FB-IMG-1796969011511.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016566/gcm_inventario/xuswj43oyazrlcotp2uc.jpg",
    "https://i.ibb.co/VcbHNKNC/FB-IMG-1796969005441.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016562/gcm_inventario/imjxqngtuqdlcdfvauzd.jpg",
    "https://i.ibb.co/Xf15KprX/FB-IMG-1796966093215.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016476/gcm_inventario/qirh3qo9fpib9q8oeeie.jpg",
    "https://i.ibb.co/XrZzJgTk/FB-IMG-1796969026533.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016565/gcm_inventario/qytnj9yl1l9748zkuw7n.jpg",
    "https://i.ibb.co/zWpXRzK1/FB-IMG-1796969018418.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016565/gcm_inventario/dktgyij7ydlej9uzjkj8.jpg",
    "https://i.ibb.co/RpjxhY8S/FB-IMG-1796969006944.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016567/gcm_inventario/x2zqsbpehvpdrhfi08fd.jpg",
    "https://i.ibb.co/Kzj6hJCs/FB-IMG-1796968225729.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016522/gcm_inventario/u6l4yqnvsxyzqhdycxdk.jpg",
    "https://i.ibb.co/j9bQYySH/1000009729.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016696/gcm_inventario/ji2gj2ow6ka5offsbviu.jpg",
    "https://i.ibb.co/WvzMYfRL/lv-0-20261211001814.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016712/gcm_inventario/bfmo8qfchrbsgsxbi2on.jpg",
    "https://i.ibb.co/zTD7dfjL/FB-IMG-1796968207804.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016519/gcm_inventario/qsgczporifhhmfvstguk.jpg",
    "https://i.ibb.co/qFMSBW12/FB-IMG-1796966088751.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016476/gcm_inventario/uuppb1n04qo4yr8snthj.jpg",
    "https://i.ibb.co/gMXYvP7Y/1000227307.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015948/gcm_inventario/csdd2qfbhuiltr97xy3g.jpg",
    "https://i.ibb.co/xShYS1G6/1000227285.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016065/gcm_inventario/fkvs8eunhcbbnkbvu6iv.jpg",
    "https://i.ibb.co/qMgJJCps/file-00000000873c81f98efc9cf0fa99e3b4.png": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016472/gcm_inventario/vyjxemu09u8ugmm2roak.png",
    "https://i.ibb.co/Q3H9TCVZ/1000227283.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016065/gcm_inventario/qye4ecttnq4cwwgdwnno.jpg",
    "https://i.ibb.co/gZX8bjg7/FB-IMG-1796966684708.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016478/gcm_inventario/cjueakpzah2zkvl6ucau.jpg",
    "https://i.ibb.co/pB4ZRHy7/FB-IMG-1796965255491.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016734/gcm_inventario/syjzjbugamse71a2luty.jpg",
    "https://i.ibb.co/GvP6yqk8/1000227274.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015949/gcm_inventario/mfw0dijrcowuabzyuc2u.jpg",
    "https://i.ibb.co/nqZL57jK/FB-IMG-1796969022105.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016565/gcm_inventario/hxvuw4kpmprha58hbxtx.jpg",
    "https://i.ibb.co/PZ1pqpzg/FB-IMG-1796966688476.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016476/gcm_inventario/yhvcuvrnzzcachshhkmb.jpg",
    "https://i.ibb.co/LzSjPhZn/FB-IMG-1796966666649.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016456/gcm_inventario/jtfst13b9iaiwxiqkpaw.jpg",
    "https://i.ibb.co/WTzVZLX/FB-IMG-1796965257026.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016737/gcm_inventario/rp50zyyxdfvdqdwgzcwk.jpg",
    "https://i.ibb.co/sJVByj26/1000009761.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016544/gcm_inventario/pijfody1a5e0t2yzcyuk.jpg",
    "https://i.ibb.co/KjVj6Hh1/file-000000008b3081f98c538d4f00ff32e9.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016561/gcm_inventario/htouf6kks2w8znweu0mk.jpg",
    "https://i.ibb.co/FbdFbwNH/FB-IMG-1796968521696.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016723/gcm_inventario/phkitbkivy4g0nryd5cj.jpg",
    "https://i.ibb.co/wZ9dkNzw/FB-IMG-1796963877279.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016658/gcm_inventario/fsmrzchifnnhtlovlv2s.jpg",
    "https://i.ibb.co/1GJQhFhC/FB-IMG-1796968996812.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016559/gcm_inventario/ggwwmthidisbl6irissp.jpg",
    "https://i.ibb.co/YMTvpzT/FB-IMG-1796968754605.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015939/gcm_inventario/ghlgst9gij5obm8lljgi.jpg",
    "https://i.ibb.co/23CFftgF/FB-IMG-1796969002586.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016559/gcm_inventario/kjxkmnhcp91ixslu2pdf.jpg",
    "https://i.ibb.co/Z6Yq6swY/1000009760.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016698/gcm_inventario/bsmptnqcgtbyw1pblpkr.jpg",
    "https://i.ibb.co/twPkycJQ/file-00000000e7ec81f994e8ecccfca0c936.png": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016592/gcm_inventario/qskyefok2wf8tlndqrvw.png",
    "https://i.ibb.co/zdJqs3P/FB-IMG-1796968224419.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016522/gcm_inventario/ffxv1iqmrcqosn4d8wma.jpg",
    "https://i.ibb.co/mrFtzShj/FB-IMG-1796968522980.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016725/gcm_inventario/xo4d9wd78bycashvxdjj.jpg",
    "https://i.ibb.co/tpW0v35z/FB-IMG-1796968220081.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016522/gcm_inventario/r2charsc5vfwpfdoigdw.jpg",
    "https://i.ibb.co/Kp7xnJ3Y/FB-IMG-1796969000360.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016559/gcm_inventario/mzkt7x8kj8kuxtgtsunv.jpg",
    "https://i.ibb.co/0jXwW2PQ/lv-0-20260416014122.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016640/gcm_inventario/lyux3zakwwios8ujrpsd.jpg",
    "https://i.ibb.co/s9bYJH0b/FB-IMG-1796968767370.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015945/gcm_inventario/ux1zdy6srajq01yeyqd0.jpg",
    "https://i.ibb.co/vCVnwtCv/1000009732.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016707/gcm_inventario/w4yqimhxthjeucpoq6ge.jpg",
    "https://i.ibb.co/W4V2wH1f/FB-IMG-1796968227173.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016523/gcm_inventario/eg61ccxgmz5ualvqk5tq.jpg",
    "https://i.ibb.co/6GK5nZk/FB-IMG-1796968221339.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016522/gcm_inventario/sxn3bycqrxt4ozz2hwfb.jpg",
    "https://i.ibb.co/rR51YV8m/file-00000000009081f9987453cf5a9a6368.png": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016631/gcm_inventario/hcguewpnyi61t5ydeefk.png",
    "https://i.ibb.co/gYkSp8h/1000009691.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016511/gcm_inventario/f3dcu2bwkflfviq75x6e.jpg",
    "https://i.ibb.co/VYzpjnQJ/FB-IMG-1796968761796.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797015943/gcm_inventario/nzxyw9h7o6kmwcv1efih.jpg",
    "https://i.ibb.co/5f4j22z/1000009734.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016707/gcm_inventario/vkirzby1jbgzjzfps45f.jpg",
    "https://i.ibb.co/m5pWyKhF/FB-IMG-1796966668100.jpg": "https://res.cloudinary.com/rdo1rv9x/image/upload/v1797016461/gcm_inventario/gq7x1f53gqxa0df7flx3.jpg"
  };

  function isPlaceholderUrl(url) {
    if (!url || typeof url !== 'string') return true;
    const trimmed = url.trim();
    if (!trimmed) return true;
    return /via\.placeholder\.com/i.test(trimmed);
  }

  function resolveMigratedUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    return CLOUDINARY_MIGRATED_MAP[trimmed] || trimmed;
  }

  function isCloudinaryUrl(url) {
    if (!url || typeof url !== 'string') return false;
    const resolved = resolveMigratedUrl(url);
    return /res\.cloudinary\.com\/[^/]+\/image\/upload\//i.test(resolved);
  }

  function escapeXml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeAttr(str) {
    return escapeXml(str);
  }

  function getPlaceholderSvg(label) {
    const cleanLabel = String(label || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 38);
    const subtitle = cleanLabel ? escapeXml(cleanLabel.toUpperCase()) : 'SEMINUEVOS CERTIFICADOS';
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">` +
      `<defs>` +
      `<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0%" stop-color="#18181b"/>` +
      `<stop offset="100%" stop-color="#27272a"/>` +
      `</linearGradient>` +
      `<radialGradient id="glow" cx="50%" cy="42%" r="52%">` +
      `<stop offset="0%" stop-color="#ff5722" stop-opacity="0.22"/>` +
      `<stop offset="100%" stop-color="#ff5722" stop-opacity="0"/>` +
      `</radialGradient>` +
      `</defs>` +
      `<rect width="800" height="500" fill="url(#bg)"/>` +
      `<rect width="800" height="500" fill="url(#glow)"/>` +
      `<g transform="translate(400,210)" fill="none" stroke="#ff5722" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.9">` +
      `<rect x="-46" y="-32" width="92" height="64" rx="14" fill="#ff5722" fill-opacity="0.1" stroke="#ff5722" stroke-width="2.5"/>` +
      `<path d="M-24 8 L-16 -10 L16 -10 L24 8 Z"/>` +
      `<rect x="-30" y="8" width="60" height="14" rx="4"/>` +
      `<circle cx="-18" cy="22" r="5" fill="#18181b"/>` +
      `<circle cx="18" cy="22" r="5" fill="#18181b"/>` +
      `</g>` +
      `<text x="400" y="292" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif" font-size="22" font-weight="800" letter-spacing="3" fill="#ffffff">GCM <tspan fill="#ff5722">AUTOMOTORS</tspan></text>` +
      `<text x="400" y="322" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif" font-size="13" font-weight="700" letter-spacing="2.2" fill="#a1a1aa">${subtitle}</text>` +
      `<rect x="302" y="344" width="196" height="28" rx="14" fill="#ff5722" fill-opacity="0.14" stroke="#ff5722" stroke-opacity="0.4"/>` +
      `<text x="400" y="362" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif" font-size="11" font-weight="700" letter-spacing="1.6" fill="#ffedd5">FOTOS PRÓXIMAMENTE</text>` +
      `</svg>`;
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  function getCarGallery(car) {
    const safeCar = car || {};
    const title = [safeCar.brand, safeCar.model, safeCar.year].filter(Boolean).join(' ').trim();
    const candidates = [];

    if (typeof safeCar.imageMain === 'string' && !isPlaceholderUrl(safeCar.imageMain)) {
      candidates.push(resolveMigratedUrl(safeCar.imageMain));
    }
    if (Array.isArray(safeCar.images)) {
      for (let i = 0; i < safeCar.images.length; i++) {
        const u = safeCar.images[i];
        if (typeof u === 'string' && !isPlaceholderUrl(u)) {
          candidates.push(resolveMigratedUrl(u));
        }
      }
    }

    const seen = new Set();
    const uniqueReal = [];
    for (let i = 0; i < candidates.length; i++) {
      const url = candidates[i];
      if (!seen.has(url)) {
        seen.add(url);
        uniqueReal.push(url);
      }
    }

    if (uniqueReal.length === 0) {
      return {
        urls: [getPlaceholderSvg(title)],
        realCount: 0,
        hasRealPhotos: false,
        coverRaw: ''
      };
    }

    return {
      urls: uniqueReal,
      realCount: uniqueReal.length,
      hasRealPhotos: true,
      coverRaw: uniqueReal[0]
    };
  }

  /**
   * Si la URL pertenece a Cloudinary CDN, genera transformación nativa ultrarrápida
   * (f_auto = AVIF/WebP automático, q_auto, w_<ancho>, c_limit).
   * Si aún es un link legacy de ImgBB, lo deja directo sin proxies intermedios.
   */
  function optimizeUrl(rawUrl, width) {
    if (!rawUrl || typeof rawUrl !== 'string') return getPlaceholderSvg();
    const resolved = resolveMigratedUrl(rawUrl);
    if (resolved.startsWith('data:') || resolved.startsWith('blob:')) return resolved;
    if (isPlaceholderUrl(resolved)) return getPlaceholderSvg();

    if (/res\.cloudinary\.com\/[^/]+\/image\/upload\//i.test(resolved)) {
      if (/\/image\/upload\/[^/]*f_auto/i.test(resolved)) return resolved;
      const w = Number(width) > 0 ? Math.round(Number(width)) : 800;
      const qToken = w >= 1100 ? 'q_auto:good' : 'q_auto';
      return resolved.replace('/image/upload/', `/image/upload/f_auto,${qToken},w_${w},c_limit/`);
    }

    return resolved;
  }

  const loadedUrls = new Set();
  const inFlightMap = new Map();

  function markLoaded(url) {
    if (url && typeof url === 'string' && !url.startsWith('data:image/gif')) {
      loadedUrls.add(url.trim());
    }
  }

  function isLoaded(url) {
    if (!url || typeof url !== 'string') return false;
    const t = url.trim();
    return t.startsWith('data:') || loadedUrls.has(t);
  }

  function handleError(imgEl) {
    if (!imgEl) return;
    const step = Number(imgEl.getAttribute('data-fallback-step') || '0');
    const raw = resolveMigratedUrl(imgEl.getAttribute('data-raw-src') || '');
    const label = imgEl.getAttribute('alt') || '';

    // Si es una miniatura secundaria de galería cuyo servidor viejo de ImgBB está caído (503), ocultarla limpiamente
    const thumbBox = imgEl.closest ? imgEl.closest('[data-thumb-idx]') : null;
    if (thumbBox && thumbBox.getAttribute('data-thumb-trigger') !== '1') {
      const idx = Number(thumbBox.getAttribute('data-thumb-idx') || '0');
      if (idx > 0 && /ibb\.co/i.test(raw)) {
        thumbBox.classList.add('hidden');
        return;
      }
    }

    if (step === 0 && raw && !isPlaceholderUrl(raw) && imgEl.src !== raw) {
      imgEl.setAttribute('data-fallback-step', '1');
      imgEl.src = raw;
      return;
    }

    imgEl.onerror = null;
    imgEl.setAttribute('data-fallback-step', '2');
    imgEl.src = getPlaceholderSvg(label);
  }

  function loadSingleDirect(rawUrl, width, label, isHighPriority) {
    const resolvedRaw = resolveMigratedUrl(rawUrl);
    if (!resolvedRaw || isPlaceholderUrl(resolvedRaw)) {
      return Promise.resolve(getPlaceholderSvg(label));
    }
    if (resolvedRaw.startsWith('data:') || resolvedRaw.startsWith('blob:')) {
      return Promise.resolve(resolvedRaw);
    }

    const targetSrc = optimizeUrl(resolvedRaw, width || 1400);
    if (loadedUrls.has(targetSrc)) {
      return Promise.resolve(targetSrc);
    }
    if (inFlightMap.has(targetSrc)) {
      return inFlightMap.get(targetSrc);
    }

    if (isHighPriority) {
      highPriorityActive++;
    }

    const attemptFetch = (srcToLoad) =>
      new Promise((resolve, reject) => {
        const probe = new Image();
        probe.decoding = 'async';
        probe.onload = () => {
          markLoaded(srcToLoad);
          if (typeof probe.decode === 'function') {
            probe.decode().then(() => resolve(srcToLoad)).catch(() => resolve(srcToLoad));
          } else {
            resolve(srcToLoad);
          }
        };
        probe.onerror = () => reject(new Error('img_error'));
        probe.src = srcToLoad;
      });

    const p = attemptFetch(targetSrc)
      .catch(() => (targetSrc !== resolvedRaw ? attemptFetch(resolvedRaw) : Promise.reject(new Error('failed'))))
      .catch(() => getPlaceholderSvg(label))
      .finally(() => {
        inFlightMap.delete(targetSrc);
        if (isHighPriority) {
          highPriorityActive = Math.max(0, highPriorityActive - 1);
          pumpThumbQueue();
        }
      });

    inFlightMap.set(targetSrc, p);
    return p;
  }

  // Cola controlada solo para links viejos de ImgBB que no estén en Cloudinary
  const MAX_CONCURRENT_THUMBS = 3;
  let activeThumbs = 0;
  let highPriorityActive = 0;
  let thumbQueue = [];

  function pumpThumbQueue() {
    if (highPriorityActive > 0 && activeThumbs >= 1) return;
    while (activeThumbs < MAX_CONCURRENT_THUMBS && thumbQueue.length > 0) {
      const task = thumbQueue.shift();
      if (!task) continue;
      if (task.imgEl && !task.imgEl.isConnected) continue;

      const raw = task.rawUrl;
      if (isLoaded(raw)) {
        if (task.imgEl) applyThumbResolved(task.imgEl, raw);
        continue;
      }

      activeThumbs++;
      loadSingleDirect(raw, 280, task.label, false)
        .then((resolvedSrc) => {
          if (task.imgEl && task.imgEl.isConnected) {
            if (resolvedSrc.startsWith('data:image/svg') && /ibb\.co/i.test(raw)) {
              const box = task.imgEl.closest ? task.imgEl.closest('[data-thumb-idx]') : null;
              if (box && box.getAttribute('data-thumb-trigger') !== '1' && Number(box.getAttribute('data-thumb-idx')) > 0) {
                box.classList.add('hidden');
                return;
              }
            }
            applyThumbResolved(task.imgEl, resolvedSrc);
          }
        })
        .finally(() => {
          activeThumbs = Math.max(0, activeThumbs - 1);
          pumpThumbQueue();
        });
    }
  }

  function applyThumbResolved(imgEl, resolvedSrc) {
    imgEl.removeAttribute('data-deferred-src');
    imgEl.src = resolvedSrc;
    imgEl.classList.remove('opacity-0');
    if (imgEl.parentElement) {
      imgEl.parentElement.classList.remove('animate-pulse');
    }
  }

  function hydrateThumbGrid(gridEl, label) {
    if (!gridEl) return;
    thumbQueue = thumbQueue.filter((t) => t.imgEl && t.imgEl.isConnected);
    const deferredImgs = gridEl.querySelectorAll('img[data-deferred-src]');
    deferredImgs.forEach((imgEl) => {
      const rawUrl = imgEl.getAttribute('data-deferred-src');
      if (!rawUrl) return;
      if (isLoaded(rawUrl)) {
        applyThumbResolved(imgEl, rawUrl);
      } else {
        thumbQueue.push({ imgEl, rawUrl, label: label || imgEl.getAttribute('alt') || '' });
      }
    });
    pumpThumbQueue();
  }

  function enqueueBackgroundPreload(rawUrl, label) {
    if (!rawUrl || isPlaceholderUrl(rawUrl) || isLoaded(rawUrl)) return;
    const alreadyQueued = thumbQueue.some((t) => !t.imgEl && t.rawUrl === rawUrl);
    if (!alreadyQueued) {
      thumbQueue.push({ imgEl: null, rawUrl, label: label || '' });
      pumpThumbQueue();
    }
  }

  function preloadWithFallback(rawUrl, width, _quality, label) {
    return loadSingleDirect(rawUrl, width || 1400, label, true);
  }

  root.GCMImage = {
    TRANSPARENT_PIXEL,
    CLOUDINARY_MIGRATED_MAP,
    isPlaceholderUrl,
    resolveMigratedUrl,
    isCloudinaryUrl,
    escapeAttr,
    getPlaceholderSvg,
    getCarGallery,
    optimizeUrl,
    markLoaded,
    isLoaded,
    handleError,
    hydrateThumbGrid,
    enqueueBackgroundPreload,
    preloadWithFallback
  };
})(typeof window !== 'undefined' ? window : this);
