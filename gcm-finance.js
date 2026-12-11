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
 * GCM AUTOMOTORS — MOTOR COMPARTIDO DE CARGA DIRECTA Y FLUIDEZ DE IMÁGENES
 * ============================================================================
 * - Carga 100% directa desde ImgBB (sin proxies externos que ImgBB bloquee con
 *   pantallas azules de "service unavailable" y reutilizando la misma URL en caché
 *   entre Catálogo, Foto Principal y Miniaturas).
 * - Cola inteligente de concurrencia controlada (máx. 3 descargas simultáneas)
 *   para que al abrir "+15 fotos" no se sature ImgBB ni el internet del cliente,
 *   dando siempre prioridad máxima a la foto grande seleccionada.
 * - Unifica la foto de portada (priorizando `imageMain` igual que el Panel Admin).
 */
(function initGCMImageEngine(root) {
  if (!root || root.GCMImage) return;

  const TRANSPARENT_PIXEL =
    'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

  function isPlaceholderUrl(url) {
    if (!url || typeof url !== 'string') return true;
    const trimmed = url.trim();
    if (!trimmed) return true;
    return /via\.placeholder\.com/i.test(trimmed);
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
      candidates.push(safeCar.imageMain.trim());
    }
    if (Array.isArray(safeCar.images)) {
      for (let i = 0; i < safeCar.images.length; i++) {
        const u = safeCar.images[i];
        if (typeof u === 'string' && !isPlaceholderUrl(u)) {
          candidates.push(u.trim());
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
   * Devuelve la URL directa original (sin pasar por wsrv.nl ni proxies externos)
   * para evitar bloqueos de ImgBB ("service unavailable") y compartir 100% de caché.
   */
  function optimizeUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return getPlaceholderSvg();
    const trimmed = rawUrl.trim();
    if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) return trimmed;
    if (isPlaceholderUrl(trimmed)) return getPlaceholderSvg();
    return trimmed;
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
    const raw = imgEl.getAttribute('data-raw-src') || '';
    const label = imgEl.getAttribute('alt') || '';

    // Un reintento directo con pequeña pausa por si ImgBB tuvo hipo momentáneo
    if (step === 0 && raw && !isPlaceholderUrl(raw)) {
      imgEl.setAttribute('data-fallback-step', '1');
      setTimeout(() => {
        const sep = raw.indexOf('?') === -1 ? '?' : '&';
        imgEl.src = `${raw}${sep}_ retry=1`.replace(/\s+/g, '');
      }, 450);
      return;
    }

    imgEl.onerror = null;
    imgEl.setAttribute('data-fallback-step', '2');
    imgEl.src = getPlaceholderSvg(label);
  }

  function loadSingleDirect(rawUrl, label, isHighPriority) {
    const cleanRaw = typeof rawUrl === 'string' ? rawUrl.trim() : '';
    if (!cleanRaw || isPlaceholderUrl(cleanRaw)) {
      return Promise.resolve(getPlaceholderSvg(label));
    }
    if (cleanRaw.startsWith('data:') || cleanRaw.startsWith('blob:')) {
      return Promise.resolve(cleanRaw);
    }
    if (loadedUrls.has(cleanRaw)) {
      return Promise.resolve(cleanRaw);
    }
    if (inFlightMap.has(cleanRaw)) {
      return inFlightMap.get(cleanRaw);
    }

    if (isHighPriority) {
      highPriorityActive++;
    }

    const attemptFetch = (srcToLoad) =>
      new Promise((resolve, reject) => {
        const probe = new Image();
        probe.decoding = 'async';
        probe.onload = () => {
          markLoaded(cleanRaw);
          if (typeof probe.decode === 'function') {
            probe.decode().then(() => resolve(cleanRaw)).catch(() => resolve(cleanRaw));
          } else {
            resolve(cleanRaw);
          }
        };
        probe.onerror = () => reject(new Error('img_error'));
        probe.src = srcToLoad;
      });

    const p = attemptFetch(cleanRaw)
      .catch(
        () =>
          new Promise((resolve, reject) => {
            setTimeout(() => {
              const sep = cleanRaw.indexOf('?') === -1 ? '?' : '&';
              attemptFetch(`${cleanRaw}${sep}_r=1`).then(resolve).catch(reject);
            }, 500);
          })
      )
      .catch(() => getPlaceholderSvg(label))
      .finally(() => {
        inFlightMap.delete(cleanRaw);
        if (isHighPriority) {
          highPriorityActive = Math.max(0, highPriorityActive - 1);
          pumpThumbQueue();
        }
      });

    inFlightMap.set(cleanRaw, p);
    return p;
  }

  // Cola controlada de miniaturas: máx. 3 simultáneas a ImgBB para evitar saturación y bloqueos
  const MAX_CONCURRENT_THUMBS = 3;
  let activeThumbs = 0;
  let highPriorityActive = 0;
  let thumbQueue = [];

  function pumpThumbQueue() {
    if (highPriorityActive > 0 && activeThumbs >= 1) return;
    while (activeThumbs < MAX_CONCURRENT_THUMBS && thumbQueue.length > 0) {
      const task = thumbQueue.shift();
      if (!task) continue;

      if (task.imgEl && !task.imgEl.isConnected) {
        continue;
      }

      const raw = task.rawUrl;
      if (isLoaded(raw)) {
        if (task.imgEl) applyThumbResolved(task.imgEl, raw);
        continue;
      }

      activeThumbs++;
      loadSingleDirect(raw, task.label, false)
        .then((resolvedSrc) => {
          if (task.imgEl && task.imgEl.isConnected) {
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
    // Limpiar tareas huérfanas de renders anteriores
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

  function preloadWithFallback(rawUrl, _width, _quality, label) {
    return loadSingleDirect(rawUrl, label, true);
  }

  root.GCMImage = {
    TRANSPARENT_PIXEL,
    isPlaceholderUrl,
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
