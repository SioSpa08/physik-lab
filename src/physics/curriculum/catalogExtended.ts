import type { ExperimentSpec } from './catalogTypes';

/**
 * Complete expansion catalog across all 6 physics disciplines:
 * - Mechanik (EF): Cavendish torsion balance, Rotating reference frames (Coriolis)
 * - Relativitätstheorie: Lorentz contraction & atmospheric muons, Minkowski spacetime, Relativistic dynamics (E = mc²)
 * - Elektrizität & Magnetismus: Leiterschaukel/Stromwaage, Thomson jumping ring, Mass spectrometer
 * - Schwingungen & Wellen: Coupled pendulums (Schwebung), Thin-film interference
 * - Quantenphysik: Quantum tunneling, Stern-Gerlach spin quantization
 * - Atom- & Kernphysik: Rutherford scattering, Stimulated emission & Laser cavity
 */
export const EXPERIMENTS_EXTENDED: ExperimentSpec[] = [
  // ====================================================================
  // MECHANIK (EF / VERTIEFUNG)
  // ====================================================================
  {
    id: 'ef-cavendish',
    domain: 'ef',
    grade: 'EF',
    abiturRelevant: false,
    topicGroup: '0.3 Kreisbewegung & Gravitation',
    title: 'Cavendish-Drehwaage & Gravitationskonstante',
    shortTitle: 'Cavendish-Drehwaage',
    badges: ['EF-Basis', 'Experiment'],
    experimentsList: ['Gravitationsdrehwaage nach Cavendish', 'Lichtzeiger-Messung (optischer Hebel)', 'Bestimmung der Gravitationskonstante G'],
    presets: [
      { id: 'cav-pos', label: 'Bleikugeln Position +', description: 'Massenanziehung dreht die Hantel im Gegenuhrzeigersinn.', params: { bigMass: 1.5, distCm: 4.7, massSide: 'pos' } },
      { id: 'cav-neg', label: 'Umschwenken (−)', description: 'Umschwenken verdoppelt den messbaren Ausschlag Δs auf der Skala.', params: { bigMass: 1.5, distCm: 4.7, massSide: 'neg' } },
      { id: 'cav-heavy', label: 'Schwere Massen (3 kg)', description: 'Verdopplung der Bleimasse verdoppelt F_G und Gleichgewichtswinkel.', params: { bigMass: 3.0, distCm: 4.2, massSide: 'pos' } },
    ],
    params: [
      { key: 'bigMass', label: 'Bleimasse $M$', unit: 'kg', kind: 'range', min: 0.5, max: 3.0, step: 0.1, defaultValue: 1.5 },
      { key: 'distCm', label: 'Abstand $r$', unit: 'cm', kind: 'range', min: 3.6, max: 7.0, step: 0.1, defaultValue: 4.7 },
      {
        key: 'massSide',
        label: 'Stellung von $M$',
        unit: '',
        kind: 'select',
        defaultValue: 'pos',
        options: [
          { value: 'pos', label: 'Stellung + (rechts)' },
          { value: 'neg', label: 'Stellung − (umgeschwenkt)' },
        ],
      },
    ],
    understand: {
      summary: 'Zwei schwere Bleikugeln üben eine extrem schwache Gravitationskraft ($\\sim 10^{-10}\\,\\text{N}$) auf eine drehbar aufgehängte Hantel aus. Ein Lichtzeiger verstärkt den winzigen Torsionswinkel und erlaubt die Messung von $G$.',
      keyInsight: 'Über das Drehmomentengleichgewicht $2 \\cdot F_{\\text{G}} \\cdot d = D^* \\cdot \\theta$ und den optischen Hebel $s = 2 L \\theta$ lässt sich $G = 6{,}674 \\cdot 10^{-11}\\,\\frac{\\text{m}^3}{\\text{kg}\\cdot\\text{s}^2}$ bestimmen.',
      causalChain: [
        { step: 'Massenanziehung $F_{\\text{G}}$', detail: 'Zwischen $M$ und $m$ wirkt $F_{\\text{G}} = G \\frac{M m}{r^2}$ als anziehendes Kräftepaar.' },
        { step: 'Torsion des Quarzfadens', detail: 'Der Faden verdrillt sich bis zum Gleichgewichtswinkel $\\theta = \\frac{2 F_{\\text{G}} d}{D^*}$.' },
        { step: 'Optischer Hebel ($2\\theta$)', detail: 'Ein Spiegel am Faden dreht den reflektierten Laserstrahl um den doppelten Winkel $2\\theta$.' },
      ],
    },
    derivation: [
      { title: 'Drehmomentengleichgewicht', explanation: 'Das Gravitations-Kräftepaar am Hebelarm $d$ hält das rücktreibende Torsionsmoment im Gleichgewicht.', latex: '2 \\cdot G \\frac{M \\cdot m}{r^2} \\cdot d = D^* \\cdot \\theta' },
      { title: 'Optischer Hebel & Auflösen nach $G$', explanation: 'Auf einer Skala im Abstand $L$ ergibt sich die Auslenkung $s = 2 L \\theta$.', latex: 'G = \\frac{D^* \\cdot r^2 \\cdot s}{4 \\cdot L \\cdot d \\cdot M \\cdot m}' },
    ],
    abiFocus: {
      operators: ['Erläutern (Messprinzip der Gravitationsdrehwaage)', 'Herleiten (optischer Hebel 2θ)', 'Berechnen (Erdmasse aus G und g)'],
      pitfalls: ['Der reflektierte Lichtstrahl dreht sich um 2θ, nicht nur um θ!'],
      examTip: 'Sobald G bekannt ist, liefert g = G·M_Erde/R_Erde² direkt die Erdmasse — deshalb nannte Cavendish den Versuch „Die Erde wiegen“.',
    },
    formulas: [
      {
        id: 'ef-cavendish-g',
        name: 'Gravitationskraft in der Drehwaage',
        latex: 'F_{\\text{G}} = G \\cdot \\frac{M \\cdot m}{r^2}',
        variables: [
          { symbol: 'F_{\\text{G}}', label: 'Gravitationskraft', unit: 'N' },
          { symbol: 'M', label: 'Große Bleimasse', unit: 'kg' },
          { symbol: 'm', label: 'Kleine Testmasse', unit: 'kg' },
          { symbol: 'r', label: 'Abstand', unit: 'm' },
        ],
        experimentId: 'ef-cavendish',
        domain: 'ef',
      },
    ],
    constantsUsed: ['G'],
    teachLesson: {
      phenomenonPrompt: 'Schwenke die Bleikugeln zwischen Stellung + und − um und beobachte den gedämpften Einschwingvorgang des Laserpunkts.',
      missionTitle: 'Großen Ausschlag erzeugen',
      missionInstruction: 'Erhöhe die Bleimasse $M$ oder verringere den Abstand $r$, bis die Gravitationskraft $F_{\\text{G}} \\ge 1{,}5 \\cdot 10^{-10}\\,\\text{N}$ erreicht.',
      checkMission: (m) => (m.fGrav ?? 0) >= 1.5e-10,
      missionProgressText: (m) => `Aktuell: $F_{\\text{G}} = ${((m.fGrav ?? 0) * 1e10).toFixed(2).replace('.', ',')}\\cdot 10^{-10}\\,\\text{N}$`,
      quizQuestion: 'Warum verdoppelt das Umschwenken der großen Kugeln auf die Gegenseite die Messgenauigkeit?',
      quizChoices: ['Weil $G$ dann doppelt so groß wird', 'Weil man den doppelten Winkel $2\\theta$ ohne exakte Nullpunkt-Kalibrierung misst', 'Weil die Reibung verschwindet', 'Weil der Laser dann heller leuchtet'],
      quizCorrectIndex: 1,
      quizExplanation: 'Die Differenz zwischen beiden Gleichgewichtslagen beträgt $2\\theta$ (Lichtzeiger $4L\\theta$) und eliminiert systematische Nullpunktfehler.',
    },
  },

  {
    id: 'ef-coriolis',
    domain: 'ef',
    grade: 'EF',
    abiturRelevant: false,
    topicGroup: '0.3 Kreisbewegung & Gravitation',
    title: 'Rotierendes Bezugssystem & Corioliskraft',
    shortTitle: 'Coriolis & Scheinkräfte',
    badges: ['EF-Basis', 'Experiment'],
    experimentsList: ['Drehscheibe im Inertialsystem vs. mitrotierenden System', 'Corioliskraft & Zentrifugalkraft', 'Ablenkung von Wind- und Meeresströmungen'],
    presets: [
      { id: 'cor-rot', label: 'Mitrotierend (Scheinkräfte)', description: 'Aus Sicht der Drehscheibe krümmt die Corioliskraft die Bahn nach rechts.', params: { refFrame: 'rotating', omega: 1.1, vLaunch: 1.3 } },
      { id: 'cor-lab', label: 'Inertialsystem (Gerade!)', description: 'Von außen betrachtet rollt die Kugel kräftefrei exakt geradeaus.', params: { refFrame: 'inertial', omega: 1.1, vLaunch: 1.3 } },
      { id: 'cor-fast', label: 'Schnelle Rotation (ω = 2,2)', description: 'Starke Corioliskraft führt zu enger Spiralkrümmung im Drehsystem.', params: { refFrame: 'rotating', omega: 2.2, vLaunch: 1.1 } },
    ],
    params: [
      {
        key: 'refFrame',
        label: 'Bezugssystem',
        unit: '',
        kind: 'select',
        defaultValue: 'rotating',
        options: [
          { value: 'rotating', label: 'Mitrotierendes System' },
          { value: 'inertial', label: 'Inertialsystem (Ruhend)' },
        ],
      },
      { key: 'omega', label: 'Winkelgeschwindigkeit $\\omega$', unit: 'rad/s', kind: 'range', min: -2.4, max: 2.4, step: 0.1, defaultValue: 1.1 },
      { key: 'vLaunch', label: 'Radialtempo $v_r$', unit: 'm/s', kind: 'range', min: 0.6, max: 2.4, step: 0.1, defaultValue: 1.3 },
    ],
    understand: {
      summary: 'In einem rotierenden Bezugssystem bewegen sich eigentlich kräftefreie Körper auf gekrümmten Bahnen. Um Newtons Gesetze formal zu retten, führt man die Scheinkräfte Zentrifugalkraft und Corioliskraft ein.',
      keyInsight: 'Im Inertialsystem existieren weder Zentrifugal- noch Corioliskraft — die Kugel rollt geradeaus, während sich die Scheibe unter ihr wegdreht.',
      causalChain: [
        { step: 'Kräftefreie Gerade (Inertialsystem)', detail: 'Ohne horizontale Kraft bleibt $\\vec{v} = \\text{konst.}$ (Trägheitsgesetz).' },
        { step: 'Wechsel ins rotierende System', detail: 'Die Zielmarke dreht sich weg; relativ zur Scheibe beschreibt die Kugel eine Kurve.' },
        { step: 'Scheinkräfte $\\vec{F}_{\\text{Cor}}$ & $\\vec{F}_{\\text{Zf}}$', detail: '$\\vec{F}_{\\text{Cor}} = -2 m (\\vec{\\omega} \\times \\vec{v}\')$ lenkt quer zur Bewegung ab, $\\vec{F}_{\\text{Zf}}$ wirkt radial nach außen.' },
      ],
    },
    derivation: [
      { title: 'Zentrifugalkraft', explanation: 'Gegenstück zur Zentripetalkraft im mitrotierenden Bezugssystem.', latex: 'F_{\\text{Zf}} = m \\cdot \\omega^2 \\cdot r' },
      { title: 'Corioliskraft', explanation: 'Wirkt nur auf Körper, die sich relativ zum rotierenden System bewegen ($v\' \\neq 0$).', latex: '\\vec{F}_{\\text{Cor}} = -2 m (\\vec{\\omega} \\times \\vec{v}\')' },
    ],
    abiFocus: {
      operators: ['Vergleichen (Inertialsystem vs. beschleunigtes Bezugssystem)', 'Erklären (Drehsinn von Tiefdruckgebieten auf der Nordhalbkugel)'],
      pitfalls: ['Die Corioliskraft wirkt nur bei Bewegung relativ zum rotierenden System — ein ruhender Körper erfährt nur F_Zf!'],
      examTip: 'Schalte direkt zwischen beiden Bezugssystemen um: Dieselbe physikalische Bewegung sieht von außen völlig geradlinig aus.',
    },
    formulas: [
      {
        id: 'ef-coriolis-f',
        name: 'Corioliskraft (senkrecht zur Achse)',
        latex: 'F_{\\text{Cor}} = 2 \\cdot m \\cdot \\omega \\cdot v\'',
        variables: [
          { symbol: 'F_{\\text{Cor}}', label: 'Corioliskraft', unit: 'N' },
          { symbol: 'm', label: 'Masse', unit: 'kg' },
          { symbol: '\\omega', label: 'Winkelgeschwindigkeit', unit: 'rad/s' },
          { symbol: 'v\'', label: 'Relativgeschwindigkeit', unit: 'm/s' },
        ],
        experimentId: 'ef-coriolis',
        domain: 'ef',
      },
    ],
    constantsUsed: [],
    teachLesson: {
      phenomenonPrompt: 'Vergleiche dieselbe rollende Kugel einmal im Inertialsystem und einmal im mitrotierenden System.',
      missionTitle: 'Starke Coriolis-Ablenkung erzeugen',
      missionInstruction: 'Stelle im mitrotierenden System $\\omega$ und $v_r$ so ein, dass $F_{\\text{Cor}} \\ge 2{,}0\\,\\text{N}$ wird.',
      checkMission: (m) => (m.fCor ?? 0) >= 2.0,
      missionProgressText: (m) => `Aktuell: $F_{\\text{Cor}} = ${(m.fCor ?? 0).toFixed(2).replace('.', ',')}\\,\\text{N}$`,
      quizQuestion: 'Welche horizontale Kraft wirkt im Inertialsystem auf die frei rollende Kugel auf der reibungsfreien Drehscheibe?',
      quizChoices: ['Zentrifugalkraft nach außen', 'Corioliskraft zur Seite', 'Gar keine (F = 0)', 'Zentripetalkraft nach innen'],
      quizCorrectIndex: 2,
      quizExplanation: 'Im Inertialsystem wirkt keine horizontale Kraft; Scheinkräfte treten ausschließlich in beschleunigten Bezugssystemen auf.',
    },
  },

  // ====================================================================
  // RELATIVITÄTSTHEORIE (EIGENER FACHBEREICH)
  // ====================================================================
  {
    id: 'rel-lorentz-muons',
    domain: 'rel',
    grade: 'Q1',
    abiturRelevant: true,
    topicGroup: 'Längenkontraktion & Myonen',
    title: 'Längenkontraktion & Atmosphären-Myonen',
    shortTitle: 'Myonen & Längenkontraktion',
    badges: ['Herleitung Pflicht', 'Experiment'],
    experimentsList: ['Höhenstrahlungs-Myonen (Rossi-Hall-Experiment)', 'Bezugssystem Erde (Zeitdilatation) vs. Myon (Längenkontraktion)'],
    presets: [
      { id: 'mu-earth', label: 'Erdsystem (Zeitdilatation)', description: 'Im Erdsystem beträgt die Strecke 10 km, aber die Myonen leben γ-mal länger.', params: { refFrame: 'earth', beta: 0.98, altitudeKm: 10 } },
      { id: 'mu-muon', label: 'Myonensystem (Längenkontraktion)', description: 'Im Myonensystem bleibt τ₀ = 2,2 µs, aber die Atmosphäre schrumpft auf h₀/γ ≈ 2 km!', params: { refFrame: 'muon', beta: 0.98, altitudeKm: 10 } },
      { id: 'mu-ultra', label: 'Ultrarelativistisch (0,995 c)', description: 'Bei γ ≈ 10 überlebt über die Hälfte aller Myonen bis zum Erdboden.', params: { refFrame: 'muon', beta: 0.995, altitudeKm: 10 } },
    ],
    params: [
      { key: 'beta', label: 'Myonentempo $\\beta = v/c$', unit: 'c', kind: 'range', min: 0.6, max: 0.995, step: 0.005, defaultValue: 0.98 },
      { key: 'altitudeKm', label: 'Entstehungshöhe $h_0$', unit: 'km', kind: 'range', min: 4, max: 16, step: 1, defaultValue: 10 },
      {
        key: 'refFrame',
        label: 'Bezugssystem',
        unit: '',
        kind: 'select',
        defaultValue: 'earth',
        options: [
          { value: 'earth', label: 'Erdsystem (Zeitdilatation)' },
          { value: 'muon', label: 'Myonensystem (Längenkontraktion)' },
        ],
      },
    ],
    understand: {
      summary: 'Myonen aus der Höhenstrahlung entstehen in $10\\,\\text{km}$ Höhe und haben nur eine Eigenlebensdauer von $\\tau_0 = 2{,}2\\,\\mu\\text{s}$ (klassische Reichweite ca. $660\\,\\text{m}$). Dennoch erreichen viele den Erdboden — ein direkter experimenteller Beweis der SRT!',
      keyInsight: 'Beide Bezugssysteme liefern exakt dieselbe Überlebensrate: Im Erdsystem dehnt sich die Lebensdauer ($\\tau = \\gamma\\tau_0$), im Myonensystem verkürzt sich die Atmosphäre ($h\' = h_0 / \\gamma$).',
      causalChain: [
        { step: 'Klassischer Widerspruch', detail: 'Ohne Relativitätstheorie kämen nach $10\\,\\text{km}$ weniger als $0{,}00003\\,\\%$ der Myonen an.' },
        { step: 'Erdsystem: Zeitdilatation', detail: 'Die bewegte innere Uhr der Myonen tickt um Faktor $\\gamma$ langsamer → mittlere Reichweite $\\gamma v \\tau_0$.' },
        { step: 'Myonensystem: Längenkontraktion', detail: 'Für das ruhende Myon rast die Erde entgegen; die bewegte Atmosphäre schrumpft auf $h\' = h_0 / \\gamma$.' },
      ],
    },
    derivation: [
      { title: 'Bewegte Strecke aus Eigenzeit', explanation: 'Die Flugzeit im Myonensystem entspricht der Eigenzeit $\\Delta t_0 = h\' / v$, im Erdsystem gilt $\\Delta t = h_0 / v$.', latex: '\\Delta t = \\gamma \\cdot \\Delta t_0 \\implies \\frac{h_0}{v} = \\gamma \\cdot \\frac{h\'}{v}' },
      { title: 'Formel der Längenkontraktion', explanation: 'Bewegte Längen erscheinen in Bewegungsrichtung stets verkürzt (Eigenlänge $L_0$ ist maximal).', latex: 'L = \\frac{L_0}{\\gamma} = L_0 \\cdot \\sqrt{1 - \\frac{v^2}{c^2}}' },
    ],
    abiFocus: {
      operators: ['Erklären (Myonenzerfall aus beiden Bezugssystemen — Klassiker!)', 'Berechnen (Überlebensanteil N/N₀ mit Zerfallsgesetz und γ)'],
      pitfalls: ['Die Eigenlänge L₀ wird immer im Ruhesystem des ausgemessenen Objekts (hier: Erde/Atmosphäre) gemessen!'],
      examTip: 'Erkläre in der Klausur immer BEIDE Sichtweisen (Zeitdilatation im Erdsystem UND Längenkontraktion im Myonensystem) und zeige, dass beide zum selben Messergebnis führen.',
    },
    formulas: [
      {
        id: 'rel-len-contract',
        name: 'Längenkontraktion',
        latex: 'L = L_0 \\cdot \\sqrt{1 - \\frac{v^2}{c^2}}',
        variables: [
          { symbol: 'L', label: 'Kontrahierte Länge', unit: 'm' },
          { symbol: 'L_0', label: 'Eigenlänge', unit: 'm' },
          { symbol: 'v', label: 'Relativgeschwindigkeit', unit: 'm/s' },
        ],
        experimentId: 'rel-lorentz-muons',
        domain: 'rel',
      },
    ],
    constantsUsed: ['c'],
    teachLesson: {
      phenomenonPrompt: 'Wechsle zwischen Erdsystem und Myonensystem und vergleiche die Atmosphärenhöhe und den Überlebensanteil.',
      missionTitle: 'Mindestens 30 % Überlebensrate erreichen',
      missionInstruction: 'Stelle $\\beta = v/c$ so hoch ein, dass bei $10\\,\\text{km}$ mindestens $30\\,\\%$ der Myonen den Erdboden erreichen.',
      checkMission: (m) => (m.survRel ?? 0) >= 0.3,
      missionProgressText: (m) => `Überlebensrate: ${((m.survRel ?? 0) * 100).toFixed(1).replace('.', ',')} % (Ziel: ≥ 30 %)`,
      quizQuestion: 'Wie erklärt ein mit dem Myon mitfliegender Beobachter, dass das Myon den Erdboden erreicht?',
      quizChoices: ['Seine eigene Uhr geht langsamer', 'Die Atmosphäre ist auf $h\' = h_0 / \\gamma$ verkürzt', 'Das Myon wird schneller als $c$', 'Die Erdanziehung verhindert den Zerfall'],
      quizCorrectIndex: 1,
      quizExplanation: 'Im Ruhesystem des Myons vergeht exakt die Eigenlebensdauer $\\tau_0 = 2{,}2\\,\\mu\\text{s}$, doch die entgegenkommende Atmosphäre ist lorentzkontrahiert.',
    },
  },

  {
    id: 'rel-minkowski',
    domain: 'rel',
    grade: 'Q2',
    abiturRelevant: false,
    topicGroup: 'Raumzeit & Gleichzeitigkeit',
    title: 'Minkowski-Diagramm & Gleichzeitigkeit',
    shortTitle: 'Minkowski-Raumzeit',
    badges: ['Experiment'],
    experimentsList: ['Einsteins Zug-Blitz-Gedankenexperiment', 'Minkowski-Raumzeitdiagramm (2D)', 'Lichtkegel & Kausalität'],
    presets: [
      { id: 'mk-pos', label: 'Zug nach rechts (+0,55 c)', description: 'Im Zugsystem schlägt Blitz B (vorne) klar vor Blitz A (hinten) ein.', params: { beta: 0.55, eventDist: 2.4 } },
      { id: 'mk-zero', label: 'Ruhend (β = 0)', description: 'Beide Beobachter messen identische Gleichzeitigkeit (Δt′ = 0).', params: { beta: 0, eventDist: 2.4 } },
      { id: 'mk-neg', label: 'Zug nach links (−0,60 c)', description: 'Kehrt man v um, kehrt sich auch die zeitliche Reihenfolge der Blitze um!', params: { beta: -0.6, eventDist: 2.4 } },
    ],
    params: [
      { key: 'beta', label: 'Zugtempo $\\beta = v/c$', unit: 'c', kind: 'range', min: -0.82, max: 0.82, step: 0.02, defaultValue: 0.55 },
      { key: 'eventDist', label: 'Abstand $\\Delta x / 2$', unit: 'Ls', kind: 'range', min: 1.0, max: 3.4, step: 0.2, defaultValue: 2.4 },
    ],
    understand: {
      summary: 'Zwei räumlich getrennte Ereignisse, die in einem Bezugssystem gleichzeitig stattfinden, sind in einem relativ dazu bewegten System NICHT gleichzeitig! Im Minkowski-Diagramm kippen die Achsen $x\'$ und $ct\'$ symmetrisch zum Lichtkegel.',
      keyInsight: 'Gleichzeitigkeit ist relativ ($\\Delta t\' = -\\gamma \\frac{v \\Delta x}{c^2}$), aber der Lichtkegel ($ct = \\pm x$) und das Raumzeitintervall $s^2 = (c\\Delta t)^2 - (\\Delta x)^2$ sind für alle Beobachter absolut invariant.',
      causalChain: [
        { step: 'Gleichzeitige Blitze am Bahndamm', detail: 'Die Lichtwellen beider Blitze treffen beim ruhenden Beobachter in der Mitte exakt gleichzeitig ein.' },
        { step: 'Zug bewegt sich auf Blitz B zu', detail: 'Der Zugfahrer läuft dem Licht von B entgegen und vor A weg → er registriert B vor A.' },
        { step: 'Gekippte $x\'$-Achse im Minkowski-Diagramm', detail: 'In der 2D-Ansicht liegen Ereignisse gleicher Zugzeit $t\'$ auf schrägen Geraden mit Steigung $\\beta$.' },
      ],
    },
    derivation: [
      { title: 'Lorentz-Transformation der Zeit', explanation: 'Zeitkoordinate $t\'$ hängt im bewegten System sowohl von $t$ als auch vom Ort $x$ ab.', latex: 't\' = \\gamma \\left(t - \\frac{v \\cdot x}{c^2}\\right)' },
      { title: 'Zeitversatz für im Labor gleichzeitige Ereignisse ($\\Delta t = 0$)', explanation: 'Differenzbildung für zwei Blitze im Abstand $\\Delta x$ zeigt die Relativität der Gleichzeitigkeit.', latex: '\\Delta t\' = -\\gamma \\cdot \\frac{v \\cdot \\Delta x}{c^2}' },
    ],
    abiFocus: {
      operators: ['Zeichnen (Minkowski-Diagramm mit Lichtkegel und gedrehten Achsen)', 'Begründen (Relativität der Gleichzeitigkeit am Zugbeispiel)'],
      pitfalls: ['Ursache und Wirkung (zeitartige Ereignisse innerhalb des Lichtkegels) können ihre Reihenfolge NIEMALS umkehren — nur raumartig getrennte Ereignisse!'],
      examTip: 'Wechsle oben auf 2D, um die gekippten Achsen x′ und ct′ und den Lichtkegel direkt ablesen zu können.',
    },
    formulas: [
      {
        id: 'rel-lorentz-t',
        name: 'Lorentz-Transformation (Zeit)',
        latex: '\\Delta t\' = -\\gamma \\cdot \\frac{v \\cdot \\Delta x}{c^2}',
        variables: [
          { symbol: '\\Delta t\'', label: 'Zeitdifferenz im Zug', unit: 's' },
          { symbol: '\\gamma', label: 'Lorentzfaktor', unit: '' },
          { symbol: 'v', label: 'Geschwindigkeit', unit: 'm/s' },
          { symbol: '\\Delta x', label: 'Abstand im Labor', unit: 'm' },
        ],
        experimentId: 'rel-minkowski',
        domain: 'rel',
      },
    ],
    constantsUsed: ['c'],
    teachLesson: {
      phenomenonPrompt: 'Wechsle in die 2D-Ansicht (Minkowski-Diagramm) und verschiebe β von −0,8 bis +0,8.',
      missionTitle: 'Deutlichen Zeitversatz erzeugen',
      missionInstruction: 'Stelle $\\beta$ und den Abstand so ein, dass $|\\Delta(ct\')| \\ge 3{,}5\\,\\text{Ls}$ beträgt.',
      checkMission: (m) => Math.abs(m.deltaCtPrime ?? 0) >= 3.5,
      missionProgressText: (m) => `Zeitversatz: $|\\Delta(ct')| = ${Math.abs(m.deltaCtPrime ?? 0).toFixed(2).replace('.', ',')}\\,\\text{Ls}$`,
      quizQuestion: 'Welchen Winkel schließen die Achsen $x\'$ und $ct\'$ im Minkowski-Diagramm mit den Laborachsen $x$ bzw. $ct$ ein?',
      quizChoices: ['Immer $45^\\circ$', '$\\alpha = \\arctan(\\beta)$ symmetrisch zum Lichtkegel', '$90^\\circ - \\beta$', 'Sie bleiben immer rechtwinklig zueinander'],
      quizCorrectIndex: 1,
      quizExplanation: 'Beide Achsen klappen um $\\alpha = \\arctan(v/c)$ zum Lichtkegel ($45^\\circ$) hin ein, sodass $c$ in beiden Systemen gleich bleibt.',
    },
  },

  {
    id: 'rel-energy-mass',
    domain: 'rel',
    grade: 'Q2',
    abiturRelevant: true,
    topicGroup: 'Relativistische Dynamik',
    title: 'Relativistische Dynamik & $E = m c^2$',
    shortTitle: 'Relativistische Dynamik',
    badges: ['LK-Exklusiv', 'Herleitung Pflicht'],
    experimentsList: ['Bertozzi-Versuch (Elektronen-Linearbeschleuniger)', 'Vergleich klassische vs. relativistische Energie-Geschwindigkeits-Kurve'],
    presets: [
      { id: 're-e-500k', label: 'Elektron 0,51 MV (γ = 2)', description: 'Kinetische Energie entspricht exakt der Ruheenergie E₀ = 0,511 MeV → v = 0,866 c!', params: { particle: 'electron', uAccelMv: 0.51 } },
      { id: 're-e-4m', label: 'Elektron 4,0 MV (0,993 c)', description: 'Klassisch wäre v ≈ 4 c — relativistisch bleibt v strikt unter c.', params: { particle: 'electron', uAccelMv: 4.0 } },
      { id: 're-p-1g', label: 'Proton 1000 MV (1 GeV)', description: 'Wegen 1836-fach größerer Ruhemasse erreicht das Proton bei 1 GeV erst 0,875 c.', params: { particle: 'proton', uAccelMv: 1000 } },
    ],
    params: [
      {
        key: 'particle',
        label: 'Teilchenart',
        unit: '',
        kind: 'select',
        defaultValue: 'electron',
        options: [
          { value: 'electron', label: 'Elektron (E₀ = 0,511 MeV)' },
          { value: 'proton', label: 'Proton (E₀ = 938,3 MeV)' },
        ],
      },
      { key: 'uAccelMv', label: 'Beschleunigung $U$', unit: 'MV', kind: 'range', min: 0.05, max: 5.0, step: 0.05, defaultValue: 1.0 },
    ],
    understand: {
      summary: 'Beschleunigt man Elektronen durch Millionen Volt, steigt ihre Geschwindigkeit nicht mehr nach $v = \\sqrt{2 e U / m_0}$, sondern nähert sich asymptotisch der Lichtgeschwindigkeit $c$. Die zugeführte Arbeit erhöht stattdessen $\\gamma$ und damit Impuls und Energie.',
      keyInsight: '$E_{\\text{ges}} = \\gamma m_0 c^2 = E_0 + E_{\\text{kin}}$ mit $E_{\\text{kin}} = (\\gamma - 1) m_0 c^2 = q U$. Für $v \\to c$ wächst $E_{\\text{kin}} \\to \\infty$.',
      causalChain: [
        { step: 'Ruheenergie $E_0 = m_0 c^2$', detail: 'Schon ein ruhendes Teilchen besitzt Masse-Energie ($0{,}511\\,\\text{MeV}$ beim Elektron).' },
        { step: 'Beschleunigung im elektrischen Feld', detail: 'Zugeführte Arbeit $q U = E_{\\text{kin}} = (\\gamma - 1) m_0 c^2$ erhöht direkt den Lorentzfaktor $\\gamma$.' },
        { step: 'Asymptotisches Tempolimit $c$', detail: 'Aus $\\gamma = (1 - v^2/c^2)^{-1/2}$ folgt $v = c\\sqrt{1 - \\gamma^{-2}} < c$ für jede endliche Spannung.' },
      ],
    },
    derivation: [
      { title: 'Lorentzfaktor aus Beschleunigungsspannung', explanation: 'Gleichsetzen der elektrischen Arbeit mit der relativistischen kinetischen Energie.', latex: 'q \\cdot U = (\\gamma - 1) \\cdot m_0 c^2 \\implies \\gamma = 1 + \\frac{q \\cdot U}{m_0 c^2}' },
      { title: 'Relativistische Geschwindigkeit', explanation: 'Auflösen der Definition von $\\gamma$ nach $v$ liefert das exakte Tempolimit $c$.', latex: 'v = c \\cdot \\sqrt{1 - \\frac{1}{\\gamma^2}}' },
      { title: 'Energie-Impuls-Beziehung', explanation: 'Universelle Invariante für Teilchen mit Masse ($m_0 > 0$) und Photonen ($m_0 = 0$).', latex: 'E^2 = (p \\cdot c)^2 + (m_0 c^2)^2' },
    ],
    abiFocus: {
      operators: ['Berechnen (ab welcher Spannung U relativistisch gerechnet werden muss)', 'Vergleichen (klassische vs. relativistische Geschwindigkeit)', 'Anwenden (Bertozzi-Versuch)'],
      pitfalls: ['Ab ca. v > 0,1 c (bei Elektronen schon ab U ≈ 2,5 kV!) wird die klassische Formel ½·m·v² zunehmend ungenau!'],
      examTip: 'Merke die Elektronen-Ruheenergie E₀ = 0,511 MeV: Bei U = 511 kV gilt sofort γ = 2 und v = 0,866 c!',
    },
    formulas: [
      {
        id: 'rel-ekin',
        name: 'Relativistische kinetische Energie',
        latex: 'E_{\\text{kin}} = (\\gamma - 1) \\cdot m_0 \\cdot c^2',
        variables: [
          { symbol: 'E_{\\text{kin}}', label: 'Kinetische Energie', unit: 'J' },
          { symbol: '\\gamma', label: 'Lorentzfaktor', unit: '' },
          { symbol: 'm_0', label: 'Ruhemasse', unit: 'kg' },
        ],
        experimentId: 'rel-energy-mass',
        domain: 'rel',
      },
      {
        id: 'rel-e-mc2',
        name: 'Energie-Masse-Äquivalenz',
        latex: 'E_0 = m_0 \\cdot c^2',
        variables: [
          { symbol: 'E_0', label: 'Ruheenergie', unit: 'J' },
          { symbol: 'm_0', label: 'Ruhemasse', unit: 'kg' },
        ],
        experimentId: 'rel-energy-mass',
        domain: 'rel',
      },
    ],
    constantsUsed: ['c', 'e', 'm_e', 'm_p'],
    teachLesson: {
      phenomenonPrompt: 'Vergleiche die obere (relativistische) Röhre mit der unteren (klassischen) Näherung bei steigender Spannung $U$.',
      missionTitle: 'Elektron auf mindestens 0,95 c beschleunigen',
      missionInstruction: 'Erhöhe die Beschleunigungsspannung $U$ für Elektronen, bis $v_{\\text{rel}} \\ge 0{,}95\\,c$ erreicht wird.',
      checkMission: (m) => (m.betaRel ?? 0) >= 0.95,
      missionProgressText: (m) => `Aktuell: $v_{\\text{rel}} = ${(m.betaRel ?? 0).toFixed(4).replace('.', ',')}\\,c$ (Ziel: $\\ge 0{,}95\\,c$)`,
      quizQuestion: 'Bei welcher Spannung $U$ gilt für Elektronen exakt $E_{\\text{kin}} = E_0$ (also $\\gamma = 2$)?',
      quizChoices: ['Bei $511\\,\\text{V}$', 'Bei $511\\,\\text{kV}$ ($0{,}511\\,\\text{MV}$)', 'Bei $1{,}022\\,\\text{MV}$', 'Bei $938\\,\\text{MV}$'],
      quizCorrectIndex: 1,
      quizExplanation: 'Da $E_0 = m_{\\text{e}} c^2 \\approx 0{,}511\\,\\text{MeV}$, liefert $U = 0{,}511\\,\\text{MV}$ genau $E_{\\text{kin}} = E_0$ und $\\gamma = 2$.',
    },
  },

  // ====================================================================
  // ELEKTRIZITÄT & MAGNETISMUS (IF 1 — ABITUR + VERTIEFUNG)
  // ====================================================================
  {
    id: 'em-leiterschaukel',
    domain: 'if1',
    grade: 'Q1',
    abiturRelevant: true,
    topicGroup: '1.3 Magnetfeld & Hall-Effekt',
    title: 'Stromwaage & Leiterschaukel',
    shortTitle: 'Leiterschaukel (Lorentzkraft)',
    badges: ['LK-Exklusiv', 'Herleitung Pflicht', 'Experiment'],
    experimentsList: ['Leiterschaukel im Hufeisenmagneten', 'Definition der magnetischen Flussdichte B = F/(I·l)', 'UVW- / Drei-Finger-Regel'],
    presets: [
      { id: 'ls-pos', label: 'Standard (+4 A · B aufwärts)', description: 'Lorentzkraft lenkt den Kupferleiter nach rechts aus.', params: { current: 4.0, bField: 120, wireLenCm: 8, massG: 8, polarity: 'up' } },
      { id: 'ls-rev-i', label: 'Stromrichtung umkehren (−4 A)', description: 'Umkehr der Stromrichtung kehrt auch F_L um.', params: { current: -4.0, bField: 120, wireLenCm: 8, massG: 8, polarity: 'up' } },
      { id: 'ls-rev-b', label: 'Magnet umpolen (B abwärts)', description: 'Umpolen des Hufeisenmagneten kehrt die Auslenkung um.', params: { current: 4.0, bField: 120, wireLenCm: 8, massG: 8, polarity: 'down' } },
    ],
    params: [
      { key: 'current', label: 'Stromstärke $I$', unit: 'A', kind: 'range', min: -10, max: 10, step: 0.5, defaultValue: 4.0 },
      { key: 'bField', label: 'Flussdichte $B$', unit: 'mT', kind: 'range', min: 20, max: 250, step: 10, defaultValue: 120 },
      { key: 'wireLenCm', label: 'Leiterlänge $l$', unit: 'cm', kind: 'range', min: 4, max: 12, step: 1, defaultValue: 8 },
      { key: 'massG', label: 'Leitermasse $m$', unit: 'g', kind: 'range', min: 4, max: 20, step: 1, defaultValue: 8 },
      {
        key: 'polarity',
        label: 'Magnetfeldrichtung',
        unit: '',
        kind: 'select',
        defaultValue: 'up',
        options: [
          { value: 'up', label: 'B nach oben (Nord unten)' },
          { value: 'down', label: 'B nach unten (Nord oben)' },
        ],
      },
    ],
    understand: {
      summary: 'Auf einen stromdurchflossenen Leiter der Länge $l$ in einem senkrechten Magnetfeld $B$ wirkt die Lorentzkraft $F_{\\text{L}} = I \\cdot l \\cdot B$. Über den Auslenkungswinkel $\\varphi$ der Leiterschaukel lässt sich $B$ direkt definieren und messen.',
      keyInsight: '$B = \\frac{F_{\\text{L}}}{I \\cdot l}$ (Einheit $1\\,\\text{T} = 1\\,\\frac{\\text{N}}{\\text{A}\\cdot\\text{m}}$). Die Kraftrichtung liefert die Drei-Finger-Regel (Rechte Hand für technische Stromrichtung $I$, Linke Hand für Elektronen!).',
      causalChain: [
        { step: 'Bewegte Ladungsträger im Leiter', detail: 'Strom $I$ bedeutet driftende Elektronen im Kupferstab.' },
        { step: 'Lorentzkraft senkrecht zu $\\vec{I}$ und $\\vec{B}$', detail: 'Die Kraft auf alle Elektronen überträgt sich auf das Metallgitter: $F_{\\text{L}} = I \\cdot l \\cdot B$.' },
        { step: 'Gleichgewicht mit der Gewichtskraft', detail: 'Die Schaukel pendelt bis $\\tan\\varphi = \\frac{F_{\\text{L}}}{F_{\\text{G}}}$ aus.' },
      ],
    },
    derivation: [
      { title: 'Definition der magnetischen Flussdichte', explanation: 'Experimentelle Proportionalität $F_{\\text{L}} \\propto I$ und $F_{\\text{L}} \\propto l$ definiert $B$.', latex: 'B := \\frac{F_{\\text{L}}}{I \\cdot l} \\implies F_{\\text{L}} = I \\cdot l \\cdot B \\cdot \\sin\\alpha' },
      { title: 'Gleichgewichtswinkel der Leiterschaukel', explanation: 'Horizontale Lorentzkraft und vertikale Gewichtskraft bestimmen den Winkel $\\varphi$.', latex: '\\tan\\varphi = \\frac{F_{\\text{L}}}{F_{\\text{G}}} = \\frac{I \\cdot l \\cdot B}{m \\cdot g}' },
    ],
    abiFocus: {
      operators: ['Definieren (magnetische Flussdichte B über Leiterschaukel)', 'Bestimmen (Kraftrichtung mit UVW-Regel)', 'Berechnen (Auslenkungswinkel φ oder Flussdichte B)'],
      pitfalls: ['Linke Hand für Elektronen (negative Ladung), Rechte Hand für technische Stromrichtung (+ nach −) — niemals verwechseln!'],
      examTip: 'Die Leiterschaukel ist das zentrale Experiment zur Definition der magnetischen Flussdichte B im NRW-Kernlehrplan.',
    },
    formulas: [
      {
        id: 'em-lorentz-leiter',
        name: 'Lorentzkraft auf stromdurchflossenen Leiter',
        latex: 'F_{\\text{L}} = I \\cdot l \\cdot B',
        variables: [
          { symbol: 'F_{\\text{L}}', label: 'Lorentzkraft', unit: 'N' },
          { symbol: 'I', label: 'Stromstärke', unit: 'A' },
          { symbol: 'l', label: 'Leiterlänge im Feld', unit: 'm' },
          { symbol: 'B', label: 'Flussdichte', unit: 'T' },
        ],
        experimentId: 'em-leiterschaukel',
        domain: 'if1',
      },
    ],
    constantsUsed: ['g'],
    teachLesson: {
      phenomenonPrompt: 'Kehre nacheinander Stromrichtung $I$ und Magnetpolung um und prüfe die Kraftrichtung mit der Drei-Finger-Regel.',
      missionTitle: 'Auslenkung von mindestens 35° erreichen',
      missionInstruction: 'Regle Stromstärke $I$ und Flussdichte $B$ so ein, dass $|\\varphi| \\ge 35^\\circ$ erreicht wird.',
      checkMission: (m) => Math.abs(m.phiDeg ?? 0) >= 35,
      missionProgressText: (m) => `Aktuell: $\\varphi = ${(m.phiDeg ?? 0).toFixed(1).replace('.', ',')}^\\circ$ (Ziel: $|\\varphi| \\ge 35^\\circ$)`,
      quizQuestion: 'Was passiert mit der Auslenkung der Leiterschaukel, wenn man gleichzeitig Stromrichtung UND Magnetfeld umpolt?',
      quizChoices: ['Die Auslenkung verdoppelt sich', 'Die Auslenkung bleibt in derselben Richtung', 'Die Kraft wird null', 'Die Schaukel schlägt zur Gegenseite aus'],
      quizCorrectIndex: 1,
      quizExplanation: 'Zwei Vorzeichenwechsel in $\\vec{F}_{\\text{L}} = I (\\vec{l} \\times \\vec{B})$ heben sich gegenseitig auf.',
    },
  },

  {
    id: 'em-thomson-ring',
    domain: 'if1',
    grade: 'Q1',
    abiturRelevant: true,
    topicGroup: '1.6 Elektromagnetische Induktion',
    title: 'Thomsonscher Ringversuch & Lenzsche Regel',
    shortTitle: 'Thomsonscher Ringversuch',
    badges: ['Herleitung Pflicht', 'Experiment'],
    experimentsList: ['Geschlossener Aluminiumring auf Wechselstromspule', 'Kontrollversuch mit geschlitztem Ring', 'Kühlung mit flüssigem Stickstoff (77 K)'],
    presets: [
      { id: 'tr-closed', label: 'Geschlossener Ring', description: 'Induzierter Gegenstrom stößt den Ring nach oben ab (Lenzsche Regel).', params: { ringKind: 'closed', coilCurrent: 8, coilPower: 'on' } },
      { id: 'tr-slot', label: 'Geschlitzter Ring (Kontrolle!)', description: 'Kein geschlossener Strompfad → kein Induktionsstrom → keine Abstoßung!', params: { ringKind: 'slotted', coilCurrent: 8, coilPower: 'on' } },
      { id: 'tr-cold', label: 'Gekühlt auf 77 K (LN₂)', description: 'Kleinerer elektrischer Widerstand R → viel stärkerer Induktionsstrom → höherer Sprung!', params: { ringKind: 'cold', coilCurrent: 10, coilPower: 'on' } },
    ],
    params: [
      {
        key: 'ringKind',
        label: 'Ring-Ausführung',
        unit: '',
        kind: 'select',
        defaultValue: 'closed',
        options: [
          { value: 'closed', label: 'Geschlossener Al-Ring' },
          { value: 'slotted', label: 'Geschlitzter Al-Ring' },
          { value: 'cold', label: 'Gekühlter Al-Ring (77 K)' },
        ],
      },
      { key: 'coilCurrent', label: 'Spulenstrom $I_{\\text{eff}}$', unit: 'A', kind: 'range', min: 2, max: 14, step: 0.5, defaultValue: 8 },
      {
        key: 'coilPower',
        label: 'Spulen-Schalter',
        unit: '',
        kind: 'select',
        defaultValue: 'on',
        options: [
          { value: 'on', label: 'Eingeschaltet (AC)' },
          { value: 'off', label: 'Ausgeschaltet' },
        ],
      },
    ],
    understand: {
      summary: 'Ein geschlossener Aluminiumring auf einer Wechselstromspule mit Eisenkern wird nach oben geschleudert oder schwebt — obwohl Aluminium nicht ferromagnetisch ist! Ein geschlitzter Ring dagegen rührt sich nicht.',
      keyInsight: 'Nach der Lenzschen Regel erzeugt der induzierte Ringstrom $I_{\\text{ind}}$ ein Gegenmagnetfeld, das seiner Ursache (der Flussänderung $\\dot{\\Phi}$) entgegenwirkt — gleichnamige Pole stehen sich gegenüber und stoßen sich ab.',
      causalChain: [
        { step: 'Änderung des Spulenfelds $\\dot{\\Phi}$', detail: 'Der Wechselstrom in der Spule erzeugt ein starkes, sich rasch änderndes Magnetfeld im Eisenkern.' },
        { step: 'Induktionsstrom $I_{\\text{ind}}$ im Ring', detail: 'Nur im geschlossenen Ring treibt $U_{\\text{ind}} = -\\dot{\\Phi}$ einen großen Ringstrom $I_{\\text{ind}} = U_{\\text{ind}}/R$.' },
        { step: 'Abstoßung nach Lenz & Energieerhaltung', detail: 'Die Lorentzkraft auf den Gegenstrom drückt den Ring in den schwächeren Feldbereich nach oben.' },
      ],
    },
    derivation: [
      { title: 'Induktionsspannung & Ringstrom', explanation: 'Ein niedriger elektrischer Widerstand $R$ (z. B. durch Kühlung auf $77\\,\\text{K}$) vervielfacht $I_{\\text{ind}}$.', latex: 'U_{\\text{ind}} = -\\frac{\\mathrm{d}\\Phi}{\\mathrm{d}t}, \\quad I_{\\text{ind}} = \\frac{U_{\\text{ind}}}{R}' },
      { title: 'Energieerhaltung als Grund für das Minuszeichen', explanation: 'Würde der Ring angezogen statt abgestoßen, würde er sich selbst beschleunigen (Perpetuum Mobile — unmöglich!).', latex: 'F_{\\text{Lenz}} \\text{ wirkt stets entgegen der Flussänderung}' },
    ],
    abiFocus: {
      operators: ['Erklären (Thomsonscher Ringversuch mit Lenzscher Regel — Pflicht!)', 'Begründen (Unterschied geschlossener vs. geschlitzter vs. gekühlter Ring)'],
      pitfalls: ['Auch im geschlitzten Ring wird eine Induktionsspannung U_ind induziert — aber wegen des Luftspalts fließt kein Strom (I_ind = 0)!'],
      examTip: 'Erwähne bei der Erklärung IMMER alle drei Schritte: Flussänderung → Induktionsstrom → Gegenfeld / Abstoßung (Energieerhaltung).',
    },
    formulas: [
      {
        id: 'em-thomson-lenz',
        name: 'Faraday-Lenzsches Induktionsgesetz',
        latex: 'U_{\\text{ind}} = -N \\cdot \\dot{\\Phi}(t)',
        variables: [
          { symbol: 'U_{\\text{ind}}', label: 'Induktionsspannung', unit: 'V' },
          { symbol: 'N', label: 'Windungszahl', unit: '' },
          { symbol: '\\dot{\\Phi}(t)', label: 'Flussänderungsrate', unit: 'Wb/s' },
        ],
        experimentId: 'em-thomson-ring',
        domain: 'if1',
      },
    ],
    constantsUsed: ['mu0'],
    teachLesson: {
      phenomenonPrompt: 'Vergleiche den geschlossenen Ring mit dem geschlitzten Ring und dem auf 77 K gekühlten Ring.',
      missionTitle: 'Maximale Schwebehöhe erreichen',
      missionInstruction: 'Nutze den gekühlten Aluminiumring und stelle den Spulenstrom so ein, dass der Ring mindestens $25\\,\\text{cm}$ hoch steigt.',
      checkMission: (m) => (m.hCm ?? 0) >= 25,
      missionProgressText: (m) => `Aktuelle Ringhöhe: $h = ${(m.hCm ?? 0).toFixed(1).replace('.', ',')}\\,\\text{cm}$ (Ziel: $\\ge 25\\,\\text{cm}$)`,
      quizQuestion: 'Warum springt der Aluminiumring deutlich höher, wenn man ihn zuvor in flüssigem Stickstoff ($77\\,\\text{K}$) abkühlt?',
      quizChoices: ['Aluminium wird bei Kälte magnetisch', 'Der elektrische Widerstand $R$ sinkt, sodass ein größerer Induktionsstrom $I_{\\text{ind}}$ fließt', 'Die Masse des Rings sinkt', 'Die Spule erzeugt mehr Spannung'],
      quizCorrectIndex: 1,
      quizExplanation: 'Als Metall (Kaltleiter) hat Aluminium bei $77\\,\\text{K}$ einen viel geringeren Widerstand $R$, was $I_{\\text{ind}}$ und $F_{\\text{Lenz}}$ stark erhöht.',
    },
  },

  {
    id: 'em-mass-spec',
    domain: 'if1',
    grade: 'Q1',
    abiturRelevant: false,
    topicGroup: '1.4 Geladene Teilchen in Feldern',
    title: 'Massenspektrometer (Isotopentrennung)',
    shortTitle: 'Massenspektrometer',
    badges: ['LK-Exklusiv', 'Experiment'],
    experimentsList: ['Gekoppelter Wien-Filter + Halbkreis-Analysator', 'Isotopentrennung (²⁰Ne/²²Ne, ¹²C/¹⁴C, ²³⁵U/²³⁸U)'],
    presets: [
      { id: 'ms-ne', label: 'Neon-Isotope (²⁰Ne⁺ / ²²Ne⁺)', description: 'Klassische Entdeckung stabiler Isotope (Aston 1919).', params: { isotopePair: 'neon', eWien: 24, bFilter: 120, bAnalyzer: 350 } },
      { id: 'ms-c', label: 'Kohlenstoff (¹²C⁺ / ¹³C⁺ / ¹⁴C⁺)', description: 'Trennung von Radiokohlenstoff ¹⁴C für die Altersbestimmung (AMS).', params: { isotopePair: 'carbon', eWien: 28, bFilter: 120, bAnalyzer: 320 } },
      { id: 'ms-u', label: 'Uran-Isotope (²³⁵U⁺ / ²³⁸U⁺)', description: 'Geringer relativer Massenunterschied (1,3 %) erfordert hohe Präzision.', params: { isotopePair: 'uranium', eWien: 18, bFilter: 200, bAnalyzer: 480 } },
    ],
    params: [
      {
        key: 'isotopePair',
        label: 'Ionen-Probe',
        unit: '',
        kind: 'select',
        defaultValue: 'neon',
        options: [
          { value: 'neon', label: 'Neon (²⁰Ne⁺ / ²²Ne⁺)' },
          { value: 'carbon', label: 'Kohlenstoff (¹²C / ¹³C / ¹⁴C)' },
          { value: 'uranium', label: 'Uran (²³⁵U⁺ / ²³⁸U⁺)' },
        ],
      },
      { key: 'eWien', label: 'Filterfeld $E$', unit: 'kV/m', kind: 'range', min: 10, max: 45, step: 1, defaultValue: 24 },
      { key: 'bFilter', label: 'Filterfeld $B_1$', unit: 'mT', kind: 'range', min: 60, max: 240, step: 10, defaultValue: 120 },
      { key: 'bAnalyzer', label: 'Analysator $B_2$', unit: 'mT', kind: 'range', min: 180, max: 520, step: 10, defaultValue: 350 },
    ],
    understand: {
      summary: 'Ein Massenspektrometer kombiniert zwei Stufen: Der Wien-Filter selektiert Ionen genau einer Geschwindigkeit $v = E/B_1$, danach trennt ein homogenes Magnetfeld $B_2$ die Ionen nach ihrer Masse $m$ auf Halbkreisen mit $r = \\frac{m v}{q B_2}$.',
      keyInsight: 'Da $v$, $q$ und $B_2$ für alle durchgelassenen Ionen gleich sind, ist der Auftreffort $d = 2r$ direkt proportional zur Ionenmasse $m$!',
      causalChain: [
        { step: '1. Wien-Geschwindigkeitsfilter', detail: 'Nur Ionen mit $F_{\\text{el}} = F_{\\text{L}} \\iff v = E / B_1$ fliegen geradeaus durch die Blende.' },
        { step: '2. Halbkreis-Analysator ($B_2$)', detail: 'Die Lorentzkraft wirkt als Zentripetalkraft: $r = \\frac{m v}{q B_2} \\propto m$.' },
        { step: '3. Massenspektrum am Detektor', detail: 'Schwerere Isotope treffen weiter außen auf — jeder Peak entspricht einem Isotop.' },
      ],
    },
    derivation: [
      { title: 'Wien-Bedingung & Kreisradius kombinieren', explanation: 'Einsetzen von $v = E/B_1$ in $r = m v / (q B_2)$.', latex: 'r = \\frac{m \\cdot E}{q \\cdot B_1 \\cdot B_2} \\implies m = \\frac{q \\cdot B_1 \\cdot B_2 \\cdot r}{E}' },
    ],
    abiFocus: {
      operators: ['Herleiten (Massenformel aus Wien-Filter + Magnetfeld)', 'Berechnen (Abstand zweier Isotopen-Peaks am Detektor)'],
      pitfalls: ['Der Abstand am Detektor ist die Differenz der DURCHMESSER Δ(2r) = 2·(r₂ − r₁), nicht nur der Radien!'],
      examTip: 'Kombination aus Wien-Filter und Fadenstrahlrohr — eine beliebte Transfer-Aufgabe in Klausuren.',
    },
    formulas: [
      {
        id: 'em-mass-spec-m',
        name: 'Massenspektrometer-Gleichung',
        latex: 'm = \\frac{q \\cdot B_1 \\cdot B_2 \\cdot r}{E}',
        variables: [
          { symbol: 'm', label: 'Ionenmasse', unit: 'kg' },
          { symbol: 'q', label: 'Ionenladung', unit: 'C' },
          { symbol: 'B_1', label: 'Filterfeld', unit: 'T' },
          { symbol: 'B_2', label: 'Analysatorfeld', unit: 'T' },
          { symbol: 'r', label: 'Bahnradius', unit: 'm' },
          { symbol: 'E', label: 'Elektrisches Feld', unit: 'V/m' },
        ],
        experimentId: 'em-mass-spec',
        domain: 'if1',
      },
    ],
    constantsUsed: ['e', 'u'],
    teachLesson: {
      phenomenonPrompt: 'Beobachte, wie die leichteren und schwereren Isotope nach dem Wien-Filter auf unterschiedlichen Halbkreisen landen.',
      missionTitle: 'Isotope deutlich trennen',
      missionInstruction: 'Stelle die Felder für Neon so ein, dass der Peak-Abstand $\\Delta(2r) \\ge 3{,}0\\,\\text{cm}$ beträgt.',
      checkMission: (m) => (m.deltaDCm ?? 0) >= 3.0,
      missionProgressText: (m) => `Peak-Abstand: $\\Delta(2r) = ${(m.deltaDCm ?? 0).toFixed(2).replace('.', ',')}\\,\\text{cm}$`,
      quizQuestion: 'Welches der beiden einfach positiv geladenen Isotope $^{20}\\text{Ne}^+$ und $^{22}\\text{Ne}^+$ beschreibt im Analysator den größeren Radius?',
      quizChoices: ['$^{20}\\text{Ne}^+$ (leichter)', '$^{22}\\text{Ne}^+$ (schwerer)', 'Beide haben denselben Radius', 'Keines wird abgelenkt'],
      quizCorrectIndex: 1,
      quizExplanation: 'Da $r = \\frac{m v}{q B_2} \\propto m$ bei festem $v$, hat das schwerere Isotop $^{22}\\text{Ne}^+$ die größere Trägheit und den größeren Bahnradius.',
    },
  },

  // ====================================================================
  // SCHWINGUNGEN & WELLEN (IF 2 — VERTIEFUNG)
  // ====================================================================
  {
    id: 'wave-coupled',
    domain: 'if2',
    grade: 'Q1',
    abiturRelevant: false,
    topicGroup: '2.1 Mechanische Schwingungen',
    title: 'Gekoppelte Pendel & Schwebung',
    shortTitle: 'Gekoppelte Pendel',
    badges: ['LK-Exklusiv', 'Experiment'],
    experimentsList: ['Zwei über Koppelfeder verbundene Fadenpendel', 'Gleichsinnige & gegensinnige Eigenschwingung', 'Energieübertrag (Schwebung)'],
    presets: [
      { id: 'cp-beat', label: 'Schwebung (Pendel 1 ausgelenkt)', description: 'Vollständiger periodischer Energieübertrag zwischen beiden Pendeln.', params: { initMode: 'beat', length: 1.2, coupling: 1.2 } },
      { id: 'cp-in', label: 'Gleichsinnig (ω₁)', description: 'Koppelfeder bleibt entspannt — beide Pendel schwingen wie freie Pendel.', params: { initMode: 'inPhase', length: 1.2, coupling: 1.2 } },
      { id: 'cp-anti', label: 'Gegensinnig (ω₂ > ω₁)', description: 'Koppelfeder wird maximal gedehnt/gestaucht → höhere Eigenfrequenz ω₂!', params: { initMode: 'antiPhase', length: 1.2, coupling: 1.2 } },
    ],
    params: [
      {
        key: 'initMode',
        label: 'Anregungsart',
        unit: '',
        kind: 'select',
        defaultValue: 'beat',
        options: [
          { value: 'beat', label: 'Schwebung (nur Pendel 1)' },
          { value: 'inPhase', label: 'Gleichsinnige Eigenschwingung' },
          { value: 'antiPhase', label: 'Gegensinnige Eigenschwingung' },
        ],
      },
      { key: 'length', label: 'Pendellänge $l$', unit: 'm', kind: 'range', min: 0.6, max: 2.2, step: 0.1, defaultValue: 1.2 },
      { key: 'coupling', label: 'Kopplung $D_{\\text{K}}/m$', unit: 's⁻²', kind: 'range', min: 0.3, max: 3.0, step: 0.1, defaultValue: 1.2 },
    ],
    understand: {
      summary: 'Verbindet man zwei identische Pendel mit einer weichen Feder, entsteht die Schwebung: Lenkt man nur Pendel 1 aus, gibt es nach und nach seine gesamte Energie an Pendel 2 ab, kommt kurz völlig zur Ruhe und holt die Energie wieder zurück.',
      keyInsight: 'Jede Bewegung gekoppelter Pendel ist die lineare Überlagerung zweier Fundamentalschwingungen: gleichsinnig ($\\omega_1 = \\sqrt{g/l}$) und gegensinnig ($\\omega_2 = \\sqrt{g/l + 2 D_{\\text{K}}/m}$).',
      causalChain: [
        { step: 'Asymmetrische Anfangsauslenkung', detail: 'Die Koppelfeder überträgt bei jeder Schwingung eine kleine Kraft auf das ruhende zweite Pendel.' },
        { step: 'Überlagerung von $\\omega_1$ und $\\omega_2$', detail: 'Schwebungsfrequenz beträgt $f_{\\text{S}} = \\frac{f_2 - f_1}{2}$ — je schwächer die Kopplung, desto langsamer der Energietausch.' },
        { step: 'Vollständiger Energieaustausch', detail: 'Im Diagramm $\\varphi_1(t), \\varphi_2(t)$ schwillt eine Einhüllende genau dann an, wenn die andere null wird.' },
      ],
    },
    derivation: [
      { title: 'Gekoppeltes DGL-System', explanation: 'Jedes Pendel spürt die eigene Rückstellkraft plus die Federkopplung zum Nachbarn.', latex: '\\ddot{\\varphi}_1 = -\\omega_1^2 \\varphi_1 - \\kappa(\\varphi_1 - \\varphi_2), \\quad \\ddot{\\varphi}_2 = -\\omega_1^2 \\varphi_2 - \\kappa(\\varphi_2 - \\varphi_1)' },
      { title: 'Eigenfrequenzen & Schwebung', explanation: 'Addition und Subtraktion entkoppeln das System sofort in Gleich- und Gegentakt.', latex: '\\omega_1 = \\sqrt{\\frac{g}{l}}, \\quad \\omega_2 = \\sqrt{\\frac{g}{l} + 2\\kappa}, \\quad T_{\\text{S}} = \\frac{2\\pi}{\\omega_2 - \\omega_1}' },
    ],
    abiFocus: {
      operators: ['Erläutern (Schwebung als Überlagerung zweier Eigenschwingungen)', 'Vergleichen (gleichsinnige vs. gegensinnige Frequenz)'],
      pitfalls: ['Die Schwebungsdauer T_S (von Stillstand zu Stillstand eines Pendels) ist doppelt so lang wie die Zeit für einen halben Energieaustausch!'],
      examTip: 'Gekoppelte Oszillatoren bilden die Grundlage für Molekülschwingungen, Festkörper-Phononen und gekoppelte EM-Schwingkreise.',
    },
    formulas: [
      {
        id: 'wave-coupled-beat',
        name: 'Schwebungsfrequenz',
        latex: 'f_{\\text{S}} = |f_2 - f_1|',
        variables: [
          { symbol: 'f_{\\text{S}}', label: 'Schwebungsfrequenz', unit: 'Hz' },
          { symbol: 'f_2', label: 'Gegensinnige Frequenz', unit: 'Hz' },
          { symbol: 'f_1', label: 'Gleichsinnige Frequenz', unit: 'Hz' },
        ],
        experimentId: 'wave-coupled',
        domain: 'if2',
      },
    ],
    constantsUsed: ['g'],
    teachLesson: {
      phenomenonPrompt: 'Beobachte im Live-Graph, wie Pendel 1 vollständig abklingt, während Pendel 2 die maximale Amplitude übernimmt.',
      missionTitle: 'Schnelle Schwebung einstellen',
      missionInstruction: 'Erhöhe die Federkopplung, bis die Schwebungsdauer $T_{\\text{S}} \\le 7{,}0\\,\\text{s}$ sinkt.',
      checkMission: (m) => (m.tBeat ?? 99) <= 7.0,
      missionProgressText: (m) => `Aktuelle Schwebungsdauer: $T_{\\text{S}} = ${(m.tBeat ?? 0).toFixed(1).replace('.', ',')}\\,\\text{s}$`,
      quizQuestion: 'Welche der beiden Eigenschwingungen hat die höhere Frequenz?',
      quizChoices: ['Gleichsinnig ($\\omega_1$)', 'Gegensinnig ($\\omega_2$)', 'Beide sind identisch', 'Hängt von der Amplitude ab'],
      quizCorrectIndex: 1,
      quizExplanation: 'Bei der gegensinnigen Schwingung liefert die Koppelfeder eine zusätzliche Rückstellkraft, was $\\omega_2 > \\omega_1$ ergibt.',
    },
  },

  {
    id: 'wave-thin-film',
    domain: 'if2',
    grade: 'Q1',
    abiturRelevant: false,
    topicGroup: '2.3 Wellen & Interferenz',
    title: 'Interferenz an dünnen Schichten',
    shortTitle: 'Dünne Schichten (Optik)',
    badges: ['Experiment'],
    experimentsList: ['Farbenspiel einer Seifenblase', 'λ/4-Entspiegelungsschicht auf Brillengläsern', 'Phasensprung am optisch dichteren Medium'],
    presets: [
      { id: 'tf-soap', label: 'Seifenblase (240 nm · Luft)', description: 'Ein Phasensprung (λ/2) an der Oberseite erzeugt leuchtende Interferenzfarben.', params: { thicknessNm: 240, nFilm: 1.33, nSub: 1.0, angleDeg: 25, lambdaNm: 550 } },
      { id: 'tf-ar', label: 'λ/4-Entspiegelung (100 nm · Glas)', description: 'MgF₂ (n = 1,38) auf Glas (n = 1,52): Beide Strahlen springen → 0 % Reflexion bei 550 nm!', params: { thicknessNm: 100, nFilm: 1.38, nSub: 1.52, angleDeg: 5, lambdaNm: 550 } },
      { id: 'tf-oil', label: 'Ölfilm auf Wasser (380 nm)', description: 'Öl (n = 1,50) auf Wasser (n = 1,33): typische regenbogenfarbene Reflexion.', params: { thicknessNm: 380, nFilm: 1.5, nSub: 1.33, angleDeg: 30, lambdaNm: 520 } },
    ],
    params: [
      { key: 'thicknessNm', label: 'Schichtdicke $d$', unit: 'nm', kind: 'range', min: 60, max: 600, step: 5, defaultValue: 240 },
      { key: 'nFilm', label: 'Brechzahl $n_{\\text{Schicht}}$', unit: '', kind: 'range', min: 1.2, max: 1.7, step: 0.01, defaultValue: 1.33 },
      { key: 'nSub', label: 'Substrat $n_{\\text{Basis}}$', unit: '', kind: 'range', min: 1.0, max: 1.65, step: 0.02, defaultValue: 1.0 },
      { key: 'angleDeg', label: 'Einfallswinkel $\\alpha$', unit: '°', kind: 'range', min: 0, max: 60, step: 5, defaultValue: 25 },
      { key: 'lambdaNm', label: 'Wellenlänge $\\lambda$', unit: 'nm', kind: 'range', min: 400, max: 700, step: 5, defaultValue: 550 },
    ],
    understand: {
      summary: 'Licht wird an der Ober- und Unterseite einer hauchdünnen Schicht reflektiert. Beide Teilstrahlen überlagern sich kohärent — je nach Schichtdicke $d$, Brechzahl $n$ und Phasensprung verstärken oder löschen sich bestimmte Farben aus.',
      keyInsight: 'Reflexion am optisch dichteren Medium ($n_1 < n_2$) verursacht einen Phasensprung von $\\frac{\\lambda}{2}$. Bei einer $\\frac{\\lambda}{4}$-Entspiegelung ($n_{\\text{Luft}} < n_{\\text{Schicht}} < n_{\\text{Glas}}$) springen BEIDE Strahlen, sodass $d = \\frac{\\lambda}{4 n}$ komplette Auslöschung bewirkt!',
      causalChain: [
        { step: 'Strahlteilung an der Oberfläche', detail: 'Strahl 1 reflektiert direkt an der Oberseite (Phasensprung $\\lambda/2$ da $n_{\\text{Film}} > 1$).' },
        { step: 'Optischer Umweg in der Schicht', detail: 'Strahl 2 legt in der Schicht den zusätzlichen optischen Weg $\\Delta s = 2 n d \\cos\\beta$ zurück.' },
        { step: 'Spektrale Interferenz $R(\\lambda)$', detail: 'Manche Wellenlängen interferieren konstruktiv (farbiges Leuchten), andere destruktiv (Entspiegelung).' },
      ],
    },
    derivation: [
      { title: 'Optischer Gangunterschied', explanation: 'Berücksichtigung von Brechung ($\\sin\\alpha = n \\sin\\beta$) und Lichtgeschwindigkeit $c/n$ in der Schicht.', latex: '\\Delta s_{\\text{opt}} = 2 \\cdot n \\cdot d \\cdot \\cos\\beta' },
      { title: 'Entspiegelungsbedingung (senkrechter Einfall)', explanation: 'Bei zwei identischen Phasensprüngen tritt das erste Minimum bei $\\Delta s_{\\text{opt}} = \\frac{\\lambda}{2}$ auf.', latex: '2 n d = \\frac{\\lambda}{2} \\implies d = \\frac{\\lambda}{4 n}' },
    ],
    abiFocus: {
      operators: ['Berechnen (minimale Schichtdicke einer Entspiegelung)', 'Erklären (warum extrem dünne Seifenblasen kurz vor dem Platzen schwarz erscheinen)'],
      pitfalls: ['Vergiss niemals zu prüfen, ob an der zweiten Grenzfläche ebenfalls ein Phasensprung auftritt (n_Sub > n_Film)!'],
      examTip: 'Wenn d → 0 bei einer Seifenblase, bleibt nur der einzelne Phasensprung λ/2 übrig → destruktive Interferenz für ALLE Farben (schwarzer Fleck kurz vor dem Platzen!).',
    },
    formulas: [
      {
        id: 'wave-thinfilm-ds',
        name: 'Gangunterschied dünne Schicht',
        latex: '\\Delta s = 2 \\cdot n \\cdot d \\cdot \\cos\\beta',
        variables: [
          { symbol: '\\Delta s', label: 'Optischer Gangunterschied', unit: 'm' },
          { symbol: 'n', label: 'Brechzahl der Schicht', unit: '' },
          { symbol: 'd', label: 'Schichtdicke', unit: 'm' },
        ],
        experimentId: 'wave-thin-film',
        domain: 'if2',
      },
    ],
    constantsUsed: ['c'],
    teachLesson: {
      phenomenonPrompt: 'Vergleiche das Reflexionsspektrum $R(\\lambda)$ zwischen Seifenblase und $\\lambda/4$-Entspiegelung.',
      missionTitle: 'Perfekte Entspiegelung für grünes Licht (550 nm)',
      missionInstruction: 'Wähle ein Glas-Substrat ($n_{\\text{Basis}} > n_{\\text{Schicht}}$) und stelle die Dicke so ein, dass die Reflexion $R(550\\,\\text{nm}) \\le 2\\,\\%$ beträgt.',
      checkMission: (m) => (m.reflAtLambda ?? 1) <= 0.02,
      missionProgressText: (m) => `Aktuelle Reflexion: $R = ${((m.reflAtLambda ?? 1) * 100).toFixed(1).replace('.', ',')}\\,\\%$ (Ziel: $\\le 2\\,\\%$)`,
      quizQuestion: 'Warum erscheint eine extrem dünne Seifenlamelle ($d \\ll \\lambda$) kurz vor dem Platzen im reflektierten Licht dunkel?',
      quizChoices: ['Sie absorbiert alles Licht', 'Wegen des einzelnen Phasensprungs um $\\lambda/2$ löschen sich beide Strahlen destruktiv aus', 'Sie lenkt das Licht nur seitlich ab', 'Weil Wasser schwarz ist'],
      quizCorrectIndex: 1,
      quizExplanation: 'Für $d \\to 0$ verschwindet der geometrische Wegunterschied, es bleibt exakt der Phasensprung $\\lambda/2$ an Luft→Seife.',
    },
  },

  // ====================================================================
  // QUANTENPHYSIK (IF 3 — VERTIEFUNG)
  // ====================================================================
  {
    id: 'q-tunnel',
    domain: 'if3',
    grade: 'Q2',
    abiturRelevant: false,
    topicGroup: '3.3 Quantenobjekte & Deutung',
    title: 'Quantenmechanischer Tunneleffekt',
    shortTitle: 'Quanten-Tunneleffekt',
    badges: ['LK-Exklusiv', 'Experiment'],
    experimentsList: ['Potentialbarriere (E < V₀)', 'Exponentielle Abstandsabhängigkeit (Rastertunnelmikroskop)', 'Erklärung von α-Zerfall & Kernfusion'],
    presets: [
      { id: 'tun-mid', label: 'Klassisches Tunneln (E = 3,5 eV)', description: 'Obwohl E < V₀ = 5 eV, tunnelt ein messbarer Teil durch die 0,22 nm Barriere.', params: { energyEv: 3.5, barrierEv: 5.0, widthNm: 0.22 } },
      { id: 'tun-thin', label: 'Dünne Barriere (0,10 nm)', description: 'Halbierung der Breite lässt die Transmission exponentiell hochschnellen!', params: { energyEv: 3.5, barrierEv: 5.0, widthNm: 0.1 } },
      { id: 'tun-over', label: 'Über der Barriere (E > V₀)', description: 'Auch bei E > V₀ reflektiert die Quantenmechanik teilweise (Ramsauer-Resonanz).', params: { energyEv: 6.5, barrierEv: 5.0, widthNm: 0.25 } },
    ],
    params: [
      { key: 'energyEv', label: 'Teilchenenergie $E$', unit: 'eV', kind: 'range', min: 0.5, max: 9.0, step: 0.1, defaultValue: 3.5 },
      { key: 'barrierEv', label: 'Barrierehöhe $V_0$', unit: 'eV', kind: 'range', min: 1.5, max: 9.5, step: 0.1, defaultValue: 5.0 },
      { key: 'widthNm', label: 'Barrierebreite $a$', unit: 'nm', kind: 'range', min: 0.06, max: 0.55, step: 0.01, defaultValue: 0.22 },
    ],
    understand: {
      summary: 'Klassisch prallt ein Teilchen mit Energie $E < V_0$ zu $100\\,\\%$ an einer Potentialbarriere ab. Quantenmechanisch klingt die Materiewelle $\\psi(x)$ innerhalb der Barriere nur exponentiell ab — ist die Barriere dünn genug, tritt sie dahinter wieder aus!',
      keyInsight: 'Die Tunnelwahrscheinlichkeit $T \\approx e^{-2\\kappa a}$ hängt exponentiell von der Barrierebreite $a$ ab — genau das ermöglicht atomare Auflösung im Rastertunnelmikroskop (STM) sowie $\\alpha$-Zerfall und Sonnenfusion.',
      causalChain: [
        { step: 'Einfallende Materiewelle ($E < V_0$)', detail: 'Vor der Barriere überlagern sich einfallende und reflektierte Welle zu einem Stehwellenanteil.' },
        { step: 'Exponentielles Abklingen in der Barriere', detail: 'Mit $\\kappa = \\frac{\\sqrt{2 m (V_0 - E)}}{\\hbar}$ fällt $|\\psi(x)|$ wie $e^{-\\kappa x}$ ab, erreicht aber nicht null.' },
        { step: 'Transmittierte Welle ($T > 0$)', detail: 'Hinter der Barriere schwingt die Welle mit derselben Wellenlänge $\\lambda$, aber kleinerer Amplitude $\\sqrt{T}$ weiter.' },
      ],
    },
    derivation: [
      { title: 'Schrödinger-Gleichung im Barrierenbereich', explanation: 'Für $E < V_0$ sind die Lösungen reelle Exponentialfunktionen statt Sinuswellen.', latex: '\\psi\'\'(x) = \\kappa^2 \\psi(x) \\quad \\text{mit } \\kappa = \\frac{\\sqrt{2 m (V_0 - E)}}{\\hbar}' },
      { title: 'Exakte Transmissionswahrscheinlichkeit', explanation: 'Stetigkeitsbedingungen für $\\psi$ und $\\psi\'$ an beiden Barrierengrenzen liefern:', latex: 'T = \\left[1 + \\frac{V_0^2 \\sinh^2(\\kappa a)}{4 E (V_0 - E)}\\right]^{-1}' },
    ],
    abiFocus: {
      operators: ['Erläutern (Tunneleffekt als Konsequenz der Wellenfunktion ψ)', 'Anwenden (Rastertunnelmikroskop & α-Zerfall / Gamow-Faktor)'],
      pitfalls: ['Das getunnelte Teilchen verliert KEINE Energie — hinter der Barriere hat es dieselbe Energie E und Wellenlänge λ wie davor, nur eine geringere Wahrscheinlichkeit!'],
      examTip: 'Verbinde den Tunneleffekt direkt mit Kernfusion (Protonen überwinden den Coulomb-Wall in der Sonne nur durch Tunneln!).',
    },
    formulas: [
      {
        id: 'q-tunnel-kappa',
        name: 'Abklingkonstante im Potentialwall',
        latex: '\\kappa = \\frac{\\sqrt{2 \\cdot m_{\\text{e}} \\cdot (V_0 - E)}}{\\hbar}',
        variables: [
          { symbol: '\\kappa', label: 'Abklingkonstante', unit: 'm⁻¹' },
          { symbol: 'V_0', label: 'Barrierehöhe', unit: 'J' },
          { symbol: 'E', label: 'Teilchenenergie', unit: 'J' },
        ],
        experimentId: 'q-tunnel',
        domain: 'if3',
      },
    ],
    constantsUsed: ['h', 'm_e', 'e'],
    teachLesson: {
      phenomenonPrompt: 'Verändere die Barrierebreite $a$ um nur $0{,}05\\,\\text{nm}$ und beobachte, wie drastisch die Transmission $T$ reagiert.',
      missionTitle: 'Exakt ca. 50 % Tunnelwahrscheinlichkeit bei E < V₀',
      missionInstruction: 'Halte $E < V_0$ und passe die Barrierebreite $a$ so an, dass $T$ zwischen $40\\,\\%$ und $60\\,\\%$ liegt.',
      checkMission: (m) => (m.eEv ?? 5) < (m.v0Ev ?? 5) && (m.T ?? 0) >= 0.4 && (m.T ?? 0) <= 0.6,
      missionProgressText: (m) => `Aktuell: $T = ${((m.T ?? 0) * 100).toFixed(1).replace('.', ',')}\\,\\%$ bei $E/V_0 = ${((m.eEv ?? 0) / Math.max(0.1, m.v0Ev ?? 1)).toFixed(2).replace('.', ',')}$`,
      quizQuestion: 'Wie verändert sich die Energie eines Elektrons nach dem Durchtunneln einer Potentialbarriere?',
      quizChoices: ['Es verliert Energie proportional zur Breite $a$', 'Seine Energie $E$ bleibt unverändert — nur die Wahrscheinlichkeit $T$ sinkt', 'Seine Energie wird negativ', 'Es bleibt in der Barriere stecken'],
      quizCorrectIndex: 1,
      quizExplanation: 'Tunneln ist ein elastischer Quantenprozess: Energie und Wellenlänge bleiben gleich, lediglich die Amplitude $|\\psi|$ wird gedämpft.',
    },
  },

  {
    id: 'q-stern-gerlach',
    domain: 'if3',
    grade: 'Q2',
    abiturRelevant: false,
    topicGroup: '3.3 Quantenobjekte & Deutung',
    title: 'Stern-Gerlach-Versuch & Quantenspin',
    shortTitle: 'Stern-Gerlach (Spin)',
    badges: ['LK-Exklusiv', 'Experiment'],
    experimentsList: ['Silberatome im inhomogenen Magnetfeld', 'Richtungsquantelung (Spin ±½ħ)', 'Vergleich Klassik vs. Quantenmechanik'],
    presets: [
      { id: 'sg-q', label: 'Quantenmechanik (2 Flecken)', description: 'Nur zwei diskrete Spin-Einstellungen S_z = ±½ħ treffen den Schirm.', params: { spinModel: 'quantum', bGrad: 350 } },
      { id: 'sg-c', label: 'Klassische Erwartung (Streifen)', description: 'Kontinuierlich verteilte Elementarmagnete würden einen breiten Streifen erzeugen.', params: { spinModel: 'classical', bGrad: 350 } },
    ],
    params: [
      {
        key: 'spinModel',
        label: 'Physik-Modell',
        unit: '',
        kind: 'select',
        defaultValue: 'quantum',
        options: [
          { value: 'quantum', label: 'Quantenmechanik (Spin ±½ħ)' },
          { value: 'classical', label: 'Klassische Erwartung (stetig)' },
        ],
      },
      { key: 'bGrad', label: 'Feldgradient $\\partial B_z / \\partial z$', unit: 'T/m', kind: 'range', min: 100, max: 550, step: 25, defaultValue: 350 },
    ],
    understand: {
      summary: 'Elektrisch neutrale Silberatome fliegen durch ein stark inhomogenes Magnetfeld. Klassisch erwartet man wegen beliebiger Dipol-Ausrichtungen einen kontinuierlichen Strich — tatsächlich entstehen exakt zwei scharfe Flecken!',
      keyInsight: 'Der Versuch von Stern und Gerlach (1922) bewies die Richtungsquantelung und entdeckte den intrinsischen Elektronen-Spin $S_z = \\pm \\frac{1}{2}\\hbar$.',
      causalChain: [
        { step: 'Neutraler Atomstrahl', detail: 'Keine Lorentzkraft ($q = 0$), aber das äußerste $5s$-Elektron verleiht jedem Silberatom ein magnetisches Spinmoment.' },
        { step: 'Inhomogenes Magnetfeld ($\\partial B_z / \\partial z$)', detail: 'Nur im Feldgradienten greift eine Nettokraft $F_z = \\mu_z \\frac{\\partial B_z}{\\partial z}$ an einem Dipol an.' },
        { step: 'Zwei diskrete Auftreffpunkte', detail: 'Die Messung zwingt jeden Spin in einen der zwei Eigenzustände $+\\frac{1}{2}\\hbar$ oder $-\\frac{1}{2}\\hbar$.' },
      ],
    },
    derivation: [
      { title: 'Kraft auf magnetischen Dipol', explanation: 'In einem homogenen Feld heben sich die Kräfte auf Nord- und Südpol auf — erst der Gradient lenkt ab.', latex: 'F_z = \\mu_z \\cdot \\frac{\\partial B_z}{\\partial z}' },
      { title: 'Quantisierung des Spin-Eigenwerts', explanation: 'Für ein einzelnes Valenzelektron existieren genau $2s + 1 = 2$ mögliche Messwerte.', latex: 'S_z = \\pm \\frac{1}{2}\\hbar' },
    ],
    abiFocus: {
      operators: ['Begründen (warum ein inhomogenes Magnetfeld nötig ist)', 'Vergleichen (klassische vs. quantenmechanische Schirmverteilung)'],
      pitfalls: ['Der Strahl wird NICHT durch die Lorentzkraft abgelenkt — Silberatome sind elektrisch neutral!'],
      examTip: 'Das ideale Musterbeispiel für ein Quanten-Zweizustandssystem (Qubit!).',
    },
    formulas: [
      {
        id: 'q-sg-force',
        name: 'Dipolkraft im Feldgradienten',
        latex: 'F_z = \\mu_z \\cdot \\frac{\\partial B_z}{\\partial z}',
        variables: [
          { symbol: 'F_z', label: 'Ablenkkraft', unit: 'N' },
          { symbol: '\\mu_z', label: 'Magnetisches Moment', unit: 'J/T' },
          { symbol: '\\frac{\\partial B_z}{\\partial z}', label: 'Feldgradient', unit: 'T/m' },
        ],
        experimentId: 'q-stern-gerlach',
        domain: 'if3',
      },
    ],
    constantsUsed: ['h'],
    teachLesson: {
      phenomenonPrompt: 'Vergleiche das reale Quanten-Ergebnis (2 Punkte) mit der klassischen Vorhersage (durchgehender Streifen).',
      missionTitle: 'Aufspaltung von mindestens 20 mm erzeugen',
      missionInstruction: 'Erhöhe im Quantenmodell den Magnetfeldgradienten, bis die Aufspaltung $\\Delta z \\ge 20\\,\\text{mm}$ erreicht.',
      checkMission: (m) => (m.isQuantum ?? 0) === 1 && (m.spreadMm ?? 0) >= 20,
      missionProgressText: (m) => `Aufspaltung: $\\Delta z = ${(m.spreadMm ?? 0).toFixed(1).replace('.', ',')}\\,\\text{mm}$`,
      quizQuestion: 'Warum darf das Magnetfeld im Stern-Gerlach-Versuch NICHT homogen sein?',
      quizChoices: ['Weil sonst die Silberatome verdampfen', 'Weil auf einen magnetischen Dipol im homogenen Feld keine resultierende Nettokraft wirkt', 'Weil homogene Felder keinen Spin spüren', 'Weil der Strahl sonst geladen wird'],
      quizCorrectIndex: 1,
      quizExplanation: 'Im homogenen Feld wirkt auf einen Dipol nur ein Drehmoment, aber keine translatorische Ablenkkraft ($\\partial B / \\partial z = 0 \\Rightarrow F_z = 0$).',
    },
  },

  // ====================================================================
  // ATOM- & KERNPHYSIK (IF 4 — VERTIEFUNG)
  // ====================================================================
  {
    id: 'nuc-rutherford',
    domain: 'if4',
    grade: 'Q2',
    abiturRelevant: false,
    topicGroup: '4.1 Atommodelle & Spektren',
    title: 'Rutherfordscher Streuversuch',
    shortTitle: 'Rutherford-Streuung',
    badges: ['Experiment'],
    experimentsList: ['α-Streuung an hauchdünner Goldfolie', 'Hyperbelbahn im Coulomb-Feld', 'Abschätzung der Kerngröße (r_min ~ 10⁻¹⁴ m)'],
    presets: [
      { id: 'ru-wide', label: 'Streifschuss (b = 35 fm)', description: 'Typische mittlere Ablenkung am Goldkern (Z = 79).', params: { alphaMeV: 5.5, impactFm: 35, targetZ: 79 } },
      { id: 'ru-back', label: 'Nahezu zentraler Stoß (b = 8 fm)', description: 'Starke Rückstreuung (θ > 135°) — widerlegte das Rosinenkuchenmodell!', params: { alphaMeV: 5.5, impactFm: 8, targetZ: 79 } },
      { id: 'ru-al', label: 'Leichter Kern (Aluminium Z = 13)', description: 'Viel schwächere Kernladung → deutlich kleinerer Streuwinkel bei gleichem b.', params: { alphaMeV: 5.5, impactFm: 35, targetZ: 13 } },
    ],
    params: [
      { key: 'impactFm', label: 'Stoßparameter $b$', unit: 'fm', kind: 'range', min: 4, max: 110, step: 1, defaultValue: 35 },
      { key: 'alphaMeV', label: '$\\alpha$-Energie $E_{\\text{kin}}$', unit: 'MeV', kind: 'range', min: 2.0, max: 10.0, step: 0.5, defaultValue: 5.5 },
      { key: 'targetZ', label: 'Kernladungszahl $Z$', unit: '', kind: 'range', min: 13, max: 92, step: 1, defaultValue: 79 },
    ],
    understand: {
      summary: 'Beim Beschuss einer dünnen Goldfolie fliegen fast alle $\\alpha$-Teilchen nahezu ungestört hindurch — doch etwa jedes 10.000-ste wird stark abgelenkt oder prallt sogar zurück! Daraus schloss Rutherford auf einen winzigen, extrem dichten, positiv geladenen Atomkern.',
      keyInsight: 'Im zentralen Stoß wandelt sich die gesamte kinetische Energie $E_{\\text{kin}}$ in elektrische Potentialenergie um und liefert die Obergrenze für den Kernradius: $d_0 = \\frac{2 Z e^2}{4\\pi\\varepsilon_0 E_{\\text{kin}}} \\approx 40\\,\\text{fm}$.',
      causalChain: [
        { step: 'Fast leerer Raum (Atomhülle)', detail: 'Elektronen sind 7300-mal leichter als $\\alpha$-Teilchen und lenken sie praktisch nicht ab.' },
        { step: 'Hyperbolische Coulomb-Abstoßung', detail: 'Nur bei sehr kleinem Stoßparameter $b$ stößt der positive Goldkern ($+79e$) das $\\alpha$-Teilchen ($+2e$) drastisch ab.' },
        { step: 'Rutherford-Streuformel', detail: 'Die Trefferzahl fällt extrem steil mit $1/\\sin^4(\\theta/2)$ ab.' },
      ],
    },
    derivation: [
      { title: 'Minimalabstand beim zentralen Stoß ($b = 0$)', explanation: 'Am Umkehrpunkt gilt $E_{\\text{kin}} = E_{\\text{pot,el}}$.', latex: 'E_{\\text{kin}} = \\frac{1}{4\\pi\\varepsilon_0} \\frac{2 Z e^2}{d_0} \\implies d_0 = \\frac{2 Z e^2}{4\\pi\\varepsilon_0 E_{\\text{kin}}}' },
      { title: 'Streuwinkel als Funktion des Stoßparameters', explanation: 'Aus Energie- und Drehimpulserhaltung folgt die exakte Hyperbel-Streubeziehung:', latex: '\\cot\\left(\\frac{\\theta}{2}\\right) = \\frac{2 b}{d_0}' },
    ],
    abiFocus: {
      operators: ['Begründen (Widerlegung des Thomsonschen Atommodells)', 'Berechnen (Minimalabstand d₀ beim zentralen Stoß)'],
      pitfalls: ['Der berechnete Minimalabstand d₀ ist eine OBERGRENZE für den Kernradius — das α-Teilchen berührt den Goldkern bei 5,5 MeV noch gar nicht!'],
      examTip: 'Energieerhaltung E_kin = E_pot im Radialfeld verbindet IF 1 (Coulomb) direkt mit IF 4 (Kernphysik).',
    },
    formulas: [
      {
        id: 'nuc-ruth-d0',
        name: 'Minimalabstand (zentraler Stoß)',
        latex: 'd_0 = \\frac{2 \\cdot Z \\cdot e^2}{4\\pi\\varepsilon_0 \\cdot E_{\\text{kin}}}',
        variables: [
          { symbol: 'd_0', label: 'Minimalabstand', unit: 'm' },
          { symbol: 'Z', label: 'Kernladungszahl', unit: '' },
          { symbol: 'E_{\\text{kin}}', label: 'Energie α-Teilchen', unit: 'J' },
        ],
        experimentId: 'nuc-rutherford',
        domain: 'if4',
      },
    ],
    constantsUsed: ['e', 'epsilon0'],
    teachLesson: {
      phenomenonPrompt: 'Verkleinere den Stoßparameter $b$ schrittweise auf unter $15\\,\\text{fm}$ und verfolge die Hyperbelbahn.',
      missionTitle: 'Rückstreuung (θ ≥ 120°) erzeugen',
      missionInstruction: 'Verringere den Stoßparameter $b$, bis das $\\alpha$-Teilchen um mindestens $120^\\circ$ zurückgestreut wird.',
      checkMission: (m) => (m.thetaDeg ?? 0) >= 120,
      missionProgressText: (m) => `Streuwinkel: $\\theta = ${(m.thetaDeg ?? 0).toFixed(1).replace('.', ',')}^\\circ$ (Ziel: $\\ge 120^\\circ$)`,
      quizQuestion: 'Was bewiesen die extrem seltenen Rückstreuungen ($\\theta > 90^\\circ$) im Rutherford-Versuch?',
      quizChoices: ['Positive Ladung ist gleichmäßig im ganzen Atom verteilt', 'Nahezu die gesamte Masse und positive Ladung sitzen in einem winzigen Kern', 'Goldatome enthalten keine Elektronen', '$\\alpha$-Teilchen sind negativ geladen'],
      quizCorrectIndex: 1,
      quizExplanation: 'Nur ein punktförmiges, massereiches Ladungszentrum erzeugt ein genügend starkes elektrisches Feld für Rückstreuung.',
    },
  },

  {
    id: 'nuc-laser',
    domain: 'if4',
    grade: 'Q2',
    abiturRelevant: false,
    topicGroup: '4.1 Atommodelle & Spektren',
    title: 'Stimulierte Emission & Laser-Resonator',
    shortTitle: 'Laser & Besetzungsinversion',
    badges: ['Experiment'],
    experimentsList: ['Spontane vs. stimulierte Emission', 'Optisches Pumpen & Besetzungsinversion (N₂ > N₁)', 'Optischer Resonator (He-Ne-Laser)'],
    presets: [
      { id: 'las-below', label: 'Unter Schwelle (Spontan)', description: 'Pumprate zu klein (N₂ < N₁): nur ungerichtete spontane Emission.', params: { pumpRate: 0.35, laserNm: 633 } },
      { id: 'las-hene', label: 'He-Ne-Laser (633 nm · Aktiv)', description: 'Besetzungsinversion überschritten → kohärente Photonenlawine im Resonator!', params: { pumpRate: 0.95, laserNm: 633 } },
      { id: 'las-green', label: 'Grüner Laser (532 nm · Stark)', description: 'Hohe Pumprate erzeugt maximale Besetzungsinversion und Strahlleistung.', params: { pumpRate: 1.35, laserNm: 532 } },
    ],
    params: [
      { key: 'pumpRate', label: 'Optische Pumprate', unit: '', kind: 'range', min: 0.1, max: 1.5, step: 0.05, defaultValue: 0.95 },
      { key: 'laserNm', label: 'Wellenlänge $\\lambda$', unit: 'nm', kind: 'range', min: 450, max: 694, step: 5, defaultValue: 633 },
    ],
    understand: {
      summary: 'Trifft ein passendes Photon ($h f = E_2 - E_1$) auf ein bereits angeregtes Atom, zwingt es dieses zur stimulierten Emission eines exakt phasengleichen Zwillingsphotons. Erst bei Besetzungsinversion ($N_2 > N_1$) überwiegt die Verstärkung gegenüber der Absorption.',
      keyInsight: 'LASER = Light Amplification by Stimulated Emission of Radiation: Erst ein metastabiles Niveau + Pumpen ($N_2 > N_1$) + optischer Resonator erzeugen monochromatisches, kohärentes, stark gebündeltes Licht.',
      causalChain: [
        { step: 'Pumpen & Besetzungsinversion ($N_2 > N_1$)', detail: 'Durch Energiezufuhr befinden sich mehr Atome im metastabilen Niveau $E_2$ als im unteren Niveau $E_1$.' },
        { step: 'Stimulierte Photonenlawine', detail: 'Ein Photon löst identische Photonen (gleiche Frequenz, Phase und Richtung) aus.' },
        { step: 'Optischer Resonator (100 % / 95 %)', detail: 'Nur Photonen exakt entlang der Spiegelachse werden vielfach verstärkt und verlassen den Auskoppelspiegel.' },
      ],
    },
    derivation: [
      { title: 'Resonanzbedingung der stimulierten Emission', explanation: 'Die Photonenenergie muss exakt der Energiedifferenz der Laserniveaus entsprechen.', latex: 'E_{\\text{Ph}} = h \\cdot f = \\frac{h \\cdot c}{\\lambda} = E_2 - E_1' },
      { title: 'Laser-Bedingung (Besetzungsinversion)', explanation: 'Für Lichtverstärkung muss stimulierte Emission häufiger stattfinden als Absorption.', latex: 'N_2 > N_1' },
    ],
    abiFocus: {
      operators: ['Unterscheiden (spontane vs. stimulierte Emission)', 'Erläutern (Notwendigkeit von Besetzungsinversion und Resonator)'],
      pitfalls: ['In einem reinen 2-Niveau-System ist eine stationäre Besetzungsinversion durch optisches Pumpen unmöglich — man braucht mindestens 3 oder 4 Niveaus!'],
      examTip: 'Schöne Anwendung der quantisierten Energieniveaus aus dem Bohr-/Termschema-Kapitel.',
    },
    formulas: [
      {
        id: 'nuc-laser-ef',
        name: 'Laser-Photonenenergie',
        latex: '\\Delta E = E_2 - E_1 = \\frac{h \\cdot c}{\\lambda}',
        variables: [
          { symbol: '\\Delta E', label: 'Niveau-Abstand', unit: 'J' },
          { symbol: '\\lambda', label: 'Laser-Wellenlänge', unit: 'm' },
        ],
        experimentId: 'nuc-laser',
        domain: 'if4',
      },
    ],
    constantsUsed: ['h', 'c'],
    teachLesson: {
      phenomenonPrompt: 'Regle die Pumprate langsam von 0,2 auf 1,2 hoch und beobachte das Einsetzen des kohärenten Laserstrahls.',
      missionTitle: 'Laserschwelle überschreiten',
      missionInstruction: 'Erhöhe die Pumprate, bis Besetzungsinversion ($N_2 > N_1$) erreicht ist und der Laser aktiv strahlt.',
      checkMission: (m) => (m.lasing ?? 0) === 1,
      missionProgressText: (m) => `Inversion $N_2 - N_1 = ${Math.round((m.inversion ?? 0) * 100)}\\,\\%$ · Status: ${(m.lasing ?? 0) === 1 ? 'AKTIV' : 'unter Schwelle'}`,
      quizQuestion: 'Wodurch unterscheiden sich zwei Photonen nach einer stimulierten Emission?',
      quizChoices: ['Sie haben unterschiedliche Wellenlängen', 'Sie sind in Frequenz, Phase, Polarisation und Ausbreitungsrichtung identisch', 'Sie fliegen in entgegengesetzte Richtungen', 'Eines hat die doppelte Energie'],
      quizCorrectIndex: 1,
      quizExplanation: 'Stimulierte Emission erzeugt ein exaktes kohärentes Zwillingsphoton — das ist der Grund für die extreme Bündelung und Kohärenz von Laserlicht.',
    },
  },
];
