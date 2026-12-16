export interface NaturalConstant {
  id: string;
  symbol: string;
  latex: string;
  name: string;
  value: number;
  displayValue: string;
  unit: string;
  domain: string;
  note: string;
}

export const CONST = {
  c: 2.99792458e8, // m/s
  e: 1.602176634e-19, // C
  m_e: 9.1093837015e-31, // kg
  m_p: 1.67262192369e-27, // kg
  m_n: 1.67492749804e-27, // kg
  u: 1.6605390666e-27, // kg
  h: 6.62607015e-34, // J*s
  hbar: 1.054571817e-34, // J*s
  epsilon0: 8.8541878128e-12, // F/m
  mu0: 1.25663706212e-6, // N/A^2
  G: 6.6743e-11, // m^3 / (kg s^2)
  g: 9.81, // m/s^2 (Erdbeschleunigung)
  kB: 1.380649e-23, // J/K
  sigma: 5.670374419e-8, // W / (m^2 K^4)
  NA: 6.02214076e23, // 1/mol
  E1_H_eV: -13.605693, // eV
  eV: 1.602176634e-19, // J
} as const;

export interface SiPrefix {
  symbol: string;
  name: string;
  power: number;
  factor: number;
  latex: string;
  example: string;
}

export const SI_PREFIXES: SiPrefix[] = [
  { symbol: 'G', name: 'Giga', power: 9, factor: 1e9, latex: '10^{9}', example: '$E = 7{,}2\\,\\text{GN/C} = 7{,}2 \\cdot 10^9\\,\\text{N/C}$' },
  { symbol: 'M', name: 'Mega', power: 6, factor: 1e6, latex: '10^{6}', example: '$f = 13{,}56\\,\\text{MHz} = 13{,}56 \\cdot 10^6\\,\\text{Hz}$' },
  { symbol: 'k', name: 'Kilo', power: 3, factor: 1e3, latex: '10^{3}', example: '$U_{\\text{B}} = 3{,}0\\,\\text{kV} = 3000\\,\\text{V}$' },
  { symbol: '', name: 'Basiseinheit', power: 0, factor: 1, latex: '10^{0}', example: '$\\text{m},\\, \\text{kg},\\, \\text{s},\\, \\text{A},\\, \\text{V},\\, \\text{C},\\, \\text{N},\\, \\text{T}$' },
  { symbol: 'c', name: 'Zenti', power: -2, factor: 1e-2, latex: '10^{-2}', example: '$d = 5{,}5\\,\\text{cm} = 0{,}055\\,\\text{m}$' },
  { symbol: 'm', name: 'Milli', power: -3, factor: 1e-3, latex: '10^{-3}', example: '$B = 1{,}4\\,\\text{mT} = 1{,}4 \\cdot 10^{-3}\\,\\text{T}$' },
  { symbol: 'µ', name: 'Mikro', power: -6, factor: 1e-6, latex: '10^{-6}', example: '$F = 37\\,\\mu\\text{N} = 37 \\cdot 10^{-6}\\,\\text{N}$' },
  { symbol: 'n', name: 'Nano', power: -9, factor: 1e-9, latex: '10^{-9}', example: '$Q = 26\\,\\text{nC} = 26 \\cdot 10^{-9}\\,\\text{C}$' },
  { symbol: 'p', name: 'Piko', power: -12, factor: 1e-12, latex: '10^{-12}', example: '$C = 110\\,\\text{pF} = 110 \\cdot 10^{-12}\\,\\text{F}$' },
];

export const NATURAL_CONSTANTS: NaturalConstant[] = [
  {
    id: 'c',
    symbol: 'c',
    latex: 'c',
    name: 'Vakuumlichtgeschwindigkeit',
    value: CONST.c,
    displayValue: '2,998 · 10⁸',
    unit: 'm/s',
    domain: 'Relativität · Optik · Quanten',
    note: 'Exakt definiert über $c = \\frac{1}{\\sqrt{\\varepsilon_0 \\cdot \\mu_0}}$. Obergrenze jeder Signalübertragung.',
  },
  {
    id: 'e',
    symbol: 'e',
    latex: 'e',
    name: 'Elementarladung',
    value: CONST.e,
    displayValue: '1,602 · 10⁻¹⁹',
    unit: 'C',
    domain: 'Felder · Millikan · Quanten',
    note: 'Kleinste freie Ladungsportion ($Q = n \\cdot e$); $1\\,\\text{eV} = 1{,}602 \\cdot 10^{-19}\\,\\text{J}$.',
  },
  {
    id: 'h',
    symbol: 'h',
    latex: 'h',
    name: 'Planck’sches Wirkungsquantum',
    value: CONST.h,
    displayValue: '6,626 · 10⁻³⁴',
    unit: 'J·s',
    domain: 'Quantenphysik · Atomphysik',
    note: 'Steigung der $E_{\\text{kin}}(f)$-Geraden beim Photoeffekt; verknüpft $E = h \\cdot f$ und $\\lambda = \\frac{h}{p}$.',
  },
  {
    id: 'epsilon0',
    symbol: 'ε₀',
    latex: '\\varepsilon_0',
    name: 'Elektrische Feldkonstante',
    value: CONST.epsilon0,
    displayValue: '8,854 · 10⁻¹²',
    unit: 'A·s / (V·m)',
    domain: 'Elektrostatik · Kondensator',
    note: 'Zentral im Coulomb-Gesetz, Plattenkondensator $C = \\varepsilon_0 \\cdot \\varepsilon_{\\text{r}} \\cdot \\frac{A}{d}$ und der Energiedichte $\\rho_{\\text{el}}$.',
  },
  {
    id: 'mu0',
    symbol: 'μ₀',
    latex: '\\mu_0',
    name: 'Magnetische Feldkonstante',
    value: CONST.mu0,
    displayValue: '1,257 · 10⁻⁶',
    unit: 'V·s / (A·m)',
    domain: 'Magnetfeld · Induktion',
    note: 'Bestimmt $B = \\mu_0 \\cdot \\mu_{\\text{r}} \\cdot \\frac{N}{l} \\cdot I$ und die Induktivität $L$ der langen Spule.',
  },
  {
    id: 'm_e',
    symbol: 'm_e',
    latex: 'm_{\\text{e}}',
    name: 'Elektronenruhemasse',
    value: CONST.m_e,
    displayValue: '9,109 · 10⁻³¹',
    unit: 'kg',
    domain: 'Elektronenablenkröhre · Fadenstrahlrohr',
    note: 'Spezifische Elektronenladung: $\\frac{e}{m_{\\text{e}}} \\approx 1{,}759 \\cdot 10^{11}\\,\\text{C/kg}$.',
  },
  {
    id: 'm_p',
    symbol: 'm_p',
    latex: 'm_{\\text{p}}',
    name: 'Protonenruhemasse',
    value: CONST.m_p,
    displayValue: '1,673 · 10⁻²⁷',
    unit: 'kg',
    domain: 'Kernphysik · Beschleuniger',
    note: 'Ca. $1836$-mal schwerer als ein Elektron; $1{,}007276\\,\\text{u}$.',
  },
  {
    id: 'm_n',
    symbol: 'm_n',
    latex: 'm_{\\text{n}}',
    name: 'Neutronenruhemasse',
    value: CONST.m_n,
    displayValue: '1,675 · 10⁻²⁷',
    unit: 'kg',
    domain: 'Kernphysik · Massendefekt',
    note: 'Minimal schwerer als das Proton ($1{,}008665\\,\\text{u}$); entscheidend für den Massendefekt $\\Delta m$.',
  },
  {
    id: 'u',
    symbol: 'u',
    latex: 'u',
    name: 'Atomare Masseneinheit',
    value: CONST.u,
    displayValue: '1,661 · 10⁻²⁷',
    unit: 'kg',
    domain: 'Kernphysik · Bindungsenergie',
    note: '$1\\,\\text{u}$ entspricht über $E = m \\cdot c^2$ einer Energie von $931{,}5\\,\\text{MeV}$.',
  },
  {
    id: 'G',
    symbol: 'G',
    latex: 'G',
    name: 'Gravitationskonstante',
    value: CONST.G,
    displayValue: '6,674 · 10⁻¹¹',
    unit: 'm³ / (kg·s²)',
    domain: 'Gravitation · Kepler',
    note: 'Experimentell bestimmt mit der Cavendish-Drehwaage.',
  },
  {
    id: 'g',
    symbol: 'g',
    latex: 'g',
    name: 'Ortsfaktor (Erdoberfläche)',
    value: CONST.g,
    displayValue: '9,81',
    unit: 'm/s²',
    domain: 'Mechanik · Pendel · Millikan',
    note: 'Mittlere Fallbeschleunigung auf der Erdoberfläche.',
  },
  {
    id: 'E1_H',
    symbol: 'E₁(H)',
    latex: 'E_1',
    name: 'Grundzustandsenergie Wasserstoff',
    value: CONST.E1_H_eV,
    displayValue: '−13,6',
    unit: 'eV',
    domain: 'Atomphysik · Balmer-Serie',
    note: 'Energieniveaus im Bohr-Modell: $E_n = -\\frac{13{,}6\\,\\text{eV}}{n^2}$.',
  },
  {
    id: 'kB',
    symbol: 'k_B',
    latex: 'k_{\\text{B}}',
    name: 'Boltzmann-Konstante',
    value: CONST.kB,
    displayValue: '1,381 · 10⁻²³',
    unit: 'J/K',
    domain: 'Thermodynamik · Statistische Physik',
    note: 'Verknüpft Temperatur mit mittlerer Teilchenenergie ($\\bar{E}_{\\text{kin}} = \\frac{3}{2} k_{\\text{B}} T$) und Entropie ($S = k_{\\text{B}} \\ln \\Omega$).',
  },
  {
    id: 'sigma',
    symbol: 'σ',
    latex: '\\sigma',
    name: 'Stefan-Boltzmann-Konstante',
    value: CONST.sigma,
    displayValue: '5,670 · 10⁻⁸',
    unit: 'W/(m²·K⁴)',
    domain: 'Thermodynamik · Klima · Astrophysik',
    note: 'Bestimmt die Wärmestrahlung schwarzer Körper: $P = \\sigma \\cdot A \\cdot T^4$.',
  },
];
