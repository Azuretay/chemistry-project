/* Pure-fluid phase boundaries. Sources, equations and limits are in phase-models.md. */
window.ChemistryPhaseModels = (() => {
    'use strict';
    const PA_PER_ATM = 101325;
    const EXPERIMENTAL = 'Model-based · Experimental correlations';
    const INTERPOLATED = 'Model-based · Interpolated saturation data';
    const outsideCoverage = {state: 'unknown', evidence: 'Unavailable', reason: 'Outside the documented phase model coverage.'};
    const mercurySaturation = [[-4.57618368, 1], [-1.40726277, 1.89], [2.36263541, 2],
        [-31.0889985, 8], [58.0183959, 8.5], [-27.6304546, 9]];

    function vaporPressure(t, criticalK, criticalPa, coefficients) {
        const theta = 1 - t / criticalK;
        return criticalPa * Math.exp(criticalK / t *
            coefficients.reduce((sum, [a, exponent]) => sum + a * theta ** exponent, 0));
    }

    function heliumVaporPressure(t) {
        // ITS-90 Table III gives T as a polynomial of scaled log pressure.
        const superfluidBranch = t < 2.1768;
        const coefficients = superfluidBranch
            ? [1.392408, 0.527153, 0.166756, 0.050988, 0.026514, 0.001975, -0.017976, 0.005409, 0.013259]
            : [3.146631, 1.357655, 0.413923, 0.091159, 0.016349, 0.001826, -0.004325, -0.004973];
        const [center, scale] = superfluidBranch ? [5.6, 2.9] : [10.3, 1.9];
        let low = -1, high = 1;
        for (let i = 0; i < 45; i++) {
            const x = (low + high) / 2;
            const temperature = coefficients.reduceRight((value, coefficient) => value * x + coefficient, 0);
            if (temperature < t) low = x;
            else high = x;
        }
        return Math.exp(center + scale * (low + high) / 2);
    }

    function interpolateSaturation(t, points, pascalsPerUnit) {
        const upperIndex = points.findIndex(([kelvin]) => t <= kelvin || near(t, kelvin));
        if (upperIndex < 0) return;
        const [upperK, upperPressure] = points[upperIndex];
        if (near(t, upperK)) return upperPressure * pascalsPerUnit;
        if (upperIndex === 0) return;
        const [lowerK, lowerPressure] = points[upperIndex - 1];
        const fraction = (1 / t - 1 / lowerK) / (1 / upperK - 1 / lowerK);
        return pascalsPerUnit * lowerPressure * Math.exp(fraction * Math.log(upperPressure / lowerPressure));
    }

    // ITS-90 at the join, then NIST IR 8474, Tables 1 and 4 (K, kPa).
    const heliumCriticalSaturation = [[5, heliumVaporPressure(5) / 1000], [5.1, 212.110], [5.15, 220.461], [5.1953, 228.32]];
    // Tamson, neon vapor-pressure measurements, KIT dissertation Table 5.6 (K, bar).
    const neonSaturation = [
        [25.008, 0.511], [25.400, 0.586], [26.000, 0.716], [26.499, 0.842],
        [26.997, 0.984], [27.501, 1.145], [28.000, 1.319], [28.497, 1.517],
        [28.999, 1.736], [29.501, 1.976], [30.001, 2.244], [30.501, 2.530],
        [30.995, 2.844], [31.500, 3.192], [31.998, 3.565], [32.502, 3.972],
        [33.002, 4.410], [33.499, 4.871], [33.996, 5.384], [34.499, 5.918],
        [35.001, 6.499], [35.502, 7.125], [36.001, 7.776], [36.504, 8.485],
        [37.002, 9.230], [37.499, 10.010], [38.001, 10.848], [38.503, 11.721],
        [38.998, 12.641], [39.497, 13.633], [40.000, 14.680], [40.505, 15.778],
        [41.000, 16.927], [41.499, 18.152], [41.999, 19.424], [42.499, 20.776],
        [42.999, 22.219], [43.507, 23.727], [44.012, 25.312]
    ];
    const neonTripleK = 24.556, neonTriplePa = 43300;
    const models = {
        1: {
            tripleK: 13.957, triplePa: 7360, criticalK: 33.145, criticalPa: 1296400,
            maxK: 1000, referenceMaxK: 1000, maxPa: 80e6, meltingMaxK: 35, fluidMinK: 14, sublimationMinK: 4.7, sublimationMaxK: 13.95,
            saturation: [[-4.89789, 1], [0.988558, 1.5], [0.349689, 2], [0.499356, 2.85]],
            meltingPa: t => PA_PER_ATM * (0.071 + (t - 13.947) * (30.3312 * Math.exp(-5.693 / t) + 2 * t / 3)),
            sublimationPa: t => PA_PER_ATM / 760 * 10 ** (-43.39 / t + 2.5 * Math.log10(t) + 2.047)
        },
        2: {
            // Helium-4 has no solid–liquid–gas triple point.
            criticalK: 5.1953, criticalPa: 228320,
            // NIST IR 8474 §7 supports the warmer normal fluid. Retain the existing pressure cap.
            maxK: 1500, maxPa: 18e6, meltingMinK: 0.8, meltingMaxK: 5.1953, fluidMinK: 1.25,
            saturationPa: t => t <= 5 || near(t, 5)
                ? heliumVaporPressure(t)
                : interpolateSaturation(t, heliumCriticalSaturation, 1000),
            saturationEvidence: t => t > 5 && !near(t, 5) ? INTERPOLATED : EXPERIMENTAL,
            // NIST TN 1334, Eqs. 28–31, EPT-76.
            meltingPa: t => {
                if (t < 1.4676) return PA_PER_ATM * (24.997 + 3.36930 * (t - 0.725) ** 4);
                if (t < 1.7660) return PA_PER_ATM * (99.3328 + t * (-101.44970 + t * 35.1175));
                if (t < 2.0044) return PA_PER_ATM * (17.8537 + t * (-15.49444 + t * 12.57562));
                return 98066.5 * (34.2097 + t * (-45.31231 + t * (32.26926 + t * (-4.91282 + t * 0.310795))));
            }
        },
        7: {
            // Span et al. (2000), Eqs. 4 and 7.
            tripleK: 63.151, triplePa: 12523, criticalK: 126.192, criticalPa: 3395800,
            maxK: 1000, maxPa: 100e6, meltingMaxK: 100, fluidMinK: 63.151,
            saturation: [[-6.12445284, 1], [1.26327220, 1.5], [-0.765910082, 2.5], [-1.77570564, 5]],
            meltingPa: t => 12523 * (1 + 12798.61 * Math.expm1(1.78963 * Math.log(t / 63.151))),
            useModelAtReferencePressure: true,
            // Fray and Schmitt, α/β-N₂, with coefficients tabulated by Johnson et al.
            sublimationMinK: 20, sublimationMaxK: 63.15,
            sublimationPa: t => 1e5 * Math.exp(t <= 35.61
                ? 12.404174 + (-807.35728 + (-3925.5143 + (62965.429 + (-463269.99 + 1324999.3 / t) / t) / t) / t) / t
                : 8.51384232 + (-458.386541 + (-19871.6407 + (480001.675 - 4523786.13 / t) / t) / t) / t)
        },
        8: {
            tripleK: 54.361, triplePa: 146.33, criticalK: 154.581, criticalPa: 5043000,
            // REFPROP 8 lists oxygen to 2000 K and 82 MPa. Above 300 K
            // only the single-phase fluid classification uses that wider range.
            maxK: 1000, referenceFluidAboveK: 300, referenceMaxK: 1000, maxPa: 34e6, fluidMinK: 54.361,
            meltingMaxK: 54.359 * ((34e6 / PA_PER_ATM - 0.0014451) / 2637.33 + 1) ** (1 / 1.769), sublimationMinK: 44, sublimationMaxK: 54.359,
            saturation: [[-6.043938, 1], [1.175627, 1.5], [-0.994086, 3], [-3.456781, 7], [3.361499, 9]],
            meltingPa: t => PA_PER_ATM * (0.0014451 + 2637.33 * Math.expm1(1.769 * Math.log(t / 54.359))),
            // The NBS oxygen fit uses natural logarithms.
            sublimationPa: t => PA_PER_ATM / 760 * Math.exp(-1096.562485 / t - 2.025578307 * Math.log(t) + 28.35976524)
        },
        9: {
            // Straty and Prydz, NBS TN 392, Eqs. 31–32, IPTS-68.
            tripleK: 53.4811, triplePa: 252, criticalK: 144.31, criticalPa: 5215000,
            // Table 6 measures melting through 54.808 K and 13.7392 MPa.
            fluidMinK: 53.4811, meltingMaxK: 54.808, maxK: 300, maxPa: 13e6,
            useModelAtReferencePressure: true,
            meltingPa: t => 252 + 249.975e6 * Math.expm1(2.1845 * Math.log(t / 53.4811)),
            saturationPa: t => {
                const x = (1 - 53.4811 / t) / (1 - 53.4811 / 144.31);
                return 252 * Math.exp(x * (7.89592346 + x * (3.38765063 - 1.34590196 * x) +
                    2.73138936 * (1 - x) ** 1.4327));
            }
        },
        10: {
            tripleK: neonTripleK, triplePa: neonTriplePa, criticalK: 44.4, criticalPa: 2661630,
            // Katti et al. bound the fluid region. The solid fit covers melting at 12 MPa.
            maxK: 700, maxPa: 12e6, meltingMaxK: 50, fluidMinK: neonTripleK,
            useModelAtReferencePressure: true,
            saturationPa: t => interpolateSaturation(t, neonSaturation, 1e5),
            saturationEvidence: () => INTERPOLATED,
            saturationBounds: t => t < neonSaturation[0][0]
                ? [neonTriplePa, neonSaturation[0][1] * 1e5]
                : [neonSaturation.at(-1)[1] * 1e5, 2661630],
            // Solid-neon EOS, Int. J. Thermophys. (2026), Eqs. 15–16.
            sublimationMinK: 15, sublimationMaxK: neonTripleK,
            sublimationPa: t => vaporPressure(t, neonTripleK, neonTriplePa, [[-9.171, 1], [-1.235, 1.5], [-0.563, 5]]),
            meltingPa: t => {
                const ratio = t / neonTripleK - 1;
                return neonTriplePa * (1 + 2208.66 * ratio ** 1.517 + 2624.79 * ratio ** 0.923);
            }
        },
        11: {
            // Fink and Leibowitz (1995), Table 1.2-2. At these pressures,
            // 400 K is already above the experimentally established melting line.
            fluidMinK: 400, maxK: 2500, maxPa: 30e6,
            // Beecroft–Swenson solid data and Bridgman's rising low-pressure
            // melting curve. 370.87 K is the lower NIST TN 2273 fusion bound.
            compressedSolid: {minK: 20, belowK: 370.87, minPa: PA_PER_ATM},
            criticalK: 2503.7, criticalPa: 25.64e6,
            saturationPa: t => 1e6 * Math.exp(11.9463 - 12633.73 / t - 0.4672 * Math.log(t))
        },
        17: {
            // Thol et al. (2021), Eq. 5 and Tables 1, 4–5.
            tripleK: 172.17, triplePa: 1381, criticalK: 416.8654, criticalPa: 7635000,
            fluidMinK: 300, maxK: 440, maxPa: 10e6,
            saturation: [[-6.1289, 1], [1.5112, 1.5], [-1.4523, 2], [-5.6038, 5.94], [3.9923, 7], [-1.2651, 14.8]]
        },
        18: {
            // Tegeler, Span and Wagner (1999), Eqs. 2.7–2.9.
            tripleK: 83.8058, triplePa: 68891, criticalK: 150.687, criticalPa: 4863000,
            maxK: 700, maxPa: 100e6, meltingMaxK: 120, fluidMinK: 83.8058,
            saturation: [[-5.9409785, 1], [1.3553888, 1.5], [-0.46497607, 2], [-1.5399043, 4.5]],
            meltingPa: t => {
                const ratio = Math.log(t / 83.8058);
                return 68891 * (1 - 7476.2665 * Math.expm1(1.05 * ratio) + 9959.0613 * Math.expm1(1.275 * ratio));
            },
            sublimationMinK: 25, sublimationMaxK: 83.8058,
            sublimationPa: t => {
                const theta = 1 - t / 83.8058;
                return 68891 * Math.exp(83.8058 / t * (-11.391604 * theta - 0.39513431 * theta ** 2.7));
            }
        },
        36: {
            tripleK: 115.76, triplePa: 73150, criticalK: 209.46, criticalPa: 5520190,
            fluidMinK: 126.68, saturationMaxK: 208, maxK: 300, maxPa: 8e6,
            // NIST WebBook fit of Theeuwes and Bearman's vapor-pressure measurements.
            saturationPa: t => 1e5 * 10 ** (4.2064 - 539.004 / (t + 8.855)),
            sublimationMinK: 87, sublimationMaxK: 115.76,
            sublimationPa: t => 10 ** (9.86960 - 579.6 / t)
        },
        54: {
            // Šifner and Klomfar (1994), Eq. 5 and Table 12.
            tripleK: 161.36, triplePa: 81624, criticalK: 289.74, criticalPa: 5840000,
            fluidMinK: 170, maxK: 473, maxPa: 10e6,
            saturation: [[-5.988397, 1], [1.358585, 1.5], [-0.9018093, 2.5], [-134.3456, 12]],
            sublimationMinK: 120, sublimationMaxK: 161,
            sublimationPa: t => 10 ** (9.862 - 799.1 / (1.012 * t - 1.878))
        },
        80: {
            tripleK: 234.3156, triplePa: vaporPressure(234.3156, 1764, 167e6, mercurySaturation),
            criticalK: 1764, criticalPa: 167e6,
            maxK: 1900, maxPa: 175e6, meltingMaxK: 245, fluidMinK: 234.3156,
            // Busey–Giauque solid data and Molinar et al.'s rising fusion line.
            // Compression above atmospheric pressure stays on the solid side below the triple temperature.
            compressedSolid: {minK: 100, belowK: 234.3156, minPa: PA_PER_ATM},
            saturation: mercurySaturation,
            // Heydemann's melting polynomial expressed as a temperature rise from the ITS-90 triple point.
            meltingPa: t => {
                const rise = t - 234.3156;
                return vaporPressure(234.3156, 1764, 167e6, mercurySaturation) +
                    1e6 * rise * (19.33114 + rise * (0.0014055 + rise * 0.000067028));
            }
        }
    };
    // Alcock, Itkin and Horrigan (1984), Table 2. Rows are [temperature limit,
    // A, B, C, D]. Solid starts at 298 K and liquid starts at melting.
    // A zero solid limit means the fit ends at melting. An omitted row has no fit.
    const metalVapor = {
        3: [[0, 5.667, -8310], [1000, 5.055, -8023]],
        4: [[0, 8.042, -17020, -0.4440], [1800, 5.786, -15731]],
        11: [[0, 5.298, -5603], [700, 4.704, -5377]],
        12: [[0, 8.489, -7813, -0.8253]],
        13: [[0, 9.459, -17342, -0.7927], [1800, 5.911, -16211]],
        19: [[0, 4.961, -4646], [600, 4.402, -4453]],
        20: [[0, 10.127, -9517, -1.4030]],
        21: [[0, 6.650, -19721, 0.2885, -0.3663], [2000, 5.795, -17681]],
        22: [[0, 11.925, -24991, -1.3376], [2400, 6.358, -22747]],
        23: [[0, 9.744, -27132, -0.5501], [2500, 6.929, -25011]],
        24: [[2000, 6.800, -20733, 0.4391, -0.4094]],
        25: [[0, 12.805, -15097, -1.7896]],
        26: [[0, 7.100, -21723, 0.4536, -0.5846], [2100, 6.347, -19574]],
        27: [[0, 10.976, -22576, -1.0280], [2150, 6.488, -20578]],
        28: [[0, 10.557, -22606, -0.8717], [2150, 6.666, -20765]],
        29: [[0, 9.123, -17748, -0.7317], [1850, 5.849, -16415]],
        30: [[0, 6.102, -6776], [750, 5.378, -6286]],
        31: [[0, 6.657, -14208], [1600, 6.754, -13984, -0.3413]],
        37: [[0, 4.857, -4215], [550, 4.312, -4040]],
        38: [[0, 9.226, -8572, -1.1926]],
        39: [[0, 9.735, -22306, -0.8705], [2300, 5.795, -20341]],
        40: [[0, 10.008, -31512, -0.7890], [2500, 6.806, -30295]],
        41: [[2500, 8.822, -37818, -0.2575]],
        42: [[2500, 11.529, -34626, -1.1331]],
        44: [[0, 9.755, -34154, -0.4723]],
        45: [[0, 10.168, -29010, -0.7068], [2500, 6.802, -26792]],
        46: [[0, 9.502, -19813, -0.9258], [2100, 5.426, -17899]],
        47: [[0, 9.127, -14999, -0.7845], [1600, 5.752, -13827]],
        48: [[0, 5.939, -5799], [650, 5.242, -5392]],
        49: [[0, 5.991, -12548], [1500, 5.374, -12276]],
        50: [[0, 6.036, -15710], [1850, 5.262, -15332]],
        55: [[0, 4.711, -3999], [550, 4.165, -3830]],
        56: [[0, 12.405, -9690, -2.2890], [1200, 4.007, -8163]],
        57: [[0, 7.463, -22551, -0.3142], [2450, 5.911, -21855]],
        58: [[0, 6.139, -21752], [2450, 5.611, -21200]],
        59: [[0, 8.859, -18720, -0.9512], [2200, 4.772, -17315]],
        60: [[0, 8.996, -17264, -0.9519], [2000, 4.912, -15824]],
        62: [[0, 9.988, -11034, -1.3287]],
        63: [[0, 9.240, -9459, -1.1661]],
        64: [[0, 8.344, -20861, -0.5775], [2250, 5.557, -19389]],
        65: [[0, 9.510, -20457, -0.9247], [2200, 5.411, -18639]],
        66: [[0, 9.579, -15336, -1.1114]],
        67: [[0, 9.785, -15899, -1.1753]],
        68: [[0, 9.916, -16642, -1.2154], [1900, 4.688, -14380]],
        69: [[1400, 8.882, -12270, -0.9564]],
        70: [[900, 9.111, -8111, -1.0849]],
        71: [[0, 8.793, -22423, -0.6200], [2350, 5.648, -20302]],
        72: [[0, 9.445, -32482, -0.6735]],
        73: [[2500, 16.807, -41346, -3.2152, 0.7437]],
        74: [[2350, 2.945, -44094, 1.3677]],
        75: [[2500, 11.543, -40726, -1.1629]],
        76: [[2500, 9.419, -41198, -0.3896]],
        77: [[2500, 10.506, -35099, -0.7500]],
        78: [[0, 4.882, -29387, 1.1039, -0.4527], [2500, 6.386, -26856]],
        79: [[0, 9.152, -19343, -0.7479], [2050, 5.832, -18024]],
        81: [[0, 5.971, -9447], [1100, 5.259, -9037]],
        82: [[0, 5.643, -10143], [1200, 4.911, -9701]],
        90: [[0, 8.668, -31483, -0.5288], [2500, -18.453, -24569, 6.6473]],
        91: [[0, 10.552, -34869, -1.0075], [2500, 6.177, -32874]],
        92: [[0, 0.770, -27729, 2.6982, -1.5471], [2500, 20.735, -28776, -4.0962]],
        93: [[0, 19.643, -24886, -3.9991], [2500, 10.076, -23378, -1.3250]],
        94: [[600, 26.160, -19162, -6.6675], [2450, 3.666, -16658]],
        95: [[0, 11.311, -15059, -1.3449]],
        96: [[0, 8.369, -20364, -0.5770], [2200, 5.223, -18292]]
    };

    function predictMetalVapor(number, t, pressure) {
        const fits = metalVapor[number];
        if (!fits || t < 298 || t > 2500 || pressure < 1e-15 || pressure > 1e-3) return null;
        const meltingC = window.ELEMENT_PHASE_DATA.elements[number].meltingC;
        if (!Number.isFinite(meltingC)) return null;
        const meltingK = meltingC + 273.15;
        // The saturation fits do not locate the solid–liquid boundary.
        // Exclude a guard band about the tabulated normal melting temperature.
        if (t >= meltingK * 0.98 && t <= meltingK * 1.02) return null;
        const solid = t < meltingK;
        const fit = fits[solid ? 0 : 1];
        if (!fit) return null;
        const [maxK, a, b, c = 0, d = 0] = fit;
        if (maxK && t > maxK) return null;
        const saturation = 10 ** (a + b / t + c * Math.log10(t) + d * t / 1000);
        if (saturation < 1e-15 || saturation > 1e-3) return null;
        if (pressure >= 0.95 * saturation && pressure <= 1.05 * saturation) {
            return {state: 'unknown', evidence: 'Unavailable', reason: 'Near the estimated low-pressure coexistence boundary.'};
        }
        return {
            state: pressure < saturation ? 'gas' : solid ? 'solid' : 'liquid',
            evidence: 'Model-based · Evaluated vapor-pressure estimate'
        };
    }
    const near = (value, boundary) => Math.abs(value - boundary) < Math.abs(boundary) * 1e-10;

    // Each rectangle lies in a published single-phase fluid region.
    // Temperature and pressure are both above the adopted critical coordinates.
    const supercriticalRanges = {
        16: {minK: 1320, maxK: 1343, minPa: 21e6, maxPa: 25e6}, // Inui et al., fluid sulfur.
        17: {minK: 416.8654, maxK: 440, minPa: 7635000, maxPa: 20e6}, // Thol et al.
        34: {minK: 1900, maxK: 1923, minPa: 39e6, maxPa: 40e6}, // Hosokawa et al.; Inui et al.
        36: {minK: 209.46, maxK: 750, minPa: 5520190, maxPa: 20e6}, // Lemmon–Span; Michels–Prins fusion.
        37: {minK: 2115, maxK: 2123, minPa: 15e6, maxPa: 22.1e6}, // Matsuda et al., Fig. 8; IUPAC critical spread.
        54: {minK: 289.74, maxK: 750, minPa: 5840000, maxPa: 20e6}, // Lemmon–Span; Šifner–Klomfar fusion.
        55: {minK: 2100, maxK: 2200, minPa: 12e6, maxPa: 20e6} // Kozhevnikov fluid data; IUPAC critical spread.
    };

    function predict(number, celsius, atmospheres) {
        if (!Object.hasOwn(window.ELEMENT_PHASE_DATA.elements, number)) return null;
        const model = models[number];
        const t = celsius + 273.15;
        const metal = predictMetalVapor(number, t, atmospheres);
        if (metal) return metal;
        const p = atmospheres * PA_PER_ATM;
        const outsideModel = !model || (t > model.maxK && !near(t, model.maxK)) ||
            (p > model.maxPa && !near(p, model.maxPa));
        const range = supercriticalRanges[number];
        if (outsideModel && range && t > range.minK && !near(t, range.minK) && p > range.minPa && !near(p, range.minPa) &&
            (t <= range.maxK || near(t, range.maxK)) && (p <= range.maxPa || near(p, range.maxPa))) {
            return {state: 'supercritical', evidence: 'Model-based · Reference fluid range'};
        }
        if (!model) return metalVapor[number] ? outsideCoverage : null;
        const {tripleK, triplePa, criticalK, criticalPa} = model;
        const defaultEvidence = t > model.referenceFluidAboveK
            ? 'Model-based · Reference fluid range'
            : EXPERIMENTAL;
        const result = (state, label, evidence = defaultEvidence) => ({state, label, evidence});
        const boundary = (label, evidence) => result('unknown', label, evidence);
        if (outsideModel) return outsideCoverage;
        if (tripleK !== undefined && near(t, tripleK)) {
            if (near(p, triplePa)) return boundary('Triple point · solid, liquid and gas coexist');
            return result(p < triplePa ? 'gas' : 'solid');
        }
        const solid = model.compressedSolid;
        if (solid && t >= solid.minK && t < solid.belowK && p >= solid.minPa) {
            return result('solid', undefined, 'Model-based · Experimental phase bounds');
        }
        if (t < tripleK) {
            if (!model.sublimationPa || (t < model.sublimationMinK && !near(t, model.sublimationMinK)) ||
                (t > model.sublimationMaxK && !near(t, model.sublimationMaxK))) return outsideCoverage;
            const sublimation = model.sublimationPa(t);
            if (near(p, sublimation)) return boundary('Solid and gas coexist');
            return result(p < sublimation ? 'gas' : 'solid');
        }
        const meltingMinK = model.meltingMinK ?? model.fluidMinK;
        if (model.meltingPa && (t >= meltingMinK || near(t, meltingMinK)) &&
            (t <= model.meltingMaxK || near(t, model.meltingMaxK))) {
            const melting = model.meltingPa(t);
            if (near(p, melting)) return boundary('Solid and liquid coexist');
            if (p > melting) return result('solid');
        }
        // A fluid correlation can start above the lower end of a melting fit.
        if (t < model.fluidMinK && !near(t, model.fluidMinK)) return outsideCoverage;
        if (near(t, criticalK) && near(p, criticalPa)) return boundary('Critical point');
        if (near(t, criticalK)) return result(p > criticalPa ? 'liquid' : 'gas');
        if (t > criticalK) return result(p > criticalPa && !near(p, criticalPa) ? 'supercritical' : 'gas');
        if (model.saturationMaxK !== undefined && t > model.saturationMaxK && !near(t, model.saturationMaxK)) return outsideCoverage;
        if (p <= triplePa) return result('gas');
        const saturation = model.saturationPa
            ? model.saturationPa(t)
            : vaporPressure(t, criticalK, criticalPa, model.saturation);
        if (!Number.isFinite(saturation)) {
            // Monotonicity can decide the phase outside the pressure band of an unmodeled join.
            const bounds = model.saturationBounds?.(t);
            if (bounds && p < bounds[0]) return result('gas');
            if (bounds && p > bounds[1]) return result('liquid');
            return outsideCoverage;
        }
        if (saturation < triplePa) return outsideCoverage;
        const evidence = model.saturationEvidence?.(t);
        if (t < criticalK && near(p, saturation)) return boundary('Liquid and gas coexist', evidence);
        return result(p < saturation ? 'gas' : 'liquid', undefined, evidence);
    }

    function referenceUpperC(number) {
        const kelvin = models[number]?.referenceMaxK;
        if (kelvin !== undefined) return kelvin - 273.15;
    }

    return {predict, referenceUpperC, usesModelAtReferencePressure: number => models[number]?.useModelAtReferencePressure};
})();
