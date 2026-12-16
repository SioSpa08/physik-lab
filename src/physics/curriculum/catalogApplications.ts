import type { ExperimentSpec } from './catalogTypes';

/**
 * Real-world technical & everyday physics applications (`category: 'application'`)
 * organized cleanly as a dedicated subsection inside each physics discipline.
 */
export const EXPERIMENTS_APPLICATIONS: ExperimentSpec[] = [
  // =========================================================================
  // MECHANIK (EF) — Knautschzone, Airbag & Kraftstoß
  // =========================================================================
  {
    id: 'app-crumple-zone',
    domain: 'ef',
    category: 'application',
    grade: 'EF',
    abiturRelevant: false,
    topicGroup: 'Anwendungsbeispiele',
    title: 'Knautschzone, Airbag & Kraftstoß',
    shortTitle: 'Knautschzone & Airbag',
    badges: ['EF-Basis', 'Experiment'],
    experimentsList: [
      'Crashtest: Starre Wand vs. Knautschzone vs. Airbag',
      'Kraft-Zeit-Stoß F(t) bei identischer Impulsänderung Δp',
    ],
    presets: [
      {
        id: 'city-airbag',
        label: 'Stadtverkehr 50 km/h (Knautschzone + Airbag)',
        description: 'Typischer Euro-NCAP-Frontaufprall mit ~15 g Spitzenbelastung — überlebbar.',
        params: { v0Kmh: 50, massKg: 1400, stopDistCm: 65, hasAirbag: true },
      },
      {
        id: 'rigid-crash',
        label: 'Starrer Rahmen ohne Knautschzone (50 km/h)',
        description: 'Identischer Impuls Δp, aber nur 10 cm Bremsweg → lebensgefährliche > 150 g!',
        params: { v0Kmh: 50, massKg: 1400, stopDistCm: 10, hasAirbag: false },
      },
      {
        id: 'autobahn',
        label: 'Autobahn-Aufprall (100 km/h)',
        description: 'Doppelte Geschwindigkeit bedeutet 4-fache kinetische Energie und 4-fache Spitzenkraft!',
        params: { v0Kmh: 100, massKg: 1500, stopDistCm: 80, hasAirbag: true },
      },
    ],
    params: [
      { key: 'v0Kmh', label: 'Aufpralltempo $v_0$', unit: 'km/h', kind: 'range', min: 30, max: 130, step: 5, defaultValue: 50 },
      { key: 'massKg', label: 'Fahrzeugmasse $m$', unit: 'kg', kind: 'range', min: 800, max: 2200, step: 100, defaultValue: 1400 },
      { key: 'stopDistCm', label: 'Knautschzone $s$', unit: 'cm', kind: 'range', min: 5, max: 110, step: 5, defaultValue: 65 },
      { key: 'hasAirbag', label: 'Airbag (+28 cm)', unit: '', kind: 'toggle', defaultValue: true },
    ],
    understand: {
      summary: 'Wie Knautschzone und Airbag die Stoßdauer $\\Delta t$ dehnen und so bei identischem Impuls $\\Delta p$ die tödliche Spitzenkraft drastisch senken.',
      keyInsight: 'Beim Aufprall lässt sich die Impulsänderung $\\Delta p = m \\cdot v_0$ nicht verkleinern — aber durch Vergrößern von Bremsweg $s$ und Stoßzeit $\\Delta t$ sinkt $\\bar{F} = \\frac{\\Delta p}{\\Delta t}$ um das Zehnfache.',
      causalChain: [
        { step: '1. Ausgangsimpuls & Energie', detail: 'Vor dem Aufprall trägt der Wagen den Impuls $p = m \\cdot v_0$ und die Energie $E_{\\text{kin}} = \\frac{1}{2} m v_0^2$.' },
        { step: '2. Verformungsarbeit', detail: 'Die Knautschzone wandelt $E_{\\text{kin}}$ über plastische Verformung gezielt in Verformungsarbeit $W = \\bar{F} \\cdot s$ um.' },
        { step: '3. Zeitdehnung (Kraftstoß)', detail: 'Die Fläche unter der $F(t)$-Kurve bleibt exakt $\\Delta p$: Je breiter $\\Delta t$, desto flacher die Kraftspitze $F_{\\text{max}}$.' },
        { step: '4. Airbag-Zusatzweg', detail: 'Der Airbag verlängert den Bremsweg des Kopfes um weitere $\\approx 28\\,\\text{cm}$ und verteilt die Kraft flächig.' },
      ],
    },
    derivation: [
      { title: 'Impulserhaltung & Kraftstoß', explanation: 'Die gesamte Impulsänderung beim Abbremsen bis zum Stillstand entspricht der Fläche unter dem $F(t)$-Diagramm.', latex: '\\Delta p = m \\cdot v_0 = \\int_0^{\\Delta t} F(t)\\,\\mathrm{d}t = \\bar{F} \\cdot \\Delta t' },
      { title: 'Energieerhaltung über den Bremsweg', explanation: 'Gleichsetzen von kinetischer Energie und Verformungsarbeit liefert die mittlere Bremsbeschleunigung $\\bar{a}$.', latex: '\\frac{1}{2} m v_0^2 = \\bar{F} \\cdot s_{\\text{eff}} \\implies \\bar{a} = \\frac{v_0^2}{2 \\cdot s_{\\text{eff}}}' },
      { title: 'Stoßdauer & g-Belastung', explanation: 'Bei näherungsweise halbsinusförmigem Kraftstoß liegt die Spitze um den Faktor $\\frac{\\pi}{2}$ über dem Mittelwert.', latex: '\\Delta t = \\frac{2 \\cdot s_{\\text{eff}}}{v_0}, \\qquad n_g = \\frac{a_{\\text{max}}}{g} \\approx \\frac{\\pi}{2} \\cdot \\frac{v_0^2}{2 g s_{\\text{eff}}}' },
    ],
    abiFocus: {
      operators: ['Berechnen', 'Erläutern', 'Bewerten'],
      pitfalls: [
        'Geschwindigkeit immer zuerst von $\\text{km/h}$ durch Division durch $3{,}6$ in $\\text{m/s}$ umrechnen!',
        'Doppelte Geschwindigkeit vervierfacht sowohl die kinetische Energie als auch die mittlere Bremskraft ($F \\propto v_0^2$).',
      ],
      examTip: 'Im $F(t)$-Diagramm gilt immer: Gleiche Masse und gleiches $v_0$ → exakt gleicher Flächeninhalt $\\Delta p$, egal ob starr oder mit Knautschzone.',
    },
    formulas: [
      {
        id: 'f-app-kraftstoss',
        name: 'Kraftstoß (Impulsänderung)',
        latex: '\\Delta p = F \\cdot \\Delta t',
        variables: [
          { symbol: '\\Delta p', label: 'Impulsänderung', unit: 'N·s' },
          { symbol: 'F', label: 'Mittlere Bremskraft', unit: 'N' },
          { symbol: '\\Delta t', label: 'Stoßdauer', unit: 's' },
        ],
        rearrangements: {
          '\\Delta p': '\\Delta p = F \\cdot \\Delta t',
          F: 'F = \\frac{\\Delta p}{\\Delta t}',
          '\\Delta t': '\\Delta t = \\frac{\\Delta p}{F}',
        },
        manualSteps: {
          F: [{ op: '÷ \\Delta t', latex: 'F = \\frac{\\Delta p}{\\Delta t}' }],
          '\\Delta t': [{ op: '÷ F', latex: '\\Delta t = \\frac{\\Delta p}{F}' }],
        },
        experimentId: 'app-crumple-zone',
        domain: 'ef',
      },
      {
        id: 'f-app-crumple-work',
        name: 'Verformungsarbeit & mittlere Bremskraft',
        latex: '\\frac{1}{2} m \\cdot v_0^2 = \\bar{F} \\cdot s',
        variables: [
          { symbol: 'm', label: 'Fahrzeugmasse', unit: 'kg' },
          { symbol: 'v_0', label: 'Aufpralltempo', unit: 'm/s' },
          { symbol: '\\bar{F}', label: 'Mittlere Kraft', unit: 'N' },
          { symbol: 's', label: 'Knautschweg', unit: 'm' },
        ],
        rearrangements: {
          '\\bar{F}': '\\bar{F} = \\frac{m \\cdot v_0^2}{2 \\cdot s}',
          s: 's = \\frac{m \\cdot v_0^2}{2 \\cdot \\bar{F}}',
          v_0: 'v_0 = \\sqrt{\\frac{2 \\cdot \\bar{F} \\cdot s}{m}}',
        },
        manualSteps: {
          '\\bar{F}': [{ op: '÷ s', latex: '\\bar{F} = \\frac{m \\cdot v_0^2}{2 \\cdot s}' }],
        },
        experimentId: 'app-crumple-zone',
        domain: 'ef',
      },
    ],
    constantsUsed: ['g'],
    teachLesson: {
      phenomenonPrompt: 'Vergleiche im 2D-Kraftstoß-Diagramm die starre Wand mit der Knautschzone: Beide Kurven haben exakt dieselbe Fläche!',
      missionTitle: 'Überlebbare Verzögerung erreichen',
      missionInstruction: 'Stelle bei $v_0 = 50\\,\\text{km/h}$ Knautschzone und Airbag so ein, dass die Spitzenbelastung unter $20\\,g$ bleibt.',
      checkMission: (m) => m.peakG > 0 && m.peakG < 20,
      missionProgressText: (m) => `Aktuelle Spitzenbelastung: ${m.peakG.toFixed(1).replace('.', ',')} g (Ziel: < 20 g)`,
      quizQuestion: 'Warum reduziert eine Verdopplung des Bremswegs die mittlere Aufprallkraft auf die Hälfte?',
      quizChoices: [
        'Weil sich der Impuls halbiert',
        'Weil dieselbe kinetische Energie über den doppelten Weg abgebaut wird ($W = \\bar{F}\\cdot s$)',
        'Weil der Airbag Masse abgibt',
      ],
      quizCorrectIndex: 1,
      quizExplanation: 'Da $E_{\\text{kin}} = \\bar{F} \\cdot s$ konstant bleibt, gilt $\\bar{F} \\propto \\frac{1}{s}$.',
    },
  },

  // =========================================================================
  // RELATIVITÄTSTHEORIE (Q1) — GPS-Satellitennavigation
  // =========================================================================
  {
    id: 'app-gps-relativity',
    domain: 'rel',
    category: 'application',
    grade: 'Q1',
    abiturRelevant: false,
    topicGroup: 'Anwendungsbeispiele',
    title: 'GPS-Satelliten & Relativistische Zeitkorrektur',
    shortTitle: 'GPS & Relativität',
    badges: ['LK-Exklusiv', 'Experiment'],
    experimentsList: [
      'SRT-Zeitdilatation (−7,2 µs/Tag) vs. ART-Gravitation (+45,9 µs/Tag)',
      'Nullpunkt-Orbit bei h = 3 185 km (SRT und ART heben sich auf)',
    ],
    presets: [
      {
        id: 'gps-corr-on',
        label: 'GPS-Orbit (20 200 km, Korrektur AN)',
        description: 'Realbetrieb: +38,6 µs/Tag werkseitig kompensiert → ~3 m Genauigkeit.',
        params: { altitudeKm: 20200, correctionOn: true },
      },
      {
        id: 'gps-corr-off',
        label: 'GPS OHNE Relativität (11,6 km/Tag Drift!)',
        description: 'Zeigt die dramatische Ortsdrift ohne Einstein-Korrektur nach nur einem Tag.',
        params: { altitudeKm: 20200, correctionOn: false },
      },
      {
        id: 'iss-leo',
        label: 'ISS-Orbit (400 km — SRT dominiert!)',
        description: 'Niedriger Orbit mit 7,67 km/s: Die Geschwindigkeit überwiegt → Uhr geht langsamer (−28 µs/Tag)!',
        params: { altitudeKm: 400, correctionOn: false },
      },
      {
        id: 'zero-crossover',
        label: 'Gleichgewichtsorbit (h = 3 185 km)',
        description: 'Exakt bei r = 1,5·R_E heben sich SRT und ART vollständig zu 0 µs/Tag auf!',
        params: { altitudeKm: 3185, correctionOn: false },
      },
    ],
    params: [
      { key: 'altitudeKm', label: 'Bahnhöhe $h$', unit: 'km', kind: 'range', min: 400, max: 35800, step: 200, defaultValue: 20200 },
      { key: 'correctionOn', label: 'Relativitätskorrektur', unit: '', kind: 'toggle', defaultValue: true },
    ],
    understand: {
      summary: 'Warum jedes Smartphone täglich sowohl die Spezielle als auch die Allgemeine Relativitätstheorie für die GPS-Ortung benötigt.',
      keyInsight: 'Im GPS-Orbit ticken Atomuhren durch das Tempo um $7{,}2\\,\\mu\\text{s/Tag}$ langsamer (SRT), aber durch die schwächere Erdgravitation um $45{,}9\\,\\mu\\text{s/Tag}$ schneller (ART) → netto $+38{,}6\\,\\mu\\text{s/Tag} \\hat{=} 11{,}6\\,\\text{km/Tag}$ Fehler!',
      causalChain: [
        { step: '1. Signallaufzeit-Ortung', detail: 'GPS misst die Laufzeit $\\Delta t$ von Funksignalen ($s = c \\cdot \\Delta t$): Schon $1\\,\\mu\\text{s}$ Uhrfehler entspricht $300\\,\\text{m}$ Ortsfehler.' },
        { step: '2. SRT (Bewegung bremst Uhr)', detail: 'Bei $v \\approx 3{,}87\\,\\text{km/s}$ verlangsamt die Zeitdilatation die Satellitenuhr um $-7{,}2\\,\\mu\\text{s/Tag}$.' },
        { step: '3. ART (Höhe beschleunigt Uhr)', detail: 'In $20\\,200\\,\\text{km}$ Höhe ist die Raumzeit weniger stark gekrümmt → die Uhr geht um $+45{,}9\\,\\mu\\text{s/Tag}$ schneller.' },
        { step: '4. Werks-Verstimmung', detail: 'GPS-Uhren werden vor dem Start gezielt auf $10{,}22999999543\\,\\text{MHz}$ verstimmt, sodass sie im Orbit exakt synchron zur Erde ticken.' },
      ],
    },
    derivation: [
      { title: 'SRT-Beitrag (Näherung für v ≪ c)', explanation: 'Taylor-Entwicklung des Lorentzfaktors $\\gamma^{-1} = \\sqrt{1 - v^2/c^2} \\approx 1 - \\frac{v^2}{2c^2}$ mit Kreisbahngeschwindigkeit $v^2 = \\frac{G M_{\\text{E}}}{r}$.', latex: '\\frac{\\Delta t_{\\text{SRT}}}{t} \\approx -\\frac{v^2}{2 c^2} = -\\frac{G M_{\\text{E}}}{2 r c^2}' },
      { title: 'ART-Beitrag (Gravitations-Zeitdilatation)', explanation: 'Der Potentialunterschied zwischen Erdoberfläche $R_{\\text{E}}$ und Orbitradius $r = R_{\\text{E}} + h$ beschleunigt die Uhr.', latex: '\\frac{\\Delta t_{\\text{ART}}}{t} \\approx +\\frac{G M_{\\text{E}}}{c^2}\\left(\\frac{1}{R_{\\text{E}}} - \\frac{1}{r}\\right)' },
      { title: 'Netto-Drift & Gleichgewichtshöhe', explanation: 'Addition beider Effekte zeigt: Bei $r = \\frac{3}{2} R_{\\text{E}}$ ($h \\approx 3\\,185\\,\\text{km}$) verschwindet die Drift exakt!', latex: '\\Delta s = c \\cdot |\\Delta t_{\\text{SRT}} + \\Delta t_{\\text{ART}}| \\approx 11{,}6\\,\\text{km/Tag} \\quad (\\text{bei GPS})' },
    ],
    abiFocus: {
      operators: ['Berechnen', 'Vergleichen', 'Begründen'],
      pitfalls: [
        'SRT und ART wirken im Orbit GEGENEINANDER: Im niedrigen ISS-Orbit überwiegt SRT (Uhr langsamer), im GPS-Orbit überwiegt ART (Uhr schneller).',
        'Bei der Umrechnung von $\\mu\\text{s}$ in $\\text{km}$ stets $10^{-6}\\,\\text{s} \\cdot 3 \\cdot 10^8\\,\\text{m/s} = 300\\,\\text{m}$ beachten.',
      ],
      examTip: 'Das GPS-Beispiel ist der beliebteste Alltagsbeweis im Abitur dafür, dass Relativität nicht nur bei $0{,}9\\,c$, sondern bereits im Alltag unverzichtbar ist.',
    },
    formulas: [
      {
        id: 'f-app-gps-drift',
        name: 'GPS-Ortsfehler aus Uhrzeitdrift',
        latex: '\\Delta s = c \\cdot \\Delta t',
        variables: [
          { symbol: '\\Delta s', label: 'Positionsfehler', unit: 'm' },
          { symbol: 'c', label: 'Lichtgeschwindigkeit', unit: 'm/s' },
          { symbol: '\\Delta t', label: 'Uhrzeit-Drift', unit: 's' },
        ],
        rearrangements: {
          '\\Delta s': '\\Delta s = c \\cdot \\Delta t',
          '\\Delta t': '\\Delta t = \\frac{\\Delta s}{c}',
        },
        manualSteps: {
          '\\Delta t': [{ op: '÷ c', latex: '\\Delta t = \\frac{\\Delta s}{c}' }],
        },
        experimentId: 'app-gps-relativity',
        domain: 'rel',
      },
    ],
    constantsUsed: ['c', 'G'],
    teachLesson: {
      phenomenonPrompt: 'Schalte die Relativitätskorrektur aus und beobachte, wie der rote Fehlerkreis auf der Erde sofort auf über 11 km pro Tag anwächst.',
      missionTitle: 'Den Gleichgewichts-Orbit finden',
      missionInstruction: 'Finde die Bahnhöhe $h$, bei der sich SRT und ART nahezu exakt gegenseitig aufheben ($|\\Delta t_{\\text{net}}| < 2\\,\\mu\\text{s/d}$).',
      checkMission: (m) => Math.abs(m.netUsDay) < 2.0,
      missionProgressText: (m) => `Aktuelle Netto-Drift: ${m.netUsDay >= 0 ? '+' : ''}${m.netUsDay.toFixed(1).replace('.', ',')} µs/d (Ziel: ≈ 0 µs/d)`,
      quizQuestion: 'Welcher Effekt dominiert im GPS-Orbit ($h = 20\\,200\\,\\text{km}$)?',
      quizChoices: [
        'Die SRT-Zeitdilatation (Satellitenuhr geht langsamer)',
        'Die ART-Gravitations-Zeitdilatation (Satellitenuhr geht schneller)',
        'Beide Effekte sind genau gleich groß',
      ],
      quizCorrectIndex: 1,
      quizExplanation: 'Mit $+45{,}9\\,\\mu\\text{s/d}$ überwiegt die ART deutlich gegenüber $-7{,}2\\,\\mu\\text{s/d}$ aus der SRT.',
    },
  },

  // =========================================================================
  // ELEKTRIZITÄT & MAGNETISMUS (Q1) — Induktionskochfeld & ICE-Wirbelstrombremse
  // =========================================================================
  {
    id: 'app-induction-cooktop',
    domain: 'if1',
    category: 'application',
    grade: 'Q1',
    abiturRelevant: false,
    topicGroup: 'Anwendungsbeispiele',
    title: 'Induktionskochfeld (HF-Wirbelströme & Skin-Effekt)',
    shortTitle: 'Induktionskochfeld',
    badges: ['LK-Exklusiv', 'Experiment'],
    experimentsList: [
      'Hochfrequenz-Wirbelströme im Topfboden (Edelstahl vs. Gusseisen vs. Alu vs. Glas)',
      'Skin-Tiefe δ = √(2ρ / (ω μ₀ μᵣ)) im ferromagnetischen Boden',
    ],
    presets: [
      {
        id: 'steel-pot',
        label: 'Edelstahltopf (Stufe 7)',
        description: 'Ferromagnetischer Boden bündelt das Magnetfeld → ~1 700 W direkte Heizleistung.',
        params: { material: 'ferriteSteel', freqKhz: 25, powerLevel: 7 },
      },
      {
        id: 'cast-iron',
        label: 'Gusseisenpfanne (Stufe 9)',
        description: 'Hohe Permeabilität ($\\mu_{\\text{r}} = 260$) + hoher Widerstand → maximale Induktionswärme.',
        params: { material: 'castIron', freqKhz: 35, powerLevel: 9 },
      },
      {
        id: 'alu-weak',
        label: 'Aluminiumtopf (nicht magn.)',
        description: 'Sehr kleine Permeabilität ($\\mu_{\\text{r}} = 1$) und winziger Widerstand → kaum Induktionswärme.',
        params: { material: 'aluminum', freqKhz: 25, powerLevel: 8 },
      },
      {
        id: 'glass-fail',
        label: 'Glastopf (Isolator — 0 W)',
        description: 'Ohne freie Elektronen entstehen keine Wirbelströme → 0 W Heizleistung.',
        params: { material: 'glass', freqKhz: 25, powerLevel: 9 },
      },
    ],
    params: [
      {
        key: 'material',
        label: 'Topfmaterial',
        unit: '',
        kind: 'select',
        defaultValue: 'ferriteSteel',
        options: [
          { value: 'ferriteSteel', label: 'Edelstahl (ferromagnetisch)' },
          { value: 'castIron', label: 'Gusseisen' },
          { value: 'aluminum', label: 'Aluminium (nicht magn.)' },
          { value: 'copper', label: 'Kupfer (nicht magn.)' },
          { value: 'glass', label: 'Glas / Keramik (Isolator)' },
        ],
      },
      { key: 'freqKhz', label: 'Wechselfrequenz $f$', unit: 'kHz', kind: 'range', min: 20, max: 50, step: 5, defaultValue: 25 },
      { key: 'powerLevel', label: 'Leistungsstufe', unit: '', kind: 'range', min: 1, max: 9, step: 1, defaultValue: 7 },
    ],
    understand: {
      summary: 'Wie hochfrequente Magnetfelder Wirbelströme induzieren — zum blitzschnellen Kochen direkt im Topfboden und zum verschleißfreien Bremsen im Hochgeschwindigkeitszug.',
      keyInsight: 'Induktion braucht keinen Kontakt: Eine flache Kupferspule erzeugt durch die kalte Glaskeramik hindurch Wirbelströme im Topf. Ferromagnetisches Eisen verstärkt den Skin-Effekt ($\\delta \\propto 1/\\sqrt{\\mu_{\\text{r}}}$) und erhöht so den wirksamen Heizwiderstand massiv.',
      causalChain: [
        { step: '1. HF-Wechselfeld', detail: 'Wechselstrom ($20\\text{–}50\\,\\text{kHz}$) in der Flachspule erzeugt ein rasch wechselndes Magnetfeld $\\vec{B}(t)$.' },
        { step: '2. Induzierte Wirbelströme', detail: 'Nach dem Induktionsgesetz $U_{\\text{ind}} = -\\dot{\\Phi}$ entstehen geschlossene Kreisströme direkt im leitenden Topfboden.' },
        { step: '3. Skin-Effekt & Joulesche Wärme', detail: 'Durch hohes $\\mu_{\\text{r}}$ fließen die Ströme nur in einer dünnen Randschicht $\\delta < 0{,}3\\,\\text{mm}$ → hohe Verlustwärme $P = I^2 R$.' },
        { step: '4. Lenz-Bremskraft (ICE)', detail: 'Im fahrenden ICE wirken die in der Schiene induzierten Wirbelströme nach Lenz ihrer Ursache entgegen und bremsen berührungslos.' },
      ],
    },
    derivation: [
      { title: 'Induktionsspannung im Hochfrequenzfeld', explanation: 'Ein sinusförmiges Magnetfeld $B(t) = B_0 \\sin(2\\pi f t)$ induziert eine frequenzproportionale Spannung.', latex: 'U_{\\text{ind}}(t) = -\\dot{\\Phi}(t) = -2\\pi f \\cdot B_0 \\cdot A \\cdot \\cos(2\\pi f t)' },
      { title: 'Skin-Tiefe im Topfboden', explanation: 'Hochfrequente Wirbelströme drängen sich nahe der Oberfläche; großes $\\mu_{\\text{r}}$ (Eisen) macht $\\delta$ extrem klein und steigert $R$.', latex: '\\delta = \\sqrt{\\frac{2 \\rho}{\\omega \\cdot \\mu_0 \\cdot \\mu_{\\text{r}}}}' },
      { title: 'Umgesetzte Heiz- bzw. Bremsleistung', explanation: 'Die induzierten Ströme setzen elektrische Energie vollständig in Wärme $P$ um (im ICE wird Bewegungsenergie verheizt).', latex: 'P_{\\text{Joule}} = I_{\\text{Wirbel}}^2 \\cdot R_{\\text{eff}}' },
    ],
    abiFocus: {
      operators: ['Erklären', 'Vergleichen', 'Begründen'],
      pitfalls: [
        'Alu und Kupfer sind zwar hervorragende elektrische Leiter, funktionieren aber auf Induktionsherden schlecht, weil $\\mu_{\\text{r}} \\approx 1$ und ihr Widerstand viel zu klein für hohe Joulesche Wärme ist!',
        'Bei der ICE-Wirbelstrombremse verschwindet die Bremskraft bei $v = 0$ — deshalb braucht jeder Zug für den Stillstand zusätzlich eine mechanische Haltebremse.',
      ],
      examTip: 'Zoome nah an das Ceranfeld heran: Das Glas blendet automatisch transparent auf und zeigt die flache Kupfer-Litzenspule sowie die Ferrit-Flussleiter darunter.',
    },
    formulas: [
      {
        id: 'f-app-skin',
        name: 'Skin-Eindringtiefe von Wirbelströmen',
        latex: '\\delta = \\sqrt{\\frac{2 \\rho}{\\omega \\cdot \\mu_0 \\cdot \\mu_{\\text{r}}}}',
        variables: [
          { symbol: '\\delta', label: 'Skin-Tiefe', unit: 'm' },
          { symbol: '\\rho', label: 'Spez. Widerstand', unit: 'Ω·m' },
          { symbol: '\\omega', label: 'Kreisfrequenz', unit: '1/s' },
          { symbol: '\\mu_{\\text{r}}', label: 'Rel. Permeabilität', unit: '' },
        ],
        experimentId: 'app-induction-cooktop',
        domain: 'if1',
      },
    ],
    constantsUsed: ['mu0'],
    teachLesson: {
      phenomenonPrompt: 'Vergleiche einen ferromagnetischen Edelstahltopf mit einem Aluminium- und einem Glastopf auf derselben Induktionsspule.',
      missionTitle: 'Über 1 500 W Induktionsleistung erreichen',
      missionInstruction: 'Wähle ein geeignetes Topfmaterial und regele Frequenz und Leistungsstufe so ein, dass $P > 1500\\,\\text{W}$ erreicht wird.',
      checkMission: (m) => m.powerW > 1500,
      missionProgressText: (m) => `Aktuelle Heizleistung: ${m.powerW.toFixed(0)} W (Ziel: > 1500 W)`,
      quizQuestion: 'Warum bleibt ein Glastopf auf einem eingeschalteten Induktionskochfeld kalt?',
      quizChoices: [
        'Weil Glas das Magnetfeld reflektiert',
        'Weil Glas ein Isolator ist und keine Wirbelströme fließen können',
        'Weil Glas zu schwer ist',
      ],
      quizCorrectIndex: 1,
      quizExplanation: 'Das Magnetfeld durchdringt das Glas ungehindert, aber ohne freie Ladungsträger entsteht kein Wirbelstrom ($I = 0 \\Rightarrow P = 0$).',
    },
  },
  {
    id: 'app-ice-brake',
    domain: 'if1',
    category: 'application',
    grade: 'Q1',
    abiturRelevant: false,
    topicGroup: 'Anwendungsbeispiele',
    title: 'ICE-3 Linear-Wirbelstrombremse (Dynamische Bremsung)',
    shortTitle: 'ICE-3 Wirbelstrombremse',
    badges: ['LK-Exklusiv', 'Experiment'],
    experimentsList: [
      'Dynamischer Bremsvorgang $v(t)$, Bremsweg $s(t)$ und Bremszeit $t_{\\text{Brems}}$',
      'Einbruch der Wirbelstromkraft bei $v \\to 0$ & Übergabe an mechanische Bremse ($< 50\\,\\text{km/h}$)',
    ],
    presets: [
      { id: 'ice-300', label: 'Schnellfahrt 300 km/h (Vollbremsung)', description: 'Maximale kontaktlose Wirbelstrombremsung mit Übergabe bei 50 km/h.', params: { v0Kmh: 300, bTesla: 1.3, airGapMm: 7, massT: 410, mechHandover: true, brakePct: 100, railMaterial: 'steel' } },
      { id: 'ice-no-mech', label: 'Ohne Festhaltebremse ($v \\to 0$-Problem!)', description: 'Ohne mechanische Bremse bricht $F_{\\text{Wirbel}}$ bei kleinem $v$ ein — Zug rollt extrem lange aus!', params: { v0Kmh: 160, bTesla: 1.2, airGapMm: 7, massT: 410, mechHandover: false, brakePct: 100, railMaterial: 'steel' } },
      { id: 'ice-gap', label: 'Großer Luftspalt (12 mm)', description: '$F_{\\text{Wirbel}} \\propto 1/d^2$ sinkt stark → deutlich längerer Bremsweg!', params: { v0Kmh: 250, bTesla: 1.2, airGapMm: 12, massT: 410, mechHandover: true, brakePct: 100, railMaterial: 'steel' } },
      { id: 'ice-copper', label: 'Kupferschiene (maximale Induktion)', description: 'Hohe Leitfähigkeit $\\sigma$ verstärkt Wirbelströme und Bremskraft drastisch.', params: { v0Kmh: 300, bTesla: 1.4, airGapMm: 6, massT: 410, mechHandover: true, brakePct: 100, railMaterial: 'copper' } },
    ],
    params: [
      { key: 'v0Kmh', label: 'Anfangstempo $v_0$', unit: 'km/h', kind: 'range', min: 40, max: 400, step: 10, defaultValue: 280 },
      { key: 'brakePct', label: 'Bremsstufe (Erregerstrom)', unit: '%', kind: 'range', min: 0, max: 100, step: 5, defaultValue: 100 },
      { key: 'bTesla', label: 'Magnetfeld $B$', unit: 'T', kind: 'range', min: 0.2, max: 2.2, step: 0.1, defaultValue: 1.2 },
      { key: 'airGapMm', label: 'Luftspalt $d$', unit: 'mm', kind: 'range', min: 3, max: 20, step: 1, defaultValue: 7 },
      { key: 'massT', label: 'Zugmasse $m$', unit: 't', kind: 'range', min: 150, max: 900, step: 25, defaultValue: 410 },
      {
        key: 'railMaterial',
        label: 'Schienenmaterial ($\\sigma$)',
        unit: '',
        kind: 'select',
        defaultValue: 'steel',
        options: [
          { value: 'steel', label: 'Stahl (Standard, σ = 5 MS/m)' },
          { value: 'alu', label: 'Aluminium (σ = 35 MS/m)' },
          { value: 'copper', label: 'Kupfer (σ = 58 MS/m)' },
        ],
      },
      { key: 'mechHandover', label: 'Reibungsbremse < 50 km/h', unit: '', kind: 'toggle', defaultValue: true },
    ],
    understand: {
      summary: 'Die lineare Wirbelstrombremse des ICE 3 bremst einen 410-Tonnen-Zug aus 300 km/h völlig berührungslos über einen 7-mm-Luftspalt — und zeigt live, warum sie einen Zug allein niemals zum Stillstand bringen kann.',
      keyInsight: 'Nach dem Induktionsgesetz gilt $U_{\\text{ind}} \\propto v \\cdot B$, daher verschwindet die Bremskraft $F_{\\text{Wirbel}} \\to 0$ im Stillstand! Unterhalb von ca. 50 km/h muss die pneumatische Scheibenbremse übernehmen.',
      causalChain: [
        { step: '1. Elektromagnet-Kufen absenken', detail: 'Alternierende N/S-Magnetpole werden auf 7 mm über die Stahlschiene abgesenkt.' },
        { step: '2. Induzierte Schienen-Wirbelströme', detail: 'Durch die Relativbewegung $v$ ändert sich der magnetische Fluss $\\dot{\\Phi}$ in jedem Schienenabschnitt rapide.' },
        { step: '3. Lenzsche Bremskraft & Schienenwärme', detail: 'Die Wirbelströme bremsen das Drehgestell ab und wandeln die gewaltige kinetische Energie direkt in Schienenwärme um.' },
        { step: '4. Übergabe an Reibungsbremse', detail: 'Unter 50 km/h sinkt $F_{\\text{Wirbel}}$ rapide — die mechanische Bremse übernimmt bis $v = 0$.' },
      ],
    },
    derivation: [
      { title: 'Bewegungsgleichung beim Bremsen', explanation: 'Die Verzögerung $a(t)$ ist geschwindigkeitsabhängig (keine konstante Beschleunigung!).', latex: 'm \\cdot \\dot{v}(t) = -F_{\\text{Wirbel}}(v) - F_{\\text{Reib}} - F_{\\text{Luft}}(v)' },
      { title: 'Kinetische Energie → Schienenwärme', explanation: 'Bei 300 km/h trägt ein 410-t-Zug über 1,4 Gigajoule Bewegungsenergie.', latex: 'E_{\\text{kin}} = \\frac{1}{2} m v_0^2 \\approx 1{,}42\\,\\text{GJ}' },
    ],
    abiFocus: {
      operators: ['Begründen', 'Auswerten', 'Diskutieren'],
      pitfalls: ['Die Wirbelstrombremse ist keine Haltebremse: Im Stillstand ($v = 0$) ist $\\dot{\\Phi} = 0$, also $F_{\\text{Wirbel}} = 0\\,\\text{N}$!'],
      examTip: 'Schalte in der Ableitungskaskade $s(t) \\to v(t) \\to |a(t)|$ den Übergabeknick bei 50 km/h frei — ein Paradebeispiel für nicht-konstante Verzögerung.',
    },
    formulas: [
      {
        id: 'f-ice-eddy',
        name: 'Kinetische Bremsenergie',
        latex: 'E_{\\text{kin}} = \\frac{1}{2} m \\cdot v_0^2',
        variables: [
          { symbol: 'E_{\\text{kin}}', label: 'Bremsenergie', unit: 'J' },
          { symbol: 'm', label: 'Zugmasse', unit: 'kg' },
          { symbol: 'v_0', label: 'Anfangstempo', unit: 'm/s' },
        ],
        experimentId: 'app-ice-brake',
        domain: 'if1',
      },
      {
        id: 'f-ice-stop-work',
        name: 'Mittlere Bremskraft & Bremsweg',
        latex: '\\bar{F}_{\\text{Brems}} \\cdot s = \\frac{1}{2} m \\cdot v_0^2',
        variables: [
          { symbol: '\\bar{F}_{\\text{Brems}}', label: 'Mittlere Bremskraft', unit: 'N' },
          { symbol: 's', label: 'Bremsweg', unit: 'm' },
          { symbol: 'm', label: 'Zugmasse', unit: 'kg' },
          { symbol: 'v_0', label: 'Anfangstempo', unit: 'm/s' },
        ],
        rearrangements: {
          s: 's = \\frac{m \\cdot v_0^2}{2 \\cdot \\bar{F}_{\\text{Brems}}}',
          '\\bar{F}_{\\text{Brems}}': '\\bar{F}_{\\text{Brems}} = \\frac{m \\cdot v_0^2}{2 \\cdot s}',
        },
        experimentId: 'app-ice-brake',
        domain: 'if1',
      },
    ],
    constantsUsed: ['mu0'],
    teachLesson: {
      phenomenonPrompt: 'Löse eine Bremsung aus 280 km/h aus und vergleiche danach das Verhalten mit ausgeschalteter Reibungsbremse.',
      missionTitle: 'ICE unter 2 200 m stoppen',
      missionInstruction: 'Stelle Magnetfeld $B$ und Luftspalt $d$ so ein, dass der ICE aus 280 km/h in weniger als 2 200 m zum Stillstand kommt.',
      checkMission: (m) => m.stopped > 0.5 && m.sM > 100 && m.sM < 2200,
      missionProgressText: (m) => m.stopped > 0.5 ? `Gestoppt nach ${m.sM.toFixed(0)} m (Ziel: < 2 200 m)` : `Aktuell v = ${m.vNowKmh.toFixed(0)} km/h · Weg ${m.sM.toFixed(0)} m`,
      quizQuestion: 'Warum benötigt ein ICE trotz moderner Wirbelstrombremse zusätzlich mechanische Scheibenbremsen?',
      quizChoices: [
        'Weil Magnete ab 50 km/h schmelzen',
        'Weil die induzierte Wirbelstromkraft bei v → 0 verschwindet und den Zug nicht festhalten kann',
        'Weil Stahl unter 50 km/h unmagnetisch wird',
      ],
      quizCorrectIndex: 1,
      quizExplanation: 'Ohne Relativgeschwindigkeit ($v = 0$) gibt es keine Flussänderung $\\dot{\\Phi}$ und damit keine Wirbelströme.',
    },
  },

  // =========================================================================
  // SCHWINGUNGEN & WELLEN (Q1) — Active Noise Cancelling (ANC-Kopfhörer)
  // =========================================================================
  {
    id: 'app-anc-headphones',
    domain: 'if2',
    category: 'application',
    grade: 'Q1',
    abiturRelevant: false,
    topicGroup: 'Anwendungsbeispiele',
    title: 'Active Noise Cancelling (ANC-Kopfhörer)',
    shortTitle: 'Noise Cancelling (ANC)',
    badges: ['LK-Exklusiv', 'Experiment'],
    experimentsList: [
      'Destruktive Schallinterferenz durch 180°-Gegenschall',
      'Warum ANC Flugzeugbrummen löscht, aber hohe Stimmen durchlässt (DSP-Latenz)',
    ],
    presets: [
      {
        id: 'airplane-hum',
        label: 'Flugzeugkabine (180 Hz — optimale Löschung)',
        description: 'Tieffrequentes Turbinenbrummen wird bei 180° Phasenverschiebung um > 20 dB ausgelöscht.',
        params: { freqHz: 180, phaseDeg: 180, gain: 1.0, latencyMs: 0.12, ancOn: true },
      },
      {
        id: 'voice-limit',
        label: 'Hohe Stimme (1 400 Hz — Latenz-Grenze!)',
        description: 'Schon 0,35 ms DSP-Latenz erzeugen 176° Phasenfehler → aus Auslöschung wird Verstärkung!',
        params: { freqHz: 1400, phaseDeg: 180, gain: 1.0, latencyMs: 0.35, ancOn: true },
      },
      {
        id: 'constructive-fail',
        label: 'Fehlphase (0° — Konstruktive Verstärkung!)',
        description: 'Gleiche Phase verdoppelt die Amplitude (+6 dB lauter statt leiser).',
        params: { freqHz: 200, phaseDeg: 0, gain: 1.0, latencyMs: 0.0, ancOn: true },
      },
      {
        id: 'anc-off',
        label: 'ANC ausgeschaltet (Referenz 0 dB)',
        description: 'Direkter Vergleich ohne Gegenschall-Treiber.',
        params: { freqHz: 180, phaseDeg: 180, gain: 1.0, latencyMs: 0.12, ancOn: false },
      },
    ],
    params: [
      { key: 'ancOn', label: 'ANC-Gegenschall', unit: '', kind: 'toggle', defaultValue: true },
      { key: 'freqHz', label: 'Störfrequenz $f$', unit: 'Hz', kind: 'range', min: 60, max: 1600, step: 20, defaultValue: 180 },
      { key: 'phaseDeg', label: 'DSP-Phase $\\Delta\\varphi$', unit: '°', kind: 'range', min: 0, max: 360, step: 5, defaultValue: 180 },
      { key: 'gain', label: 'Verstärkung $g$', unit: '', kind: 'range', min: 0, max: 1.5, step: 0.05, defaultValue: 1.0 },
      { key: 'latencyMs', label: 'DSP-Latenz $\\tau$', unit: 'ms', kind: 'range', min: 0, max: 2.0, step: 0.05, defaultValue: 0.15 },
    ],
    understand: {
      summary: 'Wie moderne ANC-Kopfhörer Lärm durch exakt gegenphasigen Gegenschall ($\\Delta\\varphi = 180^\\circ$) auslöschen — und warum kleinste DSP-Latenzen hohe Frequenzen begrenzen.',
      keyInsight: 'Schall ist eine Druckwelle: Überlagert man $p_{\\text{Stör}}$ mit einer exakt um $\\pi$ ($180^\\circ$) phasenverschobenen Welle gleicher Amplitude, verschwindet der Wechseldruck am Trommelfell ($p_{\\text{res}} = 0$). Hohe Frequenzen scheitern am Latenz-Phasenfehler $\\Delta\\varphi_{\\text{err}} = 360^\\circ \\cdot f \\cdot \\tau$.',
      causalChain: [
        { step: '1. Außen-Mikrofon (Feedforward)', detail: 'Ein MEMS-Mikrofon an der Außenschale tastet die ankommende Störwelle $p_{\\text{Stör}}(t)$ ab.' },
        { step: '2. DSP-Invertierung', detail: 'Der Signalprozessor invertiert das Signal ($\\Delta\\varphi = 180^\\circ$) in wenigen Mikrosekunden.' },
        { step: '3. Latenz-Phasenfehler', detail: 'Jede reale Verzögerung $\\tau$ verschiebt die Phase um $2\\pi f \\tau$ — bei $180\\,\\text{Hz}$ winzig, bei $1400\\,\\text{Hz}$ fatal!' },
        { step: '4. Destruktive Interferenz am Ohr', detail: 'Im Hörkanal überlagern sich Stör- und Gegenschall zu minimaler Restamplitude ($\\Delta L = -20\\lg(A_{\\text{res}}/A_0)$).' },
      ],
    },
    derivation: [
      { title: 'Superposition zweier Schallwellen', explanation: 'Am Trommelfell addieren sich die momentanen Schalldrücke von Stör- und Gegenschall ungestört.', latex: 'p_{\\text{res}}(t) = p_0 \\sin(\\omega t) + g \\cdot p_0 \\sin(\\omega t + \\Delta\\varphi_{\\text{eff}})' },
      { title: 'Resultierende Amplitude (Zeigeraddition)', explanation: 'Der Kosinussatz für zwei Zeiger mit Winkel $\\Delta\\varphi_{\\text{eff}} = \\Delta\\varphi + 2\\pi f \\tau$ liefert die exakte Restamplitude.', latex: 'A_{\\text{res}} = p_0 \\sqrt{1 + g^2 + 2 g \\cos(\\Delta\\varphi_{\\text{eff}})}' },
      { title: 'Schallpegel-Reduktion in Dezibel', explanation: 'Bei $\\Delta\\varphi_{\\text{eff}} = 180^\\circ$ und $g = 1$ verschwindet $A_{\\text{res}}$ theoretisch vollständig.', latex: '\\Delta L = -20 \\cdot \\lg\\left(\\frac{A_{\\text{res}}}{p_0}\\right)\\,\\text{dB}' },
    ],
    abiFocus: {
      operators: ['Erklären', 'Berechnen', 'Diskutieren'],
      pitfalls: [
        'Bei destruktiver Interferenz verschwindet keine Energie aus dem Universum — die akustische Impedanz am Treiber ändert sich und ein Teil wird reflektiert/gedämpft.',
        'Bereits eine halbe Periodendauer Latenz ($\\tau = \\frac{1}{2f}$) kehrt Auslöschung exakt in $+6\\,\\text{dB}$ Verstärkung um!',
      ],
      examTip: 'Schalte auf die 2D-Ansicht um: Alle drei Schalldruckwellen (Störschall, Gegenschall, Restschall) liegen direkt übereinander neben dem Live-dB-Pegelmeter.',
    },
    formulas: [
      {
        id: 'f-app-anc-phase',
        name: 'Latenz-Phasenfehler im ANC-DSP',
        latex: '\\Delta\\varphi_{\\text{err}} = 360^\\circ \\cdot f \\cdot \\tau',
        variables: [
          { symbol: '\\Delta\\varphi_{\\text{err}}', label: 'Phasenfehler', unit: '°' },
          { symbol: 'f', label: 'Schallfrequenz', unit: 'Hz' },
          { symbol: '\\tau', label: 'DSP-Latenzzeit', unit: 's' },
        ],
        rearrangements: {
          '\\Delta\\varphi_{\\text{err}}': '\\Delta\\varphi_{\\text{err}} = 360^\\circ \\cdot f \\cdot \\tau',
          f: 'f = \\frac{\\Delta\\varphi_{\\text{err}}}{360^\\circ \\cdot \\tau}',
          '\\tau': '\\tau = \\frac{\\Delta\\varphi_{\\text{err}}}{360^\\circ \\cdot f}',
        },
        manualSteps: {
          '\\tau': [{ op: '÷ (360° · f)', latex: '\\tau = \\frac{\\Delta\\varphi_{\\text{err}}}{360^\\circ \\cdot f}' }],
        },
        experimentId: 'app-anc-headphones',
        domain: 'if2',
      },
    ],
    constantsUsed: [],
    teachLesson: {
      phenomenonPrompt: 'Beobachte die grüne Restschall-Kurve und die vibrierende Trommelfell-Membran, während du die Phasenverschiebung variierst.',
      missionTitle: 'Über 20 dB Lärmreduktion erzielen',
      missionInstruction: 'Regle Phase $\\Delta\\varphi$, Verstärkung $g$ und Latenz $\\tau$ so ein, dass der Kopfhörer mindestens $20\\,\\text{dB}$ dämpft.',
      checkMission: (m) => m.ancOn > 0.5 && m.reductionDb >= 20,
      missionProgressText: (m) => `Aktuelle Dämpfung: ${m.reductionDb.toFixed(1).replace('.', ',')} dB (Ziel: ≥ 20 dB)`,
      quizQuestion: 'Warum filtern ANC-Kopfhörer tiefe Flugzeuggeräusche viel besser als hohe menschliche Stimmen?',
      quizChoices: [
        'Weil hohe Töne schneller als die Lichtgeschwindigkeit sind',
        'Weil schon kleinste Latenzzeiten $\\tau$ bei hohen Frequenzen große Phasenfehler $\\Delta\\varphi = 2\\pi f\\tau$ erzeugen',
        'Weil Lautsprecher keine hohen Töne abstrahlen können',
      ],
      quizCorrectIndex: 1,
      quizExplanation: 'Da der Phasenfehler proportional zu $f \\cdot \\tau$ wächst, zerstört eine feste Verarbeitungszeit die $180^\\circ$-Bedingung bei hohen Frequenzen viel schneller.',
    },
  },

  // =========================================================================
  // SCHWINGUNGEN & WELLEN (Q1) — 3D-EM-Welle, Polarisation & Photonenpaket
  // =========================================================================
  {
    id: 'app-em-wave-3d',
    domain: 'if2',
    category: 'application',
    grade: 'Q1',
    abiturRelevant: false,
    topicGroup: 'Anwendungsbeispiele',
    title: '3D-Elektromagnetische Welle, Polarisation & Photonenpaket',
    shortTitle: '3D-EM-Welle & Polarisation',
    badges: ['LK-Exklusiv', 'Experiment'],
    experimentsList: [
      'Orthogonale 3D-Felder E ⊥ B ⊥ c (Maxwell-Transversalwelle)',
      'Zirkulare Polarisation (3D-Kino / Satellitenfunk) & Photonen-Wellenpaket',
    ],
    presets: [
      {
        id: 'circular-3d',
        label: 'Zirkular polarisiert (3D-Kino / Satellit)',
        description: 'Der E-Vektor dreht sich schraubenförmig um die Ausbreitungsachse — B folgt exakt 90° versetzt!',
        params: { polMode: 'circular', polAngleDeg: 0, phaseLagDeg: 90, lambdaNm: 532, hasPolarizer: false, polarizerAngleDeg: 45 },
      },
      {
        id: 'linear-malus',
        label: 'Linear polarisiert + Polfilter (Malus)',
        description: 'Drehe den Polarisationsfilter und sieh live, wie die Welle dahinter auf die Durchlassachse projiziert wird.',
        params: { polMode: 'linear', polAngleDeg: 0, phaseLagDeg: 0, lambdaNm: 589, hasPolarizer: true, polarizerAngleDeg: 60 },
      },
      {
        id: 'photon-packet',
        label: 'Photonen-Wellenpaket (Gauß-Einhüllende)',
        description: 'Räumlich lokalisiertes elektromagnetisches Wellenpaket mit Poynting-Energiefluss S.',
        params: { polMode: 'packet', polAngleDeg: 20, phaseLagDeg: 0, lambdaNm: 450, hasPolarizer: false, polarizerAngleDeg: 0 },
      },
      {
        id: 'elliptical-qwp',
        label: 'Elliptisch polarisiert (λ/4-Plättchen)',
        description: 'Frei einstellbare Phasenverschiebung δ zwischen E_y und E_z.',
        params: { polMode: 'elliptical', polAngleDeg: 0, phaseLagDeg: 55, lambdaNm: 633, hasPolarizer: false, polarizerAngleDeg: 0 },
      },
    ],
    params: [
      {
        key: 'polMode',
        label: 'Wellentyp / Polarisation',
        unit: '',
        kind: 'select',
        defaultValue: 'circular',
        options: [
          { value: 'linear', label: 'Linear polarisiert' },
          { value: 'circular', label: 'Zirkular polarisiert (Helix)' },
          { value: 'elliptical', label: 'Elliptisch polarisiert' },
          { value: 'packet', label: 'Photonen-Wellenpaket' },
        ],
      },
      { key: 'lambdaNm', label: 'Wellenlänge $\\lambda$', unit: 'nm', kind: 'range', min: 380, max: 750, step: 5, defaultValue: 532 },
      { key: 'polAngleDeg', label: 'Polarisationsebene $\\theta$', unit: '°', kind: 'range', min: 0, max: 180, step: 5, defaultValue: 0 },
      { key: 'phaseLagDeg', label: 'Phasenversatz $\\delta$ ($E_y/E_z$)', unit: '°', kind: 'range', min: 0, max: 180, step: 5, defaultValue: 90 },
      { key: 'hasPolarizer', label: 'Linearer Polfilter', unit: '', kind: 'toggle', defaultValue: false },
      { key: 'polarizerAngleDeg', label: 'Filterwinkel $\\alpha$', unit: '°', kind: 'range', min: 0, max: 180, step: 5, defaultValue: 45 },
    ],
    understand: {
      summary: 'Multidimensionale 3D-Darstellung einer elektromagnetischen Welle mit senkrecht gekoppelten $\\vec{E}$- und $\\vec{B}$-Feldern, zirkularer Schraubenpolarisation und Photonen-Wellenpaket.',
      keyInsight: 'Licht ist eine dreidimensionale Transversalwelle: $\\vec{E}$, $\\vec{B}$ und die Ausbreitungsrichtung $\\vec{c}$ bilden stets ein Rechtssystem ($\\vec{E} \\perp \\vec{B} \\perp \\vec{c}$). Durch eine $90^\\circ$-Phasenverschiebung zwischen $E_y$ und $E_z$ rotiert der Feldvektor schraubenförmig — das Prinzip moderner 3D-Kino-Brillen!',
      causalChain: [
        { step: '1. Gekoppelte Transversalfelder', detail: 'Jedes sich zeitlich ändernde $\\vec{E}$-Feld erzeugt nach Maxwell ein Wirbel-$\\vec{B}$-Feld und umgekehrt — im Vakuum exakt in Phase.' },
        { step: '2. Photonen-Wellenpaket', detail: 'Ein einzelnes Lichtquant lässt sich räumlich als lokalisiertes Wellenpaket (Überlagerung naher Frequenzen) visualisieren.' },
        { step: '3. Zirkulare Polarisation', detail: 'Überlagert man zwei senkrechte lineare Wellen mit $\\delta = 90^\\circ$ Gangunterschied ($\\lambda/4$), dreht sich die Spitze von $\\vec{E}$ auf einer Helix.' },
        { step: '4. Projektion am Polfilter', detail: 'Ein linearer Analysator projiziert $\\vec{E}$ auf seine Durchlassachse ($I = I_0 \\cos^2(\\theta - \\alpha)$ bei linearer, $I = 0{,}5 I_0$ bei zirkularer Welle).' },
      ],
    },
    derivation: [
      { title: 'Vektorielle Transversalwelle', explanation: 'Elektrisches und magnetisches Feld schwingen quer zur Ausbreitungsachse $+x$ und sind über $c$ gekoppelt.', latex: '\\vec{E}(x,t) = \\begin{pmatrix} 0 \\\\ E_y(x,t) \\\\ E_z(x,t) \\end{pmatrix}, \\qquad \\vec{B} = \\frac{1}{c} (\\hat{e}_x \\times \\vec{E})' },
      { title: 'Poynting-Vektor (Energieflussdichte)', explanation: 'Die Richtung des Energietransports ergibt sich aus dem Kreuzprodukt von $\\vec{E}$ und $\\vec{B}$.', latex: '\\vec{S} = \\frac{1}{\\mu_0} (\\vec{E} \\times \\vec{B}), \\qquad I = \\langle |\\vec{S}| \\rangle \\propto E_0^2' },
      { title: 'Gesetz von Malus (Transmission)', explanation: 'Hinter einem Polarisationsfilter wird nur die parallele Feldkomponente $E_\\parallel = E_0 \\cos(\\Delta\\alpha)$ durchgelassen.', latex: 'I(\\alpha) = I_0 \\cdot \\cos^2(\\theta - \\alpha)' },
    ],
    abiFocus: {
      operators: ['Beschreiben', 'Skizzieren', 'Erläutern'],
      pitfalls: [
        'Häufiger Irrtum: $\\vec{E}$ und $\\vec{B}$ sind im freien Raum NICHT zeitlich um $90^\\circ$ phasenverschoben, sondern räumlich um $90^\\circ$ gedreht — zeitlich erreichen beide ihre Maxima exakt gleichzeitig!',
        'Klicke auf die Kamera-Ansicht „Blick in den Strahl“ oder die 2D-Ansicht, um die Kreis- bzw. Ellipsenbahn von $\\vec{E}$ direkt in der $y$-$z$-Ebene zu sehen.',
      ],
      examTip: 'Die Zirkularpolarisation erklärt im 3D-Kino, warum das 3D-Bild selbst dann funktioniert, wenn man den Kopf leicht zur Seite neigt (anders als bei linearer Polarisation!).',
    },
    formulas: [
      {
        id: 'f-app-em-ratio',
        name: 'Feldverhältnis elektromagnetischer Wellen',
        latex: 'E_0 = c \\cdot B_0',
        variables: [
          { symbol: 'E_0', label: 'Elektrische Amplitude', unit: 'V/m' },
          { symbol: 'c', label: 'Lichtgeschwindigkeit', unit: 'm/s' },
          { symbol: 'B_0', label: 'Magnetische Amplitude', unit: 'T' },
        ],
        rearrangements: {
          E_0: 'E_0 = c \\cdot B_0',
          B_0: 'B_0 = \\frac{E_0}{c}',
        },
        manualSteps: {
          B_0: [{ op: '÷ c', latex: 'B_0 = \\frac{E_0}{c}' }],
        },
        experimentId: 'app-em-wave-3d',
        domain: 'if2',
      },
    ],
    constantsUsed: ['c', 'mu0', 'h'],
    teachLesson: {
      phenomenonPrompt: 'Wechsle in die Kamera-Ansicht „Blick in den Strahl“ (oder in die 2D-Ansicht) und sieh, wie der E-Feldvektor bei zirkularer Polarisation einen Kreis zeichnet.',
      missionTitle: 'Zirkulare Polarisation einstellen',
      missionInstruction: 'Wähle die zirkulare Polarisation und aktiviere den linearen Polfilter — prüfe, dass unabhängig vom Filterwinkel exakt $50\\,\\%$ durchkommen!',
      checkMission: (m) => m.isCircular > 0.5 && Math.abs(m.transmittedFrac - 0.5) < 0.03,
      missionProgressText: (m) => `Aktuelle Transmission: ${(m.transmittedFrac * 100).toFixed(0)} % (Ziel: zirkular + Polfilter = 50 %)`,
      quizQuestion: 'Wie liegen $\\vec{E}$-Feld, $\\vec{B}$-Feld und Ausbreitungsrichtung $\\vec{c}$ bei einer freien EM-Welle zueinander?',
      quizChoices: [
        'Alle drei stehen paarweise senkrecht aufeinander ($\\vec{E} \\perp \\vec{B} \\perp \\vec{c}$)',
        '$\\vec{E}$ schwingt parallel zur Ausbreitungsrichtung (Longitudinalwelle)',
        '$\\vec{E}$ und $\\vec{B}$ sind zeitlich um $90^\\circ$ verschoben',
      ],
      quizCorrectIndex: 0,
      quizExplanation: 'Elektromagnetische Wellen sind Transversalwellen mit $\\vec{E} \\perp \\vec{B} \\perp \\vec{c}$; im Vakuum schwingen beide Felder exakt in Phase.',
    },
  },

  // =========================================================================
  // QUANTENPHYSIK (Q2) — Solarzelle (Innerer Photoeffekt) & eigenständige LED
  // =========================================================================
  {
    id: 'app-solar-led',
    domain: 'if3',
    category: 'application',
    grade: 'Q2',
    abiturRelevant: false,
    topicGroup: 'Anwendungsbeispiele',
    title: 'Solarzelle (Innerer Photoeffekt & Bandlücke)',
    shortTitle: 'Solarzelle & Bandlücke',
    badges: ['LK-Exklusiv', 'Experiment'],
    experimentsList: [
      'Innerer Photoeffekt in Silizium (E_g = 1,12 eV) & GaAs',
      'Thermalisierungsverlust & Infrarot-Transparenz (Shockley-Queisser-Grenze)',
    ],
    presets: [
      {
        id: 'solar-vis',
        label: 'Silizium-Solarzelle (Grün 520 nm)',
        description: '$E_{\\text{Ph}} = 2{,}38\\,\\text{eV} > E_{\\text{g}} = 1{,}12\\,\\text{eV}$: Überschuss wird Wärme!',
        params: { material: 'si', lambdaNm: 520 },
      },
      {
        id: 'solar-opt',
        label: 'Optimum nahe Bandkante (1 020 nm)',
        description: 'Knapp über $E_{\\text{g}}$: über $90\\,\\%$ Einzelphotonen-Wirkungsgrad!',
        params: { material: 'si', lambdaNm: 1020 },
      },
      {
        id: 'solar-ir-trans',
        label: 'Infrarot 1 150 nm (Transparent!)',
        description: '$E_{\\text{Ph}} = 1{,}08\\,\\text{eV} < E_{\\text{g}}$: Silizium ist durchsichtig — $0\\,\\text{mA}$!',
        params: { material: 'si', lambdaNm: 1150 },
      },
    ],
    params: [
      {
        key: 'material',
        label: 'Halbleiter-Material',
        unit: '',
        kind: 'select',
        defaultValue: 'si',
        options: [
          { value: 'si', label: 'Silizium (1,12 eV)' },
          { value: 'gaas', label: 'GaAs (1,42 eV)' },
          { value: 'gap_red', label: 'GaP (1,90 eV)' },
        ],
      },
      { key: 'lambdaNm', label: 'Lichtwellenlänge $\\lambda$', unit: 'nm', kind: 'range', min: 350, max: 1150, step: 10, defaultValue: 520 },
    ],
    understand: {
      summary: 'Die quantenphysikalische Umkehrung im Alltag: Solarzellen wandeln Photonen ab der Bandlücke $E_{\\text{g}}$ in Strom um, LEDs wandeln elektrische Spannung $e\\cdot U_{\\text{S}}$ direkt in Lichtquanten $h\\cdot f$.',
      keyInsight: 'Sowohl die Schwellenspannung einer LED ($U_{\\text{S}} \\approx E_{\\text{g}}/e$) als auch der maximale Wirkungsgrad einer Solarzelle (~33 %) folgen direkt aus der Quantisierung der Photonenenergie $E_{\\text{Ph}} = \\frac{h c}{\\lambda}$!',
      causalChain: [
        { step: '1. Quanten-Bandlücke E_g', detail: 'Zwischen Valenz- und Leitungsband liegt eine verbotene Energiezone der Breite $E_{\\text{g}}$.' },
        { step: '2. Schwellenbedingung', detail: 'Nur Photonen mit $h f \\ge E_{\\text{g}}$ (Solar) bzw. Elektronen ab $e U_{\\text{S}} \\ge E_{\\text{g}}$ (LED) überwinden die Lücke.' },
        { step: '3. Thermalisierungsverlust', detail: 'In einer Solarzelle geht jede Überschussenergie $E_{\\text{Ph}} - E_{\\text{g}}$ kurzwelliger Photonen als Kristallwärme verloren.' },
        { step: '4. Strahlende Rekombination', detail: 'In der LED fallen Elektronen über die Bandlücke zurück und senden schmalbandige Photonen der Farbe $\\lambda = \\frac{h c}{E_{\\text{g}}}$ aus.' },
      ],
    },
    derivation: [
      { title: 'Energiebilanz der Leuchtdiode', explanation: 'Ab der Einsatzspannung $U_{\\text{S}}$ reicht die elektrische Arbeit $e \\cdot U_{\\text{S}}$ exakt für ein Photon der Energie $E_{\\text{g}}$.', latex: 'e \\cdot U_{\\text{S}} \\approx E_{\\text{g}} = h \\cdot f = \\frac{h \\cdot c}{\\lambda}' },
      { title: 'Bestimmung von h mit farbigen LEDs', explanation: 'Trägt man $U_{\\text{S}}$ verschiedener LEDs über ihrer Lichtfrequenz $f$ auf, ergibt die Steigung direkt $\\frac{h}{e}$.', latex: 'h \\approx \\frac{e \\cdot U_{\\text{S}}}{f} = \\frac{e \\cdot U_{\\text{S}} \\cdot \\lambda}{c}' },
      { title: 'Einzelphotonen-Wirkungsgrad (Solarzelle)', explanation: 'Für $E_{\\text{Ph}} \\ge E_{\\text{g}}$ bleibt nur der Bandlückenanteil nutzbar; für $E_{\\text{Ph}} < E_{\\text{g}}$ ist $\\eta = 0$.', latex: '\\eta(\\lambda) = \\frac{E_{\\text{g}}}{E_{\\text{Ph}}} = \\frac{E_{\\text{g}} \\cdot \\lambda}{h \\cdot c} \\qquad (E_{\\text{Ph}} \\ge E_{\\text{g}})' },
    ],
    abiFocus: {
      operators: ['Bestimmen', 'Erklären', 'Vergleichen'],
      pitfalls: [
        'Die LED ist das exakte Gegenstück zur Fotozelle (äußerer Photoeffekt) — beim Schulversuch mit LEDs fehlt aber die Austrittsarbeit $W_{\\text{A}}$, sodass $U_{\\text{S}}(f)$ fast durch den Ursprung verläuft!',
        'Eine Silizium-Solarzelle absorbiert Infrarot mit $\\lambda > 1107\\,\\text{nm}$ gar nicht, verliert aber bei blauem Licht über die Hälfte als Wärme.',
      ],
      examTip: 'Wechsle in die 2D-Ansicht für das animierte Bändermodell mit Valenzband, Bandlücke $E_{\\text{g}}$, Leitungsband und Wärmeverlust-Pfeil.',
    },
    formulas: [
      {
        id: 'f-app-led-planck',
        name: 'LED-Schwellenspannung & Photonenenergie',
        latex: 'e \\cdot U_{\\text{S}} = \\frac{h \\cdot c}{\\lambda}',
        variables: [
          { symbol: 'U_{\\text{S}}', label: 'Schwellenspannung', unit: 'V' },
          { symbol: '\\lambda', label: 'Emissionswellenlänge', unit: 'm' },
          { symbol: 'h', label: 'Planck-Konstante', unit: 'J·s' },
        ],
        rearrangements: {
          'U_{\\text{S}}': 'U_{\\text{S}} = \\frac{h \\cdot c}{e \\cdot \\lambda}',
          '\\lambda': '\\lambda = \\frac{h \\cdot c}{e \\cdot U_{\\text{S}}}',
          h: 'h = \\frac{e \\cdot U_{\\text{S}} \\cdot \\lambda}{c}',
        },
        manualSteps: {
          'U_{\\text{S}}': [{ op: '÷ e', latex: 'U_{\\text{S}} = \\frac{h \\cdot c}{e \\cdot \\lambda}' }],
          h: [{ op: '· λ ÷ c', latex: 'h = \\frac{e \\cdot U_{\\text{S}} \\cdot \\lambda}{c}' }],
        },
        experimentId: 'app-solar-led',
        domain: 'if3',
      },
    ],
    constantsUsed: ['h', 'c', 'e'],
    teachLesson: {
      phenomenonPrompt: 'Vergleiche im LED-Modus die rote GaP-LED mit der blauen InGaN-LED und lies in der Kennlinie jeweils die Einsatzspannung ab.',
      missionTitle: 'Inneren Photoeffekt in Silizium testen',
      missionInstruction: 'Wechsle in den Solarzellen-Modus (Silizium) und stelle eine Wellenlänge ein, bei der der Quanten-Wirkungsgrad über $80\\,\\%$ liegt.',
      checkMission: (m) => m.egEv < 1.2 && m.efficiencyPct >= 80,
      missionProgressText: (m) => `Aktueller Einzelphotonen-Wirkungsgrad: ${m.efficiencyPct.toFixed(0)} % (Ziel: ≥ 80 % bei Silizium)`,
      quizQuestion: 'Warum benötigt eine blaue LED eine höhere Schwellenspannung als eine rote LED?',
      quizChoices: [
        'Weil blaues Licht eine größere Wellenlänge hat',
        'Weil blaue Photonen energiereicher sind und daher eine größere Bandlücke $E_{\\text{g}} = e U_{\\text{S}}$ erfordern',
        'Weil der Draht dicker ist',
      ],
      quizCorrectIndex: 1,
      quizExplanation: 'Kürzere Wellenlänge bedeutet höhere Photonenenergie $E = h c / \\lambda$, also muss die Bandlücke $E_{\\text{g}}$ größer sein.',
    },
  },
  {
    id: 'app-led-diode',
    domain: 'if3',
    category: 'application',
    grade: 'Q2',
    abiturRelevant: false,
    topicGroup: 'Anwendungsbeispiele',
    title: 'Leuchtdiode (LED) & h-Bestimmung',
    shortTitle: 'LED & Planck-h',
    badges: ['LK-Exklusiv', 'Experiment'],
    experimentsList: [
      'Schwellenspannung farbiger LEDs (Rot, Grün, Blau) und U-I-Kennlinie',
      'Bestimmung von h über e·U_S ≈ h·f',
    ],
    presets: [
      { id: 'led-blue', label: 'Blaue InGaN-LED (2,85 V)', description: 'Hohe Bandlücke liefert kurzwelliges blaues Licht (435 nm).', params: { material: 'ingan_blue', forwardV: 3.1 } },
      { id: 'led-green', label: 'Grüne InGaN-LED (2,35 V)', description: 'Mittlere Bandlücke (528 nm).', params: { material: 'ingan_green', forwardV: 2.6 } },
      { id: 'led-red', label: 'Rote GaP-LED (1,90 V)', description: 'Leuchtet bereits ab 1,90 V rot (653 nm).', params: { material: 'gap_red', forwardV: 2.2 } },
    ],
    params: [
      {
        key: 'material',
        label: 'LED-Halbleiter',
        unit: '',
        kind: 'select',
        defaultValue: 'ingan_blue',
        options: [
          { value: 'gaas', label: 'GaAs Infrarot (1,42 eV)' },
          { value: 'gap_red', label: 'GaP Rot-LED (1,90 eV)' },
          { value: 'ingan_green', label: 'InGaN Grün-LED (2,35 eV)' },
          { value: 'ingan_blue', label: 'InGaN Blau-LED (2,85 eV)' },
        ],
      },
      { key: 'forwardV', label: 'Durchlassspannung $U_{\\text{F}}$', unit: 'V', kind: 'range', min: 0, max: 4.0, step: 0.05, defaultValue: 3.1 },
    ],
    understand: {
      summary: 'In einer Leuchtdiode rekombinieren Elektronen und Löcher am p-n-Übergang und senden Photonen der exakten Bandlückenenergie $E_{\\text{g}} = h\\cdot f$ aus — die Umkehrung der Solarzelle!',
      keyInsight: 'Trägt man die Schwellenspannung $U_{\\text{S}}$ verschiedener LED-Farben über der Lichtfrequenz $f$ auf, ergibt die Steigung direkt $\\frac{h}{e}$.',
      causalChain: [
        { step: '1. Schwellenspannung anlegen', detail: 'Unterhalb $U_{\\text{S}} \\approx E_{\\text{g}}/e$ sperrt die Raumladungszone — $I \\approx 0\\,\\text{mA}$.' },
        { step: '2. Injektion & Rekombination', detail: 'Ab $U_{\\text{F}} \\ge U_{\\text{S}}$ rekombinieren Elektronen vom Leitungs- ins Valenzband.' },
        { step: '3. Monochromatisches Photon', detail: 'Die Energiedifferenz wird als Lichtquant der Wellenlänge $\\lambda = h c / E_{\\text{g}}$ abgestrahlt.' },
      ],
    },
    derivation: [
      { title: 'Planck-Bestimmung per LED', explanation: 'Gleichsetzen von elektrischer Arbeit $e\\cdot U_{\\text{S}}$ und Photonenenergie $h\\cdot f$.', latex: 'e \\cdot U_{\\text{S}} = h \\cdot f = \\frac{h c}{\\lambda} \\implies h = \\frac{e \\cdot U_{\\text{S}} \\cdot \\lambda}{c}' },
    ],
    abiFocus: {
      operators: ['Bestimmen', 'Erläutern', 'Auswerten'],
      pitfalls: ['Im Gegensatz zur Fotozelle gibt es bei der LED keine Austrittsarbeit $W_{\\text{A}}$ — die Gerade $U_{\\text{S}}(f)$ geht fast durch den Ursprung!'],
      examTip: 'Nutze die Messreihe & Linearisierung im rechten Panel, um aus drei LED-Farben experimentell $h$ zu fitten!',
    },
    formulas: [
      {
        id: 'f-app-led-only-planck',
        name: 'LED-Schwellenspannung & Planck-h',
        latex: 'e \\cdot U_{\\text{S}} = \\frac{h \\cdot c}{\\lambda}',
        variables: [
          { symbol: 'U_{\\text{S}}', label: 'Schwellenspannung', unit: 'V' },
          { symbol: '\\lambda', label: 'Emissionswellenlänge', unit: 'm' },
          { symbol: 'h', label: 'Planck-Konstante', unit: 'J·s' },
          { symbol: 'c', label: 'Lichtgeschwindigkeit', unit: 'm/s' },
        ],
        rearrangements: {
          'U_{\\text{S}}': 'U_{\\text{S}} = \\frac{h \\cdot c}{e \\cdot \\lambda}',
          '\\lambda': '\\lambda = \\frac{h \\cdot c}{e \\cdot U_{\\text{S}}}',
          h: 'h = \\frac{e \\cdot U_{\\text{S}} \\cdot \\lambda}{c}',
        },
        manualSteps: {
          h: [{ op: '· λ ÷ c', latex: 'h = \\frac{e \\cdot U_{\\text{S}} \\cdot \\lambda}{c}' }],
          'U_{\\text{S}}': [{ op: '÷ e', latex: 'U_{\\text{S}} = \\frac{h \\cdot c}{e \\cdot \\lambda}' }],
        },
        experimentId: 'app-led-diode',
        domain: 'if3',
      },
      {
        id: 'f-app-led-bandgap',
        name: 'Halbleiter-Bandlücke & Photonenfrequenz',
        latex: 'E_{\\text{g}} = h \\cdot f',
        variables: [
          { symbol: 'E_{\\text{g}}', label: 'Bandlückenenergie', unit: 'J' },
          { symbol: 'h', label: 'Planck-Konstante', unit: 'J·s' },
          { symbol: 'f', label: 'Lichtfrequenz', unit: 'Hz' },
        ],
        rearrangements: {
          f: 'f = \\frac{E_{\\text{g}}}{h}',
          h: 'h = \\frac{E_{\\text{g}}}{f}',
        },
        experimentId: 'app-led-diode',
        domain: 'if3',
      },
    ],
    constantsUsed: ['h', 'c', 'e'],
    teachLesson: {
      phenomenonPrompt: 'Vergleiche die Einsatzspannung einer roten und einer blauen LED an der I(U)-Kennlinie.',
      missionTitle: 'Rote LED exakt über Schwelle zünden',
      missionInstruction: 'Wähle die rote GaP-LED und stelle eine Spannung zwischen 1,95 V und 2,35 V ein.',
      checkMission: (m) => m.egEv > 1.8 && m.egEv < 2.0 && m.currentMa > 1,
      missionProgressText: (m) => `Aktueller LED-Strom: ${m.currentMa.toFixed(1)} mA (Bandlücke ${m.egEv.toFixed(2)} eV)`,
      quizQuestion: 'Welche LED benötigt die niedrigste Schwellenspannung U_S?',
      quizChoices: ['Blaue LED (435 nm)', 'Grüne LED (528 nm)', 'Rote LED (653 nm)'],
      quizCorrectIndex: 2,
      quizExplanation: 'Rotes Licht hat die kleinste Frequenz f und damit die kleinste Bandlücke E_g = h·f = e·U_S.',
    },
  },

  // =========================================================================
  // ATOM- & KERNPHYSIK (Q2) — PET-Scanner & eigenständiges MRT-Kernspin
  // =========================================================================
  {
    id: 'app-mri-pet',
    domain: 'if4',
    category: 'application',
    grade: 'Q2',
    abiturRelevant: false,
    topicGroup: 'Anwendungsbeispiele',
    title: 'PET-Scanner (Antimaterie & 511-keV-Koinzidenz)',
    shortTitle: 'PET-Scanner (Antimaterie)',
    badges: ['LK-Exklusiv', 'Experiment'],
    experimentsList: [
      'β⁺-Zerfall (¹⁸F) → Paarvernichtung e⁺ + e⁻ → 2 γ (511 keV, 180°)',
      'Time-of-Flight-Koinzidenz & Line of Response (LOR)',
    ],
    presets: [
      { id: 'pet-tumor', label: 'Tumor-Hotspot (exzentrisch)', description: 'Zeitdifferenz Δt im Pikosekundenbereich ortet den Ursprung.', params: { hotspotX: 0.4, hotspotZ: -0.25 } },
      { id: 'pet-center', label: 'Zentrum (Δt = 0 ps)', description: 'Beide 511-keV-Photonen treffen exakt gleichzeitig ein.', params: { hotspotX: 0.0, hotspotZ: 0.0 } },
    ],
    params: [
      { key: 'hotspotX', label: 'Tracer-Position $x$', unit: 'rel.', kind: 'range', min: -0.75, max: 0.75, step: 0.05, defaultValue: 0.35 },
      { key: 'hotspotZ', label: 'Tracer-Position $y$', unit: 'rel.', kind: 'range', min: -0.75, max: 0.75, step: 0.05, defaultValue: -0.2 },
    ],
    understand: {
      summary: 'Wie zwei Kernphysik-Prinzipien die moderne Diagnostik prägen: Antimaterie-Vernichtungsstrahlung im PET-Scanner und strahlungsfreie Protonen-Kernspinresonanz im MRT.',
      keyInsight: 'Im PET nutzt die Medizin echte Antimaterie: Ein Positron aus $^{18}\\text{F}$ zerstrahlt mit einem Elektron exakt zu zwei $511\\,\\text{keV}$-Gammaquanten im $180^\\circ$-Winkel ($E = m_{\\text{e}} c^2$). Das MRT kommt dagegen komplett ohne ionisierende Strahlung aus und regt $^1\\text{H}$-Protonen gezielt mit Radiowellen bei $f_{\\text{L}} = 42{,}58\\,\\frac{\\text{MHz}}{\\text{T}} \\cdot B_0$ an.',
      causalChain: [
        { step: '1. Tracer-Aufnahme (PET)', detail: 'Zucker-Tracer $^{18}\\text{F-FDG}$ ($T_{1/2} = 109{,}8\\,\\text{min}$) reichert sich in stoffwechselaktivem Gewebe an und zerfällt per $\\beta^+$.' },
        { step: '2. Paarvernichtung (180°)', detail: 'Das Positron $e^+$ trifft auf ein Gewebe-Elektron $e^-$: Aus Energie- und Impulserhaltung entstehen zwei $511\\,\\text{keV}$-Photonen in Gegenrichtung.' },
        { step: '3. Koinzidenz & Time-of-Flight', detail: 'Zwei gegenüberliegende Detektoren melden einen gleichzeitigen Treffer — der Schnittpunkt vieler Fluglinien (LOR) ortet den Tumor millimetergenau.' },
        { step: '4. Larmor-Resonanz (MRT)', detail: 'Im supraleitenden Feld $B_0$ präzedieren Wasserstoffkerne mit $f_{\\text{L}}$ und liefern bei resonanter HF-Anregung kontrastreiche Weichteilbilder.' },
      ],
    },
    derivation: [
      { title: 'Ruheenergie der Paarvernichtung (PET)', explanation: 'Die Ruhemasse von Elektron und Positron ($2 m_{\\text{e}}$) geht vollständig in zwei gleich energiereiche Gammaquanten über.', latex: 'E_\\gamma = m_{\\text{e}} \\cdot c^2 = 8{,}187 \\cdot 10^{-14}\\,\\text{J} = 511{,}0\\,\\text{keV}' },
      { title: 'Flugzeit-Ortsbestimmung (ToF-PET)', explanation: 'Aus der Pikosekunden-Zeitdifferenz $\\Delta t$ beider Detektoren folgt der genaue Ursprung entlang der Fluglinie.', latex: '\\Delta x = \\frac{c \\cdot \\Delta t}{2}' },
      { title: 'Larmorfrequenz der Protonen (MRT)', explanation: 'Die Resonanzfrequenz der $^1\\text{H}$-Kernspins wächst streng linear mit der magnetischen Flussdichte $B_0$.', latex: 'f_{\\text{L}} = \\frac{\\gamma_{\\text{p}}}{2\\pi} \\cdot B_0 \\approx 42{,}58\\,\\frac{\\text{MHz}}{\\text{T}} \\cdot B_0' },
    ],
    abiFocus: {
      operators: ['Berechnen', 'Erläutern', 'Vergleichen'],
      pitfalls: [
        'Bei der Paarvernichtung entstehen ZWEI Gammaquanten statt eines einzigen — sonst wäre die Impulserhaltung im Ruhesystem verletzt!',
        'MRT-Scanner arbeiten mit Radiowellen im UKW-Bereich ($64\\text{–}128\\,\\text{MHz}$), deren Photonenenergie um viele Größenordnungen unter der Ionisationsenergie liegt (keine Röntgen-/Kernstrahlung!).',
      ],
      examTip: 'Wechsle in die 2D-Ansicht: Im PET siehst du, wie sich alle Lines of Response (LOR) exakt im Tumor-Hotspot schneiden; im MRT erscheint die scharfe Larmor-Resonanzkurve.',
    },
    formulas: [
      {
        id: 'f-app-pet-annih',
        name: 'PET-Vernichtungsstrahlung (511 keV)',
        latex: 'E_\\gamma = m_{\\text{e}} \\cdot c^2',
        variables: [
          { symbol: 'E_\\gamma', label: 'Photonenenergie', unit: 'J' },
          { symbol: 'm_{\\text{e}}', label: 'Elektronenmasse', unit: 'kg' },
          { symbol: 'c', label: 'Lichtgeschwindigkeit', unit: 'm/s' },
        ],
        experimentId: 'app-mri-pet',
        domain: 'if4',
      },
      {
        id: 'f-app-mrt-larmor',
        name: 'MRT-Larmorfrequenz (¹H-Protonen)',
        latex: 'f_{\\text{L}} = \\gamma_{\\text{bar}} \\cdot B_0',
        variables: [
          { symbol: 'f_{\\text{L}}', label: 'Larmorfrequenz', unit: 'MHz' },
          { symbol: '\\gamma_{\\text{bar}}', label: 'Gyromagn. Verhältnis (42,58)', unit: 'MHz/T' },
          { symbol: 'B_0', label: 'Magnetfeldstärke', unit: 'T' },
        ],
        rearrangements: {
          'f_{\\text{L}}': 'f_{\\text{L}} = \\gamma_{\\text{bar}} \\cdot B_0',
          B_0: 'B_0 = \\frac{f_{\\text{L}}}{\\gamma_{\\text{bar}}}',
        },
        manualSteps: {
          B_0: [{ op: '÷ γ_bar', latex: 'B_0 = \\frac{f_{\\text{L}}}{\\gamma_{\\text{bar}}}' }],
        },
        experimentId: 'app-mri-pet',
        domain: 'if4',
      },
    ],
    constantsUsed: ['m_e', 'c', 'h'],
    teachLesson: {
      phenomenonPrompt: 'Verschiebe den ¹⁸F-Tracer im Patientenphantom und beobachte, wie sich die Time-of-Flight-Differenz Δt der 511-keV-Koinzidenz verändert.',
      missionTitle: 'Symmetrische Koinzidenz (Δt ≈ 0 ps) finden',
      missionInstruction: 'Positioniere den Tracer nahe dem Scannerzentrum, sodass $|\\Delta t| < 150\\,\\text{ps}$ beträgt.',
      checkMission: (m) => Math.abs(m.tofPs ?? 999) < 150,
      missionProgressText: (m) => `Aktuelle ToF-Differenz: ${Math.abs(m.tofPs ?? 0).toFixed(0)} ps (Ziel: < 150 ps)`,
      quizQuestion: 'Warum sendet eine Positron-Elektron-Vernichtung im PET-Scanner immer ZWEI $511\\,\\text{keV}$-Photonen im $180^\\circ$-Winkel aus?',
      quizChoices: [
        'Wegen der Impulserhaltung ($\\vec{p}_{\\text{ges}} \\approx \\vec{0}$ → zwei entgegengesetzte Photonenimpulse)',
        'Weil der Detektorring sonst zu warm wird',
        'Weil Positronen doppelt so schwer wie Elektronen sind',
      ],
      quizCorrectIndex: 0,
      quizExplanation: 'Ein einzelnes Photon hätte einen Impuls $p = E/c \\neq 0$, was den Impulserhaltungssatz verletzen würde.',
    },
  },
  {
    id: 'app-mrt-scanner',
    domain: 'if4',
    category: 'application',
    grade: 'Q2',
    abiturRelevant: false,
    topicGroup: 'Anwendungsbeispiele',
    title: 'MRT-Kernspintomografie (Larmor-Resonanz)',
    shortTitle: 'MRT-Kernspin (Larmor)',
    badges: ['LK-Exklusiv', 'Experiment'],
    experimentsList: [
      'Strahlungsfreie ¹H-Protonen-Präzession im supraleitenden Magnetfeld B₀',
      'Larmorfrequenz f_L = 42,58 MHz/T · B₀ und HF-Resonanzanregung',
    ],
    presets: [
      { id: 'mrt-15t', label: 'Klinik 1,5 T (Resonanz)', description: 'f_L = 63,87 MHz — exakt getroffen für maximales Resonanzsignal.', params: { b0Tesla: 1.5, rfMhz: 63.9 } },
      { id: 'mrt-3t-detune', label: 'Hochfeld 3,0 T (neu abstimmen)', description: 'Verdoppeltes B₀ verdoppelt f_L auf 127,7 MHz — finde die Resonanz!', params: { b0Tesla: 3.0, rfMhz: 95.0 } },
      { id: 'mrt-7t', label: 'Forschung 7,0 T (298 MHz)', description: 'Ultrahochfeld-MRT für höchste Gewebeauflösung.', params: { b0Tesla: 7.0, rfMhz: 298.0 } },
    ],
    params: [
      { key: 'b0Tesla', label: 'Magnetfeld $B_0$', unit: 'T', kind: 'range', min: 0.5, max: 7.0, step: 0.5, defaultValue: 1.5 },
      { key: 'rfMhz', label: 'HF-Pulsfrequenz $f_{\\text{HF}}$', unit: 'MHz', kind: 'range', min: 15, max: 300, step: 0.5, defaultValue: 63.9 },
    ],
    understand: {
      summary: 'Die Magnetresonanztomografie (MRT) erzeugt kontrastreiche Bilder des Körperinneren völlig ohne ionisierende Strahlung — durch resonante Radiowellen-Anregung von Wasserstoff-Atomkernen ($^1\\text{H}$).',
      keyInsight: 'Im starken Magnetfeld $B_0$ präzedieren Protonenspins exakt mit der Larmorfrequenz $f_{\\text{L}} = 42{,}58\\,\\frac{\\text{MHz}}{\\text{T}} \\cdot B_0$. Erst wenn die Radiowelle exakt diese Frequenz trifft, kippen die Kernspins resonant!',
      causalChain: [
        { step: '1. Supraleitendes Grundfeld B₀', detail: 'Die Wasserstoff-Kernspins richten sich parallel oder antiparallel zum Magnetfeld $B_0$ ($1{,}5\\text{–}7\\,\\text{T}$) aus.' },
        { step: '2. Larmor-Präzession', detail: 'Wie ein Kreisel im Schwerefeld präzedieren die Spins mit der proportionalen Frequenz $f_{\\text{L}} \\propto B_0$.' },
        { step: '3. Resonanter HF-Puls', detail: 'Trifft ein UKW-Radiopuls genau $f_{\\text{HF}} = f_{\\text{L}}$, kippt die Magnetisierung um $90^\\circ$ und induziert beim Zurückklappen das Messsignal.' },
      ],
    },
    derivation: [
      { title: 'Larmorfrequenz der ¹H-Protonen', explanation: 'Die Energieaufspaltung $\\Delta E = h\\cdot f_{\\text{L}}$ wächst streng linear mit der magnetischen Flussdichte $B_0$.', latex: 'f_{\\text{L}} = \\frac{\\gamma_{\\text{p}}}{2\\pi} \\cdot B_0 \\approx 42{,}58\\,\\frac{\\text{MHz}}{\\text{T}} \\cdot B_0' },
    ],
    abiFocus: {
      operators: ['Berechnen', 'Erläutern', 'Vergleichen (MRT vs. PET/CT)'],
      pitfalls: ['MRT nutzt UKW-Radiowellen (64–300 MHz), deren Photonenenergie ~10⁻⁷ eV beträgt — millionenfach zu klein zum Ionisieren!'],
      examTip: 'Durch kleine zusätzliche Magnetfeldgradienten entsteht für jede Körperschicht eine leicht andere Larmorfrequenz → gezielte Schichtbildgebung.',
    },
    formulas: [
      {
        id: 'f-app-mrt-only-larmor',
        name: 'Larmorfrequenz der ¹H-Protonen im MRT',
        latex: 'f_{\\text{L}} = \\gamma_{\\text{bar}} \\cdot B_0',
        variables: [
          { symbol: 'f_{\\text{L}}', label: 'Larmorfrequenz', unit: 'MHz' },
          { symbol: '\\gamma_{\\text{bar}}', label: 'Gyromagn. Verhältnis (42,58)', unit: 'MHz/T' },
          { symbol: 'B_0', label: 'Magnetische Flussdichte', unit: 'T' },
        ],
        rearrangements: {
          'f_{\\text{L}}': 'f_{\\text{L}} = \\gamma_{\\text{bar}} \\cdot B_0',
          B_0: 'B_0 = \\frac{f_{\\text{L}}}{\\gamma_{\\text{bar}}}',
        },
        manualSteps: {
          B_0: [{ op: '÷ γ_bar', latex: 'B_0 = \\frac{f_{\\text{L}}}{\\gamma_{\\text{bar}}}' }],
        },
        experimentId: 'app-mrt-scanner',
        domain: 'if4',
      },
      {
        id: 'f-app-mrt-zeeman',
        name: 'Zeeman-Energieaufspaltung (HF-Quant)',
        latex: '\\Delta E = h \\cdot f_{\\text{L}}',
        variables: [
          { symbol: '\\Delta E', label: 'Spin-Aufspaltung', unit: 'J' },
          { symbol: 'h', label: 'Planck-Konstante', unit: 'J·s' },
          { symbol: 'f_{\\text{L}}', label: 'Larmorfrequenz', unit: 'Hz' },
        ],
        rearrangements: {
          'f_{\\text{L}}': 'f_{\\text{L}} = \\frac{\\Delta E}{h}',
        },
        experimentId: 'app-mrt-scanner',
        domain: 'if4',
      },
    ],
    constantsUsed: ['h'],
    teachLesson: {
      phenomenonPrompt: 'Wechsle auf das 3,0-T-Hochfeld-Preset und stimme die HF-Frequenz auf die exakte Larmor-Resonanz ab.',
      missionTitle: 'MRT-Kernspinresonanz treffen (> 90 %)',
      missionInstruction: 'Stelle $f_{\\text{HF}}$ so exakt auf $f_{\\text{L}} = 42{,}58\\,\\text{MHz/T} \\cdot B_0$ ein, dass das Signal über $90\\,\\%$ steigt.',
      checkMission: (m) => (m.resonanceScore ?? 0) >= 0.9,
      missionProgressText: (m) => `Aktuelles Resonanzsignal: ${((m.resonanceScore ?? 0) * 100).toFixed(0)} % (Larmor: ${(m.larmorMhz ?? 0).toFixed(1).replace('.', ',')} MHz)`,
      quizQuestion: 'Warum ist eine MRT-Untersuchung im Gegensatz zu Röntgen-CT oder PET frei von ionisierender Strahlung?',
      quizChoices: [
        'Weil Radiowellen im MHz-Bereich extrem energiearme Photonen besitzen ($E \\ll E_{\\text{Ion}}$)',
        'Weil das Magnetfeld alle Röntgenstrahlen absorbiert',
        'Weil Wasserstoffkerne keine Ladung tragen',
      ],
      quizCorrectIndex: 0,
      quizExplanation: 'Mit $f \\approx 64\\,\\text{MHz}$ beträgt $E_{\\text{Ph}} = h f \\approx 2{,}6 \\cdot 10^{-7}\\,\\text{eV}$ — völlig unschädlich für DNA-Bindungen.',
    },
  },
];
